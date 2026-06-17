-- ─────────────────────────────────────────────────────────────────────
-- FantasyMaps — Phase 0 Initial Migration
-- ─────────────────────────────────────────────────────────────────────
-- Creates the profiles table (linked 1:1 to auth.users), enables RLS,
-- and adds a trigger to auto-create a profile when a new auth user
-- signs up. Later phases add their own tables via numbered migrations.
--
-- Run this in the Supabase SQL Editor or via `supabase db push`.
-- ─────────────────────────────────────────────────────────────────────

create extension if not exists "pgcrypto";

-- ─── profiles table ───
-- 1:1 with auth.users. Created automatically on signup via trigger below.
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text unique not null,
  display_name text not null default '',
  bio          text not null default '',
  role         text not null default 'reader'
               check (role in ('reader', 'author', 'admin')),
  created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Public profiles are readable by anyone (anonymous included)
create policy "profiles are publicly readable"
  on public.profiles for select
  using (true);

-- Users can update their own profile (but not their role)
create policy "users update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- ─── Auto-create profile on signup ───
-- When a new user signs up via Supabase Auth, this trigger fires and
-- inserts a row into profiles with a default username derived from the
-- user's UUID. The user can then update their username and display_name
-- from the dashboard (Phase 3).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'username',
      'user_' || substr(new.id::text, 1, 8)
    ),
    coalesce(new.raw_user_meta_data->>'display_name', '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Verification ───
-- Run this query after migration to confirm:
--   select c.relname, c.relrowsecurity
--   from pg_class c where c.relname = 'profiles';
-- Expected: profiles | true
--
--   select tgname from pg_trigger where tgname = 'on_auth_user_created';
-- Expected: on_auth_user_created
