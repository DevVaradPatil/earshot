-- Reset every access policy to a known set.
--
-- Migration 1 created correct policies but only dropped older ones that had
-- the same name. Postgres allows a row if ANY policy allows it, so whatever
-- was created by hand in the dashboard before then stayed in force. This
-- removes all of them first, then recreates only the intended set.
--
-- Works with the code deployed before and after it. Paste the whole file into
-- the Supabase SQL editor and run it once. It is a single transaction: if
-- anything fails, nothing changes. Safe to run again.

begin;

-- ---------------------------------------------------------------------------
-- 0. Keep a copy of the policies being removed, so this can be undone.
--    The `audit` schema is not exposed through the API.
-- ---------------------------------------------------------------------------
create schema if not exists audit;
create table if not exists audit.policies_before_reset as
  select * from pg_policies where schemaname in ('public', 'storage');

-- ---------------------------------------------------------------------------
-- 1. Drop everything
-- ---------------------------------------------------------------------------
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
    from pg_policies
    where (schemaname = 'public' and tablename in (
            'users', 'songs', 'liked_songs', 'playlists', 'playlist_songs',
            'play_events', 'artists', 'follows', 'messages', 'customers',
            'subscriptions', 'products', 'prices'))
       or (schemaname = 'storage' and tablename = 'objects')
  loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

alter table public.users          enable row level security;
alter table public.songs          enable row level security;
alter table public.liked_songs    enable row level security;
alter table public.playlists      enable row level security;
alter table public.playlist_songs enable row level security;
alter table public.play_events    enable row level security;
alter table public.artists        enable row level security;
alter table public.follows        enable row level security;
alter table public.messages       enable row level security;
alter table public.customers      enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.products       enable row level security;
alter table public.prices         enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Public catalog: anyone may read
-- ---------------------------------------------------------------------------
create policy "songs: public read"    on public.songs    for select using (true);
create policy "artists: public read"  on public.artists  for select using (true);
create policy "products: public read" on public.products for select using (true);
create policy "prices: public read"   on public.prices   for select using (true);

-- ---------------------------------------------------------------------------
-- 3. Private data: owner only
-- ---------------------------------------------------------------------------
create policy "users: read own" on public.users
  for select using ((select auth.uid()) = id);
create policy "users: update own" on public.users
  for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "liked_songs: read own" on public.liked_songs
  for select using ((select auth.uid()) = user_id);
create policy "liked_songs: insert own" on public.liked_songs
  for insert with check ((select auth.uid()) = user_id);
create policy "liked_songs: delete own" on public.liked_songs
  for delete using ((select auth.uid()) = user_id);

create policy "playlists: read own" on public.playlists
  for select using ((select auth.uid()) = user_id);
create policy "playlists: insert own" on public.playlists
  for insert with check ((select auth.uid()) = user_id);
create policy "playlists: update own" on public.playlists
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "playlists: delete own" on public.playlists
  for delete using ((select auth.uid()) = user_id);

-- One policy for all four commands: whoever owns the playlist owns its rows.
create policy "playlist_songs: owner" on public.playlist_songs
  for all
  using (exists (
    select 1 from public.playlists p
    where p.id = playlist_id and p.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.playlists p
    where p.id = playlist_id and p.user_id = (select auth.uid())));

create policy "play_events: read own" on public.play_events
  for select using ((select auth.uid()) = user_id);
create policy "play_events: insert own" on public.play_events
  for insert with check ((select auth.uid()) = user_id);
create policy "play_events: delete own" on public.play_events
  for delete using ((select auth.uid()) = user_id);

create policy "subscriptions: read own" on public.subscriptions
  for select using ((select auth.uid()) = user_id);

-- customers: no policy on purpose. Only the service role touches it.

-- ---------------------------------------------------------------------------
-- 4. Follows: private, with a public count
-- ---------------------------------------------------------------------------
create policy "follows: read own" on public.follows
  for select using ((select auth.uid()) = user_id);
create policy "follows: insert own" on public.follows
  for insert with check ((select auth.uid()) = user_id);
create policy "follows: delete own" on public.follows
  for delete using ((select auth.uid()) = user_id);

-- security definer so it can count rows the caller may not read. It returns a
-- number and nothing else.
create or replace function public.artist_follower_count(p_artist_id bigint)
returns bigint
language sql stable security definer set search_path = ''
as $$ select count(*) from public.follows where artist_id = p_artist_id $$;

-- ---------------------------------------------------------------------------
-- 5. Uploads: subscribers only, into their own folder
-- ---------------------------------------------------------------------------
-- Runs as the caller, so the "read own" policy above already scopes it.
create or replace function public.has_active_subscription()
returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions
    where user_id = (select auth.uid()) and status in ('trialing', 'active'))
$$;

create policy "songs: insert own" on public.songs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and (select public.has_active_subscription())
    and song_path like (select auth.uid())::text || '/%'
    and (image_path is null or image_path like (select auth.uid())::text || '/%'));
create policy "songs: update own" on public.songs
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "songs: delete own" on public.songs
  for delete using ((select auth.uid()) = user_id);

-- Owners may correct a title or artist name, not repoint the file.
revoke update on public.songs from anon, authenticated;
grant update (title, author) on public.songs to authenticated;

-- Public buckets serve downloads without a policy. These cover listing and
-- writing, both limited to the caller's own folder.
create policy "storage: read own folder" on storage.objects
  for select to authenticated using (
    bucket_id in ('songs', 'images')
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage: upload songs" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'songs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.has_active_subscription()));
create policy "storage: upload images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'images'
    and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "storage: delete own folder" on storage.objects
  for delete to authenticated using (
    bucket_id in ('songs', 'images')
    and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Same limits as libs/uploadValidation.ts, enforced where they cannot be skipped.
update storage.buckets
  set file_size_limit = 20971520, allowed_mime_types = array['audio/mpeg', 'audio/mp3']
  where id = 'songs';
update storage.buckets
  set file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
  where id = 'images';

-- ---------------------------------------------------------------------------
-- 6. Rooms
-- ---------------------------------------------------------------------------
-- Knowing a room's code is what lets you in. Joining records that, and the
-- policies below check the record rather than trusting the client.
create table if not exists public.room_members (
  room_code text not null check (room_code ~ '^[A-Z0-9]{6}$'),
  user_id   uuid not null references public.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id)
);
alter table public.room_members enable row level security;

drop policy if exists "room_members: read own" on public.room_members;
create policy "room_members: read own" on public.room_members
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "room_members: join" on public.room_members;
create policy "room_members: join" on public.room_members
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "room_members: leave" on public.room_members;
create policy "room_members: leave" on public.room_members
  for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.is_room_member(p_topic text)
returns boolean
language sql stable set search_path = ''
as $$
  select exists (
    select 1 from public.room_members
    where user_id = (select auth.uid()) and 'room:' || room_code = p_topic)
$$;

-- Private Realtime channels: only members may listen, play or be present.
drop policy if exists "rooms: members receive" on realtime.messages;
create policy "rooms: members receive" on realtime.messages
  for select to authenticated using (
    extension in ('broadcast', 'presence')
    and (select public.is_room_member((select realtime.topic()))));
drop policy if exists "rooms: members send" on realtime.messages;
create policy "rooms: members send" on realtime.messages
  for insert to authenticated with check (
    extension in ('broadcast', 'presence')
    and (select public.is_room_member((select realtime.topic()))));

-- Chat keeps its current rules here so the code already deployed still works.
-- Migration 10 tightens them once the new code is live.
create policy "messages: authenticated read" on public.messages
  for select to authenticated using (true);
create policy "messages: insert own" on public.messages
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "messages: delete own" on public.messages
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;

-- Shows the result. Every private table should list only "own" / "owner".
select tablename, policyname, cmd from pg_policies
where schemaname in ('public', 'storage') order by tablename, cmd;
