-- 0014_partner_applications.sql
-- Adds multi-step partner verification workflow table and optional owner tracking on ad_campaigns.

alter table public.ad_campaigns
  add column if not exists owner_user_id uuid references public.profiles(id) on delete set null;

create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  applicant_name text not null,
  applicant_email text not null,
  organization_name text not null,
  partnership_type text not null check (partnership_type in ('publisher', 'distributor', 'sponsor', 'literary_org', 'institution', 'media')),
  website_url text not null,
  country text not null,
  regions_served text not null default '',
  registration_id_last4 text not null default '',
  tax_id_last4 text not null default '',
  audience_size text not null default '',
  proposal_summary text not null,
  authenticity_declaration boolean not null default false,
  terms_declaration boolean not null default false,
  status text not null default 'pending_review' check (status in ('pending_review', 'changes_requested', 'approved', 'rejected')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_partner_applications_user_id on public.partner_applications(user_id);
create index if not exists idx_partner_applications_status on public.partner_applications(status);

alter table public.partner_applications enable row level security;

drop policy if exists "partner_apps_owner_read" on public.partner_applications;
create policy "partner_apps_owner_read"
  on public.partner_applications for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "partner_apps_owner_insert" on public.partner_applications;
create policy "partner_apps_owner_insert"
  on public.partner_applications for insert
  with check (auth.uid() = user_id);

drop policy if exists "partner_apps_admin_update" on public.partner_applications;
create policy "partner_apps_admin_update"
  on public.partner_applications for update
  using (public.is_admin());
