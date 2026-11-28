create extension if not exists pgcrypto;

create type public.sport_type as enum ('padel', 'tennis');
create type public.match_status as enum ('proposed', 'confirmed', 'completed', 'cancelled');
create type public.match_participant_role as enum ('player', 'partner', 'opponent');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 80),
  bio text not null default '' check (char_length(bio) <= 500),
  approximate_zone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.player_sports (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id) on delete cascade,
  sport public.sport_type not null,
  level text,
  modality text,
  dominant_hand text,
  years_playing integer check (years_playing is null or years_playing between 0 and 80),
  availability jsonb not null default '{}'::jsonb,
  privacy jsonb not null default '{}'::jsonb,
  unique (player_id, sport)
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  caption text not null check (char_length(btrim(caption)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete restrict,
  sport public.sport_type not null,
  modality text not null,
  zone text not null,
  venue_name text,
  scheduled_at timestamptz not null,
  level text,
  status public.match_status not null default 'proposed',
  invitation_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.match_participants (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  role public.match_participant_role not null default 'player',
  attendance_status text not null default 'invited',
  primary key (match_id, player_id)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'Jugador')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.player_sports enable row level security;
alter table public.posts enable row level security;
alter table public.matches enable row level security;
alter table public.match_participants enable row level security;

create policy profiles_select_public
  on public.profiles for select to authenticated using (true);
create policy profiles_update_self
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy player_sports_select_public
  on public.player_sports for select to authenticated using (true);
create policy player_sports_manage_self
  on public.player_sports for all to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());

create policy posts_select_authenticated
  on public.posts for select to authenticated using (true);
create policy posts_insert_self
  on public.posts for insert to authenticated
  with check (author_id = auth.uid());
create policy posts_update_delete_self
  on public.posts for all to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());

create policy matches_select_authenticated
  on public.matches for select to authenticated using (true);
create policy matches_manage_creator
  on public.matches for all to authenticated
  using (creator_id = auth.uid()) with check (creator_id = auth.uid());

create policy match_participants_select_authenticated
  on public.match_participants for select to authenticated using (true);
create policy match_participants_manage_self
  on public.match_participants for all to authenticated
  using (player_id = auth.uid()) with check (player_id = auth.uid());
