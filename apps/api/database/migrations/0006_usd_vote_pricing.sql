-- ============================================================================
-- Migration 0006: USD $2.00 Voting Pricing Alongside KES 20
-- Compatible with PostgreSQL 15+ / Supabase
-- ============================================================================

ALTER TABLE public.writer_awards
  ADD COLUMN IF NOT EXISTS vote_price_usd_cents INTEGER NOT NULL DEFAULT 200 CHECK (vote_price_usd_cents > 0);

ALTER TABLE public.award_votes
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'KES')),
  ADD COLUMN IF NOT EXISTS unit_price_usd_cents INTEGER NOT NULL DEFAULT 200 CHECK (unit_price_usd_cents > 0),
  ADD COLUMN IF NOT EXISTS amount_usd_cents INTEGER NOT NULL DEFAULT 200 CHECK (amount_usd_cents > 0);

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS vote_price_usd_cents INTEGER NOT NULL DEFAULT 200;
