-- Limits how fast one person can write, and deletes old room chat.
begin;

-- ---------------------------------------------------------------------------
-- Rate limits. The browser writes to these tables directly, so only the
-- database can enforce them.
-- Arguments: the time column, how many rows, and in which period.
-- ---------------------------------------------------------------------------
create or replace function public.limit_rate()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  recent integer;
begin
  -- Set here, or a made-up old date would get around the limit.
  new := jsonb_populate_record(new, jsonb_build_object(tg_argv[0], now()));

  execute format('select count(*) from %s where user_id = $1 and %I > now() - $2::interval',
                 tg_relid::regclass, tg_argv[0])
    into recent using new.user_id, tg_argv[2];

  if recent >= tg_argv[1]::integer then
    -- PostgREST turns this code into HTTP 429.
    raise exception using errcode = 'PT429',
      message = 'That was a lot at once. Please wait a moment and try again.';
  end if;
  return new;
end $$;
revoke execute on function public.limit_rate() from public, anon, authenticated;

create or replace trigger limit_rate before insert on public.messages
  for each row execute function public.limit_rate('created_at', '30', '1 minute');
create or replace trigger limit_rate before insert on public.room_members
  for each row execute function public.limit_rate('joined_at', '30', '1 hour');
create or replace trigger limit_rate before insert on public.play_events
  for each row execute function public.limit_rate('played_at', '120', '1 hour');
create or replace trigger limit_rate before insert on public.playlists
  for each row execute function public.limit_rate('created_at', '30', '1 day');

-- Deleting your messages would reset the count. The app never offered it, and
-- they now go away by themselves.
drop policy if exists "messages: delete own" on public.messages;

-- ---------------------------------------------------------------------------
-- Room chat is kept for a day.
-- ---------------------------------------------------------------------------
create or replace function public.purge_old_messages()
returns void
language sql set search_path = ''
as $$ delete from public.messages where created_at < now() - interval '1 day' $$;
revoke execute on function public.purge_old_messages() from public, anon, authenticated;

commit;

-- The database in the tests has no scheduler.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purge-old-messages', '0 * * * *',
                          'select public.purge_old_messages()');
  end if;
end $$;
