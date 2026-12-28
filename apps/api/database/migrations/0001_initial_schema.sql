-- =============================================================================
-- AQILI — 0001_initial_schema.sql
-- Complete PostgreSQL / Supabase schema matching database/schema.ts
-- Run first in Supabase SQL Editor or via psql / Drizzle Kit.
-- =============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger for automatic updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- IDENTITY ----------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  initials text not null,
  password_hash text not null default '',
  roles jsonb not null default '["reader"]'::jsonb,
  status text not null default 'active' check (status in ('active', 'suspended')),
  preferred_currency text not null default 'USD' check (preferred_currency in ('USD', 'KES')),
  preferred_language text not null default 'English',
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_profiles_status on public.profiles (status);
create index if not exists idx_profiles_email on public.profiles (lower(email));

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.author_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  slug text not null unique,
  name text not null,
  headline text not null default '',
  bio text not null default '',
  location text not null default '',
  initials text not null,
  avatar_bg text not null default '#2c2c34',
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  followers_count integer not null default 0,
  publications_count integer not null default 0,
  verified boolean not null default false,
  website text,
  created_at timestamptz not null default now()
);

-- ---------- PUBLISHING ----------
create table if not exists public.publications (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  description text not null,
  author_id uuid not null references public.author_profiles(id) on delete cascade,
  narrator_name text,
  category text not null,
  category_slug text not null,
  language text not null default 'English',
  format text not null check (format in ('ebook', 'audiobook', 'bundle')),
  ebook_formats jsonb not null default '[]'::jsonb,
  audio_formats jsonb not null default '[]'::jsonb,
  isbn text,
  edition text not null default '1st Edition',
  pages integer,
  total_duration_sec integer not null default 0,
  cover_storage_key text,
  cover_theme jsonb not null default '{"bg":"#18181b","fg":"#f5f3f0","accent":"#f4b49c","style":"editorial"}'::jsonb,
  price_usd_cents integer not null default 0 check (price_usd_cents >= 0),
  price_kes_cents integer not null default 0 check (price_kes_cents >= 0),
  is_free boolean not null default false,
  status text not null default 'draft'
    check (status in ('draft','pending_review','approved','published','rejected','suspended','unpublished')),
  featured_rank integer check (featured_rank is null or (featured_rank >= 1 and featured_rank <= 4)),
  is_trending boolean not null default false,
  moderation_note text,
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  views_count integer not null default 0,
  unique_visitors integer not null default 0,
  acquisitions_count integer not null default 0,
  purchases_count integer not null default 0,
  listening_hours numeric(10,2) not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_publications_status on public.publications (status);
create index if not exists idx_publications_category on public.publications (category_slug);
create index if not exists idx_publications_author on public.publications (author_id);
create index if not exists idx_publications_featured on public.publications (featured_rank) where featured_rank is not null;

drop trigger if exists trg_publications_updated_at on public.publications;
create trigger trg_publications_updated_at
  before update on public.publications
  for each row execute function public.set_updated_at();

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null references public.publications(id) on delete cascade,
  title text not null,
  sort_order integer not null,
  duration_sec integer not null default 0,
  word_count integer not null default 0,
  content text not null,
  audio_storage_key text,
  is_preview boolean not null default false
);
create index if not exists idx_chapters_publication on public.chapters (publication_id, sort_order);

-- ---------- OFFERS & REVIEWS ----------
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null references public.author_profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  title text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed_usd_cents')),
  discount_value integer not null check (discount_value > 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'paused', 'ended')),
  redemptions_count integer not null default 0,
  revenue_usd_cents integer not null default 0
);
create index if not exists idx_offers_publication on public.offers (publication_id, status);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('book', 'audiobook', 'author')),
  target_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating >= 1 and rating <= 5),
  title text not null default '',
  body text not null,
  verified_purchase boolean not null default false,
  author_reply text,
  author_reply_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists uniq_user_target_review on public.reviews (user_id, target_type, target_id);

-- ---------- PACKAGES, SUBSCRIPTIONS & FINANCIALS ----------
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('basic', 'premium')),
  name text not null,
  audience text not null,
  price_usd_cents integer not null check (price_usd_cents >= 0),
  price_kes_cents integer not null check (price_kes_cents >= 0),
  billing_interval text not null default 'month' check (billing_interval in ('month', 'year')),
  trial_days integer not null default 14 check (trial_days >= 0),
  max_publications integer not null check (max_publications >= 1),
  max_audiobooks integer not null check (max_audiobooks >= 0),
  storage_gb integer not null check (storage_gb >= 1),
  can_run_offers boolean not null default true,
  advanced_analytics boolean not null default false,
  featured_eligible boolean not null default false,
  features jsonb not null default '[]'::jsonb
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null references public.author_profiles(id) on delete cascade,
  package_id uuid not null references public.packages(id),
  status text not null default 'trial'
    check (status in ('trial','active','past_due','expired','cancelled','suspended')),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_end timestamptz not null,
  amount_usd_cents integer not null default 0,
  currency text not null default 'USD' check (currency in ('USD', 'KES'))
);
create index if not exists idx_subscriptions_writer on public.subscriptions (writer_id);

create table if not exists public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  acquired_via text not null check (acquired_via in ('free', 'purchase', 'author_owner')),
  reading_progress integer not null default 0 check (reading_progress >= 0 and reading_progress <= 100),
  last_chapter_index integer not null default 0,
  listening_progress_sec integer not null default 0,
  completed_reading boolean not null default false,
  completed_listening boolean not null default false,
  acquired_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now()
);
create unique index if not exists uniq_user_publication_entitlement on public.entitlements (user_id, publication_id);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text unique,
  reference text not null unique,
  user_id uuid not null references public.profiles(id),
  publication_id uuid not null references public.publications(id),
  author_id uuid not null references public.author_profiles(id),
  currency text not null check (currency in ('USD', 'KES')),
  payment_method text not null,
  gross_amount_cents integer not null,
  discount_amount_cents integer not null default 0,
  net_paid_cents integer not null,
  commission_rate_pct numeric(5,2) not null,
  commission_amount_cents integer not null,
  writer_earnings_cents integer not null,
  offer_id uuid references public.offers(id),
  status text not null default 'completed' check (status in ('completed', 'refunded')),
  created_at timestamptz not null default now()
);
create index if not exists idx_purchases_user on public.purchases (user_id);
create index if not exists idx_purchases_author on public.purchases (author_id);
create index if not exists idx_purchases_created_at on public.purchases (created_at desc);

create table if not exists public.payout_requests (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null references public.author_profiles(id),
  amount_usd_cents integer not null,
  amount_kes_cents integer not null,
  currency text not null check (currency in ('USD', 'KES')),
  destination text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'paid', 'rejected')),
  note text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists idx_payouts_status on public.payout_requests (status);

-- ---------- READER TOOLS ----------
create table if not exists public.wishlists (
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists uniq_wishlist on public.wishlists (user_id, publication_id);

create table if not exists public.author_follows (
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.author_profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create unique index if not exists uniq_follow on public.author_follows (user_id, author_id);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  chapter_index integer not null default 0,
  position_label text not null,
  type text not null check (type in ('ebook', 'audio')),
  audio_sec integer,
  created_at timestamptz not null default now()
);

create table if not exists public.reading_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  publication_id uuid not null references public.publications(id) on delete cascade,
  chapter_index integer not null default 0,
  excerpt text not null default '',
  note text not null,
  color text not null default 'peach' check (color in ('peach', 'amber', 'slate')),
  created_at timestamptz not null default now()
);

-- ---------- ADMINISTRATION ----------
create table if not exists public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('review', 'copyright', 'publication')),
  target_id text not null,
  target_title text not null,
  reporter_name text not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolution_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_name text not null,
  user_email text not null,
  topic text not null,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  reply text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null,
  target_path text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  detail text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

create table if not exists public.newsletter_subscribers (
  email text primary key,
  subscribed_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id text primary key default 'global',
  platform_name text not null default 'AQILI',
  commission_rate_pct numeric(5,2) not null default 15,
  kes_per_usd numeric(8,2) not null default 129,
  default_trial_days integer not null default 14,
  allow_public_uploads boolean not null default true,
  offers_enabled boolean not null default true,
  homepage_hero_title text not null default 'Illuminate Your Mind.',
  homepage_hero_subtitle text not null default 'Read It. Hear It. Live It.'
);
