create table public.artist_covers (
 id uuid primary key references public.profiles(id) on delete cascade,
 version uuid not null,
 image_id uuid,
 x smallint not null check(x between 0 and 100),
 y smallint not null check(y between 0 and 100)
);
alter table public.artist_covers enable row level security;
revoke all on public.artist_covers from public, anon, authenticated;
grant select, insert, update on public.artist_covers to service_role;
