import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Bookmark,
  ExternalLink,
  Flame,
  Headphones,
  Heart,
  HelpCircle,
  LayoutGrid,
  Moon,
  MoreVertical,
  PenTool,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import {
  formatDuration,
  formatMoney,
  type AwardWithResults,
  type Publication,
  type PurchaseRecord,
} from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AqiliWrappedModal } from '../components/AqiliWrappedModal.tsx';
import { AccountSettingsPanel } from '../components/AccountSettingsPanel.tsx';
import { GamificationPanel, StreakMiniWidget } from '../components/GamificationPanel.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import { PasswordInput } from '../components/PasswordInput.tsx';
import {
  ConsoleArcGauge,
  ConsoleAvatarStrip,
  ConsoleDrawer,
  ConsoleModal,
  ConsolePillBarChart,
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

const FAV_COLORS = ['#111111', '#D88B6D', '#525252'];

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] text-[#18181A] dark:text-white placeholder:text-[#8E8D87] dark:placeholder:text-[#7A7A7A] focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]';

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
    activateWriter,
    login,
    navigate,
    publications,
    authors,
    library,
    currency,
    theme,
    toggleTheme,
    toggleWishlist,
    toggleFollow,
    refreshLibrary,
    refreshBootstrap,
    openReader,
    playAudiobook,
    openAuthorProfile,
    markAllNotificationsRead,
    toast,
  } = useAqili();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const [globalSearch, setGlobalSearch] = useState('');
  const [libFilter, setLibFilter] = useState<'all' | 'ebook' | 'audiobook' | 'free' | 'purchased' | 'completed'>('all');
  const [settingsName, setSettingsName] = useState(user?.name || '');
  const [settingsBio, setSettingsBio] = useState(user?.bio || '');
  const [savingSettings, setSavingSettings] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<PurchaseRecord | null>(null);
  const [wrappedOpen, setWrappedOpen] = useState(false);

  // Inline Reader sign-in state (keeps unauthenticated gate self-contained inside /reader)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState('');

  // In-console drawers & popups (keeps Reader strictly inside console)
  const [previewPub, setPreviewPub] = useState<Publication | null>(null);
  const [browseDrawerOpen, setBrowseDrawerOpen] = useState(false);
  const [browseFreeOnly, setBrowseFreeOnly] = useState(false);
  const [browseSearch, setBrowseSearch] = useState('');
  const [authorsDrawerOpen, setAuthorsDrawerOpen] = useState(false);
  const [awardsDrawerOpen, setAwardsDrawerOpen] = useState(false);
  const [awardsList, setAwardsList] = useState<AwardWithResults[]>([]);
  const [loadingAwards, setLoadingAwards] = useState(false);
  const [writerToggleOpen, setWriterToggleOpen] = useState(false);
  const [activatingWriter, setActivatingWriter] = useState(false);
  const [claimingPubId, setClaimingPubId] = useState<string | null>(null);

  // Support ticket form
  const [supportTopic, setSupportTopic] = useState('Playback & Reading');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);

  useEffect(() => {
    setSettingsName(user?.name || '');
    setSettingsBio(user?.bio || '');
  }, [user?.name, user?.bio]);

  const handleSyncReader = async (silent = false) => {
    if (!user) return;
    if (!silent) setIsRefreshing(true);
    try {
      await Promise.all([refreshLibrary(), refreshBootstrap()]);
      setLastUpdated(new Date());
    } catch {
      if (!silent) toast('Unable to refresh library right now', 'error');
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void handleSyncReader(true);
      }
    }, 30000);
    const onFocus = () => {
      void handleSyncReader(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id]);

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

  const handleInlineReaderLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginBusy(true);
    try {
      await login(loginEmail.trim(), loginPassword);
      toast('Signed in to Reader Portal', 'success');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoginBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F8] dark:bg-[#0C0C10] text-[#18191D] dark:text-[#F4F3F0] p-5">
        <div className="w-full max-w-[440px] rounded-3xl bg-white dark:bg-[#16161B] border border-[#E6E8EF] dark:border-[#24242D] overflow-hidden shadow-xl">
          <div
            className="h-24 p-6 flex items-start justify-between"
            style={{ background: 'linear-gradient(135deg, #111111 0%, #3A2A24 52%, #F4B49C 100%)' }}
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
          <div className="relative -mt-6 rounded-t-3xl bg-white dark:bg-[#16161B] p-7 space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B5A55] dark:text-[#D4D4D4]">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Reader Portal</span>
              </div>
              <h1 className="text-[24px] font-extrabold tracking-tight">Sign in to Reader Portal</h1>
              <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
                Access your purchased ebooks, synchronized audiobooks, bookmarks, and receipts.
              </p>
            </div>
            {loginError && (
              <div className="rounded-xl p-3 card-tint-rose text-[12.5px] font-medium text-[#8D3D4A] dark:text-[#F4B2BF]">
                {loginError}
              </div>
            )}
            <form onSubmit={handleInlineReaderLogin} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="reader@domain.com"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Password</label>
                <PasswordInput
                  required
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter password"
                  inputClassName={`${inputCls} pr-11`}
                />
              </div>
              <button
                type="submit"
                disabled={loginBusy}
                className="w-full h-11 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {loginBusy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
            <div className="pt-4 border-t border-[#ECEEF3] dark:border-[#23232A] flex items-center justify-between text-[12px]">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-1.5 text-[#5A5E68] dark:text-[#A4A1AA] hover:text-[#18191D] dark:hover:text-white font-medium cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Visit Public Page</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-semibold text-[#5B5A55] dark:text-[#D4D4D4] hover:underline cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const unread = library.notifications.filter((n) => !n.read).length;

  const navItems: ConsoleNavItem[] = [
    { key: 'overview', label: 'Overview', icon: LayoutGrid, to: '/reader' },
    { key: 'streaks', label: 'Streaks & Badges', icon: Flame, to: '/reader/streaks' },
    {
      key: 'group-library',
      label: 'Library',
      icon: BookOpen,
      to: '/reader/library',
      children: [
        { key: 'library', label: 'My Library', icon: BookOpen, to: '/reader/library' },
        { key: 'wishlist', label: 'Wishlist', icon: Heart, to: '/reader/wishlist' },
        { key: 'following', label: 'Following', icon: UserCheck, to: '/reader/following' },
      ],
    },
    { key: 'notes', label: 'Notes & Highlights', icon: Bookmark, to: '/reader/notes' },
    {
      key: 'group-purchases',
      label: 'Purchases',
      icon: Receipt,
      to: '/reader/purchases',
      children: [
        { key: 'purchases', label: 'Purchases', icon: Receipt, to: '/reader/purchases' },
        { key: 'support', label: 'Support', icon: HelpCircle, to: '/reader/support' },
      ],
    },
    {
      key: 'group-settings',
      label: 'Settings',
      icon: Settings,
      to: '/reader/settings',
      children: [
        { key: 'settings', label: 'Profile & Settings', icon: Settings, to: '/reader/settings' },
        { key: 'billing', label: 'Billing & Accounts', icon: Receipt, to: '/reader/billing' },
        { key: 'writer-switch', label: isWriter ? 'Writer Studio' : 'Become a Writer', icon: PenTool, to: '/writer' },
      ],
    },
  ];

  const favourites: ConsoleFavourite[] = ownedItems.slice(0, 3).map(({ pub }, idx) => ({
    label: pub.title,
    color: FAV_COLORS[idx % FAV_COLORS.length],
    to: `/reader/library`,
  }));

  const readerFirstName = (user.name || 'Reader').split(' ')[0];
  const finishedCount = ownedItems.filter((x) => x.ent.completedReading || x.ent.completedListening).length;
  const inProgressCount = ownedItems.filter((x) => !x.ent.completedReading && !x.ent.completedListening && (x.ent.readingProgress > 0 || x.ent.listeningProgressSec > 0)).length;
  const unreadCount = Math.max(0, ownedItems.length - finishedCount - inProgressCount);
  const completedPct = ownedItems.length > 0 ? Math.round((finishedCount / ownedItems.length) * 100) : 0;
  const avgProgressPct = ownedItems.length > 0
    ? Math.round(ownedItems.reduce((s, x) => s + Math.min(100, x.ent.readingProgress || 0), 0) / ownedItems.length)
    : 0;
  const readerPillData = [
    { label: 'Owned', value: Math.max(1, ownedItems.length) },
    { label: 'Active', value: Math.max(1, inProgressCount) },
    { label: 'Done', value: Math.max(1, finishedCount) },
    { label: 'Wish', value: Math.max(1, wishlistPubs.length) },
    { label: 'Notes', value: Math.max(1, library.notes.length + library.bookmarks.length) },
  ];
  const readPct = ownedItems.length > 0 ? Math.round(((finishedCount + inProgressCount) / ownedItems.length) * 100) : 0;
  const savedPct = Math.max(0, 100 - readPct);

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

  const openAwardsPreview = async () => {
    setAwardsDrawerOpen(true);
    setLoadingAwards(true);
    try {
      const res = await apiFetch<{ awards: AwardWithResults[] }>('/awards');
      setAwardsList(res.awards || []);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load awards', 'error');
    } finally {
      setLoadingAwards(false);
    }
  };

  const handleClaimFreeInConsole = async (pub: Publication) => {
    setClaimingPubId(pub.id);
    try {
      await apiFetch(`/publications/${pub.id}/claim-free`, { method: 'POST' });
      await refreshLibrary();
      toast(`"${pub.title}" added to your library`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add title', 'error');
    } finally {
      setClaimingPubId(null);
    }
  };

  const handleActivateWriterConfirm = async () => {
    setActivatingWriter(true);
    try {
      await activateWriter();
      setWriterToggleOpen(false);
      navigate('/writer');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to activate Writer Studio', 'error');
    } finally {
      setActivatingWriter(false);
    }
  };

  const ownedIdSet = new Set(library.entitlements.map((e) => e.publicationId));
  const browseResults = publications.filter((p) => {
    if (p.status !== 'published') return false;
    if (browseFreeOnly && !p.isFree) return false;
    const q = browseSearch.trim().toLowerCase();
    if (q && !p.title.toLowerCase().includes(q) && !p.authorName.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
    return true;
  });

  const cardTints = ['card-tint-peach', 'card-tint-sky', 'card-tint-mint', 'card-tint-lavender', 'card-tint-amber', 'card-tint-rose'];

  const readerMobileDock: ConsoleNavItem[] = [
    { key: 'overview', label: 'Home', icon: LayoutGrid, to: '/reader' },
    { key: 'library', label: 'Library', icon: BookOpen, to: '/reader/library' },
    { key: 'wishlist', label: 'Wishlist', icon: Heart, to: '/reader/wishlist' },
    { key: 'notes', label: 'Notes', icon: Bookmark, to: '/reader/notes' },
  ];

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
      onRefresh={() => handleSyncReader(false)}
      isRefreshing={isRefreshing}
      lastUpdated={lastUpdated}
      mobileDockItems={readerMobileDock}
      topRightMeta={`${ownedItems.length} titles · ${currency}`}
    >
      {section === 'overview' && (
        <div className="space-y-6">
          {/* Greeting Row + Following / Library Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div>
              <h1 className="text-[32px] sm:text-[38px] font-bold tracking-tight leading-[1.08] text-[#18181A] dark:text-white">
                Hello, <span className="text-[#D88B6D] dark:text-[#F4B49C]">{readerFirstName}</span>
              </h1>
              <p className="text-[13.5px] text-[#7B7A74] dark:text-[#8E8E8E] mt-1">
                Pick up where you left off across ebooks, audio, and notes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setWrappedOpen(true)}
                className="h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Sparkles className="h-3.5 w-3.5" /> My Wrapped
              </button>
              <button
                type="button"
                onClick={() => void openAwardsPreview()}
                className="h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Trophy className="h-3.5 w-3.5" /> Awards
              </button>
              {ownedItems.length > 0 && (
                <ConsoleAvatarStrip
                  items={ownedItems.slice(0, 6).map(({ pub }) => ({
                    key: pub.id,
                    label: pub.title,
                    initials: pub.title.slice(0, 2).toUpperCase(),
                    imageUrl: pub.coverUrl,
                  }))}
                  onClick={() => navigate('/reader/library')}
                  ariaLabel="Open My Library"
                />
              )}
            </div>
          </div>

          <StreakMiniWidget track="reader" onOpenFull={() => navigate('/reader/streaks')} />

          {/* 3-Column Bento Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 console-card rounded-[26px] p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="text-[14px] font-semibold text-[#18181A] dark:text-white">Reading Statistics</div>
                <div className="flex items-baseline gap-2.5 mt-2 flex-wrap">
                  <span className="text-[32px] sm:text-[36px] font-extrabold font-mono-num tracking-tight leading-none text-[#18181A] dark:text-white">
                    {ownedItems.length} titles
                  </span>
                  <span className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">In library</span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-end">
                <div className="sm:col-span-2 space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#18181A] dark:text-white">
                    <span className="h-6 w-6 rounded-full border border-[#C9C8C2] dark:border-white/25 inline-flex items-center justify-center">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-mono-num">{avgProgressPct}%</span>
                  </div>
                  <p className="text-[11.5px] text-[#7B7A74] dark:text-[#8E8E8E] leading-relaxed">
                    {library.notes.length + library.bookmarks.length} synced notes & bookmarks
                  </p>
                </div>
                <div className="sm:col-span-3">
                  <ConsolePillBarChart data={readerPillData} height={82} />
                </div>
              </div>
            </div>

            <div
              onClick={() => navigate('/reader/billing')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') navigate('/reader/billing');
              }}
              className="lg:col-span-4 console-hero-card rounded-[26px] p-6 flex flex-col justify-between min-h-[214px] relative overflow-hidden cursor-pointer transition-transform hover:-translate-y-0.5"
            >
              <div className="pointer-events-none absolute -right-10 -bottom-12 h-44 w-44 rounded-full bg-white/15 blur-xl" />
              <div className="flex items-start justify-between gap-3 relative z-10">
                <div>
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/80">
                    AQILI READER PASS
                  </div>
                  <div className="text-[28px] font-extrabold font-mono-num mt-3 leading-none">
                    {finishedCount} Done
                  </div>
                </div>
                <div className="h-8 w-11 rounded-md bg-white/25 dark:bg-white/15 border border-white/30 backdrop-blur-sm shrink-0" />
              </div>
              <div className="space-y-2 relative z-10">
                <div className="flex items-center gap-3 font-mono-num text-[13px] tracking-[0.18em] text-white/90">
                  <span>••••</span>
                  <span>••••</span>
                  <span>••••</span>
                  <span className="tracking-normal font-semibold">{String(wishlistPubs.length).padStart(4, '0')}</span>
                </div>
                <div className="flex items-end justify-between gap-2 pt-2">
                  <div>
                    <div className="text-[10.5px] text-white/75">Member · Currency</div>
                    <div className="text-[14px] font-semibold">{user.name} · {currency}</div>
                  </div>
                  <div className="flex items-center -space-x-2">
                    <span className="h-6 w-6 rounded-full bg-white/70 dark:bg-white/40" />
                    <span className="h-6 w-6 rounded-full bg-white/35 dark:bg-white/20" />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 console-card rounded-[26px] p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[14px] font-semibold text-[#18181A] dark:text-white">Analytics</div>
                <button
                  type="button"
                  onClick={() => navigate('/reader/library')}
                  aria-label="Open library"
                  className="text-[#7B7A74] hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>
              </div>
              <ConsoleArcGauge
                percentage={completedPct}
                centerLabel="Finished"
                segments={[
                  { label: 'Completed', value: finishedCount, lightColor: '#7D94C4', darkShade: '#FFFFFF' },
                  { label: 'Reading', value: inProgressCount, lightColor: '#E3CE91', darkShade: '#A3A3A3' },
                  { label: 'Queued', value: unreadCount, lightColor: '#DE949C', darkShade: '#525252' },
                ]}
              />
            </div>
          </div>

          {/* 2-Column Bento Row: Continue Reading & Listening | Balance Split + Writer CTA */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 console-card rounded-[26px] p-6 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[16px] font-bold text-[#18181A] dark:text-white">Continue Reading & Listening</h2>
                  <p className="text-[12px] text-[#7B7A74] dark:text-[#8E8E8E]">Your active ebooks and audiobooks</p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/reader/library')}
                  className="text-[12px] font-semibold text-[#6C86C2] dark:text-white hover:underline cursor-pointer"
                >
                  Open library
                </button>
              </div>
              {ownedItems.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-[14px] text-[#7B7A74] dark:text-[#A3A3A3]">Your shelf is waiting for its first title.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setBrowseFreeOnly(true);
                      setBrowseDrawerOpen(true);
                    }}
                    className="h-9 px-5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12.5px] font-semibold cursor-pointer"
                  >
                    Explore free books
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E6E5DF] dark:divide-white/10">
                  {ownedItems.slice(0, 4).map(({ ent, pub }) => (
                    <div key={ent.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-10 w-10 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black overflow-hidden flex items-center justify-center font-bold text-[12px] shrink-0">
                          {pub.coverUrl ? (
                            <img src={pub.coverUrl} alt={pub.title} className="h-full w-full object-cover dark:grayscale" />
                          ) : (
                            pub.title.slice(0, 2).toUpperCase()
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-[#18181A] dark:text-white truncate">{pub.title}</div>
                          <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">
                            {pub.authorName} · {ent.readingProgress}% read
                            {ent.listeningProgressSec > 0 ? ` · ${formatDuration(ent.listeningProgressSec)}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {pub.format !== 'audiobook' && (
                          <button
                            type="button"
                            onClick={() => openReader(pub)}
                            className="h-8 px-3 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <BookOpen className="h-3 w-3" /> Read
                          </button>
                        )}
                        {pub.format !== 'ebook' && (
                          <button
                            type="button"
                            onClick={() => playAudiobook(pub, ent.lastChapterIndex, ent.listeningProgressSec)}
                            className="h-8 px-3 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Headphones className="h-3 w-3" /> Listen
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="console-card rounded-[26px] p-6 flex flex-col justify-between flex-1 gap-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[15px] font-bold text-[#18181A] dark:text-white">Started & Queued</h2>
                  <span className="text-[11.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                    {wishlistPubs.length} saved
                  </span>
                </div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-[30px] font-extrabold font-mono-num leading-none text-[#18181A] dark:text-white">
                      {readPct}%
                    </div>
                    <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">In Progress / Done</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[30px] font-extrabold font-mono-num leading-none text-[#18181A] dark:text-white">
                      {savedPct}%
                    </div>
                    <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">Queued</div>
                  </div>
                </div>
                <div className="flex gap-2 h-8">
                  <div className="rounded-xl bg-[#7D94C4] dark:bg-white transition-all" style={{ width: `${Math.max(12, readPct)}%` }} />
                  <div className="rounded-xl bg-[#E8D59A] dark:bg-white/25 transition-all" style={{ width: `${Math.max(12, savedPct)}%` }} />
                </div>
              </div>

              {!isWriter ? (
                <div className="console-cta-card rounded-[26px] p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-11 w-11 rounded-2xl bg-white/12 flex items-center justify-center shrink-0">
                      <PenTool className="h-5 w-5 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate">Become a Writer</div>
                      <div className="text-[12px] text-white/70 truncate">Publish with your same account</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWriterToggleOpen(true)}
                    className="h-10 px-4 rounded-full bg-white text-[#18181A] dark:text-black text-[12.5px] font-semibold shrink-0 cursor-pointer hover:opacity-90"
                  >
                    Switch On
                  </button>
                </div>
              ) : (
                <div className="console-cta-card rounded-[26px] p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="h-11 w-11 rounded-2xl bg-white/12 flex items-center justify-center shrink-0">
                      <PenTool className="h-5 w-5 text-white" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[15px] font-bold text-white truncate">Writer Studio</div>
                      <div className="text-[12px] text-white/70 truncate">Manage titles & royalties</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/writer')}
                    className="h-10 px-4 rounded-full bg-white text-[#18181A] dark:text-black text-[12.5px] font-semibold shrink-0 cursor-pointer hover:opacity-90"
                  >
                    Open Studio
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Recommended for You */}
          {recommendedPubs.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[15px] font-bold">Recommended for You</h2>
                <button
                  type="button"
                  onClick={() => {
                    setBrowseFreeOnly(false);
                    setBrowseDrawerOpen(true);
                  }}
                  className="text-[12px] font-semibold text-[#6C707A] hover:text-[#18191D] dark:text-[#A4A1AA] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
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
                    onClick={() => setPreviewPub(pub)}
                    footerLeft={<span className="text-[#626670] dark:text-[#A4A1AA]">{pub.authorName}</span>}
                    footerRight={
                      <span className="font-mono-num font-semibold text-[#5B5A55] dark:text-[#D4D4D4]">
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
                        <button type="button" onClick={() => openReader(pub)} className="h-7 px-2.5 rounded-lg bg-[#222224] text-white dark:bg-white dark:text-black text-[11px] font-semibold cursor-pointer">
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
              <button
                type="button"
                onClick={() => {
                  setBrowseFreeOnly(false);
                  setBrowseDrawerOpen(true);
                }}
                className="h-9 px-4 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer"
              >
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
                      <button type="button" onClick={() => setPreviewPub(p)} className="h-7 px-2.5 rounded-lg bg-[#222224] text-white dark:bg-white dark:text-black text-[11px] font-semibold cursor-pointer">
                        {p.isFree ? 'Open' : 'Details'}
                      </button>
                      <button type="button" onClick={() => void toggleWishlist(p.id)} className="h-7 px-2 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[#5B5A55] dark:text-[#D4D4D4] cursor-pointer" title="Remove">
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
              <button type="button" onClick={() => setAuthorsDrawerOpen(true)} className="h-9 px-4 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer">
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
          <div className="rounded-2xl card-tint-neutral overflow-hidden">
            <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
              {library.purchases.length === 0 ? (
                <div className="py-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">No paid transactions yet.</div>
              ) : (
                library.purchases.map((p) => (
                  <div key={`m-rp-${p.id}`} className="p-4 flex items-start justify-between gap-3 text-[12.5px]">
                    <div className="min-w-0">
                      <div className="font-bold text-[#18181A] dark:text-white truncate">{p.publicationTitle}</div>
                      <div className="text-[11px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                        {formatPaymentLabel(p.paymentMethod)} · {new Date(p.createdAt).toLocaleDateString()}
                      </div>
                      <div className="text-[10.5px] font-mono-num text-[#8E8D87] mt-0.5">{p.reference}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(p.netPaidCents, p.currency)}</div>
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(p)}
                        className="mt-1 text-[11.5px] font-semibold text-[#5B5A55] dark:text-white hover:underline cursor-pointer"
                      >
                        Receipt
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                    <th className="py-3 px-4 font-semibold">Reference</th>
                    <th className="py-3 px-4 font-semibold">Title</th>
                    <th className="py-3 px-4 font-semibold">Channel</th>
                    <th className="py-3 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3 px-4 font-semibold text-right">Date</th>
                    <th className="py-3 px-4 font-semibold text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                  {library.purchases.length === 0 ? (
                    <tr><td colSpan={6} className="py-8 text-center text-[#7B7A74] dark:text-[#A3A3A3]">No paid transactions yet.</td></tr>
                  ) : (
                    library.purchases.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3.5 px-4 font-mono-num text-[12px]">{p.reference}</td>
                        <td className="py-3.5 px-4 font-medium">{p.publicationTitle}</td>
                        <td className="py-3.5 px-4 text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{formatPaymentLabel(p.paymentMethod)}</td>
                        <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(p.netPaidCents, p.currency)}</td>
                        <td className="py-3.5 px-4 text-right text-[#7B7A74] dark:text-[#A3A3A3]">{new Date(p.createdAt).toLocaleDateString()}</td>
                        <td className="py-3.5 px-4 text-right">
                          <button type="button" onClick={() => setActiveReceipt(p)} className="text-[12px] font-semibold text-[#5B5A55] dark:text-white hover:underline cursor-pointer">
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
        </div>
      )}

      {section === 'notifications' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-[26px] font-bold tracking-tight flex items-center gap-2.5">
              <Bell className="h-6 w-6 text-[#5B5A55] dark:text-[#D4D4D4]" /> Notifications
            </h1>
            <button type="button" onClick={() => void markAllNotificationsRead()} className="text-[12px] font-semibold text-[#5B5A55] dark:text-[#D4D4D4] cursor-pointer">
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
          <button type="submit" disabled={sendingSupport} className="h-10 px-6 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold cursor-pointer disabled:opacity-50">
            {sendingSupport ? 'Sending...' : 'Submit Support Ticket'}
          </button>
        </form>
      )}

      {section === 'streaks' && <GamificationPanel defaultTrack="reader" />}

      {(section === 'settings' || section === 'billing') && (
        <AccountSettingsPanel
          portalLabel="Reader"
          initialTab={section === 'billing' ? 'billing' : 'profile'}
        />
      )}

      {/* Publication Quick-View Drawer */}
      <ConsoleDrawer
        open={Boolean(previewPub)}
        onClose={() => setPreviewPub(null)}
        eyebrow={previewPub ? `${previewPub.format.toUpperCase()} · ${previewPub.category}` : undefined}
        title={previewPub?.title || ''}
        subtitle={previewPub ? `By ${previewPub.authorName}` : undefined}
      >
        {previewPub && (
          <div className="space-y-5">
            {previewPub.coverUrl && (
              <div className="h-44 rounded-2xl overflow-hidden border border-[#E6E8EF] dark:border-[#26262F]">
                <img src={previewPub.coverUrl} alt={previewPub.title} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <span className="text-[20px] font-extrabold font-mono-num text-[#5B5A55] dark:text-[#D4D4D4]">
                {previewPub.isFree ? 'Free Edition' : formatMoney(currency === 'KES' ? previewPub.priceKesCents : previewPub.priceUsdCents, currency)}
              </span>
              <span className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA]">
                {previewPub.ratingAvg.toFixed(1)} ★ ({previewPub.ratingCount})
              </span>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[#454852] dark:text-[#C5C3CE]">
              {previewPub.description}
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {ownedIdSet.has(previewPub.id) ? (
                <>
                  {previewPub.format !== 'audiobook' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewPub(null);
                        openReader(previewPub);
                      }}
                      className="h-10 px-5 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" /> Read Now
                    </button>
                  )}
                  {previewPub.format !== 'ebook' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewPub(null);
                        playAudiobook(previewPub, 0, 0);
                      }}
                      className="h-10 px-5 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Headphones className="h-4 w-4" /> Listen
                    </button>
                  )}
                </>
              ) : previewPub.isFree ? (
                <button
                  type="button"
                  disabled={claimingPubId === previewPub.id}
                  onClick={() => void handleClaimFreeInConsole(previewPub)}
                  className="h-10 px-5 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  {claimingPubId === previewPub.id ? 'Adding...' : 'Add Free to Library'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const slug = previewPub.slug;
                    setPreviewPub(null);
                    navigate(`/books/${slug}`);
                  }}
                  className="h-10 px-5 rounded-xl bg-[#18191D] hover:bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page to Buy
                </button>
              )}
              <button
                type="button"
                onClick={() => void toggleWishlist(previewPub.id)}
                className="h-10 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Heart className={`h-4 w-4 ${library.wishlistIds.includes(previewPub.id) ? 'fill-[#CF432E] text-[#CF432E]' : ''}`} />
                {library.wishlistIds.includes(previewPub.id) ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>
        )}
      </ConsoleDrawer>

      {/* In-Console Catalog Browser Drawer */}
      <ConsoleDrawer
        open={browseDrawerOpen}
        onClose={() => setBrowseDrawerOpen(false)}
        eyebrow="Reader Catalog"
        title={browseFreeOnly ? 'Free Editions' : 'Browse AQILI Catalog'}
        subtitle="Preview editions or add free books without leaving your console"
        widthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={browseSearch}
              onChange={(e) => setBrowseSearch(e.target.value)}
              placeholder="Search titles, authors, or genres..."
              className={`${inputCls} flex-1`}
            />
            <button
              type="button"
              onClick={() => setBrowseFreeOnly((prev) => !prev)}
              className={`h-10 px-3.5 rounded-xl text-[12px] font-semibold border cursor-pointer shrink-0 ${
                browseFreeOnly
                  ? 'bg-[#CF432E] text-white border-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115]'
                  : 'border-[#E0E2EA] dark:border-[#2C2C36]'
              }`}
            >
              Free Only
            </button>
          </div>
          <div className="space-y-2.5">
            {browseResults.length === 0 ? (
              <div className="py-10 text-center text-[13px] text-[#6C707A]">No matching editions found.</div>
            ) : (
              browseResults.slice(0, 20).map((pub) => (
                <button
                  key={pub.id}
                  type="button"
                  onClick={() => {
                    setBrowseDrawerOpen(false);
                    setPreviewPub(pub);
                  }}
                  className="w-full p-3.5 rounded-xl border border-[#E6E8EF] dark:border-[#26262F] hover:bg-[#F6F7FA] dark:hover:bg-[#1A1A22] flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold truncate">{pub.title}</div>
                    <div className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA] truncate">
                      {pub.authorName} · {pub.format} · {pub.category}
                    </div>
                  </div>
                  <span className="font-mono-num text-[12px] font-bold text-[#5B5A55] dark:text-[#D4D4D4] shrink-0">
                    {ownedIdSet.has(pub.id) ? 'Owned' : pub.isFree ? 'Free' : formatMoney(currency === 'KES' ? pub.priceKesCents : pub.priceUsdCents, currency)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </ConsoleDrawer>

      {/* In-Console Authors Directory Drawer */}
      <ConsoleDrawer
        open={authorsDrawerOpen}
        onClose={() => setAuthorsDrawerOpen(false)}
        eyebrow="Reader Portal"
        title="Explore Authors"
        subtitle="Follow your favorite writers inside your console"
      >
        <div className="space-y-3">
          {authors.map((a) => {
            const following = library.followingIds.includes(a.id);
            return (
              <div key={a.id} className="p-3.5 rounded-xl border border-[#E6E8EF] dark:border-[#26262F] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAuthorsDrawerOpen(false);
                    openAuthorProfile(a);
                  }}
                  className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <AuthorAvatar author={a} size="sm" ring />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold truncate">{a.name}</div>
                    <div className="text-[11.5px] text-[#6C707A] dark:text-[#A4A1AA] truncate">{a.publicationsCount} titles</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void toggleFollow(a.id)}
                  className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold cursor-pointer shrink-0 ${
                    following
                      ? 'border border-[#DCDFE8] dark:border-[#32323E]'
                      : 'bg-[#222224] text-white dark:bg-white dark:text-black'
                  }`}
                >
                  {following ? 'Following' : 'Follow'}
                </button>
              </div>
            );
          })}
        </div>
      </ConsoleDrawer>

      {/* In-Console Awards Preview Drawer */}
      <ConsoleDrawer
        open={awardsDrawerOpen}
        onClose={() => setAwardsDrawerOpen(false)}
        eyebrow="Live Standings"
        title="AQILI Literary Awards"
        subtitle="View current categories and vote counts without leaving your console"
      >
        <div className="space-y-4">
          {loadingAwards ? (
            <div className="py-10 text-center text-[13px] text-[#6C707A]">Loading awards...</div>
          ) : awardsList.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#6C707A]">No active award categories right now.</div>
          ) : (
            awardsList.map((award) => (
              <div key={award.id} className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[14px] font-bold">{award.title}</div>
                  <span className="px-2 py-0.5 rounded-md bg-[#F2F3F7] dark:bg-[#222228] text-[10.5px] font-bold uppercase">
                    {award.status}
                  </span>
                </div>
                <p className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA]">{award.description}</p>
                <div className="text-[12px] font-mono-num font-semibold text-[#5B5A55] dark:text-[#D4D4D4]">
                  {award.totalVotes.toLocaleString()} total votes · {award.nominees.length} nominees
                </div>
              </div>
            ))
          )}
          <button
            type="button"
            onClick={() => {
              setAwardsDrawerOpen(false);
              navigate('/awards');
            }}
            className="w-full h-10 rounded-xl border border-[#E2E4EC] dark:border-[#2C2C36] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#F6F7FA] dark:hover:bg-[#1A1A22]"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page to Vote
          </button>
        </div>
      </ConsoleDrawer>

      {/* Become a Writer Opt-In Popup */}
      <ConsoleModal
        open={writerToggleOpen}
        onClose={() => setWriterToggleOpen(false)}
        eyebrow="Creator Opt-In"
        title="Activate Writer Studio?"
        description="Your existing email and reader library stay intact. You can switch between Reader Portal and Writer Studio anytime."
      >
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setWriterToggleOpen(false)}
            className="h-10 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold cursor-pointer"
          >
            Stay a Reader
          </button>
          <button
            type="button"
            disabled={activatingWriter}
            onClick={() => void handleActivateWriterConfirm()}
            className="h-10 px-5 rounded-xl bg-[#CF432E] hover:bg-[#B83926] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {activatingWriter ? 'Activating...' : 'Become a Writer'}
          </button>
        </div>
      </ConsoleModal>

      {/* Receipt Summary Modal */}
      <ConsoleModal
        open={Boolean(activeReceipt)}
        onClose={() => setActiveReceipt(null)}
        eyebrow="AQILI Receipt"
        title={activeReceipt?.publicationTitle || ''}
      >
        {activeReceipt && (
          <div className="space-y-4">
            <dl className="space-y-2 text-[13px] tabular-nums">
              <div className="flex justify-between"><dt className="text-[#6C707A]">Reference</dt><dd className="font-mono-num">{activeReceipt.reference}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">Channel</dt><dd>{formatPaymentLabel(activeReceipt.paymentMethod)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">Date</dt><dd>{new Date(activeReceipt.createdAt).toLocaleString()}</dd></div>
              <div className="flex justify-between"><dt className="text-[#6C707A]">List Price</dt><dd className="font-mono-num">{formatMoney(activeReceipt.grossAmountCents, activeReceipt.currency)}</dd></div>
              {activeReceipt.discountAmountCents > 0 && (
                <div className="flex justify-between"><dt className="text-[#6C707A]">Discount</dt><dd className="font-mono-num text-[#5B5A55] dark:text-[#D4D4D4]">−{formatMoney(activeReceipt.discountAmountCents, activeReceipt.currency)}</dd></div>
              )}
              <div className="flex justify-between pt-2 border-t border-black/10 dark:border-white/10 font-bold text-[15px]">
                <dt>Total Paid</dt><dd className="font-mono-num">{formatMoney(activeReceipt.netPaidCents, activeReceipt.currency)}</dd>
              </div>
              <div className="flex justify-between text-[12px] text-[#6C707A]"><dt>Status</dt><dd className="capitalize">{activeReceipt.status}</dd></div>
            </dl>
            <button type="button" onClick={() => setActiveReceipt(null)} className="w-full h-10 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold cursor-pointer">
              Done
            </button>
          </div>
        )}
      </ConsoleModal>
      <AqiliWrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} mode="reader" />
    </ConsoleShell>
  );
}
