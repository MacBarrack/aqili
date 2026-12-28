import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { computeEffectivePrice } from '../../shared/types.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { PublicationCard } from '../components/PublicationCard.tsx';

interface CatalogPageProps {
  mode: 'discover' | 'books' | 'audiobooks' | 'free' | 'offers';
}

const MODE_COPY: Record<CatalogPageProps['mode'], { title: string; subtitle: string }> = {
  discover: {
    title: 'Discover Catalog',
    subtitle: 'Browse independent ebooks, studio audiobooks, and bundled editions across every genre.',
  },
  books: {
    title: 'Ebooks',
    subtitle: 'Reflowable EPUB and archival PDF editions crafted for focused reading.',
  },
  audiobooks: {
    title: 'Audiobooks',
    subtitle: 'Narrated stories and long-form essays with chapter navigation and sleep timers.',
  },
  free: {
    title: 'Free & Open Editions',
    subtitle: 'Curated monographs and community essays available instantly at no cost.',
  },
  offers: {
    title: 'Offers & Discounts',
    subtitle: 'Time-limited promotions set directly by independent authors and publishers.',
  },
};

export function CatalogPage({ mode }: CatalogPageProps) {
  const { publications, categories, offers, currency, settings } = useAqili();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'price_asc' | 'newest'>('popular');
  const [formatFilter, setFormatFilter] = useState<'all' | 'ebook' | 'audiobook' | 'bundle'>('all');

  const offerIds = useMemo(
    () => new Set(offers.filter((o) => o.status === 'active').map((o) => o.publicationId)),
    [offers]
  );

  const filtered = useMemo(() => {
    let list = [...publications];
    if (mode === 'books') list = list.filter((p) => p.format === 'ebook' || p.format === 'bundle');
    if (mode === 'audiobooks') list = list.filter((p) => p.format === 'audiobook' || p.format === 'bundle');
    if (mode === 'free') list = list.filter((p) => p.isFree);
    if (mode === 'offers') list = list.filter((p) => offerIds.has(p.id));

    if (formatFilter !== 'all') {
      list = list.filter((p) => p.format === formatFilter);
    }
    if (category !== 'all') {
      list = list.filter((p) => p.categorySlug === category);
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.authorName.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
      if (sortBy === 'newest') return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
      if (sortBy === 'price_asc') {
        const pa = computeEffectivePrice(a, offers, currency, settings.kesPerUsd).finalCents;
        const pb = computeEffectivePrice(b, offers, currency, settings.kesPerUsd).finalCents;
        return pa - pb;
      }
      return b.acquisitionsCount - a.acquisitionsCount;
    });
    return list;
  }, [publications, mode, offerIds, formatFilter, category, search, sortBy, offers, currency, settings.kesPerUsd]);

  const copy = MODE_COPY[mode];

  return (
    <div className="mx-auto max-w-[1440px] px-6 md:px-12 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E2E6] dark:border-[#242428]">
        <div>
          <h1 className="text-[32px] md:text-[40px] font-extrabold tracking-[-0.03em] leading-tight">
            {copy.title}
          </h1>
          <p className="mt-2 text-[15px] text-[#626268] dark:text-[#A19D97] max-w-xl">
            {copy.subtitle}
          </p>
        </div>

        <div className="relative w-full md:w-[320px]">
          <Search className="h-4 w-4 text-[#787880] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, author, genre..."
            className="w-full h-11 pl-10 pr-4 bg-white dark:bg-[#19191D] border border-[#DFDFE4] dark:border-[#2B2B30] text-[13px] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
          />
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-6">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 max-w-full">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === 'all'
                ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                : 'bg-[#E8E8EC] text-[#45454C] hover:bg-[#DDDDE3] dark:bg-[#1F1F24] dark:text-[#B5B1AA]'
            }`}
          >
            All Genres ({publications.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                category === cat.slug
                  ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                  : 'bg-[#E8E8EC] text-[#45454C] hover:bg-[#DDDDE3] dark:bg-[#1F1F24] dark:text-[#B5B1AA]'
              }`}
            >
              {cat.name}{cat.count > 0 ? ` (${cat.count})` : ''}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {mode === 'discover' && (
            <div className="inline-flex bg-[#E8E8EC] dark:bg-[#1F1F24] p-0.5">
              {(['all', 'ebook', 'audiobook', 'bundle'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormatFilter(f)}
                  className={`px-2.5 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                    formatFilter === f
                      ? 'bg-white dark:bg-[#2F2F36] text-[#141414] dark:text-white'
                      : 'text-[#626268] dark:text-[#9C9892]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#76767C]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort publications"
              className="h-9 px-3 bg-white dark:bg-[#19191D] border border-[#DFDFE4] dark:border-[#2B2B30] text-[12px] font-medium focus:outline-none"
            >
              <option value="popular">Most Popular</option>
              <option value="newest">Newest Releases</option>
              <option value="rating">Highest Rated</option>
              <option value="price_asc">Price: Low to High</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results count */}
      <p className="text-[12px] text-[#6B6B72] dark:text-[#96928C] mb-6 tabular-nums">
        Showing {filtered.length} {filtered.length === 1 ? 'publication' : 'publications'}
      </p>

      {filtered.length === 0 ? (
        <div className="py-20 text-center border border-[#E2E2E6] dark:border-[#242428] bg-white dark:bg-[#17171B]">
          <p className="text-[16px] font-semibold">No matching publications found</p>
          <p className="mt-1 text-[13px] text-[#6E6E74] dark:text-[#96928C]">
            Try clearing your search or choosing a different genre filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('all');
              setFormatFilter('all');
            }}
            className="mt-5 h-10 px-5 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[12px] font-semibold cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {filtered.map((pub) => (
            <PublicationCard key={pub.id} pub={pub} aspect="portrait" />
          ))}
        </div>
      )}
    </div>
  );
}
