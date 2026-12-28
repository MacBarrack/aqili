import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import {
  ArrowRight,
  Award,
  BookOpen,
  CreditCard,
  Crown,
  Headphones,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_VOTE_PRICE_KES_CENTS,
  DEFAULT_VOTE_PRICE_USD_CENTS,
  computeEffectivePrice,
  type AwardWithResults,
  type Publication,
} from '../../shared/types.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AudioEqualizer } from '../components/AudioEqualizer.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import { BookCover } from '../components/BookCover.tsx';
import { PublicationCard } from '../components/PublicationCard.tsx';

const HERO_AUTO_MS = 4500;

type HeroFormatFilter = 'all' | 'ebook' | 'audiobook' | 'bundle';

const HERO_FORMAT_TABS: { id: HeroFormatFilter; label: string; icon: typeof Sparkles }[] = [
  { id: 'all', label: 'Top Picks', icon: Sparkles },
  { id: 'ebook', label: 'Ebooks', icon: BookOpen },
  { id: 'audiobook', label: 'Audiobooks', icon: Headphones },
  { id: 'bundle', label: 'Bundles', icon: Layers },
];

function rankByPremiumAndRating(items: Publication[]): Publication[] {
  return [...items].sort((a, b) => {
    const premDiff = Number(Boolean(b.authorIsPremium)) - Number(Boolean(a.authorIsPremium));
    if (premDiff !== 0) return premDiff;
    if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
    if (b.ratingCount !== a.ratingCount) return b.ratingCount - a.ratingCount;
    return (a.featuredRank ?? 99) - (b.featuredRank ?? 99);
  });
}

function formatVoteUnit(
  award: AwardWithResults | undefined,
  currency: 'USD' | 'KES'
): string {
  if (currency === 'USD') {
    const cents = award?.votePriceUsdCents ?? DEFAULT_VOTE_PRICE_USD_CENTS;
    return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
  }
  const cents = award?.votePriceKesCents ?? DEFAULT_VOTE_PRICE_KES_CENTS;
  return `KES ${Math.round(cents / 100).toLocaleString('en-US')}`;
}

function formatAwardRaised(
  award: AwardWithResults,
  currency: 'USD' | 'KES'
): string {
  if (currency === 'USD') {
    return `$${((award.totalRaisedUsdCents || 0) / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `KES ${Math.round((award.totalRaisedKesCents || 0) / 100).toLocaleString('en-US')}`;
}

const STORY_STEPS = [
  {
    index: '01',
    icon: ShieldCheck,
    title: 'Editorial Review & Payment Gate',
    subtitle: 'Every paid release is verified before launch.',
    body: 'Before any paid ebook or audiobook goes live in the marketplace, editors review rights and metadata and confirm payment settlement—protecting both readers and writers.',
    accent: 'from-[#CF432E]/15 via-[#F4B49C]/10 to-transparent',
    iconColor: 'text-[#CF432E] dark:text-[#F4B49C]',
  },
  {
    index: '02',
    icon: Headphones,
    title: 'Synced Ebooks & Studio Audio',
    subtitle: 'Read on the page, listen on the move.',
    body: 'Seamless chaptered ebooks and audiobooks share bookmarks, progress tracking, and crisp playback controls with zero buffering lag across desktop and mobile.',
    accent: 'from-[#2C6E6A]/15 via-[#73B9B3]/10 to-transparent',
    iconColor: 'text-[#2C6E6A] dark:text-[#73B9B3]',
  },
  {
    index: '03',
    icon: Trophy,
    title: 'Community Writer Awards',
    subtitle: 'Celebrate standout authors with live voting.',
    body: 'Readers vote directly for their favorite independent authors and audio storytellers each season, funding contestant gifts and helping rising writers grow globally.',
    accent: 'from-[#C88D2E]/15 via-amber-400/10 to-transparent',
    iconColor: 'text-[#C88D2E] dark:text-amber-300',
  },
  {
    index: '04',
    icon: CreditCard,
    title: 'Paystack Payout Ledger',
    subtitle: 'Fast, traceable M-Pesa & bank settlements.',
    body: 'Writers earn in USD and KES with transparent commissions. Every approved payout is tracked inside the console with Paystack transfer references and timestamps.',
    accent: 'from-[#6F63D9]/15 via-indigo-400/10 to-transparent',
    iconColor: 'text-[#6F63D9] dark:text-indigo-300',
  },
];

export function HomePage() {
  const {
    publications,
    offers,
    authors,
    currency,
    settings,
    navigate,
    audio,
    playAudiobook,
    toggleAudioPlay,
    openReader,
    openAuthorProfile,
  } = useAqili();
  const [heroFormat, setHeroFormat] = useState<HeroFormatFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  const [awards, setAwards] = useState<AwardWithResults[]>([]);
  const stickyRef = useRef<HTMLElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: stickyRef,
    offset: ['start start', 'end end'],
  });
  const railScaleY = useTransform(scrollYProgress, [0, 1], [0.15, 1]);

  // Showcase titles ranked by writer Premium subscription first, then reader rating
  const heroItems = useMemo(() => {
    const filtered = publications.filter((p) => {
      if (heroFormat === 'all') return true;
      if (heroFormat === 'ebook') return p.format === 'ebook' || p.format === 'bundle';
      if (heroFormat === 'audiobook') return p.format === 'audiobook' || p.format === 'bundle';
      return p.format === 'bundle';
    });
    const ranked = rankByPremiumAndRating(filtered.length > 0 ? filtered : publications);
    return ranked.slice(0, 4);
  }, [publications, heroFormat]);

  // Reset to first ranked title cleanly when switching format tabs
  useEffect(() => {
    setActiveIndex(0);
    setProgressKey((k) => k + 1);
  }, [heroFormat]);

  const safeIdx = heroItems.length > 0 ? activeIndex % heroItems.length : 0;
  const activePub = heroItems[safeIdx];

  // Rotate items so the active/interchanging card ALWAYS occupies slot index 1 (the 2nd card position)
  const heroSlots = useMemo(() => {
    const n = heroItems.length;
    if (n === 0) return [];
    if (n === 1) {
      return [{ pub: heroItems[0], originalIdx: 0, slotPos: 0, isFocal: true }];
    }
    return Array.from({ length: n }, (_, slotPos) => {
      const originalIdx = (safeIdx - 1 + slotPos + n) % n;
      return {
        pub: heroItems[originalIdx],
        originalIdx,
        slotPos,
        isFocal: slotPos === 1,
      };
    });
  }, [heroItems, safeIdx]);

  // Auto-advance hero cards smoothly into the 2nd card focal slot; pauses on hover/focus
  useEffect(() => {
    if (isPaused || heroItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % heroItems.length);
      setProgressKey((k) => k + 1);
    }, HERO_AUTO_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, heroItems.length]);

  useEffect(() => {
    let alive = true;
    apiFetch<{ awards: AwardWithResults[] }>('/awards')
      .then((res) => {
        if (alive) setAwards(res.awards);
      })
      .catch(() => {
        /* public preview silently omits on failure */
      });
    return () => {
      alive = false;
    };
  }, []);

  const selectHeroSlide = (idx: number) => {
    setActiveIndex(idx);
    setProgressKey((k) => k + 1);
  };

  // Separate curated shelves for Ebooks and Audiobooks, ranked by Premium status & reader rating
  const topEbooks = useMemo(
    () =>
      rankByPremiumAndRating(publications.filter((p) => p.format !== 'audiobook')).slice(0, 4),
    [publications]
  );

  const topAudiobooks = useMemo(
    () =>
      rankByPremiumAndRating(publications.filter((p) => p.format !== 'ebook')).slice(0, 4),
    [publications]
  );

  const freeAndOffers = useMemo(() => {
    const offerIds = new Set(offers.filter((o) => o.status === 'active').map((o) => o.publicationId));
    return rankByPremiumAndRating(
      publications.filter((p) => p.isFree || offerIds.has(p.id))
    ).slice(0, 4);
  }, [publications, offers]);

  const progressPct = heroItems.length > 0 ? ((safeIdx + 1) / heroItems.length) * 100 : 25;
  const spotlightAward = awards.find((a) => a.status === 'open') || awards[0];
  const voteUnitLabel = formatVoteUnit(spotlightAward, currency);

  return (
    <div className="bg-[#F2F2F4] dark:bg-[#000000]">
      {/* ============ SIGNATURE AUTO-INTERCHANGING HERO SHOWCASE ============ */}
      <section
        className="mx-auto max-w-[1440px] px-6 md:px-12 pt-4 pb-16 md:pt-8 md:pb-24"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
      >
        {/* Minimal Format Switcher — Books / Ebooks / Audiobooks / Bundles */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-8">
          <div
            className="inline-flex items-center gap-1 overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Filter hero showcase format"
          >
            {HERO_FORMAT_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = heroFormat === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setHeroFormat(tab.id)}
                  className={`relative h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'text-white dark:text-[#111111]'
                      : 'text-[#5C5C63] hover:text-[#141414] dark:text-[#A19D97] dark:hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="hero-format-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#141414] dark:bg-[#F4B49C] shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6B6B72] dark:text-[#96928C]">
            <Crown className="h-3.5 w-3.5 text-[#C88D2E] dark:text-amber-300" />
            <span>Ranked by reader rating &amp; Premium writers</span>
          </span>
        </div>

        {heroSlots.length > 0 && activePub && (
          <div className="relative">
            {/* Cards interchange so the 2nd card position (slot index 1) is always the large focal spotlight */}
            <div
              className={`grid gap-4 md:gap-5 items-center relative lg:py-10 ${
                heroSlots.length >= 4
                  ? 'grid-cols-2 lg:grid-cols-4'
                  : heroSlots.length === 3
                    ? 'grid-cols-2 lg:grid-cols-3'
                    : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {heroSlots.map(({ pub, originalIdx, isFocal }) => {
                const price = computeEffectivePrice(pub, offers, currency, settings.kesPerUsd);

                return (
                  <motion.div
                    key={pub.id}
                    layout="position"
                    animate={{
                      scale: isFocal ? 1.03 : 0.94,
                      opacity: isFocal ? 1 : 0.88,
                    }}
                    transition={{
                      layout: { type: 'spring', stiffness: 250, damping: 28 },
                      scale: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
                      opacity: { duration: 0.35 },
                    }}
                    className={`relative will-change-transform ${
                      isFocal
                        ? 'z-20 lg:scale-[1.16] lg:origin-center col-span-2 lg:col-span-1 order-first lg:order-none'
                        : 'z-10 hover:opacity-100 cursor-pointer'
                    }`}
                    onClick={() => {
                      if (!isFocal) selectHeroSlide(originalIdx);
                      else navigate(`/books/${pub.slug}`);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (!isFocal) selectHeroSlide(originalIdx);
                        else navigate(`/books/${pub.slug}`);
                      }
                    }}
                    aria-label={isFocal ? `Open ${pub.title}` : `Spotlight ${pub.title}`}
                  >
                    <div
                      className={`relative overflow-hidden transition-all duration-500 ${
                        isFocal
                          ? 'rounded-[28px] hero-card-shadow ring-1 ring-black/5 dark:ring-white/10'
                          : 'rounded-[24px] card-depth-shadow hover:-translate-y-1'
                      }`}
                    >
                      <BookCover
                        pub={pub}
                        aspect="square"
                        showOverlayText={isFocal}
                        eager
                        className="w-full"
                      />

                      {/* Premium & Rating Badge */}
                      <div
                        className={`absolute top-3.5 left-3.5 z-20 inline-flex items-center gap-1.5 rounded-full backdrop-blur-md bg-black/55 text-white font-semibold tabular-nums ${
                          isFocal ? 'px-2.5 py-1 text-[10.5px]' : 'px-2 py-0.5 text-[10px]'
                        }`}
                      >
                        {pub.authorIsPremium && (
                          <Crown className="h-3 w-3 text-amber-300 shrink-0" />
                        )}
                        <Star className="h-3 w-3 fill-[#F4B49C] text-[#F4B49C] shrink-0" />
                        <span>{pub.ratingCount > 0 ? pub.ratingAvg.toFixed(1) : 'New'}</span>
                      </div>

                      {!isFocal && (
                        <>
                          {pub.format !== 'ebook' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (audio.publication?.id === pub.id) toggleAudioPlay();
                                else playAudiobook(pub, 0, 0);
                              }}
                              aria-label={
                                audio.publication?.id === pub.id && audio.isPlaying
                                  ? `Pause ${pub.title}`
                                  : `Play audio preview for ${pub.title}`
                              }
                              className={`absolute top-3.5 right-3.5 h-8 px-2.5 rounded-full backdrop-blur-md inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wide transition-all cursor-pointer z-20 ${
                                audio.publication?.id === pub.id && audio.isPlaying
                                  ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                                  : 'bg-black/65 text-white hover:bg-[#CF432E] dark:hover:bg-[#F4B49C] dark:hover:text-[#111111]'
                              }`}
                            >
                              <AudioEqualizer
                                active={audio.publication?.id === pub.id && audio.isPlaying}
                                bars={3}
                                size="xs"
                                colorClass={
                                  audio.publication?.id === pub.id && audio.isPlaying
                                    ? 'bg-white dark:bg-[#111111]'
                                    : 'bg-[#F4B49C]'
                                }
                              />
                              {audio.publication?.id === pub.id && audio.isPlaying ? (
                                <Pause className="h-3 w-3 fill-current" />
                              ) : (
                                <Play className="h-3 w-3 fill-current" />
                              )}
                            </button>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex flex-col justify-end p-4 lg:p-5">
                            <span className="text-[11px] font-medium text-white/80 truncate">
                              {pub.authorName}
                            </span>
                            <span className="text-[14px] lg:text-[15px] font-bold text-white leading-tight line-clamp-1">
                              {pub.title}
                            </span>
                          </div>
                        </>
                      )}

                      {isFocal && (
                        <>
                          {pub.format !== 'ebook' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (audio.publication?.id === pub.id) toggleAudioPlay();
                                else playAudiobook(pub, 0, 0);
                              }}
                              aria-label={
                                audio.publication?.id === pub.id && audio.isPlaying
                                  ? `Pause ${pub.title}`
                                  : `Play audio preview for ${pub.title}`
                              }
                              className={`absolute top-3.5 right-3.5 h-9 px-3 rounded-full backdrop-blur-md inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide shadow-lg transition-all cursor-pointer z-20 ${
                                audio.publication?.id === pub.id && audio.isPlaying
                                  ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                                  : 'bg-black/70 text-white hover:bg-[#CF432E] dark:hover:bg-[#F4B49C] dark:hover:text-[#111111]'
                              }`}
                            >
                              <AudioEqualizer
                                active={audio.publication?.id === pub.id && audio.isPlaying}
                                bars={4}
                                size="xs"
                                colorClass={
                                  audio.publication?.id === pub.id && audio.isPlaying
                                    ? 'bg-white dark:bg-[#111111]'
                                    : 'bg-[#F4B49C]'
                                }
                              />
                              {audio.publication?.id === pub.id && audio.isPlaying ? (
                                <>
                                  <span className="hidden sm:inline">Playing</span>
                                  <Pause className="h-3.5 w-3.5 fill-current" />
                                </>
                              ) : (
                                <>
                                  <span className="hidden sm:inline">
                                    {audio.publication?.id === pub.id ? 'Paused' : 'Listen'}
                                  </span>
                                  <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                                </>
                              )}
                            </button>
                          )}
                          <motion.div
                            key={`${pub.id}-overlay`}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                            className="absolute inset-x-0 bottom-0 p-5 md:p-6 flex flex-col justify-end"
                          >
                            <div className="mb-2 flex items-center gap-2">
                              <AqiliLogo variant="mark" size="sm" inverted />
                              <span className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#F4B49C]">
                                {pub.format === 'bundle'
                                  ? 'Ebook + Audio'
                                  : pub.format === 'audiobook'
                                    ? 'Audiobook'
                                    : 'Ebook'}
                                {pub.authorIsPremium && ' · Premium'}
                                {price.hasOffer && ` · ${price.offerLabel}`}
                              </span>
                            </div>
                            <h1
                              className="text-[24px] md:text-[26px] lg:text-[22px] font-bold tracking-[-0.025em] leading-[1.08] text-white"
                              style={{ textWrap: 'balance' }}
                            >
                              {pub.title}
                            </h1>
                            <p className="mt-1 text-[13px] lg:text-[12px] text-white/82 line-clamp-1">
                              {pub.subtitle}
                            </p>
                          </motion.div>
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Bottom Control Row */}
            <div className="mt-10 lg:mt-16 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
              <div className="max-w-lg space-y-4">
                <p
                  className="text-[28px] md:text-[34px] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#141414] dark:text-[#F5F3F0]"
                  style={{ textWrap: 'balance' }}
                >
                  {settings.homepageHeroTitle || 'Illuminate Your Mind.'}
                  <span className="block text-[#CF432E] dark:text-[#F4B49C]">
                    {settings.homepageHeroSubtitle || 'Read It. Hear It. Live It.'}
                  </span>
                </p>
                <p className="text-[15px] leading-relaxed text-[#5C5C63] dark:text-[#A19D97] max-w-md">
                  Discover top-rated ebooks and studio audiobooks from independent writers. Every card swaps smoothly into the spotlight based on reader ratings and Premium membership.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/books/${activePub.slug}`)}
                    className="h-11 px-6 rounded-full bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111111] dark:hover:bg-[#F7C5B2] text-white text-[13px] font-semibold tracking-wide transition-colors inline-flex items-center gap-2 cursor-pointer card-depth-shadow"
                  >
                    <span>Explore {activePub.title.split(' ').slice(0, 2).join(' ')}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {activePub.format !== 'ebook' ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (audio.publication?.id === activePub.id) toggleAudioPlay();
                        else playAudiobook(activePub, 0, 0);
                      }}
                      className={`h-11 px-5 rounded-full border text-[13px] font-semibold inline-flex items-center gap-2.5 transition-colors cursor-pointer ${
                        audio.publication?.id === activePub.id && audio.isPlaying
                          ? 'border-[#CF432E] text-[#CF432E] dark:border-[#F4B49C] dark:text-[#F4B49C]'
                          : 'border-[#CFCFD5] dark:border-[#34343A] hover:border-[#141414] dark:hover:border-[#F4B49C]'
                      }`}
                    >
                      {audio.publication?.id === activePub.id && audio.isPlaying ? (
                        <>
                          <AudioEqualizer active bars={4} size="xs" />
                          <span>Pause audio</span>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>
                            {audio.publication?.id === activePub.id ? 'Resume audio' : 'Preview audio'}
                          </span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openReader(activePub)}
                      className="h-11 px-5 rounded-full border border-[#CFCFD5] dark:border-[#34343A] hover:border-[#141414] dark:hover:border-[#F4B49C] text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Read sample</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openAuthorProfile(activePub.authorId)}
                    className="h-11 px-4 text-[13px] font-semibold text-[#5C5C63] dark:text-[#A19D97] hover:text-[#CF432E] dark:hover:text-[#F4B49C] underline decoration-dotted underline-offset-4 transition-colors cursor-pointer"
                  >
                    About {activePub.authorName.split(' ')[0]}
                  </button>
                </div>
              </div>

              {/* Animated Progress Track + Auto-play Toggle + Oversized Index */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 lg:gap-7">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsPaused((p) => !p)}
                    aria-label={isPaused ? 'Resume auto-play' : 'Pause auto-play'}
                    title={isPaused ? 'Resume auto-play' : 'Pause auto-play'}
                    className="h-9 w-9 rounded-full border border-[#D4D4DA] dark:border-[#313138] flex items-center justify-center text-[#141414] dark:text-[#F5F3F0] hover:border-[#CF432E] dark:hover:border-[#F4B49C] transition-colors cursor-pointer"
                  >
                    {isPaused ? <Play className="h-3.5 w-3.5 ml-0.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <div className="space-y-1.5">
                    <div className="w-48 md:w-56 h-[2px] rounded-full bg-[#D8D8DE] dark:bg-[#2E2E34] relative overflow-hidden">
                      <div
                        className="h-full bg-[#CF432E] dark:bg-[#F4B49C] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    {!isPaused && heroItems.length > 1 && (
                      <div className="w-48 md:w-56 h-[2px] rounded-full bg-black/5 dark:bg-white/5 overflow-hidden">
                        <motion.div
                          key={`${heroFormat}-${safeIdx}-${progressKey}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: HERO_AUTO_MS / 1000, ease: 'linear' }}
                          style={{ transformOrigin: '0% 50%' }}
                          className="h-full w-full bg-[#CF432E]/45 dark:bg-[#F4B49C]/45 will-change-transform"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="flex items-baseline gap-4 select-none"
                  role="tablist"
                  aria-label="Featured showcase slide"
                >
                  {heroItems.map((pub, idx) => {
                    const active = idx === safeIdx;
                    return (
                      <button
                        key={pub.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => selectHeroSlide(idx)}
                        className={`tabular-nums transition-all duration-200 cursor-pointer ${
                          active
                            ? 'text-[40px] font-extrabold leading-none text-[#141414] dark:text-white'
                            : 'text-[17px] font-medium text-[#A4A4AC] hover:text-[#141414] dark:text-[#66635E] dark:hover:text-[#F4B49C]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ============ SECTION 1: TOP RATED EBOOKS (SEPARATE SHOWCASE) ============ */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 border-t border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#CF432E] dark:text-[#F4B49C] mb-1">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Digital Books &amp; Bundles · Ranked by Rating &amp; Premium</span>
            </p>
            <h2 className="text-[26px] md:text-[32px] font-bold tracking-[-0.025em]">
              Top Rated Ebooks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/books')}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#141414] dark:text-[#F5F3F0] hover:text-[#CF432E] dark:hover:text-[#F4B49C] transition-colors cursor-pointer"
          >
            <span>Browse all ebooks</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {topEbooks.map((pub) => (
            <PublicationCard key={pub.id} pub={pub} aspect="portrait" />
          ))}
        </div>
      </motion.section>

      {/* ============ SECTION 2: STUDIO AUDIOBOOKS (SEPARATE SHOWCASE) ============ */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 border-t border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2C6E6A] dark:text-[#73B9B3] mb-1">
              <Headphones className="h-3.5 w-3.5" />
              <span>Chaptered Audio · Tap any card to play preview</span>
            </p>
            <h2 className="text-[26px] md:text-[32px] font-bold tracking-[-0.025em]">
              Studio Audiobooks
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/audiobooks')}
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#141414] dark:text-[#F5F3F0] hover:text-[#CF432E] dark:hover:text-[#F4B49C] transition-colors cursor-pointer"
          >
            <span>Browse all audiobooks</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {topAudiobooks.map((pub) => (
            <PublicationCard key={pub.id} pub={pub} aspect="square" />
          ))}
        </div>
      </motion.section>

      {/* ============ SECTION 3: STICKY SCROLL STORYTELLING ============ */}
      <section
        ref={stickyRef}
        className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 md:py-24 border-t border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-12 lg:gap-16 items-start">
          {/* Sticky left rail */}
          <div className="lg:sticky lg:top-28 space-y-6">
            <div className="flex items-start gap-5">
              <div className="hidden sm:block w-[3px] h-40 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden shrink-0 mt-1">
                <motion.div
                  style={{ scaleY: railScaleY, transformOrigin: '50% 0%' }}
                  className="w-full h-full bg-[#CF432E] dark:bg-[#F4B49C] will-change-transform"
                />
              </div>
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#CF432E] dark:text-[#F4B49C]">
                  Built For Serious Publishing
                </p>
                <h2
                  className="text-[30px] md:text-[40px] font-extrabold tracking-[-0.035em] leading-[1.06]"
                  style={{ textWrap: 'balance' }}
                >
                  From manuscript review to reader applause.
                </h2>
                <p className="text-[15px] leading-relaxed text-[#5C5C63] dark:text-[#A19D97] max-w-md">
                  Scroll through how AQILI safeguards quality, delivers smooth reading &amp; listening, celebrates creators through awards, and pays out transparently via Paystack.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/pricing')}
                    className="h-10 px-5 rounded-full bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[13px] font-semibold cursor-pointer card-depth-shadow"
                  >
                    Publish with AQILI
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/awards')}
                    className="h-10 px-5 rounded-full border border-[#CFCFD5] dark:border-[#34343A] text-[13px] font-semibold hover:border-[#CF432E] dark:hover:border-[#F4B49C] cursor-pointer"
                  >
                    Vote in Awards
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Scrolling stacked rounded feature cards with soft depth shadows */}
          <div className="space-y-6">
            {STORY_STEPS.map((step, idx) => (
              <motion.article
                key={step.index}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.5, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                className={`rounded-[28px] p-7 md:p-9 border border-[#E2E2E6] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] card-depth-shadow will-change-transform`}
              >
                <div className="flex items-center justify-between gap-4 mb-5">
                  <div className="h-12 w-12 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center">
                    <step.icon className={`h-6 w-6 ${step.iconColor}`} strokeWidth={1.9} />
                  </div>
                  <span className="text-[12px] font-bold tracking-[0.2em] text-black/35 dark:text-white/35 tabular-nums">
                    {step.index}
                  </span>
                </div>
                <h3 className="text-[22px] md:text-[25px] font-extrabold tracking-tight">
                  {step.title}
                </h3>
                <p className={`text-[13px] font-semibold mt-1 ${step.iconColor}`}>
                  {step.subtitle}
                </p>
                <p className="mt-3 text-[14px] md:text-[15px] leading-relaxed text-[#5C5C63] dark:text-[#B4B0A8]">
                  {step.body}
                </p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* ============ SECTION 4: COMMUNITY AWARDS & VOTING SPOTLIGHT ============ */}
      {spotlightAward && (
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 border-t border-[#E2E2E6] dark:border-[#242428]"
        >
          <div className="rounded-[32px] p-8 md:p-12 bg-[#141416] dark:bg-[#000000] text-white border border-white/10 dark:border-[#F4B49C] card-depth-shadow overflow-hidden relative">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.16em] uppercase text-[#F4B49C] mb-3">
                  <Award className="h-4 w-4" />
                  <span>
                    {spotlightAward.season} · {spotlightAward.category} · {voteUnitLabel} / vote
                  </span>
                </div>
                <h2 className="text-[28px] md:text-[38px] font-extrabold tracking-[-0.03em] leading-[1.08]">
                  {spotlightAward.title}
                </h2>
                <p className="mt-3 text-[15px] text-white/75 leading-relaxed">
                  {spotlightAward.description}{' '}
                  <span className="text-[#F4B49C] font-semibold">
                    Every {voteUnitLabel} vote funds contestant gifts &amp; rising writers globally
                    {(currency === 'USD'
                      ? spotlightAward.totalRaisedUsdCents
                      : spotlightAward.totalRaisedKesCents) > 0
                      ? ` (${formatAwardRaised(spotlightAward, currency)} raised in this category).`
                      : '.'}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/awards')}
                className="h-12 px-7 rounded-full bg-[#F4B49C] hover:bg-[#F7C5B2] text-[#141414] text-[13px] font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors"
              >
                <span>Vote · {voteUnitLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {spotlightAward.nominees.slice(0, 4).map((nominee) => (
                <button
                  key={nominee.author.id}
                  type="button"
                  onClick={() => openAuthorProfile(nominee.author)}
                  title={`View ${nominee.author.name}'s profile and books`}
                  className="text-left rounded-[24px] p-4 bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 transition-all hover:-translate-y-0.5 flex items-center gap-3.5 cursor-pointer"
                >
                  <AuthorAvatar author={nominee.author} size="md" ring />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-bold truncate">{nominee.author.name}</div>
                    <div className="text-[12px] text-[#F4B49C] font-semibold tabular-nums">
                      {nominee.votes} votes · {nominee.sharePct}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* ============ SECTION 5: FREE OPEN READS & ACTIVE OFFERS ============ */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 border-t border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[12px] font-medium text-[#6B6B72] dark:text-[#96928C] mb-1">
              Direct Reader Value
            </p>
            <h2 className="text-[26px] md:text-[32px] font-bold tracking-[-0.025em]">
              Open Editions &amp; Active Offers
            </h2>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigate('/free-books')}
              className="text-[13px] font-semibold text-[#626268] hover:text-[#141414] dark:text-[#A19D97] dark:hover:text-white transition-colors cursor-pointer"
            >
              Free books
            </button>
            <button
              type="button"
              onClick={() => navigate('/offers')}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#CF432E] dark:text-[#F4B49C] cursor-pointer"
            >
              <span>All offers</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {freeAndOffers.map((pub) => (
            <PublicationCard key={pub.id} pub={pub} aspect="portrait" />
          ))}
        </div>
      </motion.section>

      {/* ============ SECTION 6: CONNECTED ECOSYSTEM ============ */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-[1440px] px-6 md:px-12 py-16 border-t border-[#E2E2E6] dark:border-[#242428]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-stretch">
          <div className="rounded-[28px] bg-[#141416] text-white p-8 md:p-12 flex flex-col justify-between min-h-[340px] card-depth-shadow">
            <div>
              <p className="text-[12px] font-medium text-[#F4B49C] mb-3">AQILI for Writers</p>
              <h3
                className="text-[28px] md:text-[34px] font-bold tracking-[-0.025em] leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Publish once. Earn from readers and listeners everywhere.
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-[#B8B4AE] max-w-md">
                Upload ebooks and chaptered audiobooks, add your portrait profile, control KES and USD pricing, and track Paystack payouts with full transparency.
              </p>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="h-11 px-6 rounded-full bg-[#F4B49C] text-[#111111] hover:bg-[#F7C5B2] text-[13px] font-semibold transition-colors cursor-pointer"
              >
                Start 14-day free trial
              </button>
              <button
                type="button"
                onClick={() => navigate('/writer')}
                className="text-[13px] font-semibold text-white/85 hover:text-[#F4B49C] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Writer Studio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-[28px] bg-white dark:bg-[#19191D] border border-[#E2E2E6] dark:border-[#26262B] p-8 md:p-12 flex flex-col justify-between min-h-[340px] card-depth-shadow">
            <div>
              <div className="flex items-center justify-between mb-6">
                <p className="text-[12px] font-medium text-[#6B6B72] dark:text-[#96928C]">Featured Voices</p>
                <button
                  type="button"
                  onClick={() => navigate('/authors')}
                  className="text-[12px] font-semibold hover:text-[#CF432E] dark:hover:text-[#F4B49C] cursor-pointer"
                >
                  View all authors
                </button>
              </div>
              <div className="divide-y divide-[#ECEBE7] dark:divide-[#26262A]">
                {authors.slice(0, 3).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => openAuthorProfile(a)}
                    title={`View ${a.name}'s profile and books`}
                    className="group flex w-full items-center gap-4 py-3.5 text-left hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <AuthorAvatar author={a} size="md" ring />
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-bold truncate group-hover:text-[#CF432E] dark:group-hover:text-[#F4B49C] transition-colors">
                        {a.name}
                      </div>
                      <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C] truncate">
                        {a.headline} · {a.publicationsCount} works · {a.followersCount.toLocaleString()} followers
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0">
                      <span className="text-[13px] font-semibold tabular-nums">
                        {a.ratingAvg.toFixed(1)} ★
                      </span>
                      <span className="text-[10.5px] font-semibold text-[#CF432E] dark:text-[#F4B49C]">
                        Profile
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#ECEBE7] dark:border-[#26262A] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-[13px] font-medium">
                <Smartphone className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                <span>Dedicated iOS &amp; Android Reader &amp; Writer apps</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('/mobile')}
                className="text-[13px] font-semibold text-[#CF432E] dark:text-[#F4B49C] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Preview mobile UX</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.section>
    </div>
  );
}
