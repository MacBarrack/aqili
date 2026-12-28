-- Restrict self-service profile updates and author-controlled publication fields.

create or replace function public.guard_profile_privilege_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.role() = 'service_role' or public.is_super_admin() then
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

drop trigger if exists trg_profiles_guard_privileges on public.profiles;
create trigger trg_profiles_guard_privileges
  before update on public.profiles
  for each row execute function public.guard_profile_privilege_fields();

create or replace function public.guard_publication_moderation_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.role() = 'service_role' or public.is_admin() then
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

drop trigger if exists trg_publications_guard_moderation on public.publications;
create trigger trg_publications_guard_moderation
  before insert or update on public.publications
  for each row execute function public.guard_publication_moderation_fields();

drop policy if exists publications_write on public.publications;
drop policy if exists publications_owner_insert on public.publications;
create policy publications_owner_insert on public.publications
  for insert with check (
    public.is_admin()
    or (
      status in ('draft', 'pending_review')
      and exists (
        select 1
        from public.author_profiles a
        where a.id = author_id and a.user_id = auth.uid()
      )
    )
  );

drop policy if exists publications_owner_update on public.publications;
create policy publications_owner_update on public.publications
  for update
  using (
    public.is_admin()
    or exists (
      select 1
      from public.author_profiles a
      where a.id = author_id and a.user_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or exists (
      select 1
      from public.author_profiles a
      where a.id = author_id and a.user_id = auth.uid()
    )
  );

drop policy if exists publications_owner_delete on public.publications;
create policy publications_owner_delete on public.publications
  for delete
  using (
    public.is_admin()
    or exists (
      select 1
      from public.author_profiles a
      where a.id = author_id and a.user_id = auth.uid()
    )
  );
