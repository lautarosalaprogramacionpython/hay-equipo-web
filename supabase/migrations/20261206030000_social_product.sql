create table public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 80),
  description text not null default '' check (char_length(description) <= 500),
  sport public.sport_type not null,
  zone text not null check (char_length(btrim(zone)) between 2 and 100),
  is_recruiting boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('captain', 'member')),
  status text not null default 'requested' check (status in ('requested', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  primary key (team_id, player_id)
);

create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 4 and 100),
  sport public.sport_type not null,
  zone text not null check (char_length(btrim(zone)) between 2 and 100),
  starts_at timestamptz not null,
  team_limit smallint not null default 8 check (team_limit between 2 and 64),
  status text not null default 'open' check (status in ('open', 'finished', 'cancelled')),
  created_at timestamptz not null default now()
);

create table public.tournament_entries (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'requested' check (status in ('requested', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  primary key (tournament_id, team_id)
);

alter table public.posts add column media_path text;

create table public.post_reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction text not null default 'like' check (reaction in ('like')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 280),
  media_path text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  check (expires_at > created_at and expires_at <= created_at + interval '24 hours')
);

create table public.direct_conversations (
  id uuid primary key default gen_random_uuid(),
  participant_low uuid not null references public.profiles(id) on delete cascade,
  participant_high uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (participant_low < participant_high),
  unique (participant_low, participant_high)
);

create table public.conversation_members (
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null check (kind in ('reaction', 'comment', 'team_request', 'tournament_request', 'message')),
  entity_id uuid not null,
  body text not null check (char_length(body) between 1 and 240),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index team_members_player_idx on public.team_members(player_id);
create index tournament_entries_team_idx on public.tournament_entries(team_id);
create index post_comments_post_created_idx on public.post_comments(post_id, created_at);
create index stories_expiry_idx on public.stories(expires_at);
create index conversation_members_user_idx on public.conversation_members(user_id, conversation_id);
create index direct_messages_conversation_created_idx on public.direct_messages(conversation_id, created_at);
create index notifications_user_created_idx on public.notifications(user_id, created_at desc);

create or replace function public.add_team_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.team_members(team_id, player_id, role, status)
  values (new.id, new.owner_id, 'captain', 'accepted');
  return new;
end;
$$;
revoke execute on function public.add_team_owner_membership() from public, anon, authenticated;
create trigger teams_add_owner_membership after insert on public.teams
for each row execute function public.add_team_owner_membership();

create or replace function public.guard_social_membership_updates()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'team_members' then
    if new.team_id is distinct from old.team_id
       or new.player_id is distinct from old.player_id
       or new.role is distinct from old.role
       or old.status <> 'requested'
       or new.status not in ('accepted', 'declined') then
      raise exception using errcode = '23514', message = 'TEAM_MEMBERSHIP_UPDATE_INVALID';
    end if;
  elsif new.tournament_id is distinct from old.tournament_id
     or new.team_id is distinct from old.team_id
     or new.requested_by is distinct from old.requested_by
     or old.status <> 'requested'
     or new.status not in ('accepted', 'declined') then
    raise exception using errcode = '23514', message = 'TOURNAMENT_ENTRY_UPDATE_INVALID';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_social_membership_updates() from public, anon, authenticated;
create trigger team_members_guard_update before update on public.team_members
for each row execute function public.guard_social_membership_updates();
create trigger tournament_entries_guard_update before update on public.tournament_entries
for each row execute function public.guard_social_membership_updates();

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tournaments enable row level security;
alter table public.tournament_entries enable row level security;
alter table public.post_reactions enable row level security;
alter table public.post_comments enable row level security;
alter table public.stories enable row level security;
alter table public.direct_conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.direct_messages enable row level security;
alter table public.notifications enable row level security;

create policy teams_read_authenticated on public.teams for select to authenticated using (true);
create policy teams_insert_owner on public.teams for insert to authenticated with check (owner_id = (select auth.uid()));
create policy teams_update_owner on public.teams for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy teams_delete_owner on public.teams for delete to authenticated using (owner_id = (select auth.uid()));

create policy team_members_read_authenticated on public.team_members for select to authenticated using (true);
create policy team_members_request_self on public.team_members for insert to authenticated with check (
  player_id = (select auth.uid()) and role = 'member' and status = 'requested'
  and exists (select 1 from public.teams t where t.id = team_id and t.owner_id <> (select auth.uid()))
);
create policy team_members_decide_owner on public.team_members for update to authenticated using (
  exists (select 1 from public.teams t where t.id = team_id and t.owner_id = (select auth.uid()))
) with check (role = 'member' and status in ('accepted', 'declined'));
create policy team_members_cancel_self on public.team_members for delete to authenticated using (
  player_id = (select auth.uid()) and role = 'member' and status in ('requested', 'declined')
);

create policy tournaments_read_authenticated on public.tournaments for select to authenticated using (true);
create policy tournaments_insert_organizer on public.tournaments for insert to authenticated with check (organizer_id = (select auth.uid()));
create policy tournaments_update_organizer on public.tournaments for update to authenticated using (organizer_id = (select auth.uid())) with check (organizer_id = (select auth.uid()));
create policy tournaments_delete_organizer on public.tournaments for delete to authenticated using (organizer_id = (select auth.uid()));

create policy tournament_entries_read_authenticated on public.tournament_entries for select to authenticated using (true);
create policy tournament_entries_decide_organizer on public.tournament_entries for update to authenticated using (
  exists (select 1 from public.tournaments t where t.id = public.tournament_entries.tournament_id and t.organizer_id = (select auth.uid()))
) with check (status in ('accepted', 'declined'));
create policy tournament_entries_cancel_captain on public.tournament_entries for delete to authenticated using (
  requested_by = (select auth.uid()) and status in ('requested', 'declined')
);

create policy reactions_read_authenticated on public.post_reactions for select to authenticated using (true);
create policy reactions_insert_self on public.post_reactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy reactions_delete_self on public.post_reactions for delete to authenticated using (user_id = (select auth.uid()));

create policy comments_read_authenticated on public.post_comments for select to authenticated using (true);
create policy comments_insert_self on public.post_comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy comments_delete_self on public.post_comments for delete to authenticated using (user_id = (select auth.uid()));

create policy stories_read_live_authenticated on public.stories for select to authenticated using (expires_at > now());
create policy stories_insert_self on public.stories for insert to authenticated with check (user_id = (select auth.uid()));
create policy stories_delete_self on public.stories for delete to authenticated using (user_id = (select auth.uid()));

create policy conversations_read_members on public.direct_conversations for select to authenticated using (
  exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = (select auth.uid()))
);
create policy conversation_members_read_members on public.conversation_members for select to authenticated using (
  exists (select 1 from public.conversation_members own where own.conversation_id = public.conversation_members.conversation_id and own.user_id = (select auth.uid()))
);
create policy messages_read_members on public.direct_messages for select to authenticated using (
  exists (select 1 from public.conversation_members cm where cm.conversation_id = conversation_id and cm.user_id = (select auth.uid()))
);
create policy messages_insert_sender_member on public.direct_messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and exists (select 1 from public.conversation_members cm where cm.conversation_id = public.direct_messages.conversation_id and cm.user_id = (select auth.uid()))
);
create policy messages_mark_read_member on public.direct_messages for update to authenticated using (
  exists (select 1 from public.conversation_members cm where cm.conversation_id = public.direct_messages.conversation_id and cm.user_id = (select auth.uid()))
) with check (read_at is not null);
revoke update on public.direct_messages from anon, authenticated;
grant update (read_at) on public.direct_messages to authenticated;

create policy notifications_read_self on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_self on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke update on public.notifications from anon, authenticated;
grant update (read_at) on public.notifications to authenticated;

create or replace function public.request_tournament_entry(p_tournament_id uuid, p_team_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_tournament public.tournaments%rowtype;
  v_accepted_count integer;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;

  select * into v_tournament
  from public.tournaments
  where id = p_tournament_id
  for update;
  if not found or v_tournament.status <> 'open' then
    raise exception using errcode = 'P0002', message = 'TOURNAMENT_NOT_OPEN';
  end if;
  if not exists (
    select 1 from public.teams t
    join public.team_members tm on tm.team_id = t.id
    where t.id = p_team_id and t.sport = v_tournament.sport
      and tm.player_id = v_user_id and tm.role = 'captain' and tm.status = 'accepted'
  ) then
    raise exception using errcode = '42501', message = 'TEAM_CAPTAIN_REQUIRED';
  end if;
  if exists (select 1 from public.tournament_entries where tournament_id = p_tournament_id and team_id = p_team_id) then
    raise exception using errcode = '23505', message = 'TEAM_ALREADY_ENTERED';
  end if;

  select count(*) into v_accepted_count
  from public.tournament_entries
  where tournament_id = p_tournament_id and status = 'accepted';
  if v_accepted_count >= v_tournament.team_limit then
    raise exception using errcode = '23514', message = 'TOURNAMENT_IS_FULL';
  end if;

  insert into public.tournament_entries(tournament_id, team_id, requested_by, status)
  values (p_tournament_id, p_team_id, v_user_id, 'requested');
end;
$$;
revoke execute on function public.request_tournament_entry(uuid, uuid) from public, anon;
grant execute on function public.request_tournament_entry(uuid, uuid) to authenticated;

create or replace function public.respond_to_tournament_entry(p_tournament_id uuid, p_team_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tournament public.tournaments%rowtype;
  v_accepted_count integer;
begin
  select * into v_tournament
  from public.tournaments
  where id = p_tournament_id and organizer_id = auth.uid()
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'TOURNAMENT_ORGANIZER_REQUIRED';
  end if;
  if p_accept then
    select count(*) into v_accepted_count
    from public.tournament_entries
    where tournament_id = p_tournament_id and status = 'accepted';
    if v_accepted_count >= v_tournament.team_limit then
      raise exception using errcode = '23514', message = 'TOURNAMENT_IS_FULL';
    end if;
  end if;
  update public.tournament_entries
  set status = case when p_accept then 'accepted' else 'declined' end
  where tournament_id = p_tournament_id and team_id = p_team_id and status = 'requested';
  if not found then
    raise exception using errcode = 'P0002', message = 'TOURNAMENT_REQUEST_NOT_FOUND';
  end if;
end;
$$;
revoke execute on function public.respond_to_tournament_entry(uuid, uuid, boolean) from public, anon;
grant execute on function public.respond_to_tournament_entry(uuid, uuid, boolean) to authenticated;

create or replace function public.get_or_create_direct_conversation(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_low uuid;
  v_high uuid;
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;
  if p_other_user_id is null or p_other_user_id = v_user_id then
    raise exception using errcode = '22023', message = 'INVALID_CONVERSATION_PARTICIPANT';
  end if;

  v_low := least(v_user_id, p_other_user_id);
  v_high := greatest(v_user_id, p_other_user_id);
  insert into public.direct_conversations (participant_low, participant_high)
  values (v_low, v_high)
  on conflict (participant_low, participant_high) do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select id into v_conversation_id
    from public.direct_conversations
    where participant_low = v_low and participant_high = v_high;
  end if;

  insert into public.conversation_members (conversation_id, user_id)
  values (v_conversation_id, v_user_id), (v_conversation_id, p_other_user_id)
  on conflict do nothing;
  return v_conversation_id;
end;
$$;
revoke execute on function public.get_or_create_direct_conversation(uuid) from public, anon;
grant execute on function public.get_or_create_direct_conversation(uuid) to authenticated;

create or replace function public.notify_social_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid;
  v_recipient uuid;
  v_entity uuid;
  v_kind text;
  v_body text;
begin
  if tg_table_name = 'post_reactions' then
    v_actor := new.user_id;
    v_entity := new.post_id;
    v_kind := 'reaction';
    v_body := 'A alguien le gustó tu publicación.';
    select author_id into v_recipient from public.posts where id = new.post_id;
    if v_recipient is not null and v_recipient <> v_actor then
      insert into public.notifications(user_id, actor_id, kind, entity_id, body)
      values (v_recipient, v_actor, v_kind, v_entity, v_body);
    end if;
  elsif tg_table_name = 'post_comments' then
    v_actor := new.user_id;
    v_entity := new.post_id;
    v_kind := 'comment';
    v_body := 'Alguien comentó tu publicación.';
    select author_id into v_recipient from public.posts where id = new.post_id;
    if v_recipient is not null and v_recipient <> v_actor then
      insert into public.notifications(user_id, actor_id, kind, entity_id, body)
      values (v_recipient, v_actor, v_kind, v_entity, v_body);
    end if;
  elsif tg_table_name = 'team_members' and new.status = 'requested' then
    v_actor := new.player_id;
    v_entity := new.team_id;
    v_kind := 'team_request';
    v_body := 'Un jugador quiere sumarse a tu equipo.';
    select owner_id into v_recipient from public.teams where id = new.team_id;
    if v_recipient is not null and v_recipient <> v_actor then
      insert into public.notifications(user_id, actor_id, kind, entity_id, body)
      values (v_recipient, v_actor, v_kind, v_entity, v_body);
    end if;
  elsif tg_table_name = 'tournament_entries' and new.status = 'requested' then
    v_actor := new.requested_by;
    v_entity := new.tournament_id;
    v_kind := 'tournament_request';
    v_body := 'Un equipo solicitó participar de tu torneo.';
    select organizer_id into v_recipient from public.tournaments where id = new.tournament_id;
    if v_recipient is not null and v_recipient <> v_actor then
      insert into public.notifications(user_id, actor_id, kind, entity_id, body)
      values (v_recipient, v_actor, v_kind, v_entity, v_body);
    end if;
  elsif tg_table_name = 'direct_messages' then
    for v_recipient in
      select user_id from public.conversation_members
      where conversation_id = new.conversation_id and user_id <> new.sender_id
    loop
      insert into public.notifications(user_id, actor_id, kind, entity_id, body)
      values (v_recipient, new.sender_id, 'message', new.conversation_id, 'Recibiste un mensaje nuevo.');
    end loop;
  end if;
  return new;
end;
$$;
revoke execute on function public.notify_social_activity() from public, anon, authenticated;

create trigger post_reactions_notify after insert on public.post_reactions
for each row execute function public.notify_social_activity();
create trigger post_comments_notify after insert on public.post_comments
for each row execute function public.notify_social_activity();
create trigger team_members_notify after insert on public.team_members
for each row execute function public.notify_social_activity();
create trigger tournament_entries_notify after insert on public.tournament_entries
for each row execute function public.notify_social_activity();
create trigger direct_messages_notify after insert on public.direct_messages
for each row execute function public.notify_social_activity();

create or replace function public.touch_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.direct_conversations set updated_at = new.created_at where id = new.conversation_id;
  return new;
end;
$$;
revoke execute on function public.touch_conversation_updated_at() from public, anon, authenticated;
create trigger direct_messages_touch_conversation
after insert on public.direct_messages
for each row execute function public.touch_conversation_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-media', 'community-media', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy community_media_read_authenticated on storage.objects for select to authenticated
using (bucket_id = 'community-media');
create policy community_media_insert_own_folder on storage.objects for insert to authenticated
with check (bucket_id = 'community-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy community_media_update_own_folder on storage.objects for update to authenticated
using (bucket_id = 'community-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'community-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy community_media_delete_own_folder on storage.objects for delete to authenticated
using (bucket_id = 'community-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
