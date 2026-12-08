-- Public addresses are independent of release IDs and persist after title edits.
alter table public.music_releases add column if not exists public_slug text;
create unique index if not exists music_releases_public_slug_unique on public.music_releases(public_slug) where public_slug is not null;
alter table public.music_releases add constraint music_release_public_slug_format check(public_slug is null or (length(public_slug)<=160 and public_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'));
create function public.music_release_slug_base(value text) returns text language plpgsql immutable set search_path='' as $$
declare s text;
begin
 s:=rtrim(left(trim(both '-' from regexp_replace(lower(coalesce(value,'')), '[^a-z0-9]+','-','g')),90),'-');
 if s='' then s:='song'; end if;
 if s='submit' or s ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then s:='song-'||s; end if;
 return s;
end $$;
create function public.assign_music_release_slug() returns trigger language plpgsql security definer set search_path='' as $$
declare base text; qualified text; candidate text; n integer:=2;
begin
 if tg_op='UPDATE' then
  if old.public_slug is not null then new.public_slug:=old.public_slug; return new; end if;
 end if;
 new.public_slug:=null;
 if new.status<>'published' then return new; end if;
 -- Serialize only new public slug allocation. The unique index is a second guard.
 perform pg_advisory_xact_lock(60591438);
 base:=public.music_release_slug_base(new.title);
 qualified:=base||'-'||rtrim(left(public.music_release_slug_base(new.artist_name),45),'-');
 candidate:=base;
 if exists(select 1 from public.music_releases where public_slug=candidate and id<>new.id) then
  candidate:=qualified;
  while exists(select 1 from public.music_releases where public_slug=candidate and id<>new.id) loop
   candidate:=qualified||'-'||n; n:=n+1;
  end loop;
 end if;
 new.public_slug:=candidate;
 return new;
end $$;
revoke all on function public.assign_music_release_slug() from public,anon,authenticated;
create trigger music_release_public_slug before insert or update of status,public_slug on public.music_releases for each row execute function public.assign_music_release_slug();
-- Existing published records get first claim; drafts and withdrawn copies do not.
do $$ declare row_id uuid; begin
 for row_id in select id from public.music_releases where status='published' and public_slug is null order by created_at,id loop
  update public.music_releases set public_slug=null where id=row_id;
 end loop;
end $$;
-- Append a column without changing the existing view eligibility rules or grants.
do $$ declare definition text; revised text; begin
 definition:=pg_get_viewdef('public.music_weekly_chart'::regclass,true);
 revised:=regexp_replace(definition,'(\s+FROM\s+(public\.)?music_releases\s+r\b)',', r.public_slug\1','i');
 -- PostgreSQL uses \y as a word boundary rather than \b; use explicit whitespace.
 if revised=definition then
  revised:=regexp_replace(definition,'(\s+FROM\s+(public\.)?music_releases\s+r[[:space:]])',', r.public_slug\1','i');
 end if;
 if revised=definition then raise exception 'Could not safely append the public slug to music_weekly_chart'; end if;
 execute 'create or replace view public.music_weekly_chart as '||revised;
end $$;
