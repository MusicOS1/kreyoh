-- Preview schema. Apply as a tracked migration after isolated verification, before coordinated production activation.
begin;
create table if not exists public.android_push_devices (
 token text not null unique check (length(token) between 20 and 4096),
 installation_id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 session_id uuid not null references auth.sessions(id) on delete cascade,
 updated_at timestamptz not null default now()
);
create index if not exists android_push_devices_user_idx on public.android_push_devices(user_id,updated_at);
create index if not exists android_push_devices_session_idx on public.android_push_devices(session_id);
alter table public.android_push_devices enable row level security;
revoke all on public.android_push_devices from public,anon,authenticated;
grant select,insert,update,delete on public.android_push_devices to service_role;
commit;
