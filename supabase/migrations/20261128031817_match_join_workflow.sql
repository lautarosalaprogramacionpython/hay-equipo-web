alter table public.matches
  add column max_participants smallint not null default 4
  check (max_participants in (2, 4));

create or replace function public.add_match_creator_participant()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.match_participants (match_id, player_id, role, attendance_status)
  values (new.id, new.creator_id, 'player', 'confirmed')
  on conflict (match_id, player_id) do nothing;
  return new;
end;
$$;

revoke execute on function public.add_match_creator_participant() from public, anon, authenticated;

create trigger matches_add_creator_participant
  after insert on public.matches
  for each row execute function public.add_match_creator_participant();

create or replace function public.guard_match_participant_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.match_id is distinct from old.match_id
     or new.player_id is distinct from old.player_id
     or new.role is distinct from old.role then
    raise exception using
      errcode = '23514',
      message = 'MATCH_PARTICIPANT_IDENTITY_IMMUTABLE';
  end if;

  if old.attendance_status <> 'requested'
     or new.attendance_status not in ('confirmed', 'declined') then
    raise exception using
      errcode = '23514',
      message = 'MATCH_PARTICIPANT_STATUS_INVALID';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_match_participant_update() from public, anon, authenticated;

create trigger match_participants_guard_update
  before update on public.match_participants
  for each row execute function public.guard_match_participant_update();

create policy profiles_insert_self
  on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));

drop policy if exists matches_manage_creator on public.matches;

create policy matches_insert_creator_with_sport
  on public.matches for insert to authenticated
  with check (
    creator_id = (select auth.uid())
    and exists (
      select 1
      from public.player_sports ps
      where ps.player_id = (select auth.uid())
        and ps.sport = matches.sport
    )
  );

create policy matches_update_creator
  on public.matches for update to authenticated
  using (creator_id = (select auth.uid()))
  with check (creator_id = (select auth.uid()));

drop policy if exists match_participants_manage_self on public.match_participants;

create policy match_participants_request_self
  on public.match_participants for insert to authenticated
  with check (
    player_id = (select auth.uid())
    and role = 'player'
    and attendance_status = 'requested'
    and exists (
      select 1
      from public.matches m
      where m.id = match_participants.match_id
        and m.creator_id <> (select auth.uid())
        and m.status = 'proposed'
    )
  );

create policy match_participants_update_by_creator
  on public.match_participants for update to authenticated
  using (
    player_id <> (select auth.uid())
    and exists (
      select 1
      from public.matches m
      where m.id = match_participants.match_id
        and m.creator_id = (select auth.uid())
    )
  )
  with check (
    attendance_status in ('confirmed', 'declined')
    and player_id <> (select auth.uid())
    and exists (
      select 1
      from public.matches m
      where m.id = match_participants.match_id
        and m.creator_id = (select auth.uid())
    )
  );

revoke insert, update on public.match_participants from anon, authenticated;

create or replace function public.request_match_join(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_user_id uuid := auth.uid();
  v_confirmed_count integer;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.creator_id = v_user_id then
    raise exception using errcode = '23514', message = 'MATCH_CREATOR_CANNOT_REQUEST';
  end if;
  if v_match.status <> 'proposed' then
    raise exception using errcode = '23514', message = 'MATCH_NOT_OPEN';
  end if;

  if exists (
    select 1 from public.match_participants
    where match_id = p_match_id and player_id = v_user_id
  ) then
    raise exception using errcode = '23505', message = 'MATCH_REQUEST_ALREADY_EXISTS';
  end if;

  select count(*) into v_confirmed_count
  from public.match_participants
  where match_id = p_match_id and attendance_status = 'confirmed';
  if v_confirmed_count >= v_match.max_participants then
    raise exception using errcode = '23514', message = 'MATCH_IS_FULL';
  end if;

  insert into public.match_participants (match_id, player_id, role, attendance_status)
  values (p_match_id, v_user_id, 'player', 'requested');
end;
$$;

create or replace function public.respond_to_match_join(
  p_match_id uuid,
  p_player_id uuid,
  p_accept boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_confirmed_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id and creator_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'MATCH_CREATOR_REQUIRED';
  end if;

  if p_accept then
    select count(*) into v_confirmed_count
    from public.match_participants
    where match_id = p_match_id and attendance_status = 'confirmed';
    if v_confirmed_count >= v_match.max_participants then
      raise exception using errcode = '23514', message = 'MATCH_IS_FULL';
    end if;
  end if;

  update public.match_participants
  set attendance_status = case when p_accept then 'confirmed' else 'declined' end
  where match_id = p_match_id
    and player_id = p_player_id
    and attendance_status = 'requested';

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_REQUEST_NOT_FOUND';
  end if;
end;
$$;

revoke execute on function public.request_match_join(uuid) from public, anon;
revoke execute on function public.respond_to_match_join(uuid, uuid, boolean) from public, anon;
grant execute on function public.request_match_join(uuid) to authenticated;
grant execute on function public.respond_to_match_join(uuid, uuid, boolean) to authenticated;
