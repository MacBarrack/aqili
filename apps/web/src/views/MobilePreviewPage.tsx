import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Headphones,
  Home,
  Library,
  Pause,
  Play,
  Search,
  User,
} from 'lucide-react';
import { formatMoney } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { BookCover } from '../components/BookCover.tsx';

export function MobilePreviewPage() {
  const {
    publications,
    currency,
    user,
    authorProfile,
    library,
    playAudiobook,
    openReader,
    toggleAudioPlay,
    audio,
    setAudioExpanded,
    navigate,
  } = useAqili();
  const [appMode, setAppMode] = useState<'reader' | 'writer'>('reader');
  const [tab, setTab] = useState<'home' | 'search' | 'library' | 'profile'>('home');
  const [previewQuery, setPreviewQuery] = useState('');

  const audiobooks = publications.filter((p) => p.format !== 'ebook').slice(0, 4);
  const featured = publications[1] || publications[0];
  const filteredPubs = publications
    .filter((p) => {
      const q = previewQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    })
    .slice(0, 6);
  const readerLibraryPubs = library.entitlements
    .map((e) => publications.find((p) => p.id === e.publicationId))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  return (
    <div className="mx-auto max-w-[1280px] px-6 md:px-12 py-12">
      <div className="flex flex-col lg:flex-row items-start justify-between gap-12">
        {/* Editorial Description Column */}
        <div className="max-w-md space-y-6 lg:sticky lg:top-24">
          <p className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C]">
            Connected Mobile Experience
          </p>
          <h1 className="text-[34px] md:text-[42px] font-extrabold tracking-[-0.03em] leading-[1.08]" style={{ textWrap: 'balance' }}>
            Premium iOS-inspired reading & listening.
          </h1>
          <p className="text-[15px] leading-relaxed text-[#5C5C63] dark:text-[#A19D97]">
            AQILI Reader and AQILI Writer share one API, account, and library with the web marketplace—featuring translucent glass navigation, dark-first artwork shelves, floating mini-players, and gesture-ready sheets.
          </p>

          <div className="inline-flex bg-[#E8E8EC] dark:bg-[#1F1F24] p-1">
            <button
              type="button"
              onClick={() => {
                setAppMode('reader');
                setTab('home');
              }}
              className={`px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                appMode === 'reader'
                  ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                  : 'text-[#626268] dark:text-[#A19D97]'
              }`}
            >
              AQILI Reader App
            </button>
            <button
              type="button"
              onClick={() => {
                setAppMode('writer');
                setTab('home');
              }}
              className={`px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                appMode === 'writer'
                  ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111]'
                  : 'text-[#626268] dark:text-[#A19D97]'
              }`}
            >
              AQILI Writer App
            </button>
          </div>

          <div className="pt-4 border-t border-[#E2E2E6] dark:border-[#242428] space-y-2 text-[13px] text-[#5C5C63] dark:text-[#A19D97]">
            <div>• Floating translucent glass bottom tab bar</div>
            <div>• Tap any audiobook cover to trigger live playback</div>
            <div>• Synchronized reading & listening progress across devices</div>
          </div>

          <button
            type="button"
            onClick={() => navigate(appMode === 'reader' ? '/reader' : '/writer')}
            className="h-11 px-6 bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111111] text-[13px] font-semibold cursor-pointer"
          >
            Open Web {appMode === 'reader' ? 'Reader Portal' : 'Writer Studio'}
          </button>
        </div>

        {/* Interactive Dark-First Glassmorphism Mobile Viewport */}
        <div className="w-full max-w-[390px] mx-auto lg:mx-0">
          <div className="relative rounded-[44px] bg-[#0B0B0D] p-3 shadow-[0_40px_90px_-20px_rgba(0,0,0,0.55)] border border-[#2B2B30]">
            <div className="relative h-[740px] w-full rounded-[34px] bg-[#111113] text-white overflow-hidden flex flex-col">
              {/* Frosted Top Navigation */}
              <div className="px-5 pt-6 pb-3 flex items-center justify-between bg-[#111113]/85 backdrop-blur-xl border-b border-white/6 shrink-0">
                <AqiliLogo variant="mark" size="sm" inverted />
                <span className="text-[12px] font-semibold tracking-wide text-white/85">
                  {appMode === 'reader' ? 'AQILI Reader' : 'AQILI Writer'}
                </span>
                <div className="h-8 w-8 rounded-full bg-[#F4B49C] text-[#111111] flex items-center justify-center text-[11px] font-bold">
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : 'AQ'}
                </div>
              </div>

              {/* Scrollable Screen Body */}
              <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-4 pb-32 space-y-5">
                {appMode === 'reader' && tab === 'home' && (
                  <>
                    <div>
                      <p className="text-[12px] text-white/55">Good evening</p>
                      <h2 className="text-[22px] font-bold tracking-tight">Illuminate your mind</h2>
                    </div>

                    {featured && (
                      <div
                        className="relative rounded-2xl overflow-hidden cursor-pointer group"
                        onClick={() => (featured.format === 'ebook' ? openReader(featured) : playAudiobook(featured, 0, 0))}
                      >
                        <BookCover pub={featured} aspect="square" showOverlayText />
                        <div className="absolute inset-x-0 bottom-0 p-4 flex items-end justify-between">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F4B49C]">Featured Title</div>
                            <div className="text-[18px] font-bold leading-tight">{featured.title}</div>
                            <div className="text-[12px] text-white/75">{featured.authorName}</div>
                          </div>
                          <div className="h-11 w-11 rounded-full bg-[#F4B49C] text-[#111111] flex items-center justify-center shadow-lg">
                            <Play className="h-4 w-4 fill-current ml-0.5" />
                          </div>
                        </div>
                      </div>
                    )}

                    <div>
                      <h3 className="text-[15px] font-bold mb-3">Audiobooks for you</h3>
                      <div className="grid grid-cols-2 gap-3">
                        {audiobooks.map((pub) => (
                          <button
                            key={pub.id}
                            type="button"
                            onClick={() => playAudiobook(pub, 0, 0)}
                            className="text-left group cursor-pointer"
                          >
                            <div className="rounded-xl overflow-hidden">
                              <BookCover pub={pub} aspect="square" />
                            </div>
                            <div className="mt-2 text-[12px] font-semibold truncate">{pub.title}</div>
                            <div className="text-[11px] text-white/55 truncate">{pub.authorName}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {appMode === 'reader' && tab === 'search' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">Discover</h2>
                      <div className="mt-3 h-10 rounded-xl bg-[#1C1C20] border border-white/10 px-3 flex items-center gap-2">
                        <Search className="h-4 w-4 text-white/50 shrink-0" />
                        <input
                          type="text"
                          value={previewQuery}
                          onChange={(e) => setPreviewQuery(e.target.value)}
                          placeholder="Books, audiobooks, authors"
                          className="w-full bg-transparent text-[12.5px] text-white placeholder:text-white/40 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      {filteredPubs.map((pub) => (
                        <button
                          key={pub.id}
                          type="button"
                          onClick={() => (pub.format === 'ebook' ? openReader(pub) : playAudiobook(pub, 0, 0))}
                          className="w-full flex items-center gap-3 text-left p-2 rounded-xl bg-[#1C1C20] border border-white/6 cursor-pointer"
                        >
                          <div className="w-11 h-14 rounded-lg overflow-hidden shrink-0">
                            <BookCover pub={pub} aspect="portrait" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold truncate">{pub.title}</div>
                            <div className="text-[11px] text-white/55 truncate">{pub.authorName}</div>
                            <div className="text-[10.5px] text-[#F4B49C] mt-0.5">{pub.category} · {pub.format}</div>
                          </div>
                        </button>
                      ))}
                      {filteredPubs.length === 0 && (
                        <p className="text-[12px] text-white/50 py-6 text-center">No matching titles found.</p>
                      )}
                    </div>
                  </>
                )}

                {appMode === 'reader' && tab === 'library' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">My Library</h2>
                      <p className="text-[12px] text-white/55 mt-0.5">
                        {readerLibraryPubs.length} saved · {library.wishlistIds.length} wishlist · {library.bookmarks.length} bookmarks
                      </p>
                    </div>
                    <div className="space-y-3">
                      {(readerLibraryPubs.length > 0 ? readerLibraryPubs : publications.slice(0, 3)).map((pub) => (
                        <button
                          key={pub.id}
                          type="button"
                          onClick={() => (pub.format === 'ebook' ? openReader(pub) : playAudiobook(pub, 0, 0))}
                          className="w-full flex items-center gap-3 text-left p-2.5 rounded-xl bg-[#1C1C20] border border-white/6 cursor-pointer"
                        >
                          <div className="w-10 h-13 rounded-lg overflow-hidden shrink-0">
                            <BookCover pub={pub} aspect="portrait" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold truncate">{pub.title}</div>
                            <div className="text-[11px] text-white/55 truncate">{pub.authorName}</div>
                            <div className="text-[10px] text-[#F4B49C] mt-0.5">
                              {readerLibraryPubs.length > 0 ? 'In your library' : 'Sample preview'}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/reader')}
                      className="w-full h-10 rounded-xl bg-[#F4B49C] text-[#111111] text-[12px] font-bold cursor-pointer"
                    >
                      Open full Reader Portal
                    </button>
                  </>
                )}

                {appMode === 'reader' && tab === 'profile' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">Profile</h2>
                      <p className="text-[12px] text-white/55 mt-0.5">{user ? user.email : 'Sign in to sync across devices'}</p>
                    </div>
                    <div className="rounded-2xl bg-[#1C1C20] border border-white/6 p-4 space-y-2">
                      <div className="text-[14px] font-bold">{user?.name || 'Guest Reader'}</div>
                      <div className="text-[11.5px] text-white/55">Preferred currency: {currency}</div>
                      <div className="text-[11.5px] text-white/55">Purchases: {library.purchases.length}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(user ? '/reader/settings' : '/login')}
                      className="w-full h-10 rounded-xl bg-[#F4B49C] text-[#111111] text-[12px] font-bold cursor-pointer"
                    >
                      {user ? 'Manage Reader Account' : 'Sign in'}
                    </button>
                  </>
                )}

                {appMode === 'writer' && tab === 'home' && (
                  <>
                    <div>
                      <p className="text-[12px] text-[#F4B49C]">Writer Studio</p>
                      <h2 className="text-[22px] font-bold tracking-tight">Catalog Performance</h2>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#1C1C20] p-4 border border-white/6">
                        <div className="text-[11px] text-white/55">Published Titles</div>
                        <div className="text-[24px] font-bold font-mono-num mt-1">{publications.length}</div>
                      </div>
                      <div className="rounded-2xl bg-[#1C1C20] p-4 border border-white/6">
                        <div className="text-[11px] text-white/55">Total Sales</div>
                        <div className="text-[24px] font-bold font-mono-num mt-1">
                          {publications.reduce((s, p) => s + p.purchasesCount, 0)}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-[#1C1C20] p-4 border border-white/6 space-y-3">
                      <div className="text-[13px] font-bold">Recent Editions</div>
                      {publications.slice(0, 4).map((p) => (
                        <div key={p.id} className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                            <BookCover pub={p} aspect="square" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold truncate">{p.title}</div>
                            <div className="text-[11px] text-white/55 tabular-nums">
                              {p.viewsCount.toLocaleString()} views · {formatMoney(currency === 'USD' ? p.priceUsdCents : p.priceKesCents, currency)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {appMode === 'writer' && tab === 'search' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">Publications</h2>
                      <p className="text-[12px] text-white/55 mt-0.5">Draft, review, and manage catalog items.</p>
                    </div>
                    <div className="space-y-3">
                      {publications.slice(0, 5).map((p) => (
                        <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-[#1C1C20] border border-white/6">
                          <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                            <BookCover pub={p} aspect="square" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold truncate">{p.title}</div>
                            <div className="text-[10.5px] text-white/55">{p.category} · {p.format}</div>
                          </div>
                          <span className="text-[10px] font-bold uppercase text-[#F4B49C]">{p.status}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/writer/books')}
                      className="w-full h-10 rounded-xl bg-[#F4B49C] text-[#111111] text-[12px] font-bold cursor-pointer"
                    >
                      Open Writer Books
                    </button>
                  </>
                )}

                {appMode === 'writer' && tab === 'library' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">Analytics</h2>
                      <p className="text-[12px] text-white/55 mt-0.5">Live readership totals across catalog.</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#1C1C20] p-4 border border-white/6">
                        <div className="text-[11px] text-white/55">Views</div>
                        <div className="text-[20px] font-bold font-mono-num mt-1">
                          {publications.reduce((s, p) => s + p.viewsCount, 0).toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-2xl bg-[#1C1C20] p-4 border border-white/6">
                        <div className="text-[11px] text-white/55">Listeners</div>
                        <div className="text-[20px] font-bold font-mono-num mt-1">
                          {publications.reduce((s, p) => s + p.acquisitionsCount, 0).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/writer/analytics')}
                      className="w-full h-10 rounded-xl bg-[#F4B49C] text-[#111111] text-[12px] font-bold cursor-pointer"
                    >
                      View Full Analytics
                    </button>
                  </>
                )}

                {appMode === 'writer' && tab === 'profile' && (
                  <>
                    <div>
                      <h2 className="text-[22px] font-bold tracking-tight">Writer Profile</h2>
                      <p className="text-[12px] text-white/55 mt-0.5">{user ? user.email : 'Sign in to manage your studio'}</p>
                    </div>
                    <div className="rounded-2xl bg-[#1C1C20] border border-white/6 p-4 space-y-2">
                      <div className="text-[14px] font-bold">{authorProfile?.name || user?.name || 'Independent Writer'}</div>
                      <div className="text-[11.5px] text-white/55">{authorProfile?.headline || 'Author on AQILI'}</div>
                      <div className="text-[11.5px] text-white/55">{authorProfile?.location || 'Global'}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/writer/earnings')}
                      className="w-full h-10 rounded-xl bg-[#F4B49C] text-[#111111] text-[12px] font-bold cursor-pointer"
                    >
                      Open Earnings & Payouts
                    </button>
                  </>
                )}
              </div>

              {/* Persistent Floating Glass Mini-Player Inside Phone */}
              {audio.publication && (
                <div className="absolute bottom-[78px] inset-x-3 rounded-2xl bg-[#1D1D22]/85 backdrop-blur-xl border border-white/10 px-3 py-2 flex items-center gap-2.5 shadow-xl">
                  <button type="button" onClick={() => setAudioExpanded(true)} className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer">
                    <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                      <BookCover pub={audio.publication} aspect="square" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-semibold truncate">{audio.publication.title}</div>
                      <div className="text-[10px] text-white/60 truncate">{audio.publication.authorName}</div>
                    </div>
                  </button>
                  <button type="button" onClick={toggleAudioPlay} className="h-8 w-8 rounded-full bg-[#F4B49C] text-[#111111] flex items-center justify-center shrink-0 cursor-pointer">
                    {audio.isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current ml-0.5" />}
                  </button>
                </div>
              )}

              {/* Floating Glass Bottom Navigation Bar */}
              <div className="absolute bottom-3 inset-x-4 h-14 rounded-full bg-[#1B1B20]/82 backdrop-blur-2xl border border-white/10 flex items-center justify-around px-2 shadow-2xl">
                {(appMode === 'reader'
                  ? [
                      { id: 'home' as const, label: 'Home', icon: Home },
                      { id: 'search' as const, label: 'Search', icon: Search },
                      { id: 'library' as const, label: 'Library', icon: Library },
                      { id: 'profile' as const, label: 'Profile', icon: User },
                    ]
                  : [
                      { id: 'home' as const, label: 'Home', icon: Home },
                      { id: 'search' as const, label: 'Books', icon: BookOpen },
                      { id: 'library' as const, label: 'Analytics', icon: BarChart3 },
                      { id: 'profile' as const, label: 'Profile', icon: Headphones },
                    ]
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`flex flex-col items-center justify-center gap-0.5 min-w-[56px] cursor-pointer ${
                        active ? 'text-[#F4B49C]' : 'text-white/55'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-[9px] font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
