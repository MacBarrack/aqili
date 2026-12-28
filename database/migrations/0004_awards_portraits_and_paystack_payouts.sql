-- 0004_awards_portraits_and_paystack_payouts.sql
-- Adds writer awards & voting tables, author portrait URLs, publication review/payment
-- confirmation columns, and Paystack payout transfer ledger fields.

alter table public.author_profiles
  add column if not exists portrait_url text;

alter table public.publications
  add column if not exists payment_confirmed boolean not null default false,
  add column if not exists payment_reference text,
  add column if not exists payment_confirmed_at timestamptz,
  add column if not exists reviewed_by text,
  add column if not exists reviewed_at timestamptz;

alter table public.payout_requests
  add column if not exists paystack_reference text,
  add column if not exists paystack_transfer_code text,
  add column if not exists paystack_recipient_code text,
  add column if not exists paystack_channel text
    check (paystack_channel in ('mpesa', 'bank', 'mobile_money')),
  add column if not exists paystack_paid_at timestamptz,
  add column if not exists processed_by text;

create table if not exists public.writer_awards (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  season text not null,
  description text not null default '',
  nominee_author_ids uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'closed')),
  winner_author_id uuid references public.author_profiles(id) on delete set null,
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.award_votes (
  id uuid primary key default gen_random_uuid(),
  award_id uuid not null references public.writer_awards(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  author_id uuid not null references public.author_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (award_id, user_id)
);

create index if not exists idx_award_votes_award on public.award_votes(award_id);
create index if not exists idx_award_votes_author on public.award_votes(author_id);
create index if not exists idx_publications_payment_confirmed on public.publications(status, payment_confirmed);
create index if not exists idx_payouts_paystack_ref on public.payout_requests(paystack_reference);

alter table public.writer_awards enable row level security;
alter table public.award_votes enable row level security;

drop policy if exists "Public can read writer awards" on public.writer_awards;
create policy "Public can read writer awards"
  on public.writer_awards for select
  using (true);

drop policy if exists "Admins manage writer awards" on public.writer_awards;
create policy "Admins manage writer awards"
  on public.writer_awards for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated users can vote once per award" on public.award_votes;
create policy "Authenticated users can vote once per award"
  on public.award_votes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own award vote" on public.award_votes;
create policy "Users can update their own award vote"
  on public.award_votes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can read award vote tallies" on public.award_votes;
create policy "Users can read award vote tallies"
  on public.award_votes for select
  using (true);
