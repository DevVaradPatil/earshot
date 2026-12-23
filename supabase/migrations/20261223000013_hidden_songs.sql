-- Hides songs from the site without deleting them, along with artists who have
-- nothing else to show. To bring one back: update songs set hidden = false.
-- Run after the matching code is live: the Liked page used to show a blank row
-- for a song it could not read.

begin;

alter table public.songs add column if not exists hidden boolean not null default false;

-- The commercial songs from before the openly licensed library.
update public.songs set hidden = true
where license is null and created_at < '2026-12-23';

drop policy if exists "songs: public read" on public.songs;
create policy "songs: public read" on public.songs
  for select using (not hidden);

-- The inner query follows the rule above, so it only counts visible songs.
drop policy if exists "artists: public read" on public.artists;
create policy "artists: public read" on public.artists
  for select using (
    exists (select 1 from public.songs where songs.artist_id = artists.id));

commit;
