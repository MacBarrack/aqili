import React from 'react';
import { Headphones, Pause, Play, Star } from 'lucide-react';
import { computeEffectivePrice, formatDuration, formatMoney, type Publication } from '../../shared/types.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { AudioEqualizer } from './AudioEqualizer.tsx';
import { BookCover } from './BookCover.tsx';

interface PublicationCardProps {
  pub: Publication;
  aspect?: 'square' | 'portrait';
}

export function PublicationCard({ pub, aspect = 'portrait' }: PublicationCardProps) {
  const {
    navigate,
    currency,
    offers,
    settings,
    audio,
    playAudiobook,
    toggleAudioPlay,
    openAuthorProfile,
  } = useAqili();

  const price = computeEffectivePrice(pub, offers, currency, settings.kesPerUsd);
  const hasAudio = pub.format !== 'ebook';
  const isCurrentAudio = audio.publication?.id === pub.id;
  const isPlayingThis = isCurrentAudio && audio.isPlaying;

  const handleAudioClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isCurrentAudio) {
      toggleAudioPlay();
    } else {
      playAudiobook(pub, 0, 0);
    }
  };

  return (
    <article className="group flex flex-col">
      <div
        className={`relative overflow-hidden rounded-[24px] bg-[#E7E7EB] dark:bg-[#1B1B1F] card-depth-shadow transition-all duration-300 group-hover:-translate-y-1 ${
          isPlayingThis ? 'ring-2 ring-[#CF432E] dark:ring-[#F4B49C]' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => navigate(`/books/${pub.slug}`)}
          className="block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CF432E] cursor-pointer"
          aria-label={`View ${pub.title}`}
        >
          <BookCover pub={pub} aspect={aspect} />
        </button>

        {hasAudio && (
          <>
            {/* Live Audio Equalizer Status Indicator (bottom-left) */}
            <button
              type="button"
              onClick={handleAudioClick}
              aria-label={isPlayingThis ? `Pause ${pub.title}` : `Play audio preview for ${pub.title}`}
              className={`absolute bottom-3 left-3 inline-flex items-center gap-2 h-8 px-3 rounded-full backdrop-blur-md text-[11px] font-semibold tracking-wide transition-all duration-200 cursor-pointer ${
                isPlayingThis
                  ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111] shadow-md'
                  : isCurrentAudio
                    ? 'bg-black/80 text-[#F4B49C] border border-[#F4B49C]/40'
                    : 'bg-black/70 text-white hover:bg-black/85'
              }`}
            >
              <AudioEqualizer
                active={isPlayingThis}
                bars={4}
                size="xs"
                colorClass={
                  isPlayingThis
                    ? 'bg-white dark:bg-[#111111]'
                    : 'bg-[#F4B49C]'
                }
              />
              <span>{isPlayingThis ? 'Playing' : isCurrentAudio ? 'Paused' : 'Audio'}</span>
            </button>

            {/* Primary Play / Pause Control (bottom-right, always accessible) */}
            <button
              type="button"
              onClick={handleAudioClick}
              aria-label={isPlayingThis ? `Pause audio for ${pub.title}` : `Play audio for ${pub.title}`}
              title={isPlayingThis ? 'Pause audio' : isCurrentAudio ? 'Resume audio' : 'Play audio preview'}
              className={`absolute bottom-3 right-3 h-10 w-10 rounded-full backdrop-blur-md flex items-center justify-center transition-all duration-200 cursor-pointer shadow-lg ${
                isPlayingThis
                  ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111] scale-105'
                  : 'bg-black/75 text-white hover:bg-[#CF432E] dark:hover:bg-[#F4B49C] dark:hover:text-[#111111] hover:scale-105'
              }`}
            >
              {isPlayingThis ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>
          </>
        )}
      </div>

      {/* Zero-pill quiet metadata row */}
      <div className="mt-3.5 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-[11px] text-[#6B6B72] dark:text-[#96928C] truncate">
          {hasAudio && <Headphones className="h-3 w-3 shrink-0 text-[#CF432E] dark:text-[#F4B49C]" />}
          <span className="capitalize">{pub.format}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{pub.category}</span>
          {pub.totalDurationSec ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">{formatDuration(pub.totalDurationSec)}</span>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => navigate(`/books/${pub.slug}`)}
          className="mt-1 text-left text-[15px] font-bold leading-snug text-[#141414] dark:text-[#F5F3F0] group-hover:text-[#CF432E] dark:group-hover:text-[#F4B49C] transition-colors line-clamp-1 cursor-pointer"
        >
          {pub.title}
        </button>

        <button
          type="button"
          onClick={() => openAuthorProfile(pub.authorId)}
          title={`View ${pub.authorName}'s profile and books`}
          className="mt-0.5 self-start text-left text-[13px] text-[#626268] dark:text-[#A19D97] hover:text-[#CF432E] dark:hover:text-[#F4B49C] hover:underline truncate cursor-pointer transition-colors"
        >
          {pub.authorName}
        </button>

        <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-[#E6E6EA] dark:border-[#242428]">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-[14px] font-bold text-[#141414] dark:text-white">
              {pub.isFree ? 'Free' : formatMoney(price.finalCents, currency)}
            </span>
            {price.hasOffer && (
              <span className="text-[12px] text-[#7A7A82] line-through">
                {formatMoney(price.originalCents, currency)}
              </span>
            )}
          </div>

          {pub.ratingCount > 0 && (
            <div className="flex items-center gap-1 text-[12px] text-[#626268] dark:text-[#A19D97] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-[#CF432E] text-[#CF432E] dark:fill-[#F4B49C] dark:text-[#F4B49C]" />
              <span>{pub.ratingAvg.toFixed(1)}</span>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

