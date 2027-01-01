import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Search, X } from 'lucide-react';
import { formatMoney } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { AuthorAvatar } from './AuthorAvatar.tsx';
import { BookCover } from './BookCover.tsx';
import { M3_EASE } from './MaterialMotion.tsx';

export function SearchOverlay() {
  const { searchOverlayOpen, setSearchOverlayOpen, publications, authors, navigate, currency } = useAqili();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOverlayOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
    }
  }, [searchOverlayOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOverlayOpen(!searchOverlayOpen);
      }
      if (e.key === 'Escape' && searchOverlayOpen) {
        setSearchOverlayOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOverlayOpen, setSearchOverlayOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { pubs: publications.slice(0, 4), auths: authors.slice(0, 3) };
    return {
      pubs: publications
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.authorName.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.format.toLowerCase().includes(q)
        )
        .slice(0, 6),
      auths: authors.filter((a) => a.name.toLowerCase().includes(q) || a.headline.toLowerCase().includes(q)).slice(0, 4),
    };
  }, [query, publications, authors]);

  return (
    <AnimatePresence>
      {searchOverlayOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4" role="dialog" aria-modal="true" aria-label="Search AQILI">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: M3_EASE.standard }}
            className="fixed inset-0 bg-black/45 backdrop-blur-sm"
            onClick={() => setSearchOverlayOpen(false)}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.24, ease: M3_EASE.emphasizedDecel }}
            className="relative z-10 w-full max-w-[680px] rounded-[24px] bg-[#FAF8F6] dark:bg-[#161619] border border-[#E2E2E6] dark:border-[#2C2C31] shadow-2xl overflow-hidden will-change-transform"
          >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E5E4E0] dark:border-[#26262A]">
          <Search className="h-5 w-5 text-[#76767C] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books, audiobooks, authors, or genres..."
            className="flex-1 bg-transparent text-[15px] text-[#141414] dark:text-white placeholder:text-[#86868E] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOverlayOpen(false)}
            className="h-8 w-8 flex items-center justify-center hover:bg-[#EAEAEF] dark:hover:bg-[#242428] cursor-pointer"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-5 space-y-6">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#76767C] mb-3">
              Publications ({matches.pubs.length})
            </p>
            {matches.pubs.length === 0 ? (
              <p className="text-[13px] text-[#6E6E74] py-4">No publications match "{query}".</p>
            ) : (
              <div className="divide-y divide-[#ECEBE7] dark:divide-[#242428]">
                {matches.pubs.map((pub) => (
                  <button
                    key={pub.id}
                    type="button"
                    onClick={() => navigate(`/books/${pub.slug}`)}
                    className="flex w-full items-center gap-4 py-3 text-left hover:bg-[#F0EEEB] dark:hover:bg-[#202024] px-2 -mx-2 transition-colors cursor-pointer"
                  >
                    <div className="w-11 shrink-0">
                      <BookCover pub={pub} aspect="square" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-semibold truncate">{pub.title}</div>
                      <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C] truncate">
                        {pub.authorName} · <span className="capitalize">{pub.format}</span> · {pub.category}
                      </div>
                    </div>
                    <div className="text-[13px] font-bold tabular-nums shrink-0">
                      {formatMoney(currency === 'USD' ? pub.priceUsdCents : pub.priceKesCents, currency)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {matches.auths.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold tracking-[0.1em] uppercase text-[#76767C] mb-3">
                Authors
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matches.auths.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => navigate(`/authors/${a.slug}`)}
                    className="flex items-center gap-3 p-2.5 text-left hover:bg-[#F0EEEB] dark:hover:bg-[#202024] transition-colors cursor-pointer"
                  >
                    <AuthorAvatar author={a} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-semibold truncate">{a.name}</div>
                      <div className="text-[11px] text-[#6E6E74] dark:text-[#96928C] truncate">{a.headline}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 opacity-40" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
