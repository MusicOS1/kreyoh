-- Staged schema for isolated preview verification; generate a tracked migration before deployment.
begin;
create table if not exists public.android_push_devices (
 token text primary key check (length(token) between 20 and 4096),
 installation_id uuid not null unique,
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null,
 updated_at timestamptz not null default now()
);
create index if not exists android_push_devices_user_idx on public.android_push_devices(user_id,updated_at);
create index if not exists android_push_devices_session_idx on public.android_push_devices(session_id);
alter table public.android_push_devices enable row level security;
revoke all on public.android_push_devices from public,anon,authenticated;
grant select,insert,update,delete on public.android_push_devices to service_role;
create table if not exists public.member_message_mutes (
 user_id uuid not null references auth.users(id) on delete cascade,
 other_id uuid not null references auth.users(id) on delete cascade,
 primary key(user_id,other_id),
 check(user_id<>other_id)
);
alter table public.member_message_mutes enable row level security;
revoke all on public.member_message_mutes from public,anon,authenticated;
grant select,insert,update,delete on public.member_message_mutes to service_role;
commit;
