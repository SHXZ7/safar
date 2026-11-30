-- Run in Supabase SQL Editor after schema.sql / traveler_profiles migration.
-- Review legacy accounts first: this refuses to overwrite their IDs or trip ownership.
begin;

-- Add settings introduced after the original profile table was deployed.
alter table public.traveler_profiles
  add column if not exists travel_preferences jsonb not null default '{"accommodation":"homestay","transport":"mixed","activities":["trek"],"budgetStyle":"comfortable"}'::jsonb,
  add column if not exists voice_settings jsonb not null default '{"language":"en-IN","speakResponses":false}'::jsonb;
do $$
begin
  if exists (
    select 1 from auth.users a join public.users u
      on (a.email = u.email or a.phone = u.phone or regexp_replace(a.phone, '^91', '') = u.phone)
    where a.id <> u.id
  ) then
    raise exception 'Legacy user identity conflict. Migrate legacy accounts and profile ownership before applying Supabase Auth integration.';
  end if;
end $$;

create or replace function public.sync_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, phone, role)
  values (new.id, new.email, nullif(new.phone, ''), 'traveler')
  on conflict (id) do update set email = excluded.email, phone = excluded.phone;
  return new;
end;
$$;
revoke all on function public.sync_auth_user() from public, anon, authenticated;
drop trigger if exists sync_safar_auth_user on auth.users;
create trigger sync_safar_auth_user after insert or update of email, phone on auth.users
for each row execute function public.sync_auth_user();
insert into public.users (id, email, phone, role)
select id, email, nullif(phone, ''), 'traveler' from auth.users
on conflict (id) do nothing;

-- All app data access goes through the backend's service-role client, after token/owner checks.
-- Remove permissive legacy policies so the public anon key cannot bypass the backend.
do $$
declare item record;
begin
  for item in select schemaname, tablename, policyname from pg_policies
    where schemaname = 'public' and tablename in ('users', 'otps', 'traveler_profiles', 'agent_profiles')
  loop
    execute format('drop policy %I on %I.%I', item.policyname, item.schemaname, item.tablename);
  end loop;
end $$;
alter table public.users enable row level security;
alter table public.otps enable row level security;
alter table public.traveler_profiles enable row level security;
alter table public.agent_profiles enable row level security;
revoke all on public.users, public.otps, public.traveler_profiles, public.agent_profiles from anon, authenticated;
grant all on public.users, public.otps, public.traveler_profiles, public.agent_profiles to service_role;
-- Defaults apply only to new records; existing traveler data is preserved.
alter table public.traveler_profiles alter column full_name set default 'Traveler';
alter table public.traveler_profiles alter column home_city set default '';
alter table public.traveler_profiles alter column trips_count set default 0;
alter table public.traveler_profiles alter column cities_count set default 0;
alter table public.traveler_profiles alter column rating set default 0;
alter table public.traveler_profiles alter column payment_method set default '{"label":"UPI","identifier":"","status":"not added"}'::jsonb;
commit;
