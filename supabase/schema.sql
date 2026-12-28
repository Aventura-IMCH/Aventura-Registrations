-- Aventura 27 — Supabase Schema & Row Level Security
-- Run this entire file in your Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Events catalog table
create table if not exists public.events (
  id text primary key,
  name text not null,
  category text not null,
  participation_type text not null check (participation_type in ('Solo', 'Duo', 'Team')),
  team_size_label text not null,
  team_min integer not null default 1,
  team_max integer not null default 1,
  slots_per_house_label text not null,
  slots_per_house integer, -- null means no limitation
  summary text,
  rules jsonb not null default '[]'::jsonb,
  is_open boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Participants table
create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  reg_code text unique not null,
  full_name text not null,
  roll_number text unique not null,
  house text check (house in ('astra', 'eclipse', 'phantom', 'orion')),
  batch_year text not null,
  gender text,
  phone text not null,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Registrations (many-to-many between participants and events)
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants(id) on delete cascade,
  event_id text not null references public.events(id) on delete cascade,
  team_name text,
  teammates text, -- newline or comma separated list of teammate names/roll numbers
  notes text,
  created_at timestamptz not null default now(),
  unique (participant_id, event_id)
);

-- Helpful indexes
create index if not exists idx_participants_roll on public.participants (upper(roll_number));
create index if not exists idx_participants_house on public.participants (house);
create index if not exists idx_registrations_event on public.registrations (event_id);
create index if not exists idx_registrations_participant on public.registrations (participant_id);

-- Updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_participants_updated_at on public.participants;
create trigger trg_participants_updated_at
  before update on public.participants
  for each row execute function public.touch_updated_at();

-- 5. Enable Row Level Security (RLS) and table-level grants
alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.registrations enable row level security;

-- Explicit grants required on newer Supabase projects (RLS below still enforces access)
grant usage on schema public to anon, authenticated;
grant select on public.events to anon;
grant select, insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.participants to authenticated;
grant select, insert, update, delete on public.registrations to authenticated;

-- Events: everyone can read; only authenticated admins can update/insert/delete
drop policy if exists "Events are publicly readable" on public.events;
create policy "Events are publicly readable"
  on public.events for select
  using (true);

drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events"
  on public.events for all
  to authenticated
  using (true)
  with check (true);

-- Participants: admins have full read/write; public submission goes via RPC functions below
drop policy if exists "Admins read and manage participants" on public.participants;
create policy "Admins read and manage participants"
  on public.participants for all
  to authenticated
  using (true)
  with check (true);

-- Registrations: admins have full read/write; public changes go via RPC functions below
drop policy if exists "Admins read and manage registrations" on public.registrations;
create policy "Admins read and manage registrations"
  on public.registrations for all
  to authenticated
  using (true)
  with check (true);

-- 6. Public RPC: Register a participant + selected events atomically
drop function if exists public.register_participant(text, text, text, text, text, text, jsonb);
drop function if exists public.register_participant(text, text, text, text, text, text, text, jsonb);
create or replace function public.register_participant(
  p_full_name text,
  p_roll_number text,
  p_house text,
  p_batch_year text,
  p_gender text,
  p_phone text,
  p_email text,
  p_events jsonb -- array of { event_id, team_name, teammates, notes }
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_roll text := upper(trim(p_roll_number));
  v_existing public.participants%rowtype;
  v_participant public.participants%rowtype;
  v_reg_code text;
  v_item jsonb;
  v_ev_id text;
  v_is_open boolean;
begin
  if v_roll = '' or trim(p_full_name) = '' or trim(p_phone) = '' then
    raise exception 'Name, roll number, and phone number are required.';
  end if;

  if p_house not in ('astra', 'eclipse', 'phantom', 'orion') then
    raise exception 'Invalid house selected.';
  end if;

  select * into v_existing from public.participants where upper(roll_number) = v_roll;
  if found then
    raise exception 'DUPLICATE_ROLL: Roll number % is already registered. Use Manage Entry to add or withdraw events.', v_roll;
  end if;

  v_reg_code := 'AV27-' || upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 6));

  insert into public.participants (reg_code, full_name, roll_number, house, batch_year, gender, phone, email)
  values (v_reg_code, trim(p_full_name), v_roll, p_house, trim(p_batch_year), nullif(trim(coalesce(p_gender, '')), ''), trim(p_phone), trim(p_email))
  returning * into v_participant;

  for v_item in select * from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) loop
    v_ev_id := v_item->>'event_id';
    select is_open into v_is_open from public.events where id = v_ev_id;
    if v_is_open is false then
      raise exception 'EVENT_CLOSED: Registration is closed for event %.', v_ev_id;
    end if;

    insert into public.registrations (participant_id, event_id, team_name, teammates, notes)
    values (
      v_participant.id,
      v_ev_id,
      nullif(trim(coalesce(v_item->>'team_name', '')), ''),
      nullif(trim(coalesce(v_item->>'teammates', '')), ''),
      nullif(trim(coalesce(v_item->>'notes', '')), '')
    )
    on conflict (participant_id, event_id) do update set
      team_name = excluded.team_name,
      teammates = excluded.teammates,
      notes = excluded.notes;
  end loop;

  return jsonb_build_object(
    'participant', to_jsonb(v_participant),
    'events', coalesce((
      select jsonb_agg(to_jsonb(r))
      from public.registrations r
      where r.participant_id = v_participant.id
    ), '[]'::jsonb)
  );
end;
$$;

grant execute on function public.register_participant(text, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- 7. Public RPC: Look up a participant's own registration (Roll Number + last 4 digits of phone)
create or replace function public.lookup_registration(
  p_roll_number text,
  p_phone_last4 text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_roll text := upper(trim(p_roll_number));
  v_last4 text := right(regexp_replace(coalesce(p_phone_last4, ''), '\D', '', 'g'), 4);
  v_participant public.participants%rowtype;
begin
  select * into v_participant
  from public.participants
  where upper(roll_number) = v_roll
    and right(regexp_replace(phone, '\D', '', 'g'), 4) = v_last4;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'participant', to_jsonb(v_participant),
    'events', coalesce((
      select jsonb_agg(to_jsonb(r))
      from public.registrations r
      where r.participant_id = v_participant.id
    ), '[]'::jsonb)
  );
end;
$$;

grant execute on function public.lookup_registration(text, text) to anon, authenticated;

-- 8. Public RPC: Update a participant's events (add or withdraw)
create or replace function public.sync_participant_events(
  p_roll_number text,
  p_phone_last4 text,
  p_events jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_roll text := upper(trim(p_roll_number));
  v_last4 text := right(regexp_replace(coalesce(p_phone_last4, ''), '\D', '', 'g'), 4);
  v_participant public.participants%rowtype;
  v_item jsonb;
  v_keep_ids text[] := array[]::text[];
  v_ev_id text;
  v_is_open boolean;
begin
  select * into v_participant
  from public.participants
  where upper(roll_number) = v_roll
    and right(regexp_replace(phone, '\D', '', 'g'), 4) = v_last4;

  if not found then
    raise exception 'NOT_FOUND: Could not verify roll number and last 4 phone digits.';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) loop
    v_ev_id := v_item->>'event_id';
    v_keep_ids := array_append(v_keep_ids, v_ev_id);

    -- Check open status only for newly added events
    if not exists (
      select 1 from public.registrations
      where participant_id = v_participant.id and event_id = v_ev_id
    ) then
      select is_open into v_is_open from public.events where id = v_ev_id;
      if v_is_open is false then
        raise exception 'EVENT_CLOSED: Registration is closed for event %.', v_ev_id;
      end if;
    end if;

    insert into public.registrations (participant_id, event_id, team_name, teammates, notes)
    values (
      v_participant.id,
      v_ev_id,
      nullif(trim(coalesce(v_item->>'team_name', '')), ''),
      nullif(trim(coalesce(v_item->>'teammates', '')), ''),
      nullif(trim(coalesce(v_item->>'notes', '')), '')
    )
    on conflict (participant_id, event_id) do update set
      team_name = excluded.team_name,
      teammates = excluded.teammates,
      notes = excluded.notes;
  end loop;

  -- Remove withdrawn events
  delete from public.registrations
  where participant_id = v_participant.id
    and not (event_id = any(v_keep_ids));

  return jsonb_build_object(
    'participant', to_jsonb(v_participant),
    'events', coalesce((
      select jsonb_agg(to_jsonb(r))
      from public.registrations r
      where r.participant_id = v_participant.id
    ), '[]'::jsonb)
  );
end;
$$;

grant execute on function public.sync_participant_events(text, text, jsonb) to anon, authenticated;

-- 9. Seed Events Catalog
insert into public.events (id, name, category, participation_type, team_size_label, team_min, team_max, slots_per_house_label, slots_per_house, summary, sort_order) values
  ('movie-spoof', 'Movie Spoof', 'Cultural & Stage', 'Team', '4–8 members', 4, 8, '3 slots / house', 3, 'Parody and stage reinterpretation of iconic cinema scenes.', 1),
  ('fashion-parade', 'Fashion Parade', 'Cultural & Stage', 'Team', '7 pairs (14)', 14, 14, '1 slot / house', 1, 'Themed runway showcase representing each house.', 2),
  ('duo-dance', 'Duo Dance', 'Cultural & Stage', 'Duo', '2 members', 2, 2, '5 slots / house', 5, 'Synchronized two-performer dance routine.', 3),
  ('battle-of-bands', 'Battle of Bands', 'Cultural & Stage', 'Team', '5–10 members', 5, 10, '1 slot / house', 1, 'Live house band face-off.', 4),
  ('adaptunes', 'Adaptunes', 'Cultural & Stage', 'Solo', 'Solo', 1, 1, '3 slots / house', 3, 'Spontaneous freestyle dance adapting to live track switches.', 5),
  ('replica', 'Replica', 'Cultural & Stage', 'Team', '2–8 members', 2, 8, '3 slots / house', 3, 'Recreate famous sequences, songs, or performances.', 6),
  ('duet-singing', 'Duet Singing', 'Cultural & Stage', 'Duo', '2 members', 2, 2, '3 slots / house', 3, 'Vocal duet performance.', 7),
  ('group-dance', 'Group Dance', 'Cultural & Stage', 'Team', '10–15 members', 10, 15, '3 slots / house', 3, 'Large ensemble choreography.', 8),
  ('face-painting', 'Face Painting', 'Creative & Fine Arts', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Expressive masquerade and thematic face art.', 9),
  ('mehandi', 'Mehandi', 'Creative & Fine Arts', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Traditional and contemporary henna artistry.', 10),
  ('anatomy-artistry', 'Anatomy Artistry', 'Creative & Fine Arts', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Creative anatomical illustration and visual craft.', 11),
  ('devils-advocate', 'Devil''s Advocate', 'Literary & Quiz', 'Solo', 'Solo', 1, 1, '3 slots / house', 3, 'Sharp debate defending the contrarian stance.', 12),
  ('ipl-auctions', 'IPL Auctions', 'Literary & Quiz', 'Team', '3 members / team', 3, 3, '3 teams / house', 3, 'Strategic mock cricket auction.', 13),
  ('lyricoholic', 'Lyricoholic', 'Literary & Quiz', 'Team', '3 members', 3, 3, '3 slots / house', 3, 'Music and lyric recognition showdown.', 14),
  ('treasure-hunt', 'Treasure Hunt', 'Literary & Quiz', 'Team', '10 members / team', 10, 10, '2 teams / house', 2, 'Campus-wide clue trail and deduction race.', 15),
  ('medical-quiz', 'Medical Quiz', 'Literary & Quiz', 'Team', '3 members', 3, 3, '3 slots / house', 3, 'Inter-house clinical and pre-clinical quiz.', 16),
  ('cricket', 'Cricket', 'Sports — Major', 'Team', '15 players (11 + 4 sub)', 15, 15, 'House team', null, 'League 6 overs, knockout 8 overs, green tennis ball.', 17),
  ('volleyball', 'Volleyball', 'Sports — Major', 'Team', '10 players (6 + 4 sub)', 10, 10, 'House team', null, 'Best of 3 sets (15 pts league / 25 pts knockout).', 18),
  ('throwball', 'Throwball', 'Sports — Major', 'Team', '12 players (9 + 3 sub)', 12, 12, 'House team', null, '3 sets (15 pts league / 25 pts knockout).', 19),
  ('basketball', 'Basketball', 'Sports — Major', 'Team', '12 players (5 + 7 sub)', 12, 12, 'House team', null, '4 quarters of 5 minutes; standard FIBA rules.', 20),
  ('kho-kho', 'Kho Kho', 'Sports — Major', 'Team', '12 players (9 + 3 sub)', 12, 12, 'House team', null, '4 innings of 5 minutes each.', 21),
  ('badminton', 'Badminton', 'Sports — Major', 'Team', '2–3 players / team', 2, 3, '4 boys & 4 girls / house', 8, 'Bring your own rackets and shoes; shuttles provided.', 22),
  ('box-cricket', 'Box Cricket', 'Sports — Minor', 'Team', '9 players (6 + 3 sub)', 9, 9, '2 teams / house', 2, '4 overs per innings in the basketball court.', 23),
  ('carrom', 'Carrom (Doubles)', 'Sports — Minor', 'Duo', '2 players', 2, 2, '10 boys & 10 girls / house', 20, 'Black and white knockout doubles.', 24),
  ('tug-of-war', 'Tug of War', 'Sports — Minor', 'Team', '12 members', 12, 12, '2 boys & 2 girls / house', 4, 'Allocated based on mean weight.', 25),
  ('futsal', 'Futsal', 'Sports — Minor', 'Team', '8 players (5 + 3 sub)', 8, 8, '1 team / house', 1, '7-1-7 min league, 8-2-8 min knockout.', 26),
  ('race-100m', '100m Race', 'Athletics', 'Solo', 'Solo', 1, 1, 'Boys & Girls separate', null, 'Individual lane sprint.', 27),
  ('race-200m', '200m Race', 'Athletics', 'Solo', 'Solo', 1, 1, 'Boys & Girls separate', null, 'Individual curved sprint.', 28),
  ('shot-put', 'Shot Put', 'Athletics', 'Solo', 'Solo', 1, 1, 'No limit', null, '3 attempts; longest valid put counts.', 29),
  ('discus-throw', 'Discus Throw', 'Athletics', 'Solo', 'Solo', 1, 1, 'No limit', null, '3 attempts from within the throwing circle.', 30),
  ('relay-400m', '400m Relay (4×100m)', 'Athletics', 'Team', '4 runners', 4, 4, '1 boys & 1 girls / house', 2, 'Standard 4×100m and mixed relay.', 31),
  ('long-jump', 'Long Jump', 'Athletics', 'Solo', 'Solo', 1, 1, 'No limit', null, '3 attempts; longest valid jump counts.', 32),
  ('javelin-throw', 'Javelin Throw', 'Athletics', 'Solo', 'Solo', 1, 1, 'No limit', null, '3 attempts; head must land first in sector.', 33),
  ('chess', 'Chess', 'Sports — Minor', 'Solo', 'Solo', 1, 1, '20 / house', 20, '10 min rapid knockout; bring own board and clock.', 34),
  ('arm-wrestling', 'Arm Wrestling', 'Sports — Minor', 'Solo', 'Solo', 1, 1, '10 boys & 10 girls / house', 20, 'Standard square-shoulder grip rules.', 35),
  ('bgmi', 'PUBG / BGMI', 'E-Sports', 'Team', '4 players + 1 sub', 4, 5, 'House squads', null, 'Mobile/tablet only; emulators strictly prohibited.', 36),
  ('free-fire', 'Free Fire', 'E-Sports', 'Team', 'Squad', 4, 5, 'House squads', null, 'Placement points plus 2 points per kill.', 37),
  ('e-football', 'eFootball', 'E-Sports', 'Solo', 'Solo / Co-op', 1, 2, 'Open house entries', null, 'Knockout 2-leg standard match, 8 minutes.', 38),
  ('movie-poster-recreation', 'Movie Poster Recreation', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Recreate any movie or series poster without AI; due 18 Jan 2027.', 39),
  ('song-scene-recreation', 'Song / Scene Recreation (Reels)', 'Online Events', 'Team', 'Solo or group', 1, 10, 'No limit', null, '16:9 split-screen recreation of a movie scene or song (max 60s).', 40),
  ('memes', 'Memes', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Theme: Expectations vs reality of MBBS; due 18 Jan 2027.', 41),
  ('poetry', 'Poetry', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'English — "Dear death, not today" (8–12 lines, JPEG).', 42),
  ('shortfilm', 'Shortfilm', 'Online Events', 'Team', 'Crew (MBBS students)', 1, 20, 'No limit', null, 'Open theme short film, max 10 min including credits.', 43),
  ('director-cut', 'Director Cut', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Re-edit an official movie trailer into a new genre (1–3 min).', 44),
  ('photography', 'Photography', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'On-the-spot theme on 1 Feb (8:00 AM – 6:00 PM).', 45),
  ('dub-in-your-way', 'Dub in Your Way', 'Online Events', 'Solo', 'Solo', 1, 1, 'No limit', null, 'Humorous lip-synced re-dub of a movie scene; due 18 Jan 2027.', 46)
on conflict (id) do nothing;
