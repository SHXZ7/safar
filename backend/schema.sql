-- ========================================================================
-- SAFAR SUPABASE DATABASE SCHEMA
-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)
-- ========================================================================

-- 1. Users table (Travelers, Local Agents, Admins)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  phone text unique,
  email text unique,
  password_hash text,
  full_name text,
  role text not null default 'traveler' check (role in ('traveler', 'agent', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Index for speedy phone and email lookup
create index if not exists idx_users_phone on public.users(phone);
create index if not exists idx_users_email on public.users(email);

-- 2. OTPs table (for phone number verification)
create table if not exists public.otps (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code text not null,
  expires_at timestamptz not null,
  verified boolean not null default false,
  attempts integer not null default 0,
  created_at timestamptz not null default now()
);

-- Index for active OTP lookups
create index if not exists idx_otps_phone_active on public.otps(phone, verified, expires_at);

-- 3. Local Agent Profiles (for guides, drivers, homestay hosts)
create table if not exists public.agent_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  regions text[] not null default '{}',
  services text[] not null default '{}',
  languages text[] not null default '{}',
  price_range jsonb not null default '{"min": 1000, "max": 5000}'::jsonb,
  vehicle_details jsonb,
  verified boolean not null default false,
  rating numeric(3, 2) not null default 5.0,
  review_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_agent_profiles_user on public.agent_profiles(user_id);

-- 4. Traveler profile and app preferences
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


-- 5. Row Level Security Policies
-- (Allows backend and authenticated requests to insert and query)
alter table public.users enable row level security;
alter table public.otps enable row level security;
alter table public.agent_profiles enable row level security;
alter table public.traveler_profiles enable row level security;

create policy "Allow all operations on users" on public.users for all using (true) with check (true);
create policy "Allow all operations on otps" on public.otps for all using (true) with check (true);
create policy "Allow all operations on agent_profiles" on public.agent_profiles for all using (true) with check (true);
create policy "Allow all operations on traveler_profiles" on public.traveler_profiles for all using (true) with check (true);
