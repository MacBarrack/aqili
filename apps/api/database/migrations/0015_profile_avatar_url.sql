-- Persist uploaded profile pictures across sessions and deployments for all user roles.
alter table public.profiles
  add column if not exists avatar_url text;
