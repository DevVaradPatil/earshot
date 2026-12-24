-- Shareable playlists, free uploads with a limit, and deletable accounts.
-- Adds and relaxes only: no row is changed or removed.
begin;

-- ---------------------------------------------------------------------------
-- Playlists can be shared by link. Private until the owner says otherwise.
-- ---------------------------------------------------------------------------
alter table public.playlists
  add column if not exists is_public boolean not null default false;

drop policy if exists "playlists: public read" on public.playlists;
create policy "playlists: public read" on public.playlists
  for select using (is_public);

drop policy if exists "playlist_songs: public read" on public.playlist_songs;
create policy "playlist_songs: public read" on public.playlist_songs
  for select using (exists (
    select 1 from public.playlists p where p.id = playlist_id and p.is_public));

-- ---------------------------------------------------------------------------
-- Uploads: free for everyone up to a limit, more with a subscription.
-- ---------------------------------------------------------------------------
create or replace function public.upload_limit()
returns integer
language sql stable set search_path = ''
as $$ select case when public.has_active_subscription() then 25 else 5 end $$;

-- Counts files, not rows, because files are what fills the storage. The last
-- condition is for the whole app: the free plan stops working at 1 GB.
-- Security definer, since nobody can see anyone else's files.
create or replace function public.has_upload_room(p_bucket text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select
    count(*) filter (
      where bucket_id = p_bucket
        and (storage.foldername(name))[1] = (select auth.uid())::text
    ) < case p_bucket when 'songs' then public.upload_limit() else 100 end
    and coalesce(sum((metadata ->> 'size')::bigint), 0) < 800 * 1024 * 1024
  from storage.objects
$$;
revoke execute on function public.has_upload_room(text) from public, anon;
grant execute on function public.has_upload_room(text) to authenticated;

drop policy if exists "storage: upload songs" on storage.objects;
create policy "storage: upload songs" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'songs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.has_upload_room('songs')));

drop policy if exists "storage: upload images" on storage.objects;
create policy "storage: upload images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.has_upload_room('images')));

-- A song needs its file first, and song_path is unique, so the limit on files
-- also limits songs.
drop policy if exists "songs: insert own" on public.songs;
create policy "songs: insert own" on public.songs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and song_path like (select auth.uid())::text || '/%'
    and (image_path is null or image_path like (select auth.uid())::text || '/%')
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'songs' and o.name = songs.song_path));

-- Licence and source stay out of reach: they are what the credits page trusts.
revoke insert on public.songs from anon, authenticated;
grant insert (title, author, song_path, image_path, user_id, genre, duration_seconds)
  on public.songs to authenticated;
grant update (genre) on public.songs to authenticated;

-- ---------------------------------------------------------------------------
-- Deleting an account removes what belongs to it. Some tables still refused.
-- ---------------------------------------------------------------------------
do $$
declare
  c record;
begin
  for c in
    select conname, conrelid::regclass as tbl, pg_get_constraintdef(oid) as def
    from pg_constraint
    where contype = 'f'
      and confdeltype = 'a'
      and conrelid in ('public.users'::regclass, 'public.playlists'::regclass,
                       'public.customers'::regclass, 'public.subscriptions'::regclass,
                       'public.songs'::regclass, 'public.liked_songs'::regclass)
      and confrelid in ('auth.users'::regclass, 'public.users'::regclass)
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    execute format('alter table %s add constraint %I %s on delete cascade',
                   c.tbl, c.conname, c.def);
  end loop;
end $$;

commit;
