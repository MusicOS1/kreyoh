-- Explicit Finance-approved beneficiary routing for public one-time support.
create table if not exists public.fan_support_targets (
 kind text not null check(kind in ('artist','release')),
 target_id uuid not null,
 project_id uuid not null references public.projects(id) on delete restrict,
 label text not null check(char_length(label) between 1 and 160),
 terms text not null check(char_length(terms) between 10 and 1000),
 created_by uuid not null references public.profiles(id),
 enabled boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(kind,target_id)
);
alter table public.fan_support_targets enable row level security;
revoke all on public.fan_support_targets from public,anon,authenticated;
grant select,insert,update on public.fan_support_targets to service_role;
alter table public.project_payment_invoices add column if not exists support_kind text, add column if not exists support_target_id uuid, add column if not exists support_terms text;
alter table public.project_payment_invoices add constraint payment_support_target_pair check (
 (support_kind is null and support_target_id is null and support_terms is null) or (support_kind is not null and support_target_id is not null and support_terms is not null and
 ((support_kind='artist' and purpose='artist_support') or (support_kind='release' and purpose='release_support')))
);
create index if not exists project_payment_invoices_support_idx on public.project_payment_invoices(support_kind,support_target_id,payer_email,created_at);
