import React, { useEffect, useState } from 'react';
import { BookOpen, Headphones } from 'lucide-react';
import type { Publication } from '@shared/types';

interface BookCoverProps {
  pub: Publication;
  aspect?: 'square' | 'portrait';
  showOverlayText?: boolean;
  eager?: boolean;
  className?: string;
}

export function BookCover({
  pub,
  aspect = 'portrait',
  showOverlayText = false,
  eager = false,
  className = '',
}: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const aspectClass = aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]';
  const normalizedCoverUrl = pub.coverUrl?.startsWith('/src/assets/images/')
    ? pub.coverUrl.replace('/src/assets/images/', '/images/')
    : pub.coverUrl;
  useEffect(() => {
    setImgFailed(false);
  }, [normalizedCoverUrl]);
  const hasImage = Boolean(normalizedCoverUrl && !imgFailed);

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${aspectClass} ${className}`}
      style={{ backgroundColor: pub.coverTheme.bg }}
    >
      {hasImage ? (
        <img
          src={normalizedCoverUrl}
          alt={pub.title}
          referrerPolicy="no-referrer"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : 'auto'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover will-change-transform transition-transform duration-500 ease-out group-hover:scale-[1.035]"
        />
      ) : (
        /* Intentional museum-grade typographic book cover for titles beyond the 6 image slots */
        <div
          className="flex h-full w-full flex-col justify-between p-5"
          style={{
            backgroundColor: pub.coverTheme.bg,
            color: pub.coverTheme.fg,
          }}
        >
          <div className="flex items-center justify-between text-[10px] tracking-[0.18em] uppercase opacity-75">
            <span>{pub.category}</span>
            <span>{pub.format === 'audiobook' ? <Headphones className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}</span>
          </div>

          <div className="space-y-3">
            <div
              className="h-[2px] w-10"
              style={{ backgroundColor: pub.coverTheme.accent }}
            />
            <h4
              className={`${
                pub.coverTheme.style === 'serif' ? 'font-serif-read font-semibold' : 'font-bold tracking-tight'
              } text-xl leading-[1.1]`}
              style={{ textWrap: 'balance' }}
            >
              {pub.title}
            </h4>
            <p className="text-[11px] leading-snug opacity-75 line-clamp-2">
              {pub.subtitle}
            </p>
          </div>

          <div className="flex items-center justify-between border-t pt-3 text-[11px] font-medium opacity-85" style={{ borderColor: `${pub.coverTheme.fg}24` }}>
            <span className="truncate">{pub.authorName}</span>
            <span className="text-[10px] tracking-widest uppercase opacity-70">AQILI</span>
          </div>
        </div>
      )}

      {/* Optional gradient scrim for overlay title inside hero/showcase cards */}
      {showOverlayText && hasImage && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
      )}
    </div>
  );
}
