-- Existing duplicate projects are retained for admin review. No project rows are changed.
create or replace function public.project_normalized_name(value text)
returns text language sql immutable strict set search_path = '' as $$
  select pg_catalog.lower(pg_catalog.btrim(pg_catalog.regexp_replace(value, '[[:space:]]+', ' ', 'g')));
$$;

create index if not exists projects_owner_normalized_name_idx
on public.projects ((coalesce(owner_id, created_by)), public.project_normalized_name(name));

-- Trigger only, not a client-callable RPC. Check all owned projects regardless of RLS.
create or replace function public.enforce_project_name_per_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  account_id uuid := coalesce(new.owner_id, new.created_by);
  name_key text := public.project_normalized_name(new.name);
  restoring boolean := false;
  unchanged boolean := false;
begin
  if account_id is null then return new; end if;
  if tg_op = 'UPDATE' then
    unchanged := account_id is not distinct from coalesce(old.owner_id, old.created_by)
      and name_key is not distinct from public.project_normalized_name(old.name);
    restoring := old.status = 'archived' and new.status is distinct from 'archived';
    if unchanged and not restoring then return new; end if;
  end if;
  if name_key is null or pg_catalog.length(name_key) < 3 then
    raise exception using errcode = '23514', message = 'Give the project a clear name (at least 3 characters).';
  end if;
  -- Serialize submissions for one account/name. Volatile PL/pgSQL SELECT sees committed rows
  -- after the lock in the default READ COMMITTED transaction used by PostgREST.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(account_id::text || ':' || name_key, 0));
  if exists (
    select 1 from public.projects p
    where coalesce(p.owner_id,p.created_by) = account_id
      and public.project_normalized_name(p.name) = name_key
      and p.id is distinct from new.id
      and (not (restoring and unchanged) or p.status is distinct from 'archived')
  ) then
    raise exception using errcode = '23505', constraint = 'projects_owner_normalized_name_unique',
      message = 'You already have a project with this name. Open the existing project instead.';
  end if;
  return new;
end;
$$;
revoke execute on function public.enforce_project_name_per_account() from public, anon, authenticated;
drop trigger if exists enforce_project_name_per_account on public.projects;
create trigger enforce_project_name_per_account
before insert or update of name, owner_id, created_by, status on public.projects
for each row execute function public.enforce_project_name_per_account();
