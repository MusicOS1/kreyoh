-- Only authorized, artist-supplied lyrics are eligible for public display.
-- Separate from release records; this migration does not modify existing music.
create table public.music_release_lyrics (
 release_id uuid primary key references public.music_releases(id) on delete cascade,
 lrc text not null check (octet_length(lrc) between 1 and 32768),
 authorized_at timestamptz,
 updated_at timestamptz not null default now()
);
alter table public.music_release_lyrics enable row level security;
revoke all on public.music_release_lyrics from public,anon,authenticated;
grant select,insert,update,delete on public.music_release_lyrics to service_role;
