-- 0007_trust_monetization_and_ads.sql
-- Adds account revocation metadata, strict human-authenticity / copyright tracking,
-- multi-gate writer monetization verification, and admin-priced advertising plans & campaigns.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS revoked_reason TEXT,
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS revoked_by TEXT;

ALTER TABLE public.publications
  ADD COLUMN IF NOT EXISTS human_authored_attestation BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS human_authored_attested_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS human_authenticity_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (human_authenticity_status IN ('pending_review', 'verified_human', 'flagged_ai', 'rejected_ai')),
  ADD COLUMN IF NOT EXISTS copyright_status TEXT NOT NULL DEFAULT 'clear'
    CHECK (copyright_status IN ('clear', 'under_review', 'struck')),
  ADD COLUMN IF NOT EXISTS copyright_note TEXT;

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS ads_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS min_subscribers_for_ads INTEGER NOT NULL DEFAULT 1000;

CREATE TABLE IF NOT EXISTS public.monetization_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  writer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.author_profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'needs_info', 'verified', 'rejected')),
  legal_full_name TEXT NOT NULL,
  country TEXT NOT NULL,
  government_id_type TEXT NOT NULL
    CHECK (government_id_type IN ('national_id', 'passport', 'drivers_license')),
  government_id_last4 TEXT NOT NULL,
  tax_id_last4 TEXT NOT NULL,
  residency_address TEXT NOT NULL,
  payout_channel TEXT NOT NULL CHECK (payout_channel IN ('mpesa', 'bank')),
  payout_account_masked TEXT NOT NULL,
  portfolio_url TEXT,
  human_authored_declaration BOOLEAN NOT NULL DEFAULT FALSE,
  copyright_ownership_declaration BOOLEAN NOT NULL DEFAULT FALSE,
  identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
  tax_verified BOOLEAN NOT NULL DEFAULT FALSE,
  payout_verified BOOLEAN NOT NULL DEFAULT FALSE,
  original_work_verified BOOLEAN NOT NULL DEFAULT FALSE,
  compliance_score INTEGER NOT NULL DEFAULT 0 CHECK (compliance_score BETWEEN 0 AND 100),
  review_note TEXT,
  reviewed_by TEXT,
  reviewed_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ad_pricing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  placement TEXT NOT NULL,
  description TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 14,
  price_usd_cents INTEGER NOT NULL CHECK (price_usd_cents >= 0),
  price_kes_cents INTEGER NOT NULL CHECK (price_kes_cents >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_name TEXT NOT NULL,
  advertiser_email TEXT NOT NULL,
  company_name TEXT NOT NULL,
  target_url TEXT NOT NULL,
  headline TEXT NOT NULL,
  summary TEXT NOT NULL,
  placement TEXT NOT NULL,
  plan_id uuid NOT NULL REFERENCES public.ad_pricing_plans(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'KES')),
  amount_usd_cents INTEGER NOT NULL,
  amount_kes_cents INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  payment_reference TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN ('pending_review', 'active', 'paused', 'rejected', 'completed')),
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  review_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.monetization_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_pricing_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_monetization_status ON public.monetization_applications(status);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_status ON public.ad_campaigns(status);

INSERT INTO public.ad_pricing_plans (id, code, name, placement, description, duration_days, price_usd_cents, price_kes_cents, active)
VALUES
  ('00000000-0000-0000-0000-000000000101', 'homepage_spotlight', 'Homepage Spotlight', 'Hero Showcase & Featured Rail', 'High-visibility sponsorship card featured beneath the hero shelf across desktop and mobile.', 14, 15000, 1935000, TRUE),
  ('00000000-0000-0000-0000-000000000102', 'category_banner', 'Category Banner', 'Discover & Genre Catalogs', 'Clean editorial sponsor slot positioned inside your chosen reading or audio category.', 30, 9500, 1225500, TRUE),
  ('00000000-0000-0000-0000-000000000103', 'audio_pre_roll', 'Audio Companion Spot', 'Audiobook Pre-Roll Card', 'Brief sponsor card displayed before audiobook previews to engaged listening audiences.', 14, 12000, 1548000, TRUE),
  ('00000000-0000-0000-0000-000000000104', 'newsletter_feature', 'Editorial Newsletter Feature', 'Weekly Reader Dispatch', 'Dedicated sponsor placement inside the AQILI reader and writer email newsletter.', 7, 7500, 967500, TRUE)
ON CONFLICT (id) DO NOTHING;
