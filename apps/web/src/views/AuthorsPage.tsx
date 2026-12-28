import React, { useState } from 'react';
import { ArrowLeft, Star } from 'lucide-react';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { PublicationCard } from '../components/PublicationCard.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';

export function AuthorsPage({ slug }: { slug?: string }) {
  const { authors, publications, reviews, library, toggleFollow, navigate, user, refreshBootstrap, toast } = useAqili();
  const [rating, setRating] = useState(5);
  const [note, setNote] = useState('');

  if (slug) {
    const author = authors.find((a) => a.slug === slug);
    if (!author) {
      return (
        <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-24 text-center">
          <h1 className="text-[22px] font-bold">Author not found</h1>
          <button
            type="button"
            onClick={() => navigate('/authors')}
            className="mt-4 h-10 px-5 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[13px] font-semibold cursor-pointer"
          >
            All Authors
          </button>
        </div>
      );
    }
    const works = publications.filter((p) => p.authorId === author.id);
    const authorReviews = reviews.filter((r) => r.targetType === 'author' && r.targetId === author.id);
    const following = library.followingIds.includes(author.id);

    const submitAuthorRating = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!user) {
        navigate('/login');
        return;
      }
      try {
        await apiFetch('/reviews', {
          method: 'POST',
          body: JSON.stringify({
            targetType: 'author',
            targetId: author.id,
            rating,
            title: `${rating}-star author rating`,
            body: note || 'Recommended author on AQILI.',
          }),
        });
        setNote('');
        await refreshBootstrap();
        toast('Author rating saved', 'success');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Unable to submit rating', 'error');
      }
    };

    return (
      <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-12">
        <button
          type="button"
          onClick={() => navigate('/authors')}
          className="inline-flex items-center gap-2 text-[13px] text-[#626268] hover:text-[#141414] dark:text-[#A19D97] mb-8 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All authors</span>
        </button>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-10 border-b border-[#E2E2E6] dark:border-[#242428]">
          <div className="flex items-start gap-6 max-w-2xl">
            <AuthorAvatar author={author} size="xl" ring eager className="rounded-2xl" />
            <div>
              <p className="text-[12px] text-[#6B6B72] dark:text-[#96928C]">
                {author.location} {author.verified ? '· Verified Author' : ''}
              </p>
              <h1 className="text-[32px] font-extrabold tracking-tight mt-0.5">{author.name}</h1>
              <p className="text-[15px] text-[#CF432E] dark:text-[#F4B49C] font-medium">{author.headline}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-[#52525B] dark:text-[#B4B0A8]">{author.bio}</p>
              <div className="mt-4 flex items-center gap-6 text-[13px] tabular-nums">
                <span><strong>{author.publicationsCount}</strong> publications</span>
                <span><strong>{author.followersCount.toLocaleString()}</strong> followers</span>
                <span><strong>{author.ratingAvg.toFixed(1)}</strong> ★ ({author.ratingCount} ratings)</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleFollow(author.id)}
            className={`h-11 px-6 text-[13px] font-semibold border transition-colors shrink-0 cursor-pointer ${
              following
                ? 'bg-[#141414] text-white border-[#141414] dark:bg-[#F4B49C] dark:text-[#111111] dark:border-[#F4B49C]'
                : 'border-[#141414] dark:border-[#3F3F45]'
            }`}
          >
            {following ? 'Following' : 'Follow Author'}
          </button>
        </div>

        <section className="py-12">
          <h2 className="text-[22px] font-bold mb-8">Published Works ({works.length})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {works.map((p) => (
              <PublicationCard key={p.id} pub={p} />
            ))}
          </div>
        </section>

        <section className="py-10 border-t border-[#E2E2E6] dark:border-[#242428] grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="space-y-4">
            <h3 className="text-[18px] font-bold">Rate {author.name}</h3>
            <form onSubmit={submitAuthorRating} className="space-y-3 bg-white dark:bg-[#19191D] border border-[#E2E2E6] dark:border-[#26262B] p-5">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button key={s} type="button" onClick={() => setRating(s)} className="cursor-pointer">
                    <Star className={`h-5 w-5 ${s <= rating ? 'fill-[#CF432E] text-[#CF432E] dark:fill-[#F4B49C] dark:text-[#F4B49C]' : 'text-[#CCCCCC]'}`} />
                  </button>
                ))}
              </div>
              <textarea
                rows={2}
                required
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Write a brief endorsement..."
                className="w-full p-3 bg-[#F6F6F8] dark:bg-[#141417] border border-[#E2E2E6] dark:border-[#2A2A30] text-[13px]"
              />
              <button
                type="submit"
                className="h-9 px-4 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[12px] font-semibold cursor-pointer"
              >
                Submit author rating
              </button>
            </form>
          </div>

          <div className="space-y-4">
            <h3 className="text-[18px] font-bold">Author Endorsements ({authorReviews.length})</h3>
            <div className="divide-y divide-[#E6E6EA] dark:divide-[#242428]">
              {authorReviews.length === 0 ? (
                <p className="text-[13px] text-[#6E6E74]">No author ratings yet.</p>
              ) : (
                authorReviews.map((r) => (
                  <div key={r.id} className="py-3">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold">{r.userName}</span>
                      <span className="text-[#CF432E] dark:text-[#F4B49C]">{'★'.repeat(r.rating)}</span>
                    </div>
                    <p className="mt-1 text-[13px] text-[#5C5C63] dark:text-[#A19D97]">{r.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-12">
      <div className="pb-8 border-b border-[#E2E2E6] dark:border-[#242428]">
        <h1 className="text-[36px] font-extrabold tracking-[-0.03em]">Authors & Imprints</h1>
        <p className="mt-2 text-[15px] text-[#626268] dark:text-[#A19D97]">
          Independent writers, essayists, and audio storytellers publishing directly on AQILI.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mt-10">
        {authors.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => navigate(`/authors/${a.slug}`)}
            className="text-left rounded-[24px] bg-white dark:bg-[#19191D] border border-[#E2E2E6] dark:border-[#27272C] p-6 card-depth-shadow hover:-translate-y-1 hover:border-[#141414] dark:hover:border-[#F4B49C] transition-all cursor-pointer"
          >
            <AuthorAvatar author={a} size="lg" ring className="mb-5 rounded-2xl" />
            <h2 className="text-[18px] font-bold">{a.name}</h2>
            <p className="text-[13px] text-[#CF432E] dark:text-[#F4B49C] mt-0.5">{a.headline}</p>
            <p className="text-[13px] text-[#626268] dark:text-[#A19D97] mt-3 line-clamp-3 leading-relaxed">
              {a.bio}
            </p>
            <div className="mt-5 pt-4 border-t border-[#ECEBE7] dark:border-[#26262A] flex items-center justify-between text-[12px] tabular-nums">
              <span>{a.publicationsCount} works</span>
              <span>{a.ratingAvg.toFixed(1)} ★</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
