import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Send } from 'lucide-react';
import type { Publication } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { BookCover } from '../components/BookCover.tsx';

// Rotate hero showcase cards every 30 minutes
const HERO_ROTATE_MS = 30 * 60 * 1000;

function rankByPremiumAndRating(items: Publication[]): Publication[] {
  return [...items].sort((a, b) => {
    const premDiff = Number(Boolean(b.authorIsPremium)) - Number(Boolean(a.authorIsPremium));
    if (premDiff !== 0) return premDiff;
    if (b.ratingAvg !== a.ratingAvg) return b.ratingAvg - a.ratingAvg;
    if (b.ratingCount !== a.ratingCount) return b.ratingCount - a.ratingCount;
    return (a.featuredRank ?? 99) - (b.featuredRank ?? 99);
  });
}

function getBucketIndex(length: number): number {
  if (length <= 1) return 0;
  return Math.floor(Date.now() / HERO_ROTATE_MS) % length;
}

export function HomePage() {
  const { publications, navigate, toast } = useAqili();

  const heroItems = useMemo(() => {
    return rankByPremiumAndRating(publications).slice(0, 4);
  }, [publications]);

  const [activeIndex, setActiveIndex] = useState<number>(() => getBucketIndex(4));
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Sync initial index once catalog loads
  useEffect(() => {
    if (heroItems.length > 0) {
      setActiveIndex(getBucketIndex(heroItems.length));
    }
  }, [heroItems.length]);

  // Interchange featured cards automatically every 30 minutes
  useEffect(() => {
    if (heroItems.length <= 1) return;
    const msUntilNextSlot = HERO_ROTATE_MS - (Date.now() % HERO_ROTATE_MS);
    let intervalId: number | undefined;

    const timeoutId = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % heroItems.length);
      intervalId = window.setInterval(() => {
        setActiveIndex((prev) => (prev + 1) % heroItems.length);
      }, HERO_ROTATE_MS);
    }, msUntilNextSlot);

    return () => {
      window.clearTimeout(timeoutId);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, [heroItems.length]);

  const safeIdx = heroItems.length > 0 ? activeIndex % heroItems.length : 0;

  // Keep active focal spotlight cleanly in slot 1 (2nd card from left) just like reference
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

  const progressPct = heroItems.length > 0 ? ((safeIdx + 1) / heroItems.length) * 100 : 25;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await apiFetch('/newsletter', { method: 'POST', body: JSON.stringify({ email: email.trim() }) });
      setEmail('');
      toast('Subscribed to AQILI dispatches', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to subscribe', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between bg-[#F4F5F7] dark:bg-[#000000] px-6 md:px-12 pb-6 md:pb-8 pt-2">
      {/* Center Horizontal 4-Card Showcase — exact match to reference, zero elements on top */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center w-full max-w-[1160px] mx-auto">
        {heroSlots.length > 0 && (
          <div className="w-full">
            {/* Compact edge-to-edge strip where the 2nd card pops taller & wider with deep shadow */}
            <div className="relative flex flex-col md:flex-row items-center justify-center md:gap-0 gap-4 w-full">
              {heroSlots.map(({ pub, originalIdx, isFocal }) => (
                <motion.div
                  key={pub.id}
                  layout="position"
                  transition={{ layout: { type: 'spring', stiffness: 260, damping: 28 } }}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!isFocal) setActiveIndex(originalIdx);
                    else navigate(pub.format === 'audiobook' ? `/audiobooks/${pub.slug}` : `/books/${pub.slug}`);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isFocal) setActiveIndex(originalIdx);
                      else navigate(pub.format === 'audiobook' ? `/audiobooks/${pub.slug}` : `/books/${pub.slug}`);
                    }
                  }}
                  aria-label={isFocal ? `Open ${pub.title}` : `Preview ${pub.title}`}
                  className={`relative group cursor-pointer overflow-hidden shrink-0 select-none transition-shadow duration-300 ${
                    isFocal
                      ? 'z-20 w-[260px] h-[260px] sm:w-[300px] sm:h-[300px] lg:w-[330px] lg:h-[330px] hero-card-shadow md:-mx-3 order-first md:order-none'
                      : 'z-10 hidden md:block md:w-[220px] md:h-[205px] lg:w-[260px] lg:h-[225px] brightness-[0.94] hover:brightness-100'
                  }`}
                >
                  <BookCover
                    pub={pub}
                    aspect="square"
                    showOverlayText={isFocal}
                    eager
                    className="!h-full !w-full !aspect-auto"
                  />

                  {isFocal ? (
                    <motion.div
                      key={`${pub.id}-focal-copy`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                      className="absolute inset-x-0 bottom-0 p-5 sm:p-6 bg-gradient-to-t from-black/90 via-black/45 to-transparent flex flex-col justify-end"
                    >
                      <div className="mb-1.5">
                        <AqiliLogo variant="mark" size="sm" inverted />
                      </div>
                      <h1 className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] leading-[1.06] text-white line-clamp-2">
                        {pub.title}
                      </h1>
                      <p className="mt-1 text-[12px] sm:text-[13px] text-white/80 line-clamp-1">
                        {pub.authorName}
                      </p>
                    </motion.div>
                  ) : (
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors" />
                  )}
                </motion.div>
              ))}
            </div>

            {/* Progress line (terracotta) + 1 2 3 4 numeric switcher positioned right below right half */}
            <div className="mt-6 md:mt-8 flex items-center justify-center md:justify-end gap-5 w-full max-w-[1060px] mx-auto pr-0 md:pr-4">
              <div className="w-[180px] sm:w-[240px] h-[2px] bg-[#D8D8DE] dark:bg-[#2A2A2A] relative overflow-hidden">
                <div
                  className="h-full bg-[#C65D3B] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div className="flex items-baseline gap-3.5 select-none" role="tablist" aria-label="Featured book slide">
                {heroItems.map((pub, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={pub.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveIndex(idx)}
                      className={`tabular-nums leading-none transition-all duration-200 cursor-pointer ${
                        active
                          ? 'text-[30px] sm:text-[34px] font-extrabold text-[#111111] dark:text-white'
                          : 'text-[14px] font-medium text-[#A1A1AA] hover:text-[#111111] dark:text-[#666666] dark:hover:text-[#D86E4A]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Row anchored cleanly inside single viewport (no scroll) */}
      <footer className="w-full max-w-[1440px] mx-auto pt-4 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-4">
          <div className="text-[16px] sm:text-[18px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#111111] dark:text-white">
            <span className="block">Read.</span>
            <span className="block">Stories for</span>
            <span className="block text-[#C65D3B]">Everyone</span>
          </div>

          <div className="w-full sm:w-[300px]">
            <label
              htmlFor="home-newsletter"
              className="block text-[12px] font-bold text-[#111111] dark:text-white mb-2"
            >
              Newsletter
            </label>
            <form onSubmit={handleSubscribe} className="flex items-stretch">
              <input
                id="home-newsletter"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                className="flex-1 h-9 px-3.5 bg-[#E6E7EB] dark:bg-[#141414] text-[12px] text-[#111111] dark:text-white placeholder:text-[#7B7B82] focus:outline-none focus:ring-1 focus:ring-[#C65D3B]"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe"
                className="h-9 w-9 shrink-0 bg-[#C65D3B] hover:bg-[#A84A2C] text-white flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            </form>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E2E3E7] dark:border-[#1E1E1E] text-[11px] text-[#6A6A72] dark:text-[#8E8E8E]">
          <div>© 2026 AQILI. All rights reserved.</div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-[#111111] dark:hover:text-[#D86E4A] transition-colors cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-[#111111] dark:hover:text-[#D86E4A] transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <div className="flex items-center gap-2.5 ml-1">
              <button
                type="button"
                onClick={() => navigate('/discover')}
                aria-label="Discover catalog"
                className="h-5 w-5 rounded-[3px] bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-[10px] font-extrabold flex items-center justify-center hover:bg-[#C65D3B] dark:hover:bg-[#C65D3B] dark:hover:text-white transition-colors cursor-pointer"
              >
                f
              </button>
              <button
                type="button"
                onClick={() => navigate('/awards')}
                aria-label="Community Awards"
                className="h-5 w-5 rounded-[3px] bg-[#111111] dark:bg-white text-white dark:text-[#111111] text-[10px] font-extrabold flex items-center justify-center hover:bg-[#C65D3B] dark:hover:bg-[#C65D3B] dark:hover:text-white transition-colors cursor-pointer"
              >
                ig
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
