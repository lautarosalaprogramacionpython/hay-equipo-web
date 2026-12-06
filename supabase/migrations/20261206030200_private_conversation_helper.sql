create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id and cm.user_id = auth.uid()
  );
$$;
revoke execute on function private.is_conversation_member(uuid) from public, anon;
grant execute on function private.is_conversation_member(uuid) to authenticated;

drop policy conversations_read_members on public.direct_conversations;
create policy conversations_read_members on public.direct_conversations for select to authenticated using (
  private.is_conversation_member(id)
);

drop policy conversation_members_read_members on public.conversation_members;
create policy conversation_members_read_members on public.conversation_members for select to authenticated using (
  private.is_conversation_member(conversation_id)
);

drop policy messages_read_members on public.direct_messages;
create policy messages_read_members on public.direct_messages for select to authenticated using (
  private.is_conversation_member(conversation_id)
);

drop policy messages_insert_sender_member on public.direct_messages;
create policy messages_insert_sender_member on public.direct_messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and private.is_conversation_member(conversation_id)
);

drop policy messages_mark_read_member on public.direct_messages;
create policy messages_mark_read_member on public.direct_messages for update to authenticated using (
  private.is_conversation_member(conversation_id)
) with check (read_at is not null);

drop function public.is_conversation_member(uuid);
