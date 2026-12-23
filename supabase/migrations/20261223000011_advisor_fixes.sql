-- Fixes for warnings from Supabase's own advisors. Safe to run at any time.

-- Creates the profile row when somebody signs up. It is a trigger and was
-- never meant to be callable through the API. Triggers do not need EXECUTE.
alter function public.handle_new_user() set search_path = '';
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Deleting a song or an account has to find these rows.
create index if not exists liked_songs_song_id_idx on public.liked_songs (song_id);
create index if not exists room_members_user_id_idx on public.room_members (user_id);
