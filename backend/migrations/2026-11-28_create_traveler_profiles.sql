-- Run this migration once in the Supabase SQL editor before enabling profile settings saves.
create table if not exists public.traveler_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  full_name text not null default 'Shaaz',
  home_city text not null default 'Bengaluru',
  travelling_since integer not null default 2025,
  trips_count integer not null default 7 check (trips_count >= 0),
  cities_count integer not null default 12 check (cities_count >= 0),
  rating numeric(3, 2) not null default 4.9 check (rating between 0 and 5),
  default_budget integer not null default 15000 check (default_budget > 0),
  preferences text[] not null default '{Hinglish,Homestays,Trains,Treks}',
  travel_preferences jsonb not null default '{"accommodation":"homestay","transport":"mixed","activities":["trek"],"budgetStyle":"comfortable"}'::jsonb,
  voice_settings jsonb not null default '{"language":"en-IN","speakResponses":false}'::jsonb,
  saved_trips jsonb not null default '[]'::jsonb,
  payment_method jsonb not null default '{"label":"UPI","identifier":"shaaz@okaxis","status":"saved"}'::jsonb,
  trip_alerts_enabled boolean not null default true,
  trip_alert_summary text not null default 'Rain & buses',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_traveler_profiles_user on public.traveler_profiles(user_id);

alter table public.traveler_profiles enable row level security;
drop policy if exists "Allow all operations on traveler_profiles" on public.traveler_profiles;
create policy "Allow all operations on traveler_profiles"
  on public.traveler_profiles for all using (true) with check (true);

alter table public.traveler_profiles
  add column if not exists travel_preferences jsonb not null default '{"accommodation":"homestay","transport":"mixed","activities":["trek"],"budgetStyle":"comfortable"}'::jsonb,
  add column if not exists voice_settings jsonb not null default '{"language":"en-IN","speakResponses":false}'::jsonb;
