-- =============================================================================
-- AQILI — 0003_seed_data.sql
-- Idempotent initial seed for writer packages and global platform settings.
-- Safe to re-run multiple times on Supabase / PostgreSQL.
-- =============================================================================

insert into public.platform_settings (
  id,
  platform_name,
  commission_rate_pct,
  kes_per_usd,
  default_trial_days,
  allow_public_uploads,
  offers_enabled,
  homepage_hero_title,
  homepage_hero_subtitle
)
values (
  'global',
  'AQILI',
  15.00,
  129.00,
  14,
  true,
  true,
  'Illuminate Your Mind.',
  'Read It. Hear It. Live It.'
)
on conflict (id) do nothing;

insert into public.packages (
  code,
  name,
  audience,
  price_usd_cents,
  price_kes_cents,
  billing_interval,
  trial_days,
  max_publications,
  max_audiobooks,
  storage_gb,
  can_run_offers,
  advanced_analytics,
  featured_eligible,
  features
)
values
  (
    'basic',
    'Basic Writer',
    'Independent authors launching ebooks & essays',
    900,
    116100,
    'month',
    14,
    12,
    2,
    5,
    true,
    false,
    false,
    '["Publish up to 12 ebooks","Include up to 2 audiobooks","5 GB encrypted media storage","Launch promotional offers","Paystack payouts (M-Pesa & Bank)"]'::jsonb
  ),
  (
    'premium',
    'Premium Publisher',
    'Prolific authors, studios & independent presses',
    2400,
    309600,
    'month',
    14,
    100,
    40,
    50,
    true,
    true,
    true,
    '["Publish up to 100 ebooks","Up to 40 studio audiobooks","50 GB encrypted media storage","Advanced conversion analytics","Eligible for homepage hero spotlight","Priority editorial review & payouts"]'::jsonb
  )
on conflict (code) do nothing;
