-- Guest engagement is intentionally separate from authentication and private workspace access.
create table if not exists public.music_release_likes (
 release_id uuid not null references public.music_releases(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (release_id,user_id)
);
alter table public.music_release_likes enable row level security;
revoke all on public.music_release_likes from public,anon,authenticated;
grant select,insert,delete on public.music_release_likes to service_role;

create table public.billboard_guest_reactions (
 release_id uuid not null references public.music_releases(id) on delete cascade,
 guest_key text not null check(guest_key ~ '^[a-f0-9]{64}$'),
 network_key text not null check(network_key ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('vote','like')),
 period date not null,
 created_at timestamptz not null default now(),
 primary key(release_id,guest_key,kind,period)
);
alter table public.billboard_guest_reactions enable row level security;
revoke all on public.billboard_guest_reactions from public,anon,authenticated;
grant select,insert,delete on public.billboard_guest_reactions to service_role;
create index billboard_guest_reactions_actor_idx on public.billboard_guest_reactions(guest_key,kind,period);
create index billboard_guest_reactions_network_idx on public.billboard_guest_reactions(network_key,release_id,kind,created_at);

-- Keep existing threaded comments, including all member authors and ownership checks.
alter table public.music_release_comments alter column author_id drop not null;
alter table public.music_release_comments add column guest_key text, add column guest_network_key text;
alter table public.music_release_comments add constraint music_comment_author_identity
 check ((author_id is not null and guest_key is null and guest_network_key is null)
 or (author_id is null and guest_key is not null and guest_network_key is not null
 and guest_key ~ '^[a-f0-9]{64}$' and guest_network_key ~ '^[a-f0-9]{64}$'));
create index music_comment_guest_rate_idx on public.music_release_comments(guest_key,created_at) where guest_key is not null;
create index music_comment_network_rate_idx on public.music_release_comments(guest_network_key,created_at) where guest_network_key is not null;

-- Preserve the existing chart columns and publication predicate, including schema-specific columns.
do $$ declare definition text; revised text; begin
 definition:=pg_get_viewdef('public.music_weekly_chart'::regclass,true);
 revised:=regexp_replace(definition,'count\(v\.user_id\)::integer AS votes',
 '(count(v.user_id) + (select count(*) from public.billboard_guest_reactions g where g.release_id=r.id and g.kind=''vote'' and g.period=date_trunc(''week'',now() at time zone ''Africa/Nairobi'')::date))::integer AS votes','i');
 if revised=definition then raise exception 'Unexpected weekly chart vote expression'; end if;
 definition:=revised;
 revised:=regexp_replace(definition,'([[:space:]]+FROM[[:space:]]+(public\.)?music_releases[[:space:]]+r[[:space:]])',
 ', ((select count(*) from public.music_release_likes l where l.release_id=r.id)+(select count(*) from public.billboard_guest_reactions g where g.release_id=r.id and g.kind=''like''))::integer AS likes\1','i');
 if revised=definition then raise exception 'Unexpected weekly chart release expression'; end if;
 execute 'create or replace view public.music_weekly_chart as '||revised;
end $$;
revoke all on public.music_weekly_chart from public,anon,authenticated;
grant select on public.music_weekly_chart to service_role;

-- Serialize by network and browser key so limits and idempotency hold under concurrency.
-- Only the trusted server can supply hashed guest/network identifiers.
create function public.billboard_guest_engage(
 p_release uuid,p_guest text,p_network text,p_action text,p_enabled boolean,
 p_body text,p_parent uuid,p_comment uuid
) returns void language plpgsql security invoker set search_path='' as $$
declare v_period date; v_exists boolean;
begin
 if p_guest is null or p_network is null or p_guest !~ '^[a-f0-9]{64}$' or p_network !~ '^[a-f0-9]{64}$' then raise exception 'Invalid guest session.'; end if;
 if not exists(select 1 from public.music_weekly_chart where id=p_release) then raise exception 'This song is unavailable.'; end if;
 perform pg_advisory_xact_lock(hashtextextended('billboard-net:'||p_network,0));
 perform pg_advisory_xact_lock(hashtextextended('billboard-guest:'||p_guest,0));
 if p_action in ('vote','like') then
  if p_enabled is null then raise exception 'Invalid reaction.'; end if;
  v_period:=case when p_action='vote' then date_trunc('week',now() at time zone 'Africa/Nairobi')::date else date '1970-01-01' end;
  select exists(select 1 from public.billboard_guest_reactions where release_id=p_release and guest_key=p_guest and kind=p_action and period=v_period) into v_exists;
  if p_enabled and not v_exists then
   if (select count(*) from public.billboard_guest_reactions where network_key=p_network and release_id=p_release and kind=p_action and created_at>=now()-interval '1 minute')>=20
     or (select count(*) from public.billboard_guest_reactions where network_key=p_network and release_id=p_release and kind=p_action and created_at>=now()-interval '1 hour')>=120 then
    raise exception 'Too many guest reactions from this connection. Try again later.';
   end if;
   insert into public.billboard_guest_reactions(release_id,guest_key,network_key,kind,period) values(p_release,p_guest,p_network,p_action,v_period) on conflict do nothing;
  elsif not p_enabled then
   delete from public.billboard_guest_reactions where release_id=p_release and guest_key=p_guest and kind=p_action and period=v_period;
  end if;
 elsif p_action='comment' then
  if p_body is null or char_length(btrim(p_body)) not between 1 and 600 then raise exception 'Write a comment of up to 600 characters.'; end if;
  if p_body ~* '(https?://|www\.)' then raise exception 'Guest comments cannot contain links.'; end if;
  if p_parent is not null and not exists(select 1 from public.music_release_comments where id=p_parent and release_id=p_release and parent_id is null and deleted_at is null) then raise exception 'This comment is unavailable for replies.';end if;
  if (select count(*) from public.music_release_comments where guest_key=p_guest and created_at>now()-interval '1 minute')>=2
  or (select count(*) from public.music_release_comments where guest_network_key=p_network and created_at>now()-interval '1 minute')>=10
  or (select count(*) from public.music_release_comments where guest_key=p_guest and created_at>now()-interval '1 day')>=30 then
   raise exception 'Too many comments. Please try again later.';
  end if;
  insert into public.music_release_comments(release_id,guest_key,guest_network_key,parent_id,body) values(p_release,p_guest,p_network,p_parent,btrim(p_body));
 elsif p_action='deleteComment' then
  update public.music_release_comments set deleted_at=now() where id=p_comment and release_id=p_release and guest_key=p_guest and deleted_at is null;
  if not found then raise exception 'You can only delete your own comments.'; end if;
 else raise exception 'Invalid Billboard action.'; end if;
end $$;
revoke all on function public.billboard_guest_engage(uuid,text,text,text,boolean,text,uuid,uuid) from public,anon,authenticated;
grant execute on function public.billboard_guest_engage(uuid,text,text,text,boolean,text,uuid,uuid) to service_role;
