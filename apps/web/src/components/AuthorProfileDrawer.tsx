import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Globe,
  Headphones,
  MapPin,
  Pause,
  Play,
  Star,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  computeEffectivePrice,
  formatDuration,
  formatMoney,
} from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { toSafeExternalUrl } from '../lib/api.ts';
import { AudioEqualizer } from './AudioEqualizer.tsx';
import { AuthorAvatar } from './AuthorAvatar.tsx';
import { BookCover } from './BookCover.tsx';

export function AuthorProfileDrawer() {
  const {
    activeAuthorProfile,
    closeAuthorProfile,
    authors,
    publications,
    offers,
    currency,
    settings,
    library,
    toggleFollow,
    navigate,
    audio,
    playAudiobook,
    toggleAudioPlay,
    openReader,
    hasEntitlement,
  } = useAqili();

  // Keep author metrics fresh after follow toggle
  const author = useMemo(() => {
    if (!activeAuthorProfile) return null;
    return authors.find((a) => a.id === activeAuthorProfile.id) || activeAuthorProfile;
  }, [activeAuthorProfile, authors]);

  const works = useMemo(() => {
    if (!author) return [];
    return publications.filter((p) => p.authorId === author.id);
  }, [author, publications]);

  useEffect(() => {
    if (!author) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthorProfile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [author, closeAuthorProfile]);

  const following = author ? library.followingIds.includes(author.id) : false;

  const ebooksCount = works.filter((w) => w.format === 'ebook' || w.format === 'bundle').length;
  const audioCount = works.filter((w) => w.format === 'audiobook' || w.format === 'bundle').length;

  return (
    <AnimatePresence>
      {author && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Writer profile for ${author.name}`}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={closeAuthorProfile}
            className="absolute inset-0 bg-black/55 backdrop-blur-[3px]"
          />

          {/* Slide-over panel */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[490px] h-full bg-[#FAF9F7] dark:bg-[#131317] text-[#141414] dark:text-[#F5F3F0] border-l border-[#E2E2E6] dark:border-[#26262F] shadow-2xl flex flex-col will-change-transform"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6E6EA] dark:border-[#24242C] shrink-0">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C]">
                Writer Profile
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/authors/${author.slug}`)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[12px] font-semibold bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
                >
                  <span>Full page</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={closeAuthorProfile}
                  aria-label="Close writer profile"
                  className="h-8 w-8 rounded-full flex items-center justify-center hover:bg-black/[0.07] dark:hover:bg-white/[0.1] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
              {/* Identity Hero */}
              <div className="flex items-start gap-5">
                <AuthorAvatar author={author} size="xl" ring eager className="rounded-2xl shrink-0" />
                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-[22px] font-extrabold tracking-tight leading-tight">
                      {author.name}
                    </h2>
                    {author.verified && (
                      <BadgeCheck
                        className="h-5 w-5 text-[#CF432E] dark:text-[#F4B49C] shrink-0"
                        aria-label="Verified writer"
                      />
                    )}
                  </div>
                  <p className="text-[13.5px] font-medium text-[#CF432E] dark:text-[#F4B49C] mt-0.5">
                    {author.headline}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#626268] dark:text-[#9E9A93]">
                    {author.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {author.location}
                      </span>
                    )}
                    {toSafeExternalUrl(author.website) && (
                      <a
                        href={toSafeExternalUrl(author.website)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#141414] dark:hover:text-white underline decoration-dotted"
                      >
                        <Globe className="h-3.5 w-3.5" />
                        Website
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Follow CTA */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void toggleFollow(author.id)}
                  className={`flex-1 h-11 px-5 rounded-xl text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    following
                      ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                      : 'bg-[#CF432E] hover:bg-[#B73825] dark:bg-white/[0.08] dark:hover:bg-[#F4B49C] text-white dark:text-[#F5F3F0] dark:hover:text-[#111111]'
                  }`}
                >
                  {following ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  <span>{following ? 'Following Writer' : 'Follow Writer'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/awards')}
                  className="h-11 px-4 rounded-xl border border-[#D8D8DF] dark:border-[#2E2E38] hover:border-[#CF432E] dark:hover:border-[#F4B49C] text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Awards
                </button>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white dark:bg-[#191920] border border-[#E6E6EC] dark:border-[#262630] p-3.5 text-center">
                  <div className="text-[20px] font-extrabold tabular-nums">{works.length}</div>
                  <div className="text-[11px] text-[#6B6B72] dark:text-[#96928C]">
                    Books & Audio
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#191920] border border-[#E6E6EC] dark:border-[#262630] p-3.5 text-center">
                  <div className="text-[20px] font-extrabold tabular-nums">
                    {author.followersCount.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-[#6B6B72] dark:text-[#96928C]">Followers</div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#191920] border border-[#E6E6EC] dark:border-[#262630] p-3.5 text-center">
                  <div className="text-[20px] font-extrabold tabular-nums inline-flex items-center gap-1">
                    {author.ratingAvg.toFixed(1)}
                    <Star className="h-4 w-4 fill-[#CF432E] text-[#CF432E] dark:fill-[#F4B49C] dark:text-[#F4B49C]" />
                  </div>
                  <div className="text-[11px] text-[#6B6B72] dark:text-[#96928C]">
                    {author.ratingCount} ratings
                  </div>
                </div>
              </div>

              {/* About Bio */}
              <div>
                <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#6B6B72] dark:text-[#96928C] mb-2">
                  About the writer
                </h3>
                <p className="text-[14px] leading-relaxed text-[#3D3D44] dark:text-[#CCC7C0]">
                  {author.bio || 'Independent author publishing directly on AQILI.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-[#6B6B72] dark:text-[#96928C]">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5 text-[#CF432E] dark:text-[#F4B49C]" />
                    {ebooksCount} readable {ebooksCount === 1 ? 'edition' : 'editions'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Headphones className="h-3.5 w-3.5 text-[#CF432E] dark:text-[#F4B49C]" />
                    {audioCount} audio {audioCount === 1 ? 'edition' : 'editions'}
                  </span>
                </div>
              </div>

              {/* Published Works */}
              <div className="pt-2 border-t border-[#E6E6EA] dark:border-[#24242C]">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[15px] font-extrabold tracking-tight">
                    Published Works ({works.length})
                  </h3>
                </div>

                {works.length === 0 ? (
                  <p className="text-[13px] text-[#6E6E74] dark:text-[#96928C] py-4">
                    No published works are live yet. Check back soon.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {works.map((pub) => {
                      const price = computeEffectivePrice(pub, offers, currency, settings.kesPerUsd);
                      const hasAudio = pub.format !== 'ebook';
                      const hasEbook = pub.format !== 'audiobook';
                      const isCurrentAudio = audio.publication?.id === pub.id;
                      const isPlayingThis = isCurrentAudio && audio.isPlaying;
                      const canRead = pub.isFree || hasEntitlement(pub.id);

                      return (
                        <article
                          key={pub.id}
                          className={`group rounded-2xl p-3 border transition-colors flex gap-3.5 items-center ${
                            isPlayingThis
                              ? 'bg-[#CF432E]/[0.06] border-[#CF432E]/40 dark:bg-[#F4B49C]/[0.08] dark:border-[#F4B49C]/40'
                              : 'bg-white dark:bg-[#191920] border-[#E6E6EC] dark:border-[#262630] hover:border-[#CFCFD8] dark:hover:border-[#3A3A46]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => navigate(`/books/${pub.slug}`)}
                            className="w-16 shrink-0 rounded-lg overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#CF432E]"
                            aria-label={`View ${pub.title}`}
                          >
                            <BookCover pub={pub} aspect="portrait" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.06em] text-[#6B6B72] dark:text-[#96928C]">
                              <span>{pub.format}</span>
                              {pub.totalDurationSec ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums normal-case">
                                    {formatDuration(pub.totalDurationSec)}
                                  </span>
                                </>
                              ) : null}
                            </div>
                            <button
                              type="button"
                              onClick={() => navigate(`/books/${pub.slug}`)}
                              className="mt-0.5 block w-full text-left text-[14px] font-bold leading-snug truncate hover:text-[#CF432E] dark:hover:text-[#F4B49C] transition-colors cursor-pointer"
                            >
                              {pub.title}
                            </button>
                            <p className="text-[12px] text-[#6B6B72] dark:text-[#96928C] line-clamp-1">
                              {pub.subtitle}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <span className="text-[12.5px] font-bold tabular-nums">
                                {pub.isFree ? 'Free' : formatMoney(price.finalCents, currency)}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {hasAudio && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isCurrentAudio) toggleAudioPlay();
                                      else playAudiobook(pub, 0, 0);
                                    }}
                                    aria-label={isPlayingThis ? `Pause ${pub.title}` : `Play ${pub.title}`}
                                    className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                                      isPlayingThis
                                        ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                                        : 'bg-black/[0.06] hover:bg-[#CF432E] hover:text-white dark:bg-white/[0.09] dark:hover:bg-[#F4B49C] dark:hover:text-[#111111]'
                                    }`}
                                  >
                                    {isPlayingThis ? (
                                      <>
                                        <AudioEqualizer active size="xs" />
                                        <Pause className="h-3 w-3 fill-current" />
                                      </>
                                    ) : (
                                      <>
                                        <Play className="h-3 w-3 fill-current ml-0.5" />
                                        <span>{isCurrentAudio ? 'Resume' : 'Listen'}</span>
                                      </>
                                    )}
                                  </button>
                                )}
                                {hasEbook && canRead && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      closeAuthorProfile();
                                      openReader(pub);
                                    }}
                                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold bg-black/[0.06] hover:bg-[#141414] hover:text-white dark:bg-white/[0.09] dark:hover:bg-white dark:hover:text-[#111111] transition-colors cursor-pointer"
                                  >
                                    <BookOpen className="h-3 w-3" />
                                    <span>Read</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
