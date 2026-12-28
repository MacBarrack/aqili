-- =============================================================================
-- AQILI — 0002_supabase_rls_and_admin_bootstrap.sql
-- Enables Row Level Security (RLS), RBAC helper functions, Supabase auth.users
-- auto-sync trigger, and Super Admin bootstrap procedure.
-- =============================================================================

-- ---------- RBAC HELPER FUNCTIONS ----------
create or replace function public.has_role(target_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and p.roles ? target_role
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.status = 'active'
      and (
        p.roles ? 'super_admin'
        or p.roles ? 'admin'
        or p.roles ? 'finance_admin'
        or p.roles ? 'content_moderator'
      )
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_role('super_admin');
$$;

-- ---------- SUPABASE AUTH -> PROFILES SYNC ----------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text;
  user_initials text;
  initial_roles jsonb;
begin
  display_name := coalesce(
    new.raw_user_meta_data ->> 'name',
    split_part(new.email, '@', 1)
  );
  user_initials := upper(left(display_name, 2));
  initial_roles := coalesce(
    new.raw_app_meta_data -> 'roles',
    '["reader"]'::jsonb
  );

  insert into public.profiles (id, email, name, initials, password_hash, roles)
  values (new.id, lower(new.email), display_name, user_initials, 'supabase_auth', initial_roles)
  on conflict (id) do update
    set email = excluded.email,
        roles = case
          when excluded.roles ? 'super_admin' or excluded.roles ? 'admin'
            then excluded.roles
          else public.profiles.roles
        end;

  return new;
end;
$$;

-- Bind trigger on Supabase Auth users table (wrapped safely if auth schema exists)
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'auth') then
    execute 'drop trigger if exists on_auth_user_created on auth.users';
    execute 'create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_auth_user()';
  end if;
end;
$$;

-- ---------- FIRST SUPER ADMIN BOOTSTRAP FUNCTION ----------
-- Run this once from Supabase SQL Editor after signing up the owner account:
--   select public.promote_super_admin('lteaqili@gmail.com');
create or replace function public.promote_super_admin(target_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_roles jsonb := '["super_admin","admin","reader"]'::jsonb;
begin
  update public.profiles
  set roles = v_roles, status = 'active'
  where lower(email) = lower(target_email)
  returning id into v_user_id;

  if v_user_id is null then
    raise exception 'No profile found for %. Sign up in Supabase Auth first, then re-run.', target_email;
  end if;

  if exists (select 1 from pg_namespace where nspname = 'auth') then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('roles', v_roles)
    where id = v_user_id;
  end if;
end;
$$;

-- Restrict promote_super_admin to database owner / service_role only
revoke all on function public.promote_super_admin(text) from public, anon, authenticated;

-- ---------- ENABLE ROW LEVEL SECURITY ----------
alter table public.profiles enable row level security;
alter table public.author_profiles enable row level security;
alter table public.publications enable row level security;
alter table public.chapters enable row level security;
alter table public.offers enable row level security;
alter table public.reviews enable row level security;
alter table public.packages enable row level security;
alter table public.subscriptions enable row level security;
alter table public.entitlements enable row level security;
alter table public.purchases enable row level security;
alter table public.payout_requests enable row level security;
alter table public.wishlists enable row level security;
alter table public.author_follows enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reading_notes enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.support_tickets enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.platform_settings enable row level security;

-- ---------- POLICIES ----------
-- Profiles: owner reads/updates self; admins read all; only super_admin updates roles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update using (id = auth.uid() or public.is_super_admin());

-- Public catalog
drop policy if exists authors_public_read on public.author_profiles;
create policy authors_public_read on public.author_profiles
  for select using (true);

drop policy if exists authors_owner_write on public.author_profiles;
create policy authors_owner_write on public.author_profiles
  for all using (user_id = auth.uid() or public.is_admin());

drop policy if exists publications_read on public.publications;
create policy publications_read on public.publications
  for select using (
    status = 'published'
    or public.is_admin()
    or exists (select 1 from public.author_profiles a where a.id = author_id and a.user_id = auth.uid())
  );

drop policy if exists publications_write on public.publications;
create policy publications_write on public.publications
  for all using (
    public.is_admin()
    or exists (select 1 from public.author_profiles a where a.id = author_id and a.user_id = auth.uid())
  );

drop policy if exists chapters_read on public.chapters;
create policy chapters_read on public.chapters
  for select using (
    is_preview = true
    or public.is_admin()
    or exists (select 1 from public.entitlements e where e.publication_id = chapters.publication_id and e.user_id = auth.uid())
    or exists (
      select 1 from public.publications p
      join public.author_profiles a on a.id = p.author_id
      where p.id = chapters.publication_id and a.user_id = auth.uid()
    )
  );

drop policy if exists packages_public_read on public.packages;
create policy packages_public_read on public.packages for select using (true);

drop policy if exists packages_admin_write on public.packages;
create policy packages_admin_write on public.packages
  for all using (public.is_super_admin() or public.has_role('finance_admin'));

drop policy if exists settings_public_read on public.platform_settings;
create policy settings_public_read on public.platform_settings for select using (true);

drop policy if exists settings_super_admin_write on public.platform_settings;
create policy settings_super_admin_write on public.platform_settings
  for all using (public.is_super_admin());

-- Offers & Reviews
drop policy if exists offers_read on public.offers;
create policy offers_read on public.offers for select using (true);
drop policy if exists offers_writer_write on public.offers;
create policy offers_writer_write on public.offers
  for all using (
    public.is_admin()
    or exists (select 1 from public.author_profiles a where a.id = writer_id and a.user_id = auth.uid())
  );

drop policy if exists reviews_public_read on public.reviews;
create policy reviews_public_read on public.reviews for select using (true);
drop policy if exists reviews_owner_write on public.reviews;
create policy reviews_owner_write on public.reviews
  for all using (user_id = auth.uid() or public.is_admin());

-- Reader private data
drop policy if exists entitlements_owner on public.entitlements;
create policy entitlements_owner on public.entitlements
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists wishlists_owner on public.wishlists;
create policy wishlists_owner on public.wishlists
  for all using (user_id = auth.uid());

drop policy if exists follows_owner on public.author_follows;
create policy follows_owner on public.author_follows
  for all using (user_id = auth.uid());

drop policy if exists bookmarks_owner on public.bookmarks;
create policy bookmarks_owner on public.bookmarks
  for all using (user_id = auth.uid());

drop policy if exists notes_owner on public.reading_notes;
create policy notes_owner on public.reading_notes
  for all using (user_id = auth.uid());

drop policy if exists notifications_owner on public.notifications;
create policy notifications_owner on public.notifications
  for all using (user_id = auth.uid() or public.is_admin());

-- Financial & Operations tables
drop policy if exists purchases_select on public.purchases;
create policy purchases_select on public.purchases
  for select using (
    user_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.author_profiles a where a.id = author_id and a.user_id = auth.uid())
  );

drop policy if exists payouts_access on public.payout_requests;
create policy payouts_access on public.payout_requests
  for select using (
    public.has_role('finance_admin')
    or public.is_super_admin()
    or public.has_role('admin')
    or exists (select 1 from public.author_profiles a where a.id = writer_id and a.user_id = auth.uid())
  );

drop policy if exists subscriptions_access on public.subscriptions;
create policy subscriptions_access on public.subscriptions
  for select using (
    public.is_admin()
    or exists (select 1 from public.author_profiles a where a.id = writer_id and a.user_id = auth.uid())
  );

drop policy if exists reports_admin on public.moderation_reports;
create policy reports_admin on public.moderation_reports
  for all using (public.is_admin());

drop policy if exists tickets_admin on public.support_tickets;
create policy tickets_admin on public.support_tickets
  for all using (public.is_admin());

drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs
  for select using (public.is_admin());

drop policy if exists newsletter_admin on public.newsletter_subscribers;
create policy newsletter_admin on public.newsletter_subscribers
  for all using (public.is_admin());
