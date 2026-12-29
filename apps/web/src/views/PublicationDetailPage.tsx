import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Headphones,
  Heart,
  Lock,
  MessageSquare,
  Pause,
  Play,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { computeEffectivePrice, formatDuration, formatMoney } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AudioEqualizer } from '../components/AudioEqualizer.tsx';
import { BookCover } from '../components/BookCover.tsx';
import { PublicationCard } from '../components/PublicationCard.tsx';
import { ReaderEngagementPopup } from '../components/ReaderEngagementPopup.tsx';

export function PublicationDetailPage({ slug }: { slug: string }) {
  const {
    publications,
    authors,
    offers,
    reviews,
    currency,
    settings,
    user,
    library,
    navigate,
    openReader,
    audio,
    playAudiobook,
    toggleAudioPlay,
    openAuthorProfile,
    hasEntitlement,
    toggleWishlist,
    toggleFollow,
    acquirePublication,
    refreshBootstrap,
    toast,
  } = useAqili();

  const pub = publications.find((p) => p.slug === slug);
  const author = authors.find((a) => a.id === pub?.authorId);
  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_mpesa' | 'paystack_bank'>(
    currency === 'KES' ? 'paystack_mpesa' : 'paystack_card'
  );
  const [buying, setBuying] = useState(false);

  // Review form state
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revBody, setRevBody] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);
  const [replyOpenId, setReplyOpenId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  useEffect(() => {
    setPaymentMethod(currency === 'KES' ? 'paystack_mpesa' : 'paystack_card');
  }, [currency]);

  useEffect(() => {
    if (pub) {
      void apiFetch(`/publications/${pub.id}/view`, { method: 'POST' }).catch(() => undefined);
    }
  }, [pub?.id]);

  const pubReviews = useMemo(
    () =>
      pub
        ? reviews.filter(
            (r) => (r.targetType === 'book' || r.targetType === 'audiobook') && r.targetId === pub.id
          )
        : [],
    [reviews, pub]
  );

  const related = useMemo(
    () =>
      pub
        ? publications.filter((p) => p.id !== pub.id && (p.categorySlug === pub.categorySlug || p.authorId === pub.authorId)).slice(0, 4)
        : [],
    [publications, pub]
  );

  if (!pub) {
    return (
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-24 text-center">
        <h1 className="text-[24px] font-bold">Publication not found</h1>
        <button
          type="button"
          onClick={() => navigate('/discover')}
          className="mt-6 h-10 px-5 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[13px] font-semibold cursor-pointer"
        >
          Back to Discover
        </button>
      </div>
    );
  }

  const price = computeEffectivePrice(pub, offers, currency, settings.kesPerUsd);
  const owned = hasEntitlement(pub.id);
  const wishlisted = library.wishlistIds.includes(pub.id);
  const following = author ? library.followingIds.includes(author.id) : false;
  const isCurrentAudio = audio.publication?.id === pub.id;
  const isPlayingThis = isCurrentAudio && audio.isPlaying;

  const handleAcquire = async () => {
    setBuying(true);
    try {
      await acquirePublication(pub, paymentMethod);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to complete acquisition', 'error');
    } finally {
      setBuying(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmittingRev(true);
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          targetType: pub.format === 'audiobook' ? 'audiobook' : 'book',
          targetId: pub.id,
          rating: revRating,
          title: revTitle,
          body: revBody,
        }),
      });
      setRevTitle('');
      setRevBody('');
      await refreshBootstrap();
      toast('Review published', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not post review', 'error');
    } finally {
      setSubmittingRev(false);
    }
  };

  const handleReplySubmit = async (reviewId: string) => {
    if (!replyText.trim()) return;
    try {
      await apiFetch(`/reviews/${reviewId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply: replyText }),
      });
      setReplyOpenId(null);
      setReplyText('');
      await refreshBootstrap();
      toast('Reply posted', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Reply failed', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-10">
      <button
        type="button"
        onClick={() => navigate('/discover')}
        className="inline-flex items-center gap-2 text-[13px] font-medium text-[#626268] hover:text-[#141414] dark:text-[#A19D97] dark:hover:text-white mb-8 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to catalog</span>
      </button>

      {/* Main Split PDP: Sticky Artwork Left, Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-[96px]">
          <div className="rounded-[28px] overflow-hidden hero-card-shadow">
            <BookCover pub={pub} aspect={pub.coverUrl ? 'square' : 'portrait'} />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-8">
          {/* Header Metadata (Zero-pill clean text) */}
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#6B6B72] dark:text-[#96928C]">
              <span className="capitalize">{pub.format}</span>
              <span aria-hidden="true">·</span>
              <span>{pub.category}</span>
              <span aria-hidden="true">·</span>
              <span>{pub.language}</span>
              {pub.edition && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{pub.edition}</span>
                </>
              )}
              {pub.humanAuthenticityStatus === 'verified_human' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#15803D] dark:text-[#4ADE80]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Human-Verified Original</span>
                  </span>
                </>
              )}
            </div>

            <h1 className="mt-2 text-[34px] md:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.08]" style={{ textWrap: 'balance' }}>
              {pub.title}
            </h1>
            <p className="mt-2 text-[17px] text-[#55555C] dark:text-[#B4B0A8]">{pub.subtitle}</p>

            <div className="mt-4 flex flex-wrap items-center gap-5 text-[14px]">
              <button
                type="button"
                onClick={() => openAuthorProfile(author || pub.authorId)}
                title={`View ${pub.authorName}'s profile and books`}
                className="font-semibold hover:text-[#CF432E] dark:hover:text-[#F4B49C] hover:underline underline-offset-4 cursor-pointer"
              >
                By {pub.authorName}
              </button>
              {pub.narratorName && (
                <span className="text-[#6B6B72] dark:text-[#96928C]">
                  Narrated by {pub.narratorName}
                </span>
              )}
              {pub.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Star className="h-4 w-4 fill-[#CF432E] text-[#CF432E] dark:fill-[#F4B49C] dark:text-[#F4B49C]" />
                  <strong>{pub.ratingAvg.toFixed(1)}</strong>
                  <span className="text-[#787880]">({pub.ratingCount})</span>
                </span>
              )}
            </div>
          </div>

          {/* Contiguous Purchase & Access Module */}
          <div className="rounded-[28px] bg-white dark:bg-[#19191D] border border-[#E2E2E6] dark:border-[#27272C] p-6 md:p-8 space-y-6 card-depth-shadow">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-[32px] font-extrabold tracking-tight">
                    {formatMoney(price.finalCents, currency)}
                  </span>
                  {price.hasOffer && (
                    <span className="text-[16px] text-[#7E7E86] line-through">
                      {formatMoney(price.originalCents, currency)}
                    </span>
                  )}
                </div>
                {price.hasOffer && (
                  <p className="mt-1 text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C]">
                    Active offer: {price.offerLabel}
                  </p>
                )}
              </div>

              <div className="text-[12px] text-[#6B6B72] dark:text-[#96928C] text-right tabular-nums">
                {pub.pages && <div>{pub.pages} pages · {pub.ebookFormats.join(' / ')}</div>}
                {pub.totalDurationSec ? <div>{formatDuration(pub.totalDurationSec)} audio · {pub.audioFormats.join(' / ')}</div> : null}
              </div>
            </div>

            {!owned && !pub.isFree && (
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#76767C]">
                  Paystack Checkout Channel
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'paystack_mpesa' as const, label: 'M-Pesa' },
                    { id: 'paystack_card' as const, label: 'Card' },
                    { id: 'paystack_bank' as const, label: 'Bank Transfer' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`h-10 text-[12px] font-semibold border transition-colors cursor-pointer ${
                        paymentMethod === m.id
                          ? 'border-[#141414] bg-[#141414] text-white dark:border-[#F4B49C] dark:bg-[#F4B49C] dark:text-[#111111]'
                          : 'border-[#DCDCE2] dark:border-[#2F2F35] hover:border-[#141414]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {owned ? (
                <>
                  {pub.format !== 'audiobook' && (
                    <button
                      type="button"
                      onClick={() => openReader(pub)}
                      className="flex-1 min-w-[160px] h-12 bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111111] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Open Ebook Reader</span>
                    </button>
                  )}
                  {pub.format !== 'ebook' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrentAudio) toggleAudioPlay();
                        else playAudiobook(pub, 0, 0);
                      }}
                      className="flex-1 min-w-[160px] h-12 bg-[#CF432E] hover:bg-[#B73825] dark:bg-white dark:text-[#111111] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {isPlayingThis ? (
                        <>
                          <AudioEqualizer active bars={4} size="xs" colorClass="bg-white dark:bg-[#111111]" />
                          <span>Pause Audiobook</span>
                          <Pause className="h-4 w-4 fill-current" />
                        </>
                      ) : (
                        <>
                          <Headphones className="h-4 w-4" />
                          <span>{isCurrentAudio ? 'Resume Audiobook' : 'Play Audiobook'}</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={buying}
                    onClick={handleAcquire}
                    className="flex-1 min-w-[180px] h-12 bg-[#CF432E] hover:bg-[#B73825] dark:bg-[#F4B49C] dark:hover:bg-[#F7C5B2] text-white dark:text-[#111111] text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <span>
                      {buying
                        ? 'Processing...'
                        : pub.isFree
                          ? 'Add to Library — Free'
                          : `Buy Now · ${formatMoney(price.finalCents, currency)}`}
                    </span>
                  </button>

                  {pub.format !== 'audiobook' && (
                    <button
                      type="button"
                      onClick={() => openReader(pub)}
                      className="h-12 px-5 border border-[#D4D4DA] dark:border-[#34343B] hover:border-[#141414] dark:hover:border-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>Read sample</span>
                    </button>
                  )}
                  {pub.format !== 'ebook' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrentAudio) toggleAudioPlay();
                        else playAudiobook(pub, 0, 0);
                      }}
                      className={`h-12 px-5 border text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                        isPlayingThis
                          ? 'border-[#CF432E] text-[#CF432E] dark:border-[#F4B49C] dark:text-[#F4B49C]'
                          : 'border-[#D4D4DA] dark:border-[#34343B] hover:border-[#141414] dark:hover:border-white'
                      }`}
                    >
                      {isPlayingThis ? (
                        <>
                          <AudioEqualizer active bars={4} size="xs" />
                          <span>Pause audio</span>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" />
                          <span>{isCurrentAudio ? 'Resume audio' : 'Preview audio'}</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={() => void toggleWishlist(pub.id)}
                className={`h-12 w-12 border flex items-center justify-center transition-colors cursor-pointer ${
                  wishlisted
                    ? 'border-[#CF432E] text-[#CF432E] dark:border-[#F4B49C] dark:text-[#F4B49C]'
                    : 'border-[#D4D4DA] dark:border-[#34343B] hover:border-[#141414]'
                }`}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              >
                <Heart className={`h-4 w-4 ${wishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            {owned && (
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1D7A4C] dark:text-[#6AD49B]">
                <Check className="h-4 w-4" />
                <span>Unlocked in your AQILI library across web and mobile</span>
              </p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-3">
            <h2 className="text-[18px] font-bold">About this edition</h2>
            <p className="text-[15px] leading-[1.7] text-[#3F3F46] dark:text-[#C5C1B9] font-serif-read">
              {pub.description}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E6E6EA] dark:border-[#242428] text-[12px]">
              <div>
                <div className="text-[#787880]">Language</div>
                <div className="font-semibold mt-0.5">{pub.language}</div>
              </div>
              <div>
                <div className="text-[#787880]">ISBN</div>
                <div className="font-mono-num mt-0.5">{pub.isbn || 'Digital Only'}</div>
              </div>
              <div>
                <div className="text-[#787880]">Readers</div>
                <div className="font-mono-num mt-0.5">{pub.acquisitionsCount.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[#787880]">Published</div>
                <div className="font-semibold mt-0.5">{new Date(pub.publishedAt).toLocaleDateString()}</div>
              </div>
            </div>
          </div>

          {/* Chapters / Table of Contents */}
          <div className="space-y-3">
            <h2 className="text-[18px] font-bold">Contents ({pub.chapters.length} chapters)</h2>
            <div className="divide-y divide-[#E6E6EA] dark:divide-[#242428] border-y border-[#E6E6EA] dark:border-[#242428]">
              {pub.chapters.map((ch, idx) => {
                const locked = !owned && !pub.isFree && idx > 0 && !ch.isPreview;
                return (
                  <div key={ch.id} className="flex items-center justify-between gap-4 py-3.5">
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold truncate">{ch.title}</div>
                      <div className="text-[12px] text-[#6E6E74] dark:text-[#96928C] tabular-nums">
                        {ch.durationSec ? formatDuration(ch.durationSec) : `${ch.wordCount.toLocaleString()} words`}
                        {ch.isPreview && !owned && !pub.isFree && ' · Free Preview'}
                      </div>
                    </div>
                    {locked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#787880] shrink-0">
                        <Lock className="h-3.5 w-3.5" />
                        <span>Locked</span>
                      </span>
                    ) : pub.format !== 'ebook' ? (
                      <button
                        type="button"
                        onClick={() => playAudiobook(pub, idx, 0)}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] hover:underline shrink-0 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>Listen</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openReader(pub)}
                        className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] hover:underline shrink-0 cursor-pointer"
                      >
                        Read
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Author Card */}
          {author && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 py-6 border-y border-[#E6E6EA] dark:border-[#242428]">
              <button
                type="button"
                onClick={() => navigate(`/authors/${author.slug}`)}
                className="flex items-center gap-4 text-left cursor-pointer"
              >
                <div
                  className="h-14 w-14 shrink-0 flex items-center justify-center text-[16px] font-bold text-white"
                  style={{ backgroundColor: author.avatarBg }}
                >
                  {author.initials}
                </div>
                <div>
                  <div className="text-[16px] font-bold">{author.name}</div>
                  <div className="text-[13px] text-[#6E6E74] dark:text-[#96928C]">
                    {author.headline} · {author.followersCount.toLocaleString()} followers · {author.ratingAvg.toFixed(1)} ★
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => void toggleFollow(author.id)}
                className={`h-10 px-5 text-[12px] font-semibold border transition-colors shrink-0 cursor-pointer ${
                  following
                    ? 'border-[#141414] bg-[#141414] text-white dark:border-[#F4B49C] dark:bg-[#F4B49C] dark:text-[#111111]'
                    : 'border-[#CFCFD5] dark:border-[#34343B] hover:border-[#141414]'
                }`}
              >
                {following ? 'Following' : 'Follow Author'}
              </button>
            </div>
          )}

          {/* Reviews & Ratings */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[20px] font-bold">Reader Reviews ({pubReviews.length})</h2>
            </div>

            <form onSubmit={handleReviewSubmit} className="space-y-3 bg-white dark:bg-[#19191D] border border-[#E2E2E6] dark:border-[#26262B] p-5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold">Write a review</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRevRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-0.5 cursor-pointer"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= revRating
                            ? 'fill-[#CF432E] text-[#CF432E] dark:fill-[#F4B49C] dark:text-[#F4B49C]'
                            : 'text-[#C8C8D0]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
                placeholder="Headline (optional)"
                className="w-full h-10 px-3 bg-[#F6F6F8] dark:bg-[#141417] border border-[#E2E2E6] dark:border-[#2A2A30] text-[13px] focus:outline-none focus:border-[#CF432E]"
              />
              <textarea
                rows={3}
                required
                value={revBody}
                onChange={(e) => setRevBody(e.target.value)}
                placeholder={user ? 'Share what stood out in this edition...' : 'Sign in to leave a verified review...'}
                className="w-full p-3 bg-[#F6F6F8] dark:bg-[#141417] border border-[#E2E2E6] dark:border-[#2A2A30] text-[13px] focus:outline-none focus:border-[#CF432E]"
              />
              <button
                type="submit"
                disabled={submittingRev}
                className="h-9 px-5 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[12px] font-semibold cursor-pointer"
              >
                {submittingRev ? 'Posting...' : 'Post Review'}
              </button>
            </form>

            <div className="divide-y divide-[#E6E6EA] dark:divide-[#242428]">
              {pubReviews.map((rev) => (
                <div key={rev.id} className="py-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[13px]">
                      <span className="font-bold">{rev.userName}</span>
                      {rev.verifiedPurchase && (
                        <span className="ml-2 text-[#1D7A4C] dark:text-[#6AD49B] text-[11px] font-medium">
                          Verified purchaser
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] tabular-nums text-[#CF432E] dark:text-[#F4B49C]">
                      {'★'.repeat(rev.rating)}
                    </div>
                  </div>
                  <div className="text-[14px] font-semibold">{rev.title}</div>
                  <p className="text-[14px] leading-relaxed text-[#52525B] dark:text-[#B4B0A8]">{rev.body}</p>
                  {rev.authorReply && (
                    <div className="mt-3 pl-4 border-l border-[#CFCFD5] dark:border-[#34343B] text-[13px] text-[#5C5C63] dark:text-[#A19D97]">
                      <span className="font-semibold text-[#141414] dark:text-white">Author reply:</span> {rev.authorReply}
                    </div>
                  )}
                  {user?.authorId === pub.authorId && !rev.authorReply && (
                    <div className="pt-2">
                      {replyOpenId === rev.id ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Write author response..."
                            className="flex-1 h-9 px-3 bg-white dark:bg-[#19191D] border border-[#DFDFE4] dark:border-[#2C2C32] text-[12px]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleReplySubmit(rev.id)}
                            className="h-9 px-4 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[12px] font-semibold cursor-pointer"
                          >
                            Send
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReplyOpenId(rev.id)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-[#6B6B72] hover:text-[#141414] cursor-pointer"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Reply as author</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Related Editions */}
      {related.length > 0 && (
        <section className="mt-20 pt-12 border-t border-[#E2E2E6] dark:border-[#242428]">
          <h2 className="text-[24px] font-bold mb-8">More from this shelf</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {related.map((item) => (
              <PublicationCard key={item.id} pub={item} aspect="portrait" />
            ))}
          </div>
        </section>
      )}

      <ReaderEngagementPopup pub={pub} author={author} />
    </div>
  );
}
