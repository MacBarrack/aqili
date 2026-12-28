import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trophy, UserCheck, UserPlus, X } from 'lucide-react';
import type { AuthorProfile, AwardWithResults, Publication } from '../../shared/types.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AuthorAvatar } from './AuthorAvatar.tsx';

interface ReaderEngagementPopupProps {
  pub: Publication;
  author?: AuthorProfile;
  delayMs?: number;
}

export function ReaderEngagementPopup({
  pub,
  author,
  delayMs = 4500,
}: ReaderEngagementPopupProps) {
  const { library, toggleFollow, navigate, currency } = useAqili();
  const [open, setOpen] = useState(false);
  const [matchedAward, setMatchedAward] = useState<AwardWithResults | null>(null);

  const storageKey = `aqili_engage_seen_${pub.authorId}`;

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(storageKey) === '1') return;
    } catch {
      /* proceed safely */
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      if (!alive) return;
      apiFetch<{ awards: AwardWithResults[] }>('/awards')
        .then((res) => {
          if (!alive) return;
          const nominated = res.awards.find(
            (a) =>
              a.status === 'open' &&
              a.nomineeAuthorIds.includes(pub.authorId)
          );
          setMatchedAward(nominated || null);
          setOpen(true);
        })
        .catch(() => {
          if (alive) setOpen(true);
        });
    }, delayMs);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [pub.authorId, storageKey, delayMs]);

  const dismiss = () => {
    setOpen(false);
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      /* ignore */
    }
  };

  const following = library.followingIds.includes(pub.authorId);
  const firstName = pub.authorName.split(' ')[0];
  const votePriceLabel =
    currency === 'USD'
      ? `$${(((matchedAward?.votePriceUsdCents || 200) / 100)).toFixed(0)}`
      : `KES ${Math.round((matchedAward?.votePriceKesCents || 2000) / 100)}`;

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-24 right-5 z-40 w-[calc(100%-40px)] max-w-[360px] rounded-[24px] bg-[#FFFFFF] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#F4B49C] card-depth-shadow p-5"
          role="dialog"
          aria-label={`Support ${pub.authorName}`}
        >
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              {author ? (
                <AuthorAvatar author={author} size="md" ring />
              ) : (
                <div className="h-11 w-11 rounded-full bg-[#CF432E] dark:bg-[#F4B49C] text-[#FFFFFF] dark:text-[#000000] flex items-center justify-center font-bold text-[14px] shrink-0">
                  {pub.authorName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C]">
                  {matchedAward ? matchedAward.category : 'Enjoying this book?'}
                </p>
                <h3 className="text-[15px] font-extrabold truncate text-[#141414] dark:text-[#FFFFFF]">
                  {pub.authorName}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss"
              className="h-7 w-7 rounded-full flex items-center justify-center text-[#626268] dark:text-[#B5B5B5] hover:bg-[#F2F2F4] dark:hover:bg-[#141414] cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-[13px] leading-relaxed text-[#52525B] dark:text-[#E5E5E5] mb-4">
            {matchedAward ? (
              <>
                Vote for <strong>{firstName}</strong> in <strong>{matchedAward.title}</strong> ({votePriceLabel} per vote) to fund gifts &amp; awards, or follow for new releases.
              </>
            ) : (
              <>
                Follow <strong>{firstName}</strong> to get notified whenever they release new ebooks and audiobooks like <em>{pub.title}</em>.
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {matchedAward && (
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  navigate('/awards');
                }}
                className="flex-1 h-10 px-4 rounded-full bg-[#CF432E] hover:bg-[#B73825] dark:bg-[#F4B49C] dark:hover:bg-[#F7C5B2] text-[#FFFFFF] dark:text-[#000000] text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Vote · {votePriceLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                void toggleFollow(pub.authorId);
              }}
              className={`${matchedAward ? 'px-4' : 'flex-1 px-4'} h-10 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                following
                  ? 'bg-[#141414] text-[#FFFFFF] border-[#141414] dark:bg-[#FFFFFF] dark:text-[#000000] dark:border-[#FFFFFF]'
                  : 'border-[#141414] dark:border-[#262626] text-[#141414] dark:text-[#FFFFFF] hover:border-[#CF432E] dark:hover:border-[#F4B49C]'
              }`}
            >
              {following ? (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Follow {firstName}</span>
                </>
              )}
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
