-- Room chat: members only, and no email addresses.
--
-- Run AFTER the code that writes room_members is live. The version before it
-- does not record membership and still sends `email`, so its chat would stop
-- working.

begin;

drop policy if exists "messages: authenticated read" on public.messages;
drop policy if exists "messages: members read" on public.messages;
create policy "messages: members read" on public.messages
  for select to authenticated using (public.is_room_member('room:' || room_code));

drop policy if exists "messages: insert own" on public.messages;
create policy "messages: insert own" on public.messages
  for insert to authenticated with check (
    (select auth.uid()) = user_id and public.is_room_member('room:' || room_code));

-- Never displayed anywhere; it only exposed senders' addresses to the room.
alter table public.messages drop column if exists email;

commit;
