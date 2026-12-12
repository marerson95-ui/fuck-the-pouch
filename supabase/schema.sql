-- Fuck the Pouch – Datenbankschema für Supabase (Free Plan)
-- Im Supabase-Dashboard unter "SQL Editor" komplett einfügen und einmal ausführen.

-- 1) Profile ---------------------------------------------------------------
create table if not exists public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  display_name     text not null default '',
  is_admin         boolean not null default false,
  goal             text not null default 'reduce' check (goal in ('reduce','quit')),
  start_date       date not null default current_date,
  baseline_per_day numeric not null default 10 check (baseline_per_day >= 0),
  target_per_day   numeric not null default 0 check (target_per_day >= 0),
  price_per_can    numeric not null default 7.2 check (price_per_can >= 0),
  retail_price     numeric not null default 9.9 check (retail_price >= 0),
  online_price     numeric not null default 4.5 check (online_price >= 0),
  retail_share_pct numeric not null default 50 check (retail_share_pct between 0 and 100),
  pouches_per_can  integer not null default 20 check (pouches_per_can > 0),
  mg_per_pouch     numeric not null default 8 check (mg_per_pouch >= 0),
  currency         text not null default 'CHF',
  consent_at       timestamptz,
  onboarded        boolean not null default false,
  goals            jsonb not null default '[]'::jsonb,
  approved         boolean not null default false,
  product          text,
  created_at       timestamptz not null default now()
);
-- Freischaltung: nur vom Besitzer freigeschaltete Konten sehen Daten
alter table public.profiles add column if not exists approved boolean not null default false;
alter table public.profiles add column if not exists product text;

-- 2) Einzelne Pouches (Zeitpunkt) ---------------------------------------------
create table if not exists public.pouch_events (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  taken_at  timestamptz not null default now()
);
create index if not exists pouch_events_user_time on public.pouch_events(user_id, taken_at);

-- 3) Tägliches Befinden -------------------------------------------------------
create table if not exists public.checkins (
  user_id       uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day           date not null,
  sleep_hours   numeric check (sleep_hours between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  resting_hr    smallint check (resting_hr between 30 and 220),
  craving       smallint check (craving between 0 and 10),
  note          text,
  primary key (user_id, day)
);

-- 4) Admin-Prüfung (security definer, damit RLS nicht rekursiv wird) ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- 4b) Freigeschaltetes Mitglied? (Besitzer gilt immer als freigeschaltet)
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select approved or is_admin from public.profiles where id = auth.uid()), false);
$$;

-- 5) Profil automatisch bei Registrierung anlegen ------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 6) Niemand kann sich selbst zum Admin machen ----------------------------------
create or replace function public.protect_admin_flag() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    new.is_admin := old.is_admin;   -- niemand macht sich selbst zum Besitzer
    new.approved := old.approved;   -- niemand schaltet sich selbst frei
  end if;
  return new;
end; $$;
drop trigger if exists protect_admin_flag on public.profiles;
create trigger protect_admin_flag before update on public.profiles
  for each row execute function public.protect_admin_flag();

-- 6b) Zugriff über die Data API freigeben (nötig seit Supabase-Änderung 2026:
--     neue Tabellen sind nicht mehr automatisch freigegeben). Nur angemeldete Nutzer.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles     to authenticated;
grant select, insert, update, delete on public.pouch_events to authenticated;
grant select, insert, update, delete on public.checkins     to authenticated;
grant select, insert, update, delete on public.profiles, public.pouch_events, public.checkins to service_role;
grant usage, select on all sequences in schema public to authenticated;
revoke all on public.profiles, public.pouch_events, public.checkins from anon;

-- 7) Zugriffsregeln (Row Level Security) ------------------------------------
alter table public.profiles     enable row level security;
alter table public.pouch_events enable row level security;
alter table public.checkins     enable row level security;

drop policy if exists "profile read"   on public.profiles;
drop policy if exists "profile update" on public.profiles;
create policy "profile read"   on public.profiles for select to authenticated
  using (id = auth.uid() or (public.is_member() and (approved or is_admin)));  -- Freigeschaltete sehen einander (Challenge)
create policy "profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "events read"   on public.pouch_events;
drop policy if exists "events insert" on public.pouch_events;
drop policy if exists "events delete" on public.pouch_events;
create policy "events read"   on public.pouch_events for select to authenticated
  using (user_id = auth.uid() or public.is_member());
create policy "events insert" on public.pouch_events for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());
create policy "events delete" on public.pouch_events for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists "checkins read"  on public.checkins;
drop policy if exists "checkins write" on public.checkins;
drop policy if exists "checkins update" on public.checkins;
drop policy if exists "checkins delete" on public.checkins;
create policy "checkins read"   on public.checkins for select to authenticated
  using (user_id = auth.uid() or public.is_member());
create policy "checkins write"  on public.checkins for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());
create policy "checkins update" on public.checkins for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "checkins delete" on public.checkins for delete to authenticated
  using (user_id = auth.uid());

-- 8) Eigenes Konto inkl. aller Daten löschen ------------------------------------
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = public as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 8b) Zurücksetzen (versteckte Admin-Funktion) ----------------------------------
create or replace function public.reset_my_data() returns void
language sql security definer set search_path = public as $$
  delete from public.pouch_events where user_id = auth.uid();
  delete from public.checkins where user_id = auth.uid();
  update public.profiles set onboarded = false, goals = '[]'::jsonb where id = auth.uid();
$$;
create or replace function public.reset_all_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Nur der Besitzer darf alles zurücksetzen.'; end if;
  delete from public.pouch_events where true;
  delete from public.checkins where true;
  update public.profiles set onboarded = false, goals = '[]'::jsonb where true;
end; $$;
revoke all on function public.reset_my_data() from public, anon;
revoke all on function public.reset_all_data() from public, anon;
grant execute on function public.reset_my_data() to authenticated;
grant execute on function public.reset_all_data() to authenticated;

-- 9) Zugriff verwalten (im SQL Editor ausführen, E-Mail anpassen):
-- Sich selbst als Besitzer festlegen (einmalig nach der eigenen Registrierung):
--   update public.profiles set is_admin = true, approved = true
--     where id = (select id from auth.users where email = 'IHRE-EMAIL@example.com');
-- Eine weitere Person freischalten:
--   update public.profiles set approved = true
--     where id = (select id from auth.users where email = 'EMAIL-DER-PERSON@example.com');
-- Zugriff wieder entziehen:
--   update public.profiles set approved = false
--     where id = (select id from auth.users where email = 'EMAIL-DER-PERSON@example.com');
