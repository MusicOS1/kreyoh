-- Additive, preserves existing identities and allocations. Service-role only external directory.
create table public.external_track_credits (
 id uuid primary key default gen_random_uuid(),
 track_id uuid not null references public.tracks(id) on delete cascade,
 profile_id uuid references public.profiles(id) on delete set null,
 credited_name text not null check(length(btrim(credited_name)) between 1 and 100),
 contribution_role text not null check(length(btrim(contribution_role)) between 1 and 100),
 contact text check(length(contact)<=180),
 approved boolean not null default false,
 evidence_reference text,
 created_by uuid not null references public.profiles(id),
 updated_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(track_id,id),
 check(not approved or length(btrim(coalesce(evidence_reference,'')))>=10)
);
create unique index external_track_credit_name_role on public.external_track_credits(track_id,lower(btrim(credited_name)),lower(btrim(contribution_role)));
alter table public.external_track_credits enable row level security;
revoke all on public.external_track_credits from public,anon,authenticated;
grant select,insert,update,delete on public.external_track_credits to service_role;
alter table public.track_splits alter column contributor_id drop not null;
alter table public.track_splits add column external_credit_id uuid,add column external_consent_reference text,add column external_confirmed_by uuid references public.profiles(id);
alter table public.track_splits add constraint split_external_credit_fk foreign key(track_id,external_credit_id) references public.external_track_credits(track_id,id) on delete restrict;
alter table public.track_splits add constraint split_one_identity check ((contributor_id is not null) <> (external_credit_id is not null));
alter table public.track_splits add constraint split_external_confirmation_evidence check (external_credit_id is null or status<>'confirmed' or (external_confirmed_by is not null and length(btrim(coalesce(external_consent_reference,'')))>=10));
create unique index external_split_unique_role on public.track_splits(track_id,external_credit_id,lower(btrim(contribution_role))) where external_credit_id is not null;
-- Identity changes cannot silently transfer a saved allocation to another person.
create function public.protect_external_credit_identity() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if (old.credited_name,old.profile_id,old.contribution_role) is distinct from (new.credited_name,new.profile_id,new.contribution_role) and exists(select 1 from public.track_splits where external_credit_id=old.id) then raise exception 'Revise the split proposal before changing a credited rights holder.'; end if;
 return new;
end;$$;
revoke all on function public.protect_external_credit_identity() from public,anon,authenticated;
grant execute on function public.protect_external_credit_identity() to service_role;
create trigger protect_external_credit_identity before update on public.external_track_credits for each row execute function public.protect_external_credit_identity();

CREATE OR REPLACE FUNCTION public.manage_split_plan(p_actor uuid, p_project uuid, p_track uuid, p_operation text, p_version integer, p_rows jsonb DEFAULT '[]'::jsonb, p_split uuid DEFAULT NULL::uuid, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_plan public.track_split_plans%rowtype;
  v_management boolean;
  v_total numeric;
  v_count integer;
  v_title text;
  v_snapshot jsonb;
  v_status text;
  v_version integer;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Server access required.'; end if;
  if not exists(select 1 from public.project_members where project_id=p_project and user_id=p_actor and status='active') then
    raise exception 'Active project membership required.';
  end if;
  select exists(select 1 from public.project_members m join public.member_roles mr on mr.project_member_id=m.id
    join public.roles r on r.id=mr.role_id where m.project_id=p_project and m.user_id=p_actor and m.status='active'
    and r.name in ('Super Admin','Admin','Project Lead','Project Admin')) into v_management;
  -- One lock covers the entire plan, including the first allocation.
  select working_title into v_title from public.tracks where id=p_track and project_id=p_project for update;
  if not found then raise exception 'Song not found in this project.'; end if;
  insert into public.track_split_plans(track_id,project_id) values(p_track,p_project) on conflict do nothing;
  select * into v_plan from public.track_split_plans where track_id=p_track;
  if p_version is distinct from v_plan.version then raise exception 'This proposal has changed. Refresh and review the latest version.'; end if;
  if p_operation not in ('save','send','confirm','request_change','confirm_external') or p_operation is null then raise exception 'Unknown split action.'; end if;
  if p_operation in ('save','send','confirm_external') and not v_management then raise exception 'Project management access required.'; end if;

  select coalesce(jsonb_agg(to_jsonb(s) order by s.id),'[]'::jsonb) into v_snapshot from public.track_splits s where track_id=p_track;
  v_version:=v_plan.version;
  v_status:=v_plan.status;

  if p_operation='save' then
    if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>100 then raise exception 'Use a valid allocation list of up to 100 rows.'; end if;
    if exists(select 1 from jsonb_array_elements(p_rows) r where
      ((coalesce(r->>'contributor_id','')='') = (coalesce(r->>'external_credit_id','')='')) or coalesce(btrim(r->>'contribution_role'),'')='' or length(r->>'contribution_role')>100
      or coalesce(r->>'percentage','') !~ '^[0-9]+(\.[0-9]{1,2})?$') then raise exception 'Complete each contributor, role and percentage (up to two decimal places).'; end if;
    if exists(select 1 from jsonb_array_elements(p_rows) r where (r->>'percentage')::numeric<0 or (r->>'percentage')::numeric>100) then raise exception 'Percentages must be between 0 and 100.'; end if;
    if exists(select 1 from jsonb_array_elements(p_rows) r group by coalesce(nullif(r->>'contributor_id',''),r->>'external_credit_id'),lower(btrim(r->>'contribution_role')) having count(*)>1) then raise exception 'Combine duplicate contributor and role allocations.'; end if;
    if exists(select 1 from jsonb_array_elements(p_rows) r where (nullif(r->>'contributor_id','') is not null and not exists(select 1 from public.project_members m where m.project_id=p_project and m.user_id=(r->>'contributor_id')::uuid and m.status='active')) or (nullif(r->>'external_credit_id','') is not null and not exists(select 1 from public.external_track_credits e where e.track_id=p_track and e.id=(r->>'external_credit_id')::uuid))) then raise exception 'Choose active project members or external credits belonging to this song.'; end if;
    select coalesce(sum((r->>'percentage')::numeric),0) into v_total from jsonb_array_elements(p_rows) r;
    if v_total>100 then raise exception 'The allocation total cannot exceed 100%%.'; end if;
    delete from public.track_splits where track_id=p_track;
    insert into public.track_splits(project_id,track_id,contributor_id,external_credit_id,contribution_role,percentage,status,created_by)
      select p_project,p_track,nullif(r->>'contributor_id','')::uuid,nullif(r->>'external_credit_id','')::uuid,btrim(r->>'contribution_role'),(r->>'percentage')::numeric,'draft',p_actor from jsonb_array_elements(p_rows) r;
    v_version:=v_version+1; v_status:='draft';
  elsif p_operation='send' then
    if v_plan.status<>'draft' then raise exception 'This proposal has already been sent. Save a revised draft before sending again.'; end if;
    select coalesce(sum(percentage),0),count(*) into v_total,v_count from public.track_splits where track_id=p_track;
    if v_total<>100 or v_count=0 then raise exception 'Allocate exactly 100%% before sending for confirmation.'; end if;
    if exists(select 1 from public.track_splits s where s.track_id=p_track and s.contributor_id is not null and not exists(select 1 from public.project_members m where m.project_id=p_project and m.user_id=s.contributor_id and m.status='active')) then raise exception 'A contributor no longer has project access. Update the draft first.'; end if;
    update public.track_splits set status='awaiting_confirmation',confirmed_at=null,updated_at=now() where track_id=p_track;
    v_version:=v_version+1; v_status:='awaiting_confirmation';
    insert into public.notifications(user_id,project_id,type,title,body,entity_type,entity_id,action_url)
      select distinct contributor_id,p_project,'split_confirmation_required','Review your song split',
        coalesce(v_title,'Song') || ': review the complete proposal and confirm your share.','track',p_track,'/splits?track='||p_track
      from public.track_splits where track_id=p_track and contributor_id is not null;
  elsif p_operation='confirm_external' then
    if v_plan.status<>'awaiting_confirmation' then raise exception 'This proposal is not awaiting confirmation.'; end if;
    if coalesce(length(btrim(p_reason)),0)<10 or length(p_reason)>2000 then raise exception 'Record a reference to the independently signed or accepted split agreement.'; end if;
    update public.track_splits set status='confirmed',confirmed_at=now(),updated_at=now(),external_consent_reference=btrim(p_reason),external_confirmed_by=p_actor where id=p_split and track_id=p_track and external_credit_id is not null and status='awaiting_confirmation';
    if not found then raise exception 'External share is not awaiting confirmation.'; end if;
    if (select sum(percentage)=100 and bool_and(status='confirmed') from public.track_splits where track_id=p_track) then v_status:='confirmed'; end if;
  elsif p_operation='confirm' then
    if v_plan.status<>'awaiting_confirmation' then raise exception 'This proposal is not awaiting confirmation.'; end if;
    update public.track_splits set status='confirmed',confirmed_at=now(),updated_at=now()
      where id=p_split and track_id=p_track and contributor_id=p_actor and status='awaiting_confirmation';
    if not found then raise exception 'This share is no longer awaiting your confirmation.'; end if;
    if (select sum(percentage)=100 and bool_and(status='confirmed') from public.track_splits where track_id=p_track) then v_status:='confirmed'; end if;
  elsif p_operation='request_change' then
    if coalesce(length(btrim(p_reason)),0)=0 or length(p_reason)>2000 then raise exception 'Explain the requested change in up to 2000 characters.'; end if;
    if v_plan.status='draft' or not exists(select 1 from public.track_splits where id=p_split and track_id=p_track and contributor_id=p_actor) then raise exception 'No current proposal is available for this change request.'; end if;
    update public.track_splits set status='draft',confirmed_at=null,external_consent_reference=null,external_confirmed_by=null,updated_at=now() where track_id=p_track;
    v_status:='draft'; v_version:=v_version+1;
    insert into public.notifications(user_id,project_id,type,title,body,entity_type,entity_id,action_url)
      select distinct m.user_id,p_project,'split_change_requested','Split change requested',coalesce(v_title,'Song')||': '||p_reason,'track',p_track,'/splits?track='||p_track
      from public.project_members m join public.member_roles mr on mr.project_member_id=m.id join public.roles r on r.id=mr.role_id
      where m.project_id=p_project and m.status='active' and r.name in ('Super Admin','Admin','Project Lead','Project Admin');
  end if;
  update public.track_split_plans set version=v_version,status=v_status,updated_at=now() where track_id=p_track;
  insert into public.track_rights_checks(project_id,track_id,check_key,status,evidence_note,updated_by,updated_at)
    values(p_project,p_track,'splits_confirmed',case when v_status='confirmed' then 'clear' else 'pending' end,
      case when v_status='confirmed' then 'All shares in the current proposal are confirmed.' else 'Current proposal requires contributor confirmation.' end,p_actor,now())
    on conflict(track_id,check_key) do update set status=excluded.status,evidence_note=excluded.evidence_note,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  insert into public.platform_events(user_id,project_id,event_name,category,entity_type,entity_id,metadata)
    values(p_actor,p_project,'split_plan_'||p_operation,'rights','track',p_track,
      jsonb_build_object('previous_version',v_plan.version,'version',v_version,'previous_rows',v_snapshot,'reason',p_reason,'split_id',p_split));
  return jsonb_build_object('version',v_version,'status',v_status);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.production_readiness(p_track uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t public.tracks%rowtype; a public.project_assets%rowtype; checks jsonb; snapshot jsonb; fp text; ok boolean; blocked boolean;
begin
 select * into strict t from public.tracks where id=p_track;
 select * into a from public.project_assets where entity_type='track' and entity_id=t.id and project_id=t.project_id and asset_kind='master' order by created_at desc,id desc limit 1;
 checks:=jsonb_build_object(
 'final_master',coalesce(a.review_status='approved',false),
 'metadata',length(trim(coalesce(t.working_title,'')))>0 and length(trim(coalesce(t.track_code,'')))>0,
 'artwork',length(coalesce(nullif(trim(t.artwork_url),''),nullif(trim(t.artwork_storage_key),''),''))>0,
 'credits',(exists(select 1 from public.track_contributors where track_id=t.id) or exists(select 1 from public.external_track_credits where track_id=t.id)) and not exists(select 1 from public.external_track_credits where track_id=t.id and not approved) and not exists(select 1 from public.track_contributors c where c.track_id=t.id and (not c.approved or not exists(select 1 from public.project_members m where m.project_id=t.project_id and m.user_id=c.user_id and m.status='active'))),
 'splits',exists(select 1 from public.track_split_plans where track_id=t.id and status='confirmed') and coalesce((select sum(percentage)=100 and bool_and(status='confirmed') from public.track_splits where track_id=t.id),false),
 'agreements',not exists(select 1 from unnest(array['producer_agreement','beat_rights','songwriter_credits','samples_cleared','performer_approvals','master_ownership']) k where not exists(select 1 from public.track_rights_checks c where c.track_id=t.id and c.check_key=k and c.status in ('clear','not_applicable') and length(trim(coalesce(c.evidence_note,'')))>0)),
 'visual_requirements',not exists(select 1 from public.track_rights_checks c where c.track_id=t.id and c.check_key='visual_assets' and (length(trim(coalesce(c.evidence_note,'')))=0 or c.status not in ('clear','not_applicable') or c.status='clear' and coalesce((select v.review_status from public.project_assets v where v.entity_type='track' and v.project_id=t.project_id and v.entity_id=t.id and v.asset_kind='visual' order by v.created_at desc,v.id desc limit 1),'')<>'approved')),
 'tasks',not exists(select 1 from public.project_tasks where project_id=t.project_id and track_id=t.id and status<>'done'),
 'issues',not exists(select 1 from public.track_operational_issues where project_id=t.project_id and track_id=t.id and status not in ('resolved','accepted_risk'))
 );
 -- Snapshot evidence, not just booleans: any changed master/credit/rights/split requires a fresh sign-off.
 snapshot:=jsonb_build_object('title',t.working_title,'code',t.track_code,'artwork',jsonb_build_object('public',t.artwork_url,'private',t.artwork_storage_key),'master',to_jsonb(a),
 'visual',(select to_jsonb(v) from public.project_assets v where v.entity_type='track' and v.project_id=t.project_id and v.entity_id=t.id and v.asset_kind='visual' order by v.created_at desc,v.id desc limit 1),
 'credits',(select jsonb_agg(to_jsonb(c) order by c.id) from public.track_contributors c where track_id=t.id),
 'rights',(select jsonb_agg(to_jsonb(c) order by c.id) from public.track_rights_checks c where track_id=t.id),
 'plan',(select to_jsonb(c) from public.track_split_plans c where track_id=t.id),
 'splits',(select jsonb_agg(case when c.external_credit_id is null then to_jsonb(c)-'external_credit_id'-'external_consent_reference'-'external_confirmed_by' else to_jsonb(c) end order by c.id) from public.track_splits c where track_id=t.id),'checks',checks);
 if exists(select 1 from public.external_track_credits where track_id=t.id) then snapshot:=snapshot||jsonb_build_object('external_credits',(select jsonb_agg(to_jsonb(c)-'contact' order by c.id) from public.external_track_credits c where track_id=t.id)); end if;
 fp:=encode(sha256(convert_to(snapshot::text,'UTF8')),'hex');
 select bool_and(value='true'::jsonb) into ok from jsonb_each(checks);
 blocked:=not (checks->>'final_master')::boolean or exists(select 1 from public.track_rights_checks where track_id=t.id and status='blocked');
 checks:=checks||jsonb_build_object('lead_signoff',coalesce(t.production_signoff->>'fingerprint'=fp,false));
 return jsonb_build_object('state',case when ok and coalesce(t.production_signoff->>'fingerprint'=fp,false) then 'Ready' when blocked then 'Blocked' else 'Needs attention' end,'checks',checks,'fingerprint',fp,'requirements_complete',ok,'master_id',a.id);
end;$function$
;
revoke all on function public.manage_split_plan(uuid,uuid,uuid,text,integer,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.manage_split_plan(uuid,uuid,uuid,text,integer,jsonb,uuid,text) to service_role;
