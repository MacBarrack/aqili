-- =============================================================================
-- AQILI — 0012_fix_backend_role_guards_and_profile_status.sql
-- 1. Allow 'revoked' status on public.profiles (matches API & migration 0007).
-- 2. Add payment_reference column on public.subscriptions for Paystack receipts.
-- 3. Update BEFORE INSERT/UPDATE guard triggers so trusted server connections
--    using direct PostgreSQL DATABASE_URL (postgres / supabase_admin with no
--    PostgREST JWT auth.uid()) are permitted just like service_role, while
--    keeping full restrictions on end-user JWT sessions.
-- =============================================================================

alter table public.profiles
  drop constraint if exists profiles_status_check;

alter table public.profiles
  add constraint profiles_status_check
  check (status in ('active', 'suspended', 'revoked'));

alter table public.subscriptions
  add column if not exists payment_reference text;

create or replace function public.is_trusted_backend()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select (
    auth.role() = 'service_role'
    or (
      auth.uid() is null
      and session_user in ('postgres', 'supabase_admin')
    )
  );
$$;

create or replace function public.guard_profile_privilege_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if public.is_trusted_backend() or public.is_super_admin() then
    return new;
  end if;

  if new.roles is distinct from old.roles
    or new.status is distinct from old.status
    or new.password_hash is distinct from old.password_hash
    or new.email is distinct from old.email then
    raise exception 'Only a super administrator may change protected profile fields.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.guard_publication_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if public.is_trusted_backend() or public.is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status not in ('draft', 'pending_review')
      or new.featured_rank is not null
      or new.is_trending
      or new.moderation_note is not null
      or new.rating_avg <> 0
      or new.rating_count <> 0
      or new.views_count <> 0
      or new.unique_visitors <> 0
      or new.acquisitions_count <> 0
      or new.purchases_count <> 0
      or new.listening_hours <> 0
      or new.published_at is not null then
      raise exception 'Authors may only create draft or pending-review publications.'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.status is distinct from old.status
    and not (
      (old.status = 'draft' and new.status = 'pending_review')
      or (old.status = 'pending_review' and new.status = 'draft')
    ) then
    raise exception 'Authors may only submit or withdraw draft publications.'
      using errcode = '42501';
  end if;

  if new.featured_rank is distinct from old.featured_rank
    or new.is_trending is distinct from old.is_trending
    or new.moderation_note is distinct from old.moderation_note
    or new.rating_avg is distinct from old.rating_avg
    or new.rating_count is distinct from old.rating_count
    or new.views_count is distinct from old.views_count
    or new.unique_visitors is distinct from old.unique_visitors
    or new.acquisitions_count is distinct from old.acquisitions_count
    or new.purchases_count is distinct from old.purchases_count
    or new.listening_hours is distinct from old.listening_hours
    or new.published_at is distinct from old.published_at then
    raise exception 'Only an administrator may change publication moderation or metric fields.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create or replace function public.guard_monetization_application_owner_update()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if public.is_trusted_backend() or public.is_admin() then
    return new;
  end if;

  if auth.uid() is null
    or old.writer_id is distinct from auth.uid()
    or new.writer_id is distinct from old.writer_id
    or new.author_id is distinct from old.author_id
    or new.identity_verified is distinct from old.identity_verified
    or new.tax_verified is distinct from old.tax_verified
    or new.payout_verified is distinct from old.payout_verified
    or new.original_work_verified is distinct from old.original_work_verified
    or new.compliance_score is distinct from old.compliance_score
    or new.review_note is distinct from old.review_note
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.submitted_at is distinct from old.submitted_at
    or new.status <> 'pending_review'
    or new.human_authored_declaration is not true
    or new.copyright_ownership_declaration is not true then
    raise exception 'Writers may only update their own submitted dossier fields.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;
