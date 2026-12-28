-- ============================================================================
-- Migration 0005: KES 20 Paid Award Voting, Prize Gift Fund & Global Categories
-- Compatible with PostgreSQL 15+ / Supabase
-- ============================================================================

ALTER TABLE public.writer_awards
  ADD COLUMN IF NOT EXISTS vote_price_kes_cents INTEGER NOT NULL DEFAULT 2000 CHECK (vote_price_kes_cents > 0),
  ADD COLUMN IF NOT EXISTS prize_gift_note TEXT;

ALTER TABLE public.award_votes
  DROP CONSTRAINT IF EXISTS award_votes_award_id_user_id_key;

ALTER TABLE public.award_votes
  ADD COLUMN IF NOT EXISTS voter_name TEXT,
  ADD COLUMN IF NOT EXISTS votes_count INTEGER NOT NULL DEFAULT 1 CHECK (votes_count BETWEEN 1 AND 100),
  ADD COLUMN IF NOT EXISTS unit_price_kes_cents INTEGER NOT NULL DEFAULT 2000 CHECK (unit_price_kes_cents > 0),
  ADD COLUMN IF NOT EXISTS amount_kes_cents INTEGER NOT NULL DEFAULT 2000 CHECK (amount_kes_cents > 0),
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'paystack_mpesa',
  ADD COLUMN IF NOT EXISTS payment_reference TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'pending', 'seed'));

CREATE INDEX IF NOT EXISTS idx_award_votes_payment_ref ON public.award_votes(payment_reference);
CREATE INDEX IF NOT EXISTS idx_award_votes_award_author ON public.award_votes(award_id, author_id);
CREATE INDEX IF NOT EXISTS idx_writer_awards_category ON public.writer_awards(category);

ALTER TABLE public.platform_settings
  ADD COLUMN IF NOT EXISTS vote_price_kes_cents INTEGER NOT NULL DEFAULT 2000;
