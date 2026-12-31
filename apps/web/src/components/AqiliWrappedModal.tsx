import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Headphones,
  Pause,
  Play,
  Share2,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { formatMoney, type Publication } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';

export interface WrappedWriterMetrics {
  totalPublications: number;
  publishedCount: number;
  totalViews: number;
  uniqueVisitors: number;
  totalAcquisitions: number;
  totalPurchases: number;
  totalListeningHours: number;
  netEarnedUsdCents: number;
  avgRating: number;
  ratingCount: number;
}

interface AqiliWrappedModalProps {
  open: boolean;
  onClose: () => void;
  mode?: 'reader' | 'writer';
  writerMetrics?: WrappedWriterMetrics;
  writerTopTitle?: string;
}

interface WrappedSlide {
  id: string;
  eyebrow: string;
  headline: string;
  metric: string;
  detail: string;
  accent: string;
  bg: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SLIDE_DURATION_MS = 5600;

export function AqiliWrappedModal({
  open,
  onClose,
  mode = 'reader',
  writerMetrics,
  writerTopTitle,
}: AqiliWrappedModalProps) {
  const { user, library, publications, authors, toast } = useAqili();
  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const year = new Date().getFullYear();

  const slides: WrappedSlide[] = useMemo(() => {
    const firstName = (user?.name || 'Friend').split(' ')[0];

    if (mode === 'writer' && writerMetrics) {
      const hasActivity =
        writerMetrics.totalPublications > 0 ||
        writerMetrics.totalViews > 0 ||
        writerMetrics.totalAcquisitions > 0;

      if (!hasActivity) {
        return [
          {
            id: 'writer-empty',
            eyebrow: `AQILI WRAPPED ${year}`,
            headline: `Ready for your first chapter, ${firstName}?`,
            metric: 'Chapter 1',
            detail:
              'Publish an ebook or upload an audiobook from your device to unlock live views, listening hours, and earnings highlights.',
            accent: '#F4B49C',
            bg: 'linear-gradient(145deg, #16141C 0%, #3E2228 52%, #8C3B2B 100%)',
            icon: Sparkles,
          },
        ];
      }

      return [
        {
          id: 'writer-intro',
          eyebrow: `AQILI AUTHOR WRAPPED · ${year}`,
          headline: `Your voice traveled far, ${firstName}.`,
          metric: `${writerMetrics.publishedCount} live`,
          detail: `Out of ${writerMetrics.totalPublications} submitted titles, readers discovered your work across the catalog.`,
          accent: '#F4B49C',
          bg: 'linear-gradient(145deg, #14131B 0%, #2D2246 54%, #CF432E 100%)',
          icon: Sparkles,
        },
        {
          id: 'writer-reach',
          eyebrow: 'READER REACH',
          headline: 'Stories that stopped the scroll.',
          metric: writerMetrics.totalViews.toLocaleString(),
          detail: `Total page views from ${writerMetrics.uniqueVisitors.toLocaleString()} unique readers${
            writerTopTitle ? ` · Led by “${writerTopTitle}”` : ''
          }.`,
          accent: '#7EE8C7',
          bg: 'linear-gradient(145deg, #0D2022 0%, #164447 55%, #2D7B6F 100%)',
          icon: Users,
        },
        {
          id: 'writer-audio',
          eyebrow: 'LISTENING TIME',
          headline: 'Your chapters kept listeners company.',
          metric: `${writerMetrics.totalListeningHours}h`,
          detail: `Logged across ${writerMetrics.totalAcquisitions.toLocaleString()} library additions and ${writerMetrics.totalPurchases} paid orders.`,
          accent: '#F7D070',
          bg: 'linear-gradient(145deg, #1B1610 0%, #4A3219 52%, #A65E24 100%)',
          icon: Headphones,
        },
        {
          id: 'writer-earnings',
          eyebrow: 'EARNINGS & CRAFT',
          headline: 'Independent publishing, rewarded.',
          metric: formatMoney(writerMetrics.netEarnedUsdCents, 'USD'),
          detail:
            writerMetrics.ratingCount > 0
              ? `Net creator earnings · Rated ${writerMetrics.avgRating.toFixed(1)}★ across ${writerMetrics.ratingCount} reader reviews.`
              : 'Net creator earnings recorded in your studio ledger this year.',
          accent: '#E8C6FF',
          bg: 'linear-gradient(145deg, #151226 0%, #3E2868 55%, #7A3E86 100%)',
          icon: TrendingUp,
        },
      ];
    }

    // Reader Wrapped computed from real library state
    const entPubs = library.entitlements
      .map((ent) => ({
        ent,
        pub: publications.find((p) => p.id === ent.publicationId),
      }))
      .filter((x): x is { ent: typeof library.entitlements[number]; pub: Publication } => Boolean(x.pub));

    const totalListeningSec = library.entitlements.reduce((sum, e) => sum + (e.listeningProgressSec || 0), 0);
    const totalListeningMin = Math.round(totalListeningSec / 60);
    const totalListeningHours = Number((totalListeningSec / 3600).toFixed(1));
    const notesCount = library.notes.length + library.bookmarks.length;

    const categoryCount = new Map<string, number>();
    for (const item of entPubs) {
      categoryCount.set(item.pub.category, (categoryCount.get(item.pub.category) || 0) + 1);
    }
    const topCategoryEntry = [...categoryCount.entries()].sort((a, b) => b[1] - a[1])[0];
    const topCategory = topCategoryEntry ? topCategoryEntry[0] : 'Literary Fiction';

    const topPubItem = [...entPubs].sort(
      (a, b) =>
        (b.ent.listeningProgressSec || 0) + (b.ent.readingProgress || 0) * 10 -
        ((a.ent.listeningProgressSec || 0) + (a.ent.readingProgress || 0) * 10)
    )[0];

    const followedAuthor = library.followingIds
      .map((id) => authors.find((a) => a.id === id))
      .find(Boolean);

    const hasReaderActivity = entPubs.length > 0 || notesCount > 0 || library.followingIds.length > 0;

    if (!hasReaderActivity) {
      return [
        {
          id: 'reader-empty',
          eyebrow: `AQILI WRAPPED ${year}`,
          headline: `Your ${year} story starts now, ${firstName}.`,
          metric: '0 titles yet',
          detail:
            'Open a free sample, claim an ebook, or play an audiobook chapter to build your personal listening & reading recap.',
          accent: '#F4B49C',
          bg: 'linear-gradient(145deg, #16141C 0%, #3E2228 52%, #8C3B2B 100%)',
          icon: Sparkles,
        },
      ];
    }

    return [
      {
        id: 'reader-intro',
        eyebrow: `AQILI WRAPPED · ${year}`,
        headline: `Your year in books & sound, ${firstName}.`,
        metric: `${entPubs.length} ${entPubs.length === 1 ? 'title' : 'titles'}`,
        detail: `Added to your library across ${categoryCount.size || 1} ${
          categoryCount.size === 1 ? 'genre' : 'genres'
        }, with ${library.purchases.length} completed ${library.purchases.length === 1 ? 'order' : 'orders'}.`,
        accent: '#F4B49C',
        bg: 'linear-gradient(145deg, #15141C 0%, #2F234A 54%, #CF432E 100%)',
        icon: Sparkles,
      },
      {
        id: 'reader-audio',
        eyebrow: 'AUDIOBOOK MINUTES',
        headline: totalListeningSec > 0 ? 'Every chapter left a mark.' : 'Hit play to fill your soundtrack.',
        metric: totalListeningHours >= 1 ? `${totalListeningHours} hrs` : `${totalListeningMin} min`,
        detail:
          totalListeningSec > 0
            ? 'Synced across your audiobook sessions and saved timestamps.'
            : 'Play any audiobook or bundle to start tracking your listening hours automatically.',
        accent: '#7EE8C7',
        bg: 'linear-gradient(145deg, #0D2022 0%, #154549 52%, #2B7E72 100%)',
        icon: Headphones,
      },
      {
        id: 'reader-genre',
        eyebrow: 'SIGNATURE GENRE',
        headline: topPubItem ? `Led by “${topPubItem.pub.title}”.` : 'Your taste is unmistakably yours.',
        metric: topCategory,
        detail: topPubItem
          ? `By ${topPubItem.pub.authorName} · ${Math.round(topPubItem.ent.readingProgress || 0)}% read so far.`
          : 'Explore more voices in your favorite shelf inside the catalog.',
        accent: '#F7D070',
        bg: 'linear-gradient(145deg, #1B1610 0%, #4C3318 52%, #B46522 100%)',
        icon: BookOpen,
      },
      {
        id: 'reader-community',
        eyebrow: 'NOTES & VOICES',
        headline: followedAuthor ? `Cheering on ${followedAuthor.name}.` : 'A thoughtful reader.',
        metric: `${notesCount} saved`,
        detail: `${library.bookmarks.length} bookmarks & ${library.notes.length} notes · Following ${library.followingIds.length} ${
          library.followingIds.length === 1 ? 'writer' : 'writers'
        }.`,
        accent: '#E8C6FF',
        bg: 'linear-gradient(145deg, #141226 0%, #3E2767 55%, #7F3E86 100%)',
        icon: Award,
      },
    ];
  }, [authors, library, mode, publications, user?.name, writerMetrics, writerTopTitle, year]);

  useEffect(() => {
    if (!open) return;
    setSlideIdx(0);
    setPaused(false);
  }, [open, mode]);

  useEffect(() => {
    if (!open || paused || slides.length <= 1) return;
    const timer = window.setTimeout(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, paused, slideIdx, slides.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setSlideIdx((p) => Math.min(slides.length - 1, p + 1));
      else if (e.key === 'ArrowLeft') setSlideIdx((p) => Math.max(0, p - 1));
      else if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open, slides.length]);

  if (!open) return null;

  const activeSlide = slides[Math.min(slideIdx, slides.length - 1)];
  const Icon = activeSlide.icon;

  const summaryText =
    mode === 'writer' && writerMetrics
      ? `My AQILI Author Wrapped ${year}: ${writerMetrics.publishedCount} live titles, ${writerMetrics.totalViews.toLocaleString()} views, ${writerMetrics.totalListeningHours}h listened, ${formatMoney(writerMetrics.netEarnedUsdCents, 'USD')} net earned.`
      : `My AQILI Wrapped ${year}: ${library.entitlements.length} titles, ${library.bookmarks.length + library.notes.length} bookmarks & notes, following ${library.followingIds.length} independent writers.`;

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      toast('Wrapped summary copied to clipboard', 'success');
    } catch {
      toast('Could not copy summary in this browser', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AQILI Wrapped"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[420px] min-h-[600px] max-h-[90vh] rounded-[28px] overflow-hidden text-white shadow-2xl border border-white/15 flex flex-col justify-between p-6 transition-all duration-500"
        style={{ background: activeSlide.bg }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Story Progress Bars & Controls */}
        <div className="space-y-4 relative z-10">
          <div className="flex items-center gap-1.5">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden cursor-pointer"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    backgroundColor: activeSlide.accent,
                    width: idx < slideIdx ? '100%' : idx === slideIdx ? '100%' : '0%',
                    opacity: idx === slideIdx && paused ? 0.65 : 1,
                  }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: activeSlide.accent }}>
              <Sparkles className="h-3.5 w-3.5" />
              <span>{activeSlide.eyebrow}</span>
            </div>
            <div className="flex items-center gap-1.5">
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="h-8 w-8 rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center cursor-pointer"
                  aria-label={paused ? 'Resume story' : 'Pause story'}
                >
                  {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5 fill-current" />}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center cursor-pointer"
                aria-label="Close Wrapped"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Center Highlight */}
        <div className="my-auto py-8 relative z-10 space-y-5">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center border border-white/20 shadow-lg"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)', color: activeSlide.accent }}
          >
            <Icon className="h-8 w-8" />
          </div>

          <div className="space-y-2">
            <div
              className="text-[48px] sm:text-[56px] font-black tracking-tight leading-[1.02] font-mono-num"
              style={{ color: activeSlide.accent }}
            >
              {activeSlide.metric}
            </div>
            <h2 className="text-[24px] font-extrabold leading-snug tracking-tight text-white">
              {activeSlide.headline}
            </h2>
          </div>

          <p className="text-[14.5px] leading-relaxed text-white/85">{activeSlide.detail}</p>
        </div>

        {/* Bottom Navigation & Share */}
        <div className="relative z-10 space-y-3 pt-4 border-t border-white/15">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={slideIdx === 0}
                onClick={() => setSlideIdx((p) => Math.max(0, p - 1))}
                className="h-9 px-3 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-35 inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" /> Back
              </button>
              <button
                type="button"
                disabled={slideIdx >= slides.length - 1}
                onClick={() => setSlideIdx((p) => Math.min(slides.length - 1, p + 1))}
                className="h-9 px-3 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-35 inline-flex items-center gap-1 text-[12px] font-semibold cursor-pointer"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => void copySummary()}
              className="h-9 px-3.5 rounded-xl font-bold text-[12px] text-[#141414] inline-flex items-center gap-1.5 cursor-pointer hover:brightness-105 transition"
              style={{ backgroundColor: activeSlide.accent }}
            >
              {typeof navigator !== 'undefined' && 'share' in navigator ? (
                <Share2 className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>Copy Recap</span>
            </button>
          </div>
          <div className="text-[11px] text-white/60 flex items-center justify-between">
            <span>AQILI · {mode === 'writer' ? 'Author Studio' : 'Reader Library'}</span>
            <span className="font-mono-num">
              {slideIdx + 1} / {slides.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
