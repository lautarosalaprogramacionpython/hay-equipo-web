alter table public.posts
  add column media_kind text,
  add column media_duration_seconds integer;

update public.posts
set media_kind = 'image'
where media_path is not null;

alter table public.posts
  add constraint posts_media_kind_check check (
    (media_path is null and media_kind is null and media_duration_seconds is null)
    or (
      media_path is not null
      and media_kind is not null
      and media_kind in ('image', 'video')
      and (
        (media_kind = 'image' and media_duration_seconds is null)
        or (media_kind = 'video' and media_duration_seconds between 1 and 60)
      )
    )
  );

alter table public.stories
  add column media_kind text not null default 'image',
  add column media_duration_seconds integer;

alter table public.stories
  add constraint stories_media_kind_check check (
    media_kind in ('image', 'video')
    and (
      (media_kind = 'image' and media_duration_seconds is null)
      or (media_kind = 'video' and media_duration_seconds between 1 and 60)
    )
  );

alter table public.direct_messages
  alter column body drop not null,
  drop constraint direct_messages_body_check,
  add column media_path text,
  add column media_kind text,
  add column media_duration_seconds integer,
  add constraint direct_messages_body_or_media_check check (
    (body is not null and char_length(btrim(body)) between 1 and 4000)
    or media_path is not null
  ),
  add constraint direct_messages_media_kind_check check (
    (media_path is null and media_kind is null and media_duration_seconds is null)
    or (
      media_path is not null
      and media_kind is not null
      and media_kind in ('image', 'audio', 'video')
      and (
        (media_kind in ('image', 'audio') and media_duration_seconds is null)
        or (media_kind = 'video' and media_duration_seconds between 1 and 60)
      )
    )
  );

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  score text not null check (char_length(btrim(score)) between 3 and 80),
  team_a_players uuid[] not null,
  team_b_players uuid[] not null,
  winner_side smallint not null check (winner_side in (1, 2)),
  status text not null default 'pending' check (status in ('pending', 'verified', 'disputed')),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  check (cardinality(team_a_players) = cardinality(team_b_players))
);

create table public.match_result_confirmations (
  result_id uuid not null references public.match_results(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'disputed')),
  decided_at timestamptz,
  primary key (result_id, player_id)
);

create index match_results_status_idx on public.match_results(status, match_id);
create index match_result_confirmations_player_idx on public.match_result_confirmations(player_id, status);

alter table public.match_results enable row level security;
alter table public.match_result_confirmations enable row level security;

create policy match_results_read_authenticated
  on public.match_results for select to authenticated using (true);
create policy match_result_confirmations_read_authenticated
  on public.match_result_confirmations for select to authenticated using (true);

revoke insert, update, delete on public.match_results from anon, authenticated;
revoke insert, update, delete on public.match_result_confirmations from anon, authenticated;
grant select on public.match_results, public.match_result_confirmations to authenticated;

create or replace function public.submit_match_result(
  p_match_id uuid,
  p_score text,
  p_team_a_players uuid[],
  p_team_b_players uuid[],
  p_winner_side smallint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_match public.matches%rowtype;
  v_result_id uuid;
  v_player_count integer;
  v_team_size integer;
  v_all_players uuid[];
  v_sets text[];
  v_set text;
  v_games text[];
  v_team_a_sets integer := 0;
  v_team_b_sets integer := 0;
  v_games_a integer;
  v_games_b integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_NOT_FOUND';
  end if;
  if v_match.status = 'cancelled' or v_match.scheduled_at > now() then
    raise exception using errcode = '23514', message = 'MATCH_NOT_PLAYED';
  end if;
  if not exists (
    select 1 from public.match_participants
    where match_id = p_match_id
      and player_id = auth.uid()
      and attendance_status = 'confirmed'
  ) then
    raise exception using errcode = '42501', message = 'CONFIRMED_MATCH_PARTICIPANT_REQUIRED';
  end if;
  if p_score is null or btrim(p_score) !~ '^[0-7]-[0-7](,[[:space:]]*[0-7]-[0-7]){0,2}$' then
    raise exception using errcode = '22023', message = 'MATCH_SCORE_INVALID';
  end if;
  v_sets := regexp_split_to_array(replace(btrim(p_score), ' ', ''), ',');
  foreach v_set in array v_sets loop
    if v_team_a_sets = 2 or v_team_b_sets = 2 then
      raise exception using errcode = '22023', message = 'MATCH_SCORE_INVALID';
    end if;
    v_games := string_to_array(v_set, '-');
    v_games_a := v_games[1]::integer;
    v_games_b := v_games[2]::integer;
    if v_games_a = v_games_b
       or not (
         (greatest(v_games_a, v_games_b) = 6 and least(v_games_a, v_games_b) <= 4)
         or (greatest(v_games_a, v_games_b) = 7 and least(v_games_a, v_games_b) in (5, 6))
       ) then
      raise exception using errcode = '22023', message = 'MATCH_SCORE_INVALID';
    end if;
    if v_games_a > v_games_b then
      v_team_a_sets := v_team_a_sets + 1;
    else
      v_team_b_sets := v_team_b_sets + 1;
    end if;
  end loop;

  if p_winner_side is null
     or p_winner_side not in (1, 2)
     or (p_winner_side = 1 and v_team_a_sets <= v_team_b_sets)
     or (p_winner_side = 2 and v_team_b_sets <= v_team_a_sets)
     or p_team_a_players is null
     or p_team_b_players is null then
    raise exception using errcode = '22023', message = 'MATCH_RESULT_INVALID';
  end if;

  select count(*) into v_player_count
  from public.match_participants
  where match_id = p_match_id and attendance_status = 'confirmed';
  v_team_size := case when v_match.max_participants = 2 then 1 else 2 end;

  if v_player_count <> v_match.max_participants
     or cardinality(p_team_a_players) <> v_team_size
     or cardinality(p_team_b_players) <> v_team_size then
    raise exception using errcode = '23514', message = 'MATCH_PARTICIPANTS_INCOMPLETE';
  end if;

  v_all_players := p_team_a_players || p_team_b_players;
  if exists (
       select 1
       from unnest(v_all_players) as submitted(player_id)
       group by submitted.player_id
       having count(*) > 1
     )
     or exists (
       select 1
       from unnest(v_all_players) as submitted(player_id)
       where not exists (
         select 1 from public.match_participants mp
         where mp.match_id = p_match_id
           and mp.player_id = submitted.player_id
           and mp.attendance_status = 'confirmed'
       )
     ) then
    raise exception using errcode = '23514', message = 'MATCH_RESULT_PLAYERS_INVALID';
  end if;

  if exists (
    select 1 from public.match_participants mp
    where mp.match_id = p_match_id
      and mp.attendance_status = 'confirmed'
      and not (mp.player_id = any(v_all_players))
  ) then
    raise exception using errcode = '23514', message = 'MATCH_RESULT_PLAYERS_INCOMPLETE';
  end if;

  delete from public.match_results
  where match_id = p_match_id and status = 'disputed';

  insert into public.match_results (
    match_id, submitted_by, score, team_a_players, team_b_players, winner_side
  )
  values (
    p_match_id, auth.uid(), btrim(p_score), p_team_a_players, p_team_b_players, p_winner_side
  )
  returning id into v_result_id;

  insert into public.match_result_confirmations (result_id, player_id, status, decided_at)
  select v_result_id, mp.player_id,
         case when mp.player_id = auth.uid() then 'confirmed' else 'pending' end,
         case when mp.player_id = auth.uid() then now() else null end
  from public.match_participants mp
  where mp.match_id = p_match_id and mp.attendance_status = 'confirmed';

  return v_result_id;
end;
$$;

create or replace function public.respond_to_match_result(
  p_result_id uuid,
  p_confirm boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result public.match_results%rowtype;
  v_decision_count integer;
  v_confirmed_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '28000', message = 'AUTHENTICATION_REQUIRED';
  end if;
  if p_confirm is null then
    raise exception using errcode = '22023', message = 'MATCH_RESULT_DECISION_REQUIRED';
  end if;

  select * into v_result
  from public.match_results
  where id = p_result_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'MATCH_RESULT_NOT_FOUND';
  end if;
  if v_result.status <> 'pending' then
    raise exception using errcode = '23514', message = 'MATCH_RESULT_NOT_PENDING';
  end if;

  update public.match_result_confirmations
  set status = case when p_confirm then 'confirmed' else 'disputed' end,
      decided_at = now()
  where result_id = p_result_id
    and player_id = auth.uid()
    and status = 'pending';
  if not found then
    raise exception using errcode = '42501', message = 'MATCH_RESULT_CONFIRMATION_REQUIRED';
  end if;

  if not p_confirm then
    update public.match_results set status = 'disputed' where id = p_result_id;
    return 'disputed';
  end if;

  select count(*), count(*) filter (where status = 'confirmed')
  into v_decision_count, v_confirmed_count
  from public.match_result_confirmations
  where result_id = p_result_id;

  if v_decision_count = v_confirmed_count then
    update public.match_results
    set status = 'verified', verified_at = now()
    where id = p_result_id;
    update public.matches set status = 'completed', updated_at = now()
    where id = v_result.match_id;
    return 'verified';
  end if;

  return 'pending';
end;
$$;

revoke execute on function public.submit_match_result(uuid, text, uuid[], uuid[], smallint) from public, anon;
revoke execute on function public.respond_to_match_result(uuid, boolean) from public, anon;
grant execute on function public.submit_match_result(uuid, text, uuid[], uuid[], smallint) to authenticated;
grant execute on function public.respond_to_match_result(uuid, boolean) to authenticated;

create or replace view public.player_match_stats
with (security_invoker = true)
as
with player_outcomes as (
  select unnest(team_a_players) as player_id, match_id, winner_side = 1 as won
  from public.match_results
  where status = 'verified'
  union all
  select unnest(team_b_players) as player_id, match_id, winner_side = 2 as won
  from public.match_results
  where status = 'verified'
)
select m.sport,
       po.player_id,
       count(*)::integer as matches_played,
       count(*) filter (where po.won)::integer as wins,
       count(*) filter (where not po.won)::integer as losses
from player_outcomes po
join public.matches m on m.id = po.match_id
group by m.sport, po.player_id;

revoke all on public.player_match_stats from public, anon;
grant select on public.player_match_stats to authenticated;

create or replace function public.guard_social_media_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_folder text;
  v_kind text;
  v_mime text;
  v_size bigint;
  v_max_size bigint;
begin
  if tg_table_name = 'posts' then
    v_owner_id := new.author_id;
    v_folder := 'posts';
  else
    v_owner_id := new.user_id;
    v_folder := 'stories';
  end if;

  if new.media_path is null then
    if new.media_kind is not null or new.media_duration_seconds is not null then
      raise exception using errcode = '23514', message = 'MEDIA_METADATA_WITHOUT_FILE';
    end if;
    return new;
  end if;

  if (storage.foldername(new.media_path))[1] <> v_owner_id::text
     or (storage.foldername(new.media_path))[2] <> v_folder then
    raise exception using errcode = '42501', message = 'MEDIA_OWNER_MISMATCH';
  end if;

  select metadata ->> 'mimetype', nullif(metadata ->> 'size', '')::bigint
  into v_mime, v_size
  from storage.objects
  where bucket_id = 'community-media' and name = new.media_path;
  if not found then
    raise exception using errcode = '23503', message = 'MEDIA_OBJECT_NOT_FOUND';
  end if;

  v_kind := case when v_mime like 'image/%' then 'image'
                 when v_mime like 'video/%' then 'video'
                 else null end;
  if v_kind is null or new.media_kind is distinct from v_kind then
    raise exception using errcode = '23514', message = 'MEDIA_TYPE_MISMATCH';
  end if;

  v_max_size := case when v_kind = 'image' then 8388608 else 26214400 end;
  if v_size is null or v_size > v_max_size then
    raise exception using errcode = '23514', message = 'MEDIA_FILE_TOO_LARGE';
  end if;
  if v_kind = 'video' and (new.media_duration_seconds is null or new.media_duration_seconds not between 1 and 60) then
    raise exception using errcode = '23514', message = 'VIDEO_DURATION_INVALID';
  end if;
  return new;
end;
$$;

drop trigger posts_guard_media_owner on public.posts;
create trigger posts_guard_media_owner
before insert or update of media_path, media_kind, media_duration_seconds, author_id
on public.posts for each row execute function public.guard_social_media_owner();

drop trigger stories_guard_media_owner on public.stories;
create trigger stories_guard_media_owner
before insert or update of media_path, media_kind, media_duration_seconds, user_id
on public.stories for each row execute function public.guard_social_media_owner();

create or replace function public.guard_direct_message_media()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mime text;
  v_size bigint;
  v_max_size bigint;
  v_expected_kind text;
begin
  if new.media_path is null then
    if new.media_kind is not null or new.media_duration_seconds is not null then
      raise exception using errcode = '23514', message = 'MEDIA_METADATA_WITHOUT_FILE';
    end if;
    return new;
  end if;

  if (storage.foldername(new.media_path))[1] <> new.sender_id::text
     or (storage.foldername(new.media_path))[2] <> 'chats'
     or split_part(new.media_path, '/', 3) <> new.conversation_id::text
     or not private.is_conversation_member(new.conversation_id) then
    raise exception using errcode = '42501', message = 'CHAT_MEDIA_ACCESS_DENIED';
  end if;

  select metadata ->> 'mimetype', nullif(metadata ->> 'size', '')::bigint
  into v_mime, v_size
  from storage.objects
  where bucket_id = 'community-media' and name = new.media_path;
  if not found then
    raise exception using errcode = '23503', message = 'MEDIA_OBJECT_NOT_FOUND';
  end if;

  v_expected_kind := case when v_mime like 'image/%' then 'image'
                          when v_mime like 'video/%' then 'video'
                          when v_mime like 'audio/%' then 'audio'
                          else null end;
  if v_expected_kind is null or new.media_kind is distinct from v_expected_kind then
    raise exception using errcode = '23514', message = 'MEDIA_TYPE_MISMATCH';
  end if;

  v_max_size := case new.media_kind
    when 'image' then 8388608
    when 'audio' then 10485760
    when 'video' then 26214400
  end;
  if v_size is null or v_size > v_max_size then
    raise exception using errcode = '23514', message = 'MEDIA_FILE_TOO_LARGE';
  end if;
  if new.media_kind = 'video' and (new.media_duration_seconds is null or new.media_duration_seconds not between 1 and 60) then
    raise exception using errcode = '23514', message = 'VIDEO_DURATION_INVALID';
  end if;
  if new.media_kind <> 'video' and new.media_duration_seconds is not null then
    raise exception using errcode = '23514', message = 'MEDIA_DURATION_INVALID';
  end if;
  return new;
end;
$$;

revoke execute on function public.guard_direct_message_media() from public, anon, authenticated;
create trigger direct_messages_guard_media
before insert or update of media_path, media_kind, media_duration_seconds, sender_id, conversation_id
on public.direct_messages for each row execute function public.guard_direct_message_media();

update storage.buckets
set file_size_limit = 26214400,
    allowed_mime_types = array[
      'image/jpeg', 'image/png', 'image/webp',
      'video/mp4', 'video/webm', 'video/quicktime',
      'audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-wav'
    ]
where id = 'community-media';

drop policy if exists community_media_read_authenticated on storage.objects;
create policy community_media_read_authorized
on storage.objects for select to authenticated
using (
  bucket_id = 'community-media'
  and (
    (
      (storage.foldername(name))[2] = 'posts'
      and exists (select 1 from public.posts p where p.media_path = name)
    )
    or (
      (storage.foldername(name))[2] = 'stories'
      and exists (select 1 from public.stories s where s.media_path = name and s.expires_at > now())
    )
    or (
      (storage.foldername(name))[2] = 'chats'
      and exists (
        select 1 from public.direct_messages dm
        where dm.media_path = name
          and private.is_conversation_member(dm.conversation_id)
      )
    )
  )
);

drop policy if exists community_media_insert_own_folder on storage.objects;
create policy community_media_insert_own_folder
on storage.objects for insert to authenticated
with check (
  bucket_id = 'community-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and (
    (storage.foldername(name))[2] in ('posts', 'stories')
    or (
      (storage.foldername(name))[2] = 'chats'
      and private.is_conversation_member(split_part(name, '/', 3)::uuid)
    )
  )
);
