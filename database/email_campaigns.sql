-- Review and apply through the normal migration process in an isolated database first.
-- Never infer consent from existing signup records.
create table if not exists public.email_campaign_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 email text not null,
 opted_in boolean not null default false,
 changed_at timestamptz not null default now(),
 unsubscribe_token uuid not null unique default gen_random_uuid()
);
create table if not exists public.email_campaign_history (
 id uuid primary key,
 actor_id uuid not null references auth.users(id),
 subject text not null,
 category text not null check (category in ('survey','marketing','update')),
 recipient_count integer not null check (recipient_count between 1 and 100),
 status text not null check (status in ('submitting','accepted','unconfirmed')),
 provider_ids jsonb,
 created_at timestamptz not null default now()
);
alter table public.email_campaign_preferences enable row level security;
alter table public.email_campaign_history enable row level security;
revoke all on public.email_campaign_preferences,public.email_campaign_history from anon,authenticated;
grant select,insert,update,delete on public.email_campaign_preferences,public.email_campaign_history to service_role;
