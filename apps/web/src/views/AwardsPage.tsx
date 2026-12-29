import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  CheckCircle2,
  CreditCard,
  Crown,
  Gift,
  Globe2,
  HeartHandshake,
  Landmark,
  Minus,
  Plus,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import {
  DEFAULT_VOTE_PRICE_KES_CENTS,
  DEFAULT_VOTE_PRICE_USD_CENTS,
  type AwardNomineeStanding,
  type AwardWithResults,
  type CurrencyCode,
} from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch, isSafeCheckoutUrl } from '../lib/api.ts';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../components/ui/chart.tsx';

const STANDINGS_CONFIG: ChartConfig = {
  votes: {
    label: 'Votes',
    color: '#CF432E',
  },
};

const BAR_COLORS = ['#CF432E', '#F4B49C', '#6F63D9', '#2C6E6A', '#C88D2E', '#475234'];
const VOTE_PACKS = [1, 5, 10, 25, 50];

function formatKes(cents: number): string {
  return `KES ${Math.round(cents / 100).toLocaleString('en-US')}`;
}

function formatUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatUsdExact(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getUnitCents(award: AwardWithResults, curr: CurrencyCode): number {
  return curr === 'USD'
    ? award.votePriceUsdCents || DEFAULT_VOTE_PRICE_USD_CENTS
    : award.votePriceKesCents || DEFAULT_VOTE_PRICE_KES_CENTS;
}

function formatAmount(cents: number, curr: CurrencyCode, exact = false): string {
  if (curr === 'USD') return exact ? formatUsdExact(cents) : formatUsd(cents);
  return formatKes(cents);
}

interface PendingVoteModal {
  award: AwardWithResults;
  nominee: AwardNomineeStanding;
}

export function AwardsPage() {
  const { user, currency, setCurrency, navigate, toast, openAuthorProfile } = useAqili();
  const [awards, setAwards] = useState<AwardWithResults[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [selectedAwardId, setSelectedAwardId] = useState<string | null>(null);

  // Paid vote modal state
  const [modal, setModal] = useState<PendingVoteModal | null>(null);
  const [votesCount, setVotesCount] = useState<number>(5);
  const [paymentMethod, setPaymentMethod] = useState<'paystack_mpesa' | 'paystack_card' | 'paystack_bank'>('paystack_card');
  const [submitting, setSubmitting] = useState(false);

  const loadAwards = async () => {
    try {
      const res = await apiFetch<{ awards: AwardWithResults[] }>('/awards');
      setAwards(res.awards);
      if (res.awards.length > 0 && !selectedAwardId) {
        setSelectedAwardId(res.awards[0].id);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load awards', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAwards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const categories = useMemo(
    () => Array.from(new Set(awards.map((a) => a.category))),
    [awards]
  );

  const visibleAwards = useMemo(() => {
    if (activeCategory === 'all') return awards;
    return awards.filter((a) => a.category === activeCategory);
  }, [awards, activeCategory]);

  const activeUnitLabel =
    currency === 'USD'
      ? `${formatUsd(DEFAULT_VOTE_PRICE_USD_CENTS)} USD`
      : formatKes(DEFAULT_VOTE_PRICE_KES_CENTS);

  const openVoteModal = (award: AwardWithResults, nominee: AwardNomineeStanding) => {
    if (!user) {
      toast(`Sign in to cast your ${activeUnitLabel} vote and receive a Paystack receipt`, 'info');
      navigate('/login');
      return;
    }
    setVotesCount(5);
    setPaymentMethod(currency === 'KES' ? 'paystack_mpesa' : 'paystack_card');
    setModal({ award, nominee });
  };

  const submitPaidVote = async () => {
    if (!modal) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        awards: AwardWithResults[];
        requiresRedirect?: boolean;
        authorizationUrl?: string;
        receipt?: {
          reference: string;
          votesCount: number;
          currency?: CurrencyCode;
          amountKesCents: number;
          amountUsdCents?: number;
          contestantName: string;
        };
      }>(`/awards/${modal.award.id}/vote`, {
        method: 'POST',
        body: JSON.stringify({
          authorId: modal.nominee.author.id,
          votesCount,
          paymentMethod,
          currency,
        }),
      });
      if (res.requiresRedirect && res.authorizationUrl) {
        if (!isSafeCheckoutUrl(res.authorizationUrl)) {
          throw new Error('Received an invalid payment checkout URL.');
        }
        window.location.assign(res.authorizationUrl);
        return;
      }
      setAwards(res.awards);
      setSelectedAwardId(modal.award.id);
      const totalStr =
        currency === 'USD'
          ? formatUsdExact(
              res.receipt?.amountUsdCents ?? votesCount * getUnitCents(modal.award, 'USD')
            )
          : formatKes(
              res.receipt?.amountKesCents ?? votesCount * getUnitCents(modal.award, 'KES')
            );
      toast(
        `${votesCount} vote${votesCount === 1 ? '' : 's'} cast for ${modal.nominee.author.name} (${totalStr}) · Receipt ${res.receipt?.reference || 'saved'}`,
        'success'
      );
      setModal(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to process vote payment', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const totalVotesAll = awards.reduce((sum, a) => sum + a.totalVotes, 0);
  const totalRaisedAllCents = awards.reduce(
    (sum, a) =>
      sum + (currency === 'USD' ? a.totalRaisedUsdCents || 0 : a.totalRaisedKesCents || 0),
    0
  );
  const openCount = awards.filter((a) => a.status === 'open').length;
  const activeAward =
    visibleAwards.find((a) => a.id === selectedAwardId) ||
    visibleAwards[0] ||
    awards[0];

  const chartData = (activeAward?.nominees || []).map((n, idx) => ({
    name: n.author.name.split(' ')[0],
    fullName: n.author.name,
    votes: n.votes,
    fill: n.isWinner ? '#C88D2E' : BAR_COLORS[idx % BAR_COLORS.length],
  }));

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-12 md:py-16">
      {/* Editorial Hero Header */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col xl:flex-row xl:items-end justify-between gap-8 pb-10 border-b border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-[#CF432E] dark:text-[#F4B49C] mb-3">
            <Trophy className="h-3.5 w-3.5" />
            <span>
              Global Writer Awards · {formatUsd(DEFAULT_VOTE_PRICE_USD_CENTS)} USD /{' '}
              {formatKes(DEFAULT_VOTE_PRICE_KES_CENTS)} Per Vote
            </span>
          </div>
          <h1 className="text-[38px] md:text-[50px] font-extrabold tracking-[-0.04em] leading-[1.03]">
            Vote, gift &amp; raise rising writers worldwide.
          </h1>
          <p className="mt-4 text-[15.5px] leading-relaxed text-[#5C5C63] dark:text-[#A19D97]">
            Every vote is{' '}
            <strong className="text-[#141414] dark:text-white">
              {currency === 'USD'
                ? `${formatUsdExact(DEFAULT_VOTE_PRICE_USD_CENTS)} USD`
                : formatKes(DEFAULT_VOTE_PRICE_KES_CENTS)}
            </strong>{' '}
            via Paystack (Card, M-Pesa, or Bank). Proceeds directly fund contestant awards, curated gifts, and publishing grants that help emerging independent writers rise globally.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 shrink-0">
          {[
            { label: 'Categories', value: awards.length, icon: Award },
            { label: 'Open Polls', value: openCount, icon: Vote },
            { label: 'Votes Cast', value: totalVotesAll.toLocaleString(), icon: Users },
            {
              label: 'Prize & Writer Fund',
              value: formatAmount(totalRaisedAllCents, currency, currency === 'USD'),
              icon: Gift,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[24px] bg-white dark:bg-[#19191F] border border-[#E6E6EA] dark:border-[#272730] px-4 py-4 min-w-[126px] card-depth-shadow"
            >
              <stat.icon className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C] mb-2" />
              <div className="text-[19px] font-extrabold tabular-nums truncate">{stat.value}</div>
              <div className="text-[11px] text-[#6E6E74] dark:text-[#96928C]">{stat.label}</div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Contestant Category Filter Strip + Currency Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-6 border-b border-[#E2E2E6] dark:border-[#242428]">
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-4 h-9 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                  : 'bg-black/[0.05] text-[#4F4F57] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:text-[#C0BCB5] dark:hover:bg-white/[0.11]'
              }`}
            >
              All Categories ({awards.length})
            </button>
            {categories.map((cat) => {
              const count = awards.filter((a) => a.category === cat).length;
              const selected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-4 h-9 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                      : 'bg-black/[0.05] text-[#4F4F57] hover:bg-black/[0.09] dark:bg-white/[0.06] dark:text-[#C0BCB5] dark:hover:bg-white/[0.11]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        )}

        <div
          className="inline-flex items-center p-1 rounded-full bg-white dark:bg-[#19191F] border border-[#E2E2E8] dark:border-[#2A2A34] card-depth-shadow shrink-0"
          role="group"
          aria-label="Voting currency"
        >
          <button
            type="button"
            onClick={() => setCurrency('USD')}
            className={`px-3.5 h-7 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer ${
              currency === 'USD'
                ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                : 'text-[#626268] dark:text-[#A19D97]'
            }`}
          >
            USD ($2)
          </button>
          <button
            type="button"
            onClick={() => setCurrency('KES')}
            className={`px-3.5 h-7 rounded-full text-[11.5px] font-bold transition-colors cursor-pointer ${
              currency === 'KES'
                ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                : 'text-[#626268] dark:text-[#A19D97]'
            }`}
          >
            KES (20)
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 py-16">
          {[0, 1].map((i) => (
            <div key={i} className="h-80 rounded-[28px] bg-[#E8E8ED] dark:bg-[#1B1B22] animate-pulse" />
          ))}
        </div>
      ) : visibleAwards.length === 0 ? (
        <div className="py-24 text-center">
          <Trophy className="h-10 w-10 mx-auto text-[#CF432E] dark:text-[#F4B49C] opacity-70 mb-4" />
          <h2 className="text-[22px] font-bold">No categories in this filter yet</h2>
          <p className="mt-2 text-[14px] text-[#6E6E74] dark:text-[#96928C]">
            Switch back to All Categories to view active polls and contestants.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.65fr] gap-10 mt-10 items-start">
          {/* Left: Award Voting Cards */}
          <div className="space-y-8">
            {visibleAwards.map((award, aIdx) => {
              const isSelected = activeAward?.id === award.id;
              const unitCents = getUnitCents(award, currency);
              const unitText = formatAmount(unitCents, currency);
              const raisedCents =
                currency === 'USD' ? award.totalRaisedUsdCents || 0 : award.totalRaisedKesCents || 0;
              return (
                <motion.section
                  key={award.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.4, delay: aIdx * 0.04 }}
                  onClick={() => setSelectedAwardId(award.id)}
                  className={`rounded-[28px] p-6 md:p-8 border transition-all bg-white dark:bg-[#16161C] card-depth-shadow cursor-pointer ${
                    isSelected
                      ? 'border-[#CF432E]/50 dark:border-[#F4B49C]/40'
                      : 'border-[#E6E6EA] dark:border-[#26262F] hover:border-[#CF432E]/30'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#ECEBE7] dark:border-[#25252E]">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
                        <span className="text-[#CF432E] dark:text-[#F4B49C]">{award.category}</span>
                        <span className="text-[#A1A1AA]">·</span>
                        <span className="text-[#6E6E74] dark:text-[#96928C]">{award.season}</span>
                        <span className="text-[#A1A1AA]">·</span>
                        <span className="text-[#141414] dark:text-white tabular-nums">
                          {unitText} / vote
                        </span>
                        <span
                          className={`ml-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider ${
                            award.status === 'open'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {award.status === 'open' ? 'Voting Open' : 'Closed'}
                        </span>
                      </div>
                      <h2 className="text-[24px] md:text-[28px] font-extrabold tracking-tight mt-2">
                        {award.title}
                      </h2>
                      <p className="mt-2 text-[14px] text-[#5C5C63] dark:text-[#A19D97] max-w-2xl leading-relaxed">
                        {award.description}
                      </p>
                      {award.prizeGiftNote && (
                        <div className="mt-3 inline-flex items-center gap-2 text-[12px] font-medium text-[#CF432E] dark:text-[#F4B49C]">
                          <Gift className="h-3.5 w-3.5 shrink-0" />
                          <span>{award.prizeGiftNote}</span>
                        </div>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[24px] font-extrabold tabular-nums leading-none">
                        {award.totalVotes.toLocaleString()} votes
                      </div>
                      <div className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums mt-1.5">
                        {formatAmount(raisedCents, currency, currency === 'USD')} raised
                      </div>
                    </div>
                  </div>

                  {/* Nominees grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                    {award.nominees.map((nominee) => {
                      const isVoted = award.userVotedAuthorId === nominee.author.id;
                      const nomineeRaised =
                        currency === 'USD'
                          ? nominee.amountRaisedUsdCents || 0
                          : nominee.amountRaisedKesCents || 0;
                      return (
                        <div
                          key={nominee.author.id}
                          className={`rounded-[24px] p-4 border transition-all card-depth-shadow ${
                            nominee.isWinner
                              ? 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-400/50'
                              : isVoted
                                ? 'bg-[#CF432E]/[0.06] dark:bg-[#F4B49C]/10 border-[#CF432E]/45 dark:border-[#F4B49C]/45'
                                : 'bg-[#F8F8FA] dark:bg-[#1E1E26] border-transparent hover:border-black/10 dark:hover:border-white/10'
                          }`}
                        >
                          <div className="flex items-start gap-3.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAuthorProfile(nominee.author);
                              }}
                              title={`View ${nominee.author.name}'s profile and books`}
                              className="cursor-pointer"
                            >
                              <AuthorAvatar author={nominee.author} size="lg" ring />
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openAuthorProfile(nominee.author);
                                  }}
                                  title={`View ${nominee.author.name}'s profile and books`}
                                  className="text-[15px] font-bold truncate hover:text-[#CF432E] dark:hover:text-[#F4B49C] hover:underline cursor-pointer transition-colors"
                                >
                                  {nominee.author.name}
                                </button>
                                {nominee.isWinner && (
                                  <Crown className="h-4 w-4 text-amber-500 shrink-0" />
                                )}
                              </div>
                              <p className="text-[12px] text-[#626268] dark:text-[#A19D97] truncate">
                                {nominee.author.headline}
                              </p>

                              {/* Animated share bar */}
                              <div className="mt-3">
                                <div className="flex items-center justify-between text-[11px] font-semibold tabular-nums mb-1">
                                  <span>
                                    {nominee.votes} votes ·{' '}
                                    {formatAmount(nomineeRaised, currency, currency === 'USD')}
                                  </span>
                                  <span className="text-[#CF432E] dark:text-[#F4B49C]">
                                    {nominee.sharePct}%
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${nominee.sharePct}%` }}
                                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                                    className={`h-full rounded-full ${
                                      nominee.isWinner
                                        ? 'bg-amber-500'
                                        : isVoted
                                          ? 'bg-[#CF432E] dark:bg-[#F4B49C]'
                                          : 'bg-[#141414]/65 dark:bg-white/45'
                                    }`}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-[#6E6E74] dark:text-[#96928C] truncate">
                              {nominee.isWinner
                                ? 'Official Winner'
                                : `${nominee.author.publicationsCount} works · ${nominee.author.ratingAvg.toFixed(1)}★`}
                            </span>
                            {award.status === 'open' && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openVoteModal(award, nominee);
                                }}
                                className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                                  isVoted
                                    ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                                    : 'bg-white dark:bg-[#272732] border border-black/10 dark:border-white/15 hover:bg-[#141414] hover:text-white dark:hover:bg-white dark:hover:text-[#111111]'
                                }`}
                              >
                                {isVoted ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Vote Again</span>
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="h-3.5 w-3.5" />
                                    <span>Vote · {unitText}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.section>
              );
            })}
          </div>

          {/* Right: Sticky Live Standings Chart + Global Writer Impact Card */}
          <aside className="xl:sticky xl:top-24 space-y-5">
            {activeAward && (
              <div className="rounded-[28px] p-6 bg-white dark:bg-[#16161C] border border-[#E6E6EA] dark:border-[#26262F] card-depth-shadow">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C]">
                    Live Standings
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatAmount(
                      currency === 'USD'
                        ? activeAward.totalRaisedUsdCents || 0
                        : activeAward.totalRaisedKesCents || 0,
                      currency,
                      currency === 'USD'
                    )}
                  </span>
                </div>
                <h3 className="text-[18px] font-bold mb-5">{activeAward.title}</h3>

                <ChartContainer config={STANDINGS_CONFIG} className="h-[260px] w-full">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid horizontal={false} strokeDasharray="3 3" opacity={0.35} />
                    <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                    <YAxis
                      dataKey="name"
                      type="category"
                      width={74}
                      tickLine={false}
                      axisLine={false}
                    />
                    <ChartTooltip
                      cursor={{ fill: 'rgba(127,127,127,0.08)' }}
                      content={
                        <ChartTooltipContent
                          valueFormatter={(v) => `${v} vote${v === 1 ? '' : 's'}`}
                        />
                      }
                    />
                    <Bar dataKey="votes" radius={[0, 10, 10, 0]} maxBarSize={28}>
                      {chartData.map((entry, idx) => (
                        <Cell key={`${entry.name}-${idx}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>

                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="mt-5 w-full h-11 rounded-full bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[13px] font-semibold cursor-pointer"
                  >
                    Sign in to vote ({activeUnitLabel} / vote)
                  </button>
                )}
              </div>
            )}

            <div className="rounded-[28px] p-5 bg-[#FAF4F0] dark:bg-[#1D191B] border border-[#EED9CE] dark:border-[#3A2C2E] text-[13px] leading-relaxed text-[#5C4942] dark:text-[#D5C3BC] space-y-3 card-depth-shadow">
              <div className="flex items-center gap-2 font-bold text-[#141414] dark:text-[#F5F3F0]">
                <HeartHandshake className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                <span>Where your {activeUnitLabel} vote goes</span>
              </div>
              <p>
                Every paid vote supports contestant gifts, cash awards, and publishing grants that help rising independent writers grow globally.
              </p>
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C]">
                <Globe2 className="h-3.5 w-3.5" />
                <span>Empowering global voices across every genre</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ============ PAID VOTE CHECKOUT MODAL (USD $2 / KES 20 PER VOTE) ============ */}
      <AnimatePresence>
        {modal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Cast Paid Vote"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !submitting && setModal(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-[460px] rounded-[28px] bg-white dark:bg-[#17171D] border border-[#E6E6EC] dark:border-[#2A2A35] card-depth-shadow overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#ECEEF3] dark:border-[#24242F]">
                <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C]">
                  <Trophy className="h-4 w-4" />
                  <span>Support Contestant</span>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModal(null)}
                  className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {/* Contestant Info */}
                <div className="flex items-center gap-4 p-3.5 rounded-[20px] bg-[#F7F7FA] dark:bg-[#1E1E27]">
                  <AuthorAvatar author={modal.nominee.author} size="lg" ring />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-[#CF432E] dark:text-[#F4B49C] uppercase tracking-wider">
                      {modal.award.category}
                    </div>
                    <div className="text-[17px] font-extrabold truncate">
                      {modal.nominee.author.name}
                    </div>
                    <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C] truncate">
                      {modal.award.title}
                    </div>
                  </div>
                </div>

                {/* Currency Toggle */}
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold">Checkout Currency</span>
                  <div className="inline-flex items-center p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07]">
                    <button
                      type="button"
                      onClick={() => setCurrency('USD')}
                      className={`px-3 h-7 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                        currency === 'USD'
                          ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                          : 'text-[#626268] dark:text-[#A19D97]'
                      }`}
                    >
                      USD · {formatUsd(getUnitCents(modal.award, 'USD'))}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency('KES')}
                      className={`px-3 h-7 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                        currency === 'KES'
                          ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                          : 'text-[#626268] dark:text-[#A19D97]'
                      }`}
                    >
                      KES · {formatKes(getUnitCents(modal.award, 'KES'))}
                    </button>
                  </div>
                </div>

                {/* Quantity Selector */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold">Number of votes</span>
                    <span className="text-[#6E6E74] dark:text-[#96928C] tabular-nums">
                      {formatAmount(getUnitCents(modal.award, currency), currency, currency === 'USD')} per vote
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {VOTE_PACKS.map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setVotesCount(qty)}
                        className={`h-9 rounded-xl text-[12.5px] font-bold tabular-nums transition-colors cursor-pointer ${
                          votesCount === qty
                            ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                            : 'bg-black/[0.05] dark:bg-white/[0.07] hover:bg-black/[0.1] dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        {qty}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border border-[#E2E2E8] dark:border-[#2C2C38] px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setVotesCount((c) => Math.max(1, c - 1))}
                      className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                      aria-label="Decrease votes"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={votesCount}
                      onChange={(e) => {
                        const n = Math.floor(Number(e.target.value));
                        if (!Number.isNaN(n)) setVotesCount(Math.min(100, Math.max(1, n)));
                      }}
                      aria-label="Custom vote count"
                      className="w-24 text-center text-[18px] font-extrabold bg-transparent focus:outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setVotesCount((c) => Math.min(100, c + 1))}
                      className="h-8 w-8 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                      aria-label="Increase votes"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Paystack Channel */}
                <div className="space-y-2">
                  <span className="text-[12px] font-semibold">Paystack Payment Method</span>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'paystack_card' as const, label: 'Card', icon: CreditCard },
                      { id: 'paystack_mpesa' as const, label: 'M-Pesa', icon: Smartphone },
                      { id: 'paystack_bank' as const, label: 'Bank', icon: Landmark },
                    ].map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => setPaymentMethod(ch.id)}
                        className={`h-11 rounded-xl border text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          paymentMethod === ch.id
                            ? 'border-[#CF432E] bg-[#CF432E]/10 text-[#CF432E] dark:border-[#F4B49C] dark:bg-[#F4B49C]/15 dark:text-[#F4B49C]'
                            : 'border-[#E2E2E8] dark:border-[#2C2C38] text-[#5C5C63] dark:text-[#A19D97]'
                        }`}
                      >
                        <ch.icon className="h-3.5 w-3.5" />
                        <span>{ch.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Summary & CTA */}
                <div className="rounded-2xl bg-[#FAF4F0] dark:bg-[#1E191B] border border-[#EED9CE] dark:border-[#3A2C2E] px-4 py-3 flex items-center justify-between">
                  <div className="text-[12px] text-[#5C4942] dark:text-[#D5C3BC]">
                    <div className="font-semibold">Total Contribution</div>
                    <div>Funds contestant gifts &amp; rising writers</div>
                  </div>
                  <div className="text-[22px] font-extrabold tabular-nums text-[#CF432E] dark:text-[#F4B49C]">
                    {formatAmount(
                      votesCount * getUnitCents(modal.award, currency),
                      currency,
                      currency === 'USD'
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void submitPaidVote()}
                  className="w-full h-12 rounded-2xl bg-[#CF432E] hover:bg-[#B73825] dark:bg-[#F4B49C] dark:hover:bg-[#F7C5B2] text-white dark:text-[#111111] text-[13.5px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Processing Paystack vote...'
                    : `Pay ${formatAmount(
                        votesCount * getUnitCents(modal.award, currency),
                        currency,
                        currency === 'USD'
                      )} & Cast ${votesCount} Vote${votesCount === 1 ? '' : 's'}`}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
