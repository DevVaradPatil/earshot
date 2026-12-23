-- Phase 3: song details, credits, and an artist for every new song.
-- Safe to run twice. Additive: the previous version of the app keeps working.

begin;

alter table public.songs
  add column if not exists duration_seconds integer check (duration_seconds > 0),
  add column if not exists genre       text,
  add column if not exists album       text,
  add column if not exists license     text,
  add column if not exists license_url text check (license_url ~ '^https://'),
  add column if not exists source_url  text check (source_url ~ '^https://');

-- Imported songs belong to the catalogue, not to a person. Visitors still
-- cannot create one: the insert policy requires auth.uid() = user_id.
alter table public.songs alter column user_id drop not null;

-- The import script upserts on this, so running it again changes nothing.
create unique index if not exists songs_song_path_key on public.songs (song_path);
create index if not exists songs_genre_idx on public.songs (genre);
-- Lists page through songs newest first, with id breaking ties.
create index if not exists songs_newest_idx on public.songs (created_at desc, id desc);

-- Uploads never set artist_id, so new songs were missing from artist pages.
-- Runs as owner because visitors cannot write to artists.
create or replace function public.set_song_artist()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(new.author);
  v_slug text := btrim(regexp_replace(lower(btrim(new.author)), '[^a-z0-9]+', '-', 'g'), '-');
begin
  -- Names with no Latin letters or digits would all share an empty slug.
  if v_slug = '' then
    v_slug := 'artist-' || substr(md5(lower(v_name)), 1, 10);
  end if;

  insert into public.artists (name, slug) values (v_name, v_slug)
  on conflict (slug) do nothing;

  select id into new.artist_id from public.artists where slug = v_slug;
  return new;
end;
$$;

revoke execute on function public.set_song_artist() from public, anon, authenticated;

drop trigger if exists set_song_artist on public.songs;
create trigger set_song_artist
  before insert or update of author on public.songs
  for each row execute function public.set_song_artist();

commit;
