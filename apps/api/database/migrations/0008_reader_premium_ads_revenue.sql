-- Reader Premium, ad delivery, and advertising revenue share entitlement tables.

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS reader_premium_usd_cents integer NOT NULL DEFAULT 799,
  ADD COLUMN IF NOT EXISTS reader_premium_kes_cents integer NOT NULL DEFAULT 103071,
  ADD COLUMN IF NOT EXISTS reader_premium_trial_days integer NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS ads_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS min_subscribers_for_ads integer NOT NULL DEFAULT 1000;

CREATE TABLE IF NOT EXISTS public.reader_premium_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'active', 'past_due', 'cancelled', 'expired')),
  amount_usd_cents integer NOT NULL DEFAULT 0 CHECK (amount_usd_cents >= 0),
  amount_kes_cents integer NOT NULL DEFAULT 0 CHECK (amount_kes_cents >= 0),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'KES')),
  trial_ends_at timestamptz,
  current_period_end timestamptz NOT NULL,
  provider text NOT NULL DEFAULT 'paystack',
  provider_reference text,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_reader_premium
  ON public.reader_premium_subscriptions(user_id)
  WHERE status IN ('trial', 'active');

CREATE TABLE IF NOT EXISTS public.ad_revenue_share_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  writer_id uuid NOT NULL REFERENCES public.author_profiles(id) ON DELETE CASCADE,
  publication_id uuid REFERENCES public.publications(id) ON DELETE CASCADE,
  eligible boolean NOT NULL DEFAULT false,
  share_pct numeric(5,2) NOT NULL DEFAULT 0 CHECK (share_pct >= 0 AND share_pct <= 100),
  eligible_formats jsonb NOT NULL DEFAULT '[]'::jsonb,
  minimum_payout_usd_cents integer NOT NULL DEFAULT 10000 CHECK (minimum_payout_usd_cents >= 0),
  reporting_period text NOT NULL DEFAULT 'monthly',
  payment_schedule text NOT NULL DEFAULT 'monthly',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ad_revenue_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publication_id uuid NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  writer_id uuid NOT NULL REFERENCES public.author_profiles(id) ON DELETE CASCADE,
  campaign_id uuid,
  ad_format text NOT NULL,
  gross_revenue_usd_cents integer NOT NULL DEFAULT 0,
  writer_share_pct numeric(5,2) NOT NULL DEFAULT 0,
  estimated_writer_earnings_usd_cents integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'estimated'
    CHECK (status IN ('estimated', 'confirmed', 'paid')),
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ad_frequency_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  campaign_id uuid,
  placement text NOT NULL,
  event_type text NOT NULL
    CHECK (event_type IN ('served', 'impression', 'click', 'completed', 'skipped', 'dismissed')),
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.has_active_reader_premium(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.reader_premium_subscriptions s
    WHERE s.user_id = target_user_id
      AND s.status IN ('trial', 'active')
      AND s.current_period_end > now()
  );
$$;

ALTER TABLE public.reader_premium_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_revenue_share_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_revenue_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_frequency_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reader_premium_owner ON public.reader_premium_subscriptions;
CREATE POLICY reader_premium_owner ON public.reader_premium_subscriptions
  FOR ALL USING (user_id = auth.uid() OR public.is_admin());
