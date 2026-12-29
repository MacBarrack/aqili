import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  ExternalLink,
  Headphones,
  Heart,
  HelpCircle,
  LayoutGrid,
  Moon,
  PenTool,
  Receipt,
  Settings,
  Sun,
  Trash2,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { formatDuration, formatMoney, type PurchaseRecord } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import {
  ConsoleShell,
  FolderCard,
  LayeredShowcaseCard,
  type ConsoleFavourite,
  type ConsoleNavItem,
} from '../components/ConsoleShell.tsx';
import { AqiliSelect } from '../components/StyledPickers.tsx';

const BANNER_GRADIENTS = [
  'linear-gradient(135deg, #273c75 0%, #576574 52%, #e8b59f 100%)',
  'linear-gradient(135deg, #3c3b6e 0%, #7d6b91 52%, #f4b49c 100%)',
  'linear-gradient(135deg, #1d5b5e 0%, #4b8e8d 55%, #b8e0d2 100%)',
  'linear-gradient(135deg, #5d2a42 0%, #a24e63 55%, #f4c6b8 100%)',
];

const FAV_COLORS = ['#4B5E99', '#7D63B0', '#2F7D63'];

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px] placeholder:text-[#9296A1] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]';

function formatPaymentLabel(method: string): string {
  switch (method) {
    case 'paystack_mpesa':
      return 'Paystack · M-Pesa';
    case 'paystack_card':
      return 'Paystack · Card';
    case 'paystack_bank':
      return 'Paystack · Bank Transfer';
    case 'mpesa':
      return 'M-Pesa';
    case 'usd_card':
    case 'card':
      return 'Card';
    default:
      return method;
  }
}

export function ReaderPortalPage({ subPath }: { subPath: string }) {
  const {
    user,
    updateUser,
    isWriter,
    navigate,
    publications,
    authors,
    library,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    toggleWishlist,
    toggleFollow,
    refreshLibrary,
    openReader,
    playAudiobook,
    openAuthorProfile,
    markAllNotificationsRead,
    toast,
  } = useAqili();

  const [globalSearch, setGlobalSearch] = useState('');
  const [libFilter, setLibFilter] = useState<'all' | 'ebook' | 'audiobook' | 'free' | 'purchased' | 'completed'>('all');
  const [settingsName, setSettingsName] = useState(user?.name || '');
  const [settingsBio, setSettingsBio] = useState(user?.bio || '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PurchaseRecord | null>(null);

  // Support ticket form
  const [supportTopic, setSupportTopic] = useState('Playback & Reading');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  useEffect(() => {
    setSettingsName(user?.name || '');
    setSettingsBio(user?.bio || '');
  }, [user?.name, user?.bio]);

  const section = subPath.split('/')[0] || 'overview';

  const ownedItems = useMemo(() => {
    return library.entitlements
      .map((ent) => {
        const pub = publications.find((p) => p.id === ent.publicationId);
        return pub ? { ent, pub } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [library.entitlements, publications]);

  const filteredOwned = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    return ownedItems.filter(({ ent, pub }) => {
      if (q && !pub.title.toLowerCase().includes(q) && !pub.authorName.toLowerCase().includes(q)) return false;
      if (libFilter === 'ebook') return pub.format === 'ebook' || pub.format === 'bundle';
      if (libFilter === 'audiobook') return pub.format === 'audiobook' || pub.format === 'bundle';
      if (libFilter === 'free') return ent.acquiredVia === 'free';
      if (libFilter === 'purchased') return ent.acquiredVia === 'purchase';
      if (libFilter === 'completed') return ent.completedReading || ent.completedListening;
      return true;
    });
  }, [ownedItems, libFilter, globalSearch]);

  const wishlistPubs = useMemo(
    () => publications.filter((p) => library.wishlistIds.includes(p.id)),
    [publications, library.wishlistIds]
  );

  const followedAuthors = useMemo(
    () => authors.filter((a) => library.followingIds.includes(a.id)),
    [authors, library.followingIds]
  );

  const recommendedPubs = useMemo(() => {
    const ownedIds = new Set(library.entitlements.map((e) => e.publicationId));
    return publications
      .filter((p) => !ownedIds.has(p.id) && p.status === 'published')
      .slice(0, 6);
  }, [publications, library.entitlements]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F8] dark:bg-[#0C0C10] text-[#18191D] dark:text-[#F4F3F0] p-5">
        <div className="w-full max-w-[440px] rounded-3xl bg-white dark:bg-[#16161B] border border-[#E6E8EF] dark:border-[#24242D] overflow-hidden shadow-xl">
          <div
            className="h-24 p-6 flex items-start justify-between"
            style={{ background: 'linear-gradient(135deg, #1d3557 0%, #457b9d 58%, #f4b49c 100%)' }}
          >
            <AqiliLogo variant="full" size="sm" />
            <button
              type="button"
              onClick={toggleTheme}
              className="h-8 w-8 rounded-xl bg-white/15 text-white hover:bg-white/25 flex items-center justify-center cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
          <div className="relative -mt-6 rounded-t-3xl bg-white dark:bg-[#16161B] p-7 space-y-5 text-center">
            <div className="space-y-2">
              <h1 className="text-[24px] font-extrabold tracking-tight">Sign in to Reader Portal</h1>
              <p className="text-[13.5px] text-[#6C707A] dark:text-[#9E9AA4]">
                Access your purchased ebooks, synchronized audiobooks, bookmarks, and receipts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full h-11 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-semibold cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#5A5E68] dark:text-[#A4A1AA] hover:text-[#18191D] dark:hover:text-white cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Go to Public Site</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const unread = library.notifications.filter((n) => !n.read).length;

  const navItems: ConsoleNavItem[] = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid, to: '/reader' },
    { key: 'library', label: 'My Library', icon: BookOpen, to: '/reader/library' },
    { key: 'wishlist', label: 'Wishlist', icon: Heart, to: '/reader/wishlist' },
    { key: 'following', label: 'Following', icon: UserCheck, to: '/reader/following' },
    { key: 'notes', label: 'Bookmarks & Notes', icon: Bookmark, to: '/reader/notes' },
    { key: 'purchases', label: 'Purchases', icon: Receipt, to: '/reader/purchases' },
    { key: 'support', label: 'Support', icon: HelpCircle, to: '/reader/support' },
    { key: 'settings', label: 'Settings', icon: Settings, to: '/reader/settings' },
    { key: 'writer-switch', label: isWriter ? 'Writer Studio' : 'Become a Writer', icon: PenTool, to: '/writer' },
  ];

  const favourites: ConsoleFavourite[] = ownedItems.slice(0, 3).map(({ pub }, idx) => ({
    label: pub.title,
    color: FAV_COLORS[idx % FAV_COLORS.length],
    to: `/reader/library`,
  }));

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await apiFetch<{ user?: typeof user }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: settingsName.trim(),
          bio: settingsBio,
          preferredCurrency: currency,
        }),
      });
      if (res?.user) updateUser(res.user);
      toast('Profile preferences updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save preferences', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    try {
      await apiFetch(`/bookmarks/${id}`, { method: 'DELETE' });
      await refreshLibrary();
      toast('Bookmark removed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete bookmark', 'error');
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await apiFetch(`/notes/${id}`, { method: 'DELETE' });
      await refreshLibrary();
      toast('Note removed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete note', 'error');
    }
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingSupport(true);
    try {
      await apiFetch('/support', {
        method: 'POST',
        body: JSON.stringify({
          name: user.name,
          email: user.email,
          topic: supportTopic,
          subject: supportSubject,
          message: supportMessage,
        }),
      });
      setSupportSubject('');
      setSupportMessage('');
      toast('Support request sent to our team', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send message', 'error');
    } finally {
      setSendingSupport(false);
    }
  };

  const cardTints = ['card-tint-peach', 'card-tint-sky', 'card-tint-mint', 'card-tint-lavender', 'card-tint-amber', 'card-tint-rose'];

  return (
    <ConsoleShell
      portalLabel="Reader Portal"
      activeSection={section}
      navItems={navItems}
      notificationCount={unread}
      notificationTo="/reader/notifications"
      favourites={favourites}
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      searchPlaceholder="Search your library..."
      topRightMeta={`${ownedItems.length} titles · ${currency}`}
    >
      {section === 'overview' && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[28px] font-bold tracking-tight">My Reading Desk</h1>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/reader/library')}
                className="h-9 px-3.5 rounded-xl border border-[#E2E4EC] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] text-[12px] font-medium cursor-pointer"
              >
                Library: <strong className="font-mono-num ml-1">{ownedItems.length} items</strong>
              </button>
              <button
                type="button"
                onClick={() => navigate('/reader/notes')}
                className="h-9 px-3.5 rounded-xl border border-[#E2E4EC] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] text-[12px] font-medium cursor-pointer"
              >
                Notes: <strong className="font-mono-num ml-1">{library.notes.length + library.bookmarks.length}</strong>
              </button>
              <button
                type="button"
                onClick={() => navigate('/awards')}
                className="h-9 px-3.5 rounded-xl bg-[#CF432E] hover:bg-[#B83926] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5" /> Vote in Awards
              </button>
            </div>
          </div>

          {/* Signature Floe Pastel Folders Row */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold">Folders</h2>
              <span className="h-5 min-w-[20px] px-1.5 rounded-md bg-[#F1F2F6] dark:bg-[#23232C] text-[11px] font-mono-num font-semibold inline-flex items-center justify-center text-[#626670] dark:text-[#B4B2BE]">
                4
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <FolderCard tint="peach" title="Library Titles" value={ownedItems.length} meta="Owned & free" onClick={() => navigate('/reader/library')} />
              <FolderCard tint="rose" title="Wishlist" value={wishlistPubs.length} meta="Saved for later" onClick={() => navigate('/reader/wishlist')} />
              <FolderCard tint="lavender" title="Notes & Bookmarks" value={library.notes.length + library.bookmarks.length} meta="Synced highlights" onClick={() => navigate('/reader/notes')} />
              <FolderCard
                tint="mint"
                title="Completed"
                value={ownedItems.filter((x) => x.ent.completedReading || x.ent.completedListening).length}
                meta="Finished works"
                onClick={() => navigate('/reader/library')}
              />
            </div>
          </div>

          {/* Continue Reading & Listening */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-bold">Continue Reading & Listening</h2>
                <span className="h-5 min-w-[20px] px-1.5 rounded-md bg-[#F1F2F6] dark:bg-[#23232C] text-[11px] font-mono-num font-semibold inline-flex items-center justify-center text-[#626670] dark:text-[#B4B2BE]">
                  {ownedItems.length}
                </span>
              </div>
              <button type="button" onClick={() => navigate('/reader/library')} className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] hover:underline cursor-pointer">
                Open library
              </button>
            </div>
            {ownedItems.length === 0 ? (
              <div className="rounded-2xl card-tint-sky p-10 text-center space-y-3">
                <p className="text-[15px] font-semibold">Your shelf is waiting for its first title.</p>
                <button type="button" onClick={() => navigate('/free-books')} className="h-10 px-5 rounded-xl bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer">
                  Explore free books
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {ownedItems.map(({ ent, pub }, idx) => (
                  <LayeredShowcaseCard
                    key={ent.id}
                    bannerImage={pub.coverUrl}
                    bannerStyle={BANNER_GRADIENTS[idx % BANNER_GRADIENTS.length]}
                    eyebrow={`${ent.readingProgress}% read${ent.listeningProgressSec > 0 ? ` · ${formatDuration(ent.listeningProgressSec)} heard` : ''}`}
                    title={pub.title}
                    footerLeft={<span className="text-[#626670] dark:text-[#A4A1AA]">{pub.authorName}</span>}
                    footerRight={
                      <div className="flex items-center gap-2">
                        {pub.format !== 'audiobook' && (
                          <button type="button" onClick={() => openReader(pub)} className="h-7 px-2.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                            <BookOpen className="h-3 w-3" /> Read
                          </button>
                        )}
                        {pub.format !== 'ebook' && (
                          <button type="button" onClick={() => playAudiobook(pub, ent.lastChapterIndex, ent.listeningProgressSec)} className="h-7 px-2.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                            <Headphones className="h-3 w-3" /> Listen
                          </button>
                        )}
                      </div>
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Recommended for You */}
          {recommendedPubs.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold">Recommended for You</h2>
                <button type="button" onClick={() => navigate('/discover')} className="text-[12px] font-semibold text-[#6C707A] hover:text-[#18191D] dark:text-[#A4A1AA] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer">
                  Browse catalog <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {recommendedPubs.map((pub, idx) => (
                  <LayeredShowcaseCard
                    key={pub.id}
                    bannerImage={pub.coverUrl}
                    bannerStyle={BANNER_GRADIENTS[(idx + 1) % BANNER_GRADIENTS.length]}
                    eyebrow={`${pub.format.toUpperCase()} · ${pub.category}`}
                    title={pub.title}
                    onClick={() => navigate(`/books/${pub.slug}`)}
                    footerLeft={<span className="text-[#626670] dark:text-[#A4A1AA]">{pub.authorName}</span>}
                    footerRight={
                      <span className="font-mono-num font-semibold text-[#CF432E] dark:text-[#F4B49C]">
                        {pub.isFree ? 'Free' : formatMoney(currency === 'KES' ? pub.priceKesCents : pub.priceUsdCents, currency)}
                      </span>
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {section === 'library' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[26px] font-bold tracking-tight">My Library ({filteredOwned.length})</h1>
            <AqiliSelect
              value={libFilter}
              onChange={(v) => setLibFilter(v)}
              className="w-48"
              options={[
                { value: 'all', label: 'Filter: All' },
                { value: 'ebook', label: 'Ebooks' },
                { value: 'audiobook', label: 'Audiobooks' },
                { value: 'free', label: 'Free editions' },
                { value: 'purchased', label: 'Purchased' },
                { value: 'completed', label: 'Completed' },
              ]}
            />
          </div>
          {filteredOwned.length === 0 ? (
            <div className="rounded-2xl card-tint-neutral p-10 text-center text-[14px] text-[#6C707A]">
              No titles match this library filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredOwned.map(({ pub, ent }, idx) => (
                <LayeredShowcaseCard
                  key={ent.id}
                  bannerImage={pub.coverUrl}
                  bannerStyle={BANNER_GRADIENTS[idx % BANNER_GRADIENTS.length]}
                  eyebrow={`${ent.readingProgress}% read · ${ent.acquiredVia === 'free' ? 'Free' : ent.acquiredVia === 'author_owner' ? 'Author copy' : 'Purchased'}`}
                  title={pub.title}
                  footerLeft={<span className="text-[#626670] dark:text-[#A4A1AA]">{pub.authorName}</span>}
                  footerRight={
                    <div className="flex gap-1.5">
                      {pub.format !== 'audiobook' && (
                        <button type="button" onClick={() => openReader(pub)} className="h-7 px-2.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer">
                          Read
                        </button>
                      )}
                      {pub.format !== 'ebook' && (
                        <button type="button" onClick={() => playAudiobook(pub, ent.lastChapterIndex, ent.listeningProgressSec)} className="h-7 px-2.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer">
                          Listen
                        </button>
                      )}
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'wishlist' && (
        <div className="space-y-6">
          <h1 className="text-[26px] font-bold tracking-tight">Saved Wishlist ({wishlistPubs.length})</h1>
          {wishlistPubs.length === 0 ? (
            <div className="rounded-2xl card-tint-rose p-10 text-center space-y-3">
              <p className="text-[14px]">No saved titles yet.</p>
              <button type="button" onClick={() => navigate('/discover')} className="h-9 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12px] font-semibold cursor-pointer">
                Discover books
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {wishlistPubs.map((p, idx) => (
                <LayeredShowcaseCard
                  key={p.id}
                  bannerImage={p.coverUrl}
                  bannerStyle={BANNER_GRADIENTS[(idx + 2) % BANNER_GRADIENTS.length]}
                  eyebrow={p.isFree ? 'FREE EDITION' : formatMoney(currency === 'KES' ? p.priceKesCents : p.priceUsdCents, currency)}
                  title={p.title}
                  footerLeft={<span className="text-[#626670] dark:text-[#A4A1AA]">{p.authorName}</span>}
                  footerRight={
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => navigate(`/books/${p.slug}`)} className="h-7 px-2.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer">
                        {p.isFree ? 'Open' : 'Buy'}
                      </button>
                      <button type="button" onClick={() => void toggleWishlist(p.id)} className="h-7 px-2 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[#CF432E] dark:text-[#F4B49C] cursor-pointer" title="Remove">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'following' && (
        <div className="space-y-6">
          <h1 className="text-[26px] font-bold tracking-tight">Followed Authors ({followedAuthors.length})</h1>
          {followedAuthors.length === 0 ? (
            <div className="rounded-2xl card-tint-lavender p-10 text-center space-y-3">
              <p className="text-[14px]">You aren't following any authors yet.</p>
              <button type="button" onClick={() => navigate('/authors')} className="h-9 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12px] font-semibold cursor-pointer">
                Explore Authors
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {followedAuthors.map((a, idx) => (
                <div key={a.id} className={`rounded-2xl ${cardTints[idx % cardTints.length]} p-5 flex items-center justify-between gap-4`}>
                  <button
                    type="button"
                    onClick={() => openAuthorProfile(a)}
                    title={`View ${a.name}'s profile and books`}
                    className="flex items-center gap-3.5 text-left min-w-0 cursor-pointer"
                  >
                    <AuthorAvatar author={a} size="md" ring />
                    <div className="min-w-0">
                      <div className="font-bold truncate hover:underline">{a.name}</div>
                      <div className="text-[12px] text-[#6C707A] dark:text-[#A19D97] truncate">{a.headline} · {a.publicationsCount} titles</div>
                    </div>
                  </button>
                  <button type="button" onClick={() => void toggleFollow(a.id)} className="h-8 px-3 rounded-lg border border-black/15 dark:border-white/15 text-[11.5px] font-semibold cursor-pointer">
                    Unfollow
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {section === 'notes' && (
        <div className="space-y-8">
          <h1 className="text-[26px] font-bold tracking-tight">Bookmarks & Reading Notes</h1>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-[16px] font-bold">Bookmarks ({library.bookmarks.length})</h2>
              {library.bookmarks.length === 0 ? (
                <div className="rounded-2xl card-tint-sky p-6 text-[13px] text-[#5C6670]">No bookmarks yet. Save your spot while reading or listening.</div>
              ) : (
                <div className="space-y-2.5">
                  {library.bookmarks.map((bm) => {
                    const pub = publications.find((p) => p.id === bm.publicationId);
                    return (
                      <div key={bm.id} className="rounded-2xl card-tint-sky p-4 flex items-center justify-between gap-3 text-[13px]">
                        <button
                          type="button"
                          onClick={() => {
                            if (!pub) return;
                            if (bm.type === 'audio') playAudiobook(pub, bm.chapterIndex, bm.audioSec || 0);
                            else openReader(pub);
                          }}
                          className="text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="font-semibold truncate">{pub?.title || 'Publication'}</div>
                          <div className="text-[#5C6670] dark:text-[#9BA6B2] text-[12px]">
                            {bm.positionLabel} · Ch. {bm.chapterIndex + 1}
                            {bm.type === 'audio' && typeof bm.audioSec === 'number' && ` (${formatDuration(bm.audioSec)})`}
                          </div>
                        </button>
                        <button type="button" onClick={() => void handleDeleteBookmark(bm.id)} className="text-[#6C707A] hover:text-[#CF432E] cursor-pointer" title="Delete bookmark">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-[16px] font-bold">Notes ({library.notes.length})</h2>
              {library.notes.length === 0 ? (
                <div className="rounded-2xl card-tint-amber p-6 text-[13px] text-[#7B6024]">No reading notes saved yet. Highlight passages inside the ebook reader.</div>
              ) : (
                <div className="space-y-3">
                  {library.notes.map((n) => {
                    const pub = publications.find((p) => p.id === n.publicationId);
                    const tint = n.color === 'amber' ? 'card-tint-amber' : n.color === 'slate' ? 'card-tint-sky' : 'card-tint-peach';
                    return (
                      <div key={n.id} className={`rounded-2xl ${tint} p-4`}>
                        <div className="flex items-center justify-between text-[11px] text-[#6C707A] mb-1.5">
                          <button type="button" onClick={() => pub && openReader(pub)} className="font-semibold text-[#18191D] dark:text-[#F5F3F0] hover:underline cursor-pointer">
                            {pub?.title || 'Publication'} · Ch. {n.chapterIndex + 1}
                          </button>
                          <button type="button" onClick={() => void handleDeleteNote(n.id)} className="hover:text-[#CF432E] cursor-pointer" title="Delete note">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {n.excerpt && <p className="text-[12px] italic text-[#6C707A] dark:text-[#A19D97] font-serif-read">"{n.excerpt}"</p>}
                        <p className="mt-2 text-[13px] font-medium">{n.note}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {section === 'purchases' && (
        <div className="space-y-6">
          <h1 className="text-[26px] font-bold tracking-tight">Purchase History & Receipts</h1>
          <div className="rounded-2xl card-tint-neutral overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                  <th className="py-3 px-4 font-semibold">Reference</th>
                  <th className="py-3 px-4 font-semibold">Title</th>
                  <th className="py-3 px-4 font-semibold">Channel</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                  <th className="py-3 px-4 font-semibold text-right">Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D] tabular-nums">
                {library.purchases.length === 0 ? (
                  <tr><td colSpan={6} className="py-8 text-center text-[#6C707A]">No paid transactions yet.</td></tr>
                ) : (
                  library.purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3.5 px-4 font-mono-num text-[12px]">{p.reference}</td>
                      <td className="py-3.5 px-4 font-medium">{p.publicationTitle}</td>
                      <td className="py-3.5 px-4 text-[12px] text-[#6C707A]">{formatPaymentLabel(p.paymentMethod)}</td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(p.netPaidCents, p.currency)}</td>
                      <td className="py-3.5 px-4 text-right text-[#6C707A]">{new Date(p.createdAt).toLocaleDateString()}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button type="button" onClick={() => setActiveReceipt(p)} className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] hover:underline cursor-pointer">
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'notifications' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-[26px] font-bold tracking-tight flex items-center gap-2.5">
              <Bell className="h-6 w-6 text-[#CF432E] dark:text-[#F4B49C]" /> Notifications
            </h1>
            <button type="button" onClick={() => void markAllNotificationsRead()} className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] cursor-pointer">
              Mark all read
            </button>
          </div>
          <div className="space-y-2.5">
            {library.notifications.length === 0 ? (
              <div className="rounded-2xl card-tint-mint p-8 text-[13px]">You are all caught up.</div>
            ) : (
              library.notifications.map((n, idx) => (
                <div key={n.id} className={`rounded-2xl ${n.read ? 'card-tint-neutral opacity-75' : cardTints[idx % cardTints.length]} p-4 flex items-start justify-between gap-4`}>
                  <div>
                    <div className="text-[14px] font-semibold">{n.title}</div>
                    <div className="text-[13px] text-[#626268] dark:text-[#A19D97] mt-0.5">{n.body}</div>
                  </div>
                  <span className="text-[11px] text-[#787880] shrink-0">{new Date(n.createdAt).toLocaleDateString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {section === 'support' && (
        <form onSubmit={handleSubmitSupport} className="max-w-xl rounded-2xl card-tint-lavender p-6 md:p-8 space-y-4">
          <div>
            <h1 className="text-[22px] font-bold">Contact Support</h1>
            <p className="text-[13px] text-[#626268] dark:text-[#A19D97]">Have an issue with an order, playback, or your library? Send a ticket directly to the AQILI team.</p>
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Topic</label>
            <AqiliSelect
              value={supportTopic}
              onChange={setSupportTopic}
              options={[
                { value: 'Playback & Reading', label: 'Playback & Reading' },
                { value: 'Paystack Billing', label: 'Paystack Billing' },
                { value: 'Account & Security', label: 'Account & Security' },
                { value: 'Copyright & Content', label: 'Copyright & Content' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Subject</label>
            <input type="text" required value={supportSubject} onChange={(e) => setSupportSubject(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Message</label>
            <textarea rows={4} required value={supportMessage} onChange={(e) => setSupportMessage(e.target.value)} className="w-full p-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
          </div>
          <button type="submit" disabled={sendingSupport} className="h-10 px-6 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer disabled:opacity-50">
            {sendingSupport ? 'Sending...' : 'Submit Support Ticket'}
          </button>
        </form>
      )}

      {section === 'settings' && (
        <form onSubmit={saveSettings} className="max-w-lg rounded-2xl card-tint-mint p-6 md:p-8 space-y-5">
          <h1 className="text-[22px] font-bold">Account Preferences</h1>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Display Name</label>
            <input type="text" required minLength={2} value={settingsName} onChange={(e) => setSettingsName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Preferred Currency</label>
            <AqiliSelect
              value={currency}
              onChange={(v) => setCurrency(v)}
              options={[
                { value: 'USD', label: 'US Dollar (USD $)' },
                { value: 'KES', label: 'Kenyan Shilling (KES)' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Reader Bio</label>
            <textarea rows={3} value={settingsBio} onChange={(e) => setSettingsBio(e.target.value)} className="w-full p-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
          </div>
          <div className="pt-2 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
            <div>
              <div className="text-[13px] font-semibold">Appearance</div>
              <div className="text-[12px] text-[#4E695E] dark:text-[#9BB5A8]">Currently using {theme} mode</div>
            </div>
            <button type="button" onClick={toggleTheme} className="h-9 px-3.5 rounded-xl bg-white/85 dark:bg-black/30 border border-black/15 dark:border-white/15 text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer">
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              Switch to {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>
          <button type="submit" disabled={savingSettings} className="h-10 px-6 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer disabled:opacity-50">
            {savingSettings ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}

      {/* Receipt Summary Modal */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setActiveReceipt(null)}>
          <div className="w-full max-w-md rounded-2xl card-tint-peach p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-black/10 dark:border-white/10 pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C] font-semibold">AQILI Receipt</div>
                <div className="text-[18px] font-bold mt-0.5">{activeReceipt.publicationTitle}</div>
              </div>
              <button type="button" onClick={() => setActiveReceipt(null)} className="text-[#6C707A] hover:text-[#18191D] dark:hover:text-white cursor-pointer" aria-label="Close receipt">
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="space-y-2 text-[13px] tabular-nums">
              <div className="flex justify-between"><dt className="text-[#6C707A]">Reference</dt><dd className="font-mono-num">{activeReceipt.reference}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">Channel</dt><dd>{formatPaymentLabel(activeReceipt.paymentMethod)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">Date</dt><dd>{new Date(activeReceipt.createdAt).toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">List Price</dt><dd className="font-mono-num">{formatMoney(activeReceipt.grossAmountCents, activeReceipt.currency)}</dd></div>
              {activeReceipt.discountAmountCents > 0 && (
                <div className="flex justify-between"><dt className="text-[#6C707A]">Discount</dt><dd className="font-mono-num text-[#CF432E] dark:text-[#F4B49C]">−{formatMoney(activeReceipt.discountAmountCents, activeReceipt.currency)}</dd></div>
              )}
              <div className="flex justify-between pt-2 border-t border-black/10 dark:border-white/10 font-bold text-[15px]">
                <dt>Total Paid</dt><dd className="font-mono-num">{formatMoney(activeReceipt.netPaidCents, activeReceipt.currency)}</dd>
              </div>
              <div className="flex justify-between text-[12px] text-[#6C707A]"><dt>Status</dt><dd className="capitalize">{activeReceipt.status}</dd></div>
            </dl>
            <button type="button" onClick={() => setActiveReceipt(null)} className="w-full h-10 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer">
              Done
            </button>
          </div>
        </div>
      )}
    </ConsoleShell>
  );
}
