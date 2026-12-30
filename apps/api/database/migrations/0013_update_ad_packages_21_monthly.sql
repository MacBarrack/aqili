-- Migration 0013: Add profile preferences/billing contact JSONB columns
-- and introduce the $21/month Starter Monthly Spotlight plus creative ad packages.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{"emailUpdates":true,"salesAlerts":true,"releaseAlerts":true,"marketing":false}'::jsonb;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS billing_contact JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Insert the new $21/month Starter Monthly Spotlight and Annual Brand Partner Pass
INSERT INTO public.ad_pricing_plans (
  id, code, name, placement, description, duration_days, price_usd_cents, price_kes_cents, active
)
VALUES
  (
    '00000000-0000-0000-0000-000000000105',
    'starter_monthly',
    'Starter Monthly Spotlight',
    'Web + Mobile Discover Card',
    'Launch your book, brand, or event across AQILI web and mobile Discover shelves for just $21 per month.',
    30,
    2100,
    270900,
    TRUE
  ),
  (
    '00000000-0000-0000-0000-000000000106',
    'annual_partner_pass',
    'Annual Brand Partner Pass',
    'Year-Round Web, Mobile & Dispatch',
    'Always-on brand visibility across Discover, Audiobook previews, and quarterly newsletter spotlights for 365 days.',
    365,
    19900,
    2567100,
    TRUE
  )
ON CONFLICT (code) DO NOTHING;

-- Refresh the four existing seeded packages to match the creative 30-day lineup
UPDATE public.ad_pricing_plans
SET
  name = 'Reader Dispatch Spotlight',
  placement = 'Weekly Email & In-App Digest',
  description = 'Feature your story, launch, or brand inside the curated AQILI reader & writer dispatch sent weekly.',
  duration_days = 30,
  price_usd_cents = 3900,
  price_kes_cents = 503100,
  updated_at = NOW()
WHERE code = 'newsletter_feature' AND price_usd_cents = 7500;

UPDATE public.ad_pricing_plans
SET
  name = 'Discover & Mobile Banner',
  placement = 'Web Catalog & Mobile Reader App',
  description = 'High-intent editorial sponsor banner placed inside genre catalogs and the AQILI mobile Reader Discover feed.',
  duration_days = 30,
  price_usd_cents = 4900,
  price_kes_cents = 632100,
  updated_at = NOW()
WHERE code = 'category_banner' AND price_usd_cents = 9500;

UPDATE public.ad_pricing_plans
SET
  name = 'Audiobook Companion Spot',
  placement = 'Audiobook Player Pre-Roll Card',
  description = 'Warm sponsor card displayed alongside audiobook previews for deeply engaged commuters and listeners.',
  duration_days = 30,
  price_usd_cents = 7900,
  price_kes_cents = 1019100,
  updated_at = NOW()
WHERE code = 'audio_pre_roll' AND price_usd_cents = 12000;

UPDATE public.ad_pricing_plans
SET
  name = 'Homepage & App Takeover',
  placement = 'Hero Showcase & Featured Rail',
  description = 'Signature top-of-house placement across the AQILI homepage, web Discover shelf, and mobile featured rail.',
  duration_days = 30,
  price_usd_cents = 12900,
  price_kes_cents = 1664100,
  updated_at = NOW()
WHERE code = 'homepage_spotlight' AND price_usd_cents = 15000;
