import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  AuthorProfile,
  Bookmark,
  BootstrapPayload,
  CurrencyCode,
  Entitlement,
  NotificationItem,
  Offer,
  PackagePlan,
  PlatformSettings,
  Publication,
  PublicUser,
  PurchaseRecord,
  ReadingNote,
  Review,
} from '@shared/types';
import { apiFetch, getStoredToken, isSafeCheckoutUrl, setStoredToken } from '../lib/api.ts';

export interface AudioPlayerState {
  publication: Publication | null;
  chapterIndex: number;
  isPlaying: boolean;
  elapsedSec: number;
  speed: number;
  sleepMinutes: number | null; // null = off, -1 = end of chapter
  sleepEndsAt: number | null;
  expanded: boolean;
}

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

interface LibraryState {
  entitlements: Entitlement[];
  wishlistIds: string[];
  followingIds: string[];
  purchases: PurchaseRecord[];
  bookmarks: Bookmark[];
  notes: ReadingNote[];
  notifications: NotificationItem[];
}

interface AqiliContextValue {
  // Navigation
  path: string;
  navigate: (to: string) => void;
  // Theme & Currency
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  // Data
  loading: boolean;
  bootstrapError: string | null;
  publications: Publication[];
  authors: AuthorProfile[];
  offers: Offer[];
  reviews: Review[];
  packages: PackagePlan[];
  categories: { name: string; slug: string; count: number }[];
  settings: PlatformSettings;
  refreshBootstrap: () => Promise<void>;
  // Auth
  user: PublicUser | null;
  updateUser: (nextUser: PublicUser) => void;
  authorProfile: AuthorProfile | null;
  login: (email: string, password: string) => Promise<PublicUser>;
  register: (input: { name: string; email: string; password: string; activateWriter?: boolean }) => Promise<PublicUser>;
  logout: () => void;
  activateWriter: (input?: { authorName?: string; headline?: string; bio?: string; packageCode?: 'basic' | 'premium' }) => Promise<void>;
  isAdmin: boolean;
  isWriter: boolean;
  // Library
  library: LibraryState;
  refreshLibrary: () => Promise<void>;
  hasEntitlement: (pubId: string) => boolean;
  getEntitlement: (pubId: string) => Entitlement | undefined;
  toggleWishlist: (pubId: string) => Promise<void>;
  toggleFollow: (authorId: string) => Promise<void>;
  acquirePublication: (
    pub: Publication,
    paymentMethod?: 'paystack_card' | 'paystack_mpesa' | 'paystack_bank'
  ) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  // Readers & Players
  activeReaderPub: Publication | null;
  openReader: (pub: Publication) => void;
  closeReader: () => void;
  audio: AudioPlayerState;
  playAudiobook: (pub: Publication, chapterIndex?: number, startSec?: number) => void;
  toggleAudioPlay: () => void;
  seekAudio: (sec: number) => void;
  skipAudio: (deltaSec: number) => void;
  selectAudioChapter: (idx: number) => void;
  setAudioSpeed: (speed: number) => void;
  setAudioSleep: (minutes: number | null) => void;
  setAudioExpanded: (expanded: boolean) => void;
  closeAudioPlayer: () => void;
  // UI Chrome
  activeAuthorProfile: AuthorProfile | null;
  openAuthorProfile: (authorOrKey: AuthorProfile | string) => void;
  closeAuthorProfile: () => void;
  menuDrawerOpen: boolean;
  setMenuDrawerOpen: (v: boolean) => void;
  searchOverlayOpen: boolean;
  setSearchOverlayOpen: (v: boolean) => void;
  toast: (message: string, tone?: ToastItem['tone']) => void;
  toasts: ToastItem[];
}

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'AQILI',
  commissionRatePct: 15,
  kesPerUsd: 129,
  votePriceKesCents: 2000,
  votePriceUsdCents: 200,
  defaultTrialDays: 14,
  allowPublicUploads: true,
  offersEnabled: true,
  adsEnabled: true,
  minSubscribersForAds: 1000,
  readerPremiumUsdCents: 799,
  readerPremiumKesCents: 103071,
  readerPremiumTrialDays: 7,
  homepageHeroTitle: 'Illuminate Your Mind.',
  homepageHeroSubtitle: 'Read It. Hear It. Live It.',
};

const EMPTY_LIBRARY: LibraryState = {
  entitlements: [],
  wishlistIds: [],
  followingIds: [],
  purchases: [],
  bookmarks: [],
  notes: [],
  notifications: [],
};

const AqiliContext = createContext<AqiliContextValue | null>(null);

export function AqiliProvider({ children }: { children: React.ReactNode }) {
  // Deterministic SSR initial state prevents React hydration mismatch (#418).
  // Client location and persisted preferences are synced inside mount effects.
  const [path, setPath] = useState<string>('/');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [currency, setCurrencyState] = useState<CurrencyCode>('USD');
  const prefsHydratedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [authors, setAuthors] = useState<AuthorProfile[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [packages, setPackages] = useState<PackagePlan[]>([]);
  const [categories, setCategories] = useState<{ name: string; slug: string; count: number }[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  const [user, setUser] = useState<PublicUser | null>(null);
  const [authorProfile, setAuthorProfile] = useState<AuthorProfile | null>(null);
  const [library, setLibrary] = useState<LibraryState>(EMPTY_LIBRARY);

  const [activeReaderPub, setActiveReaderPub] = useState<Publication | null>(null);
  const [activeAuthorProfile, setActiveAuthorProfile] = useState<AuthorProfile | null>(null);
  const [menuDrawerOpen, setMenuDrawerOpen] = useState(false);
  const [searchOverlayOpen, setSearchOverlayOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [audio, setAudio] = useState<AudioPlayerState>({
    publication: null,
    chapterIndex: 0,
    isPlaying: false,
    elapsedSec: 0,
    speed: 1,
    sleepMinutes: null,
    sleepEndsAt: null,
    expanded: false,
  });

  // Gentle Web Audio ambient tone so audiobook play/pause gives real tactile audio feedback
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);

  const stopAmbientAudio = useCallback(() => {
    try {
      if (gainRef.current && audioCtxRef.current) {
        gainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.08);
      }
      if (oscRef.current) {
        const old = oscRef.current;
        oscRef.current = null;
        setTimeout(() => {
          try {
            old.stop();
            old.disconnect();
          } catch {
            // ignore
          }
        }, 180);
      }
    } catch {
      // ignore
    }
  }, []);

  const startAmbientAudio = useCallback((freq = 220) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      stopAmbientAudio();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setTargetAtTime(0.012, ctx.currentTime, 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      gainRef.current = gain;
    } catch {
      // ignore autoplay blocks
    }
  }, [stopAmbientAudio]);

  // Hydrate client URL path and saved preferences after mount
  useEffect(() => {
    setPath(window.location.pathname || '/');
    try {
      const savedTheme = localStorage.getItem('aqili_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') setTheme(savedTheme);
      const savedCurrency = localStorage.getItem('aqili_currency');
      if (savedCurrency === 'KES' || savedCurrency === 'USD') setCurrencyState(savedCurrency);
    } catch {
      // ignore storage errors
    } finally {
      prefsHydratedRef.current = true;
    }
  }, []);

  // Sync theme to documentElement
  useEffect(() => {
    if (!prefsHydratedRef.current) return;
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('aqili_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Router popstate listener
  useEffect(() => {
    const onPop = () => {
      setPath(window.location.pathname || '/');
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    setMenuDrawerOpen(false);
    setSearchOverlayOpen(false);
    setActiveAuthorProfile(null);
    if (to === window.location.pathname) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', to);
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openAuthorProfile = useCallback(
    (authorOrKey: AuthorProfile | string) => {
      if (typeof authorOrKey === 'string') {
        const match = authors.find(
          (a) => a.id === authorOrKey || a.slug === authorOrKey || a.name === authorOrKey
        );
        if (match) setActiveAuthorProfile(match);
        return;
      }
      setActiveAuthorProfile(authorOrKey);
    },
    [authors]
  );

  const closeAuthorProfile = useCallback(() => {
    setActiveAuthorProfile(null);
  }, []);

  const toast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    setCurrencyState(c);
    try {
      localStorage.setItem('aqili_currency', c);
    } catch {
      // ignore
    }
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      setBootstrapError(null);
      const data = await apiFetch<BootstrapPayload>('/bootstrap');
      setPublications(data.publications);
      setAuthors(data.authors);
      setOffers(data.offers);
      setReviews(data.reviews);
      setPackages(data.packages);
      setCategories(data.categories);
      setSettings(data.settings);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to the AQILI API service.';
      setBootstrapError(msg);
      console.error('Bootstrap error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshLibrary = useCallback(async () => {
    if (!getStoredToken()) {
      setLibrary(EMPTY_LIBRARY);
      return;
    }
    try {
      const data = await apiFetch<LibraryState>('/library');
      setLibrary(data);
    } catch {
      // ignore if signed out
    }
  }, []);

  // Boot fetch
  useEffect(() => {
    void refreshBootstrap();
    if (getStoredToken()) {
      apiFetch<{ user: PublicUser; author?: AuthorProfile }>('/auth/me')
        .then((res) => {
          setUser(res.user);
          setAuthorProfile(res.author || null);
          return refreshLibrary();
        })
        .catch(() => {
          setStoredToken(null);
          setUser(null);
          setAuthorProfile(null);
        });
    }
  }, [refreshBootstrap, refreshLibrary]);

  // Audiobook tick & sleep timer
  useEffect(() => {
    if (!audio.isPlaying || !audio.publication) return;
    const interval = setInterval(() => {
      setAudio((prev) => {
        if (!prev.publication || !prev.isPlaying) return prev;
        if (prev.sleepEndsAt && Date.now() >= prev.sleepEndsAt) {
          stopAmbientAudio();
          return { ...prev, isPlaying: false, sleepMinutes: null, sleepEndsAt: null };
        }
        const chapter = prev.publication.chapters[prev.chapterIndex];
        const chDuration = chapter?.durationSec || 600;
        const nextSec = prev.elapsedSec + prev.speed;
        if (nextSec >= chDuration) {
          if (prev.sleepMinutes === -1) {
            stopAmbientAudio();
            return { ...prev, elapsedSec: chDuration, isPlaying: false, sleepMinutes: null, sleepEndsAt: null };
          }
          if (prev.chapterIndex + 1 < prev.publication.chapters.length) {
            const nextIdx = prev.chapterIndex + 1;
            const nextCh = prev.publication.chapters[nextIdx];
            startAmbientAudio(nextCh?.toneHz || 220);
            return { ...prev, chapterIndex: nextIdx, elapsedSec: 0 };
          }
          stopAmbientAudio();
          return { ...prev, elapsedSec: chDuration, isPlaying: false };
        }
        return { ...prev, elapsedSec: nextSec };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [audio.isPlaying, audio.publication, startAmbientAudio, stopAmbientAudio]);

  // Periodic server sync for listening progress
  useEffect(() => {
    if (!audio.isPlaying || !audio.publication || !user) return;
    const syncTimer = setInterval(() => {
      if (!audio.publication) return;
      if (!library.entitlements.some((e) => e.publicationId === audio.publication!.id)) return;
      void apiFetch('/listening/progress', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: audio.publication.id,
          chapterIndex: audio.chapterIndex,
          seconds: Math.round(audio.elapsedSec),
        }),
      }).catch(() => undefined);
    }, 12000);
    return () => clearInterval(syncTimer);
  }, [audio.isPlaying, audio.publication, audio.chapterIndex, audio.elapsedSec, user, library.entitlements]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    setCurrencyState(res.user.preferredCurrency);
    const me = await apiFetch<{ user: PublicUser; author?: AuthorProfile }>('/auth/me');
    setAuthorProfile(me.author || null);
    await refreshLibrary();
    toast(`Welcome back, ${res.user.name.split(' ')[0]}`, 'success');
    return res.user;
  }, [refreshLibrary, toast]);

  const register = useCallback(async (input: { name: string; email: string; password: string; activateWriter?: boolean }) => {
    const res = await apiFetch<{ token: string; user: PublicUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...input, currency }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    if (input.activateWriter) {
      const me = await apiFetch<{ user: PublicUser; author?: AuthorProfile }>('/auth/me');
      setAuthorProfile(me.author || null);
    }
    await refreshBootstrap();
    await refreshLibrary();
    toast('Account created on AQILI', 'success');
    return res.user;
  }, [currency, refreshBootstrap, refreshLibrary, toast]);

  const logout = useCallback(() => {
    void apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
    setStoredToken(null);
    setUser(null);
    setAuthorProfile(null);
    setLibrary(EMPTY_LIBRARY);
    toast('Signed out safely');
    navigate('/');
  }, [navigate, toast]);

  const activateWriter = useCallback(
    async (input: { authorName?: string; headline?: string; bio?: string; packageCode?: 'basic' | 'premium' } = {}) => {
      const res = await apiFetch<{ user: PublicUser; author?: AuthorProfile }>('/auth/activate-writer', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setUser(res.user);
      setAuthorProfile(res.author || null);
      await refreshBootstrap();
      toast('Writer Studio activated with 14-day free trial', 'success');
    },
    [refreshBootstrap, toast]
  );

  const hasEntitlement = useCallback(
    (pubId: string) => {
      const pub = publications.find((p) => p.id === pubId);
      if (pub?.isFree) return library.entitlements.some((e) => e.publicationId === pubId) || false;
      return library.entitlements.some((e) => e.publicationId === pubId);
    },
    [library.entitlements, publications]
  );

  const getEntitlement = useCallback(
    (pubId: string) => library.entitlements.find((e) => e.publicationId === pubId),
    [library.entitlements]
  );

  const toggleWishlist = useCallback(async (pubId: string) => {
    if (!user) {
      toast('Sign in to save books to your wishlist', 'info');
      navigate('/login');
      return;
    }
    const res = await apiFetch<{ saved: boolean }>(`/wishlist/${pubId}`, { method: 'POST' });
    setLibrary((prev) => ({
      ...prev,
      wishlistIds: res.saved
        ? Array.from(new Set([...prev.wishlistIds, pubId]))
        : prev.wishlistIds.filter((id) => id !== pubId),
    }));
    toast(res.saved ? 'Saved to wishlist' : 'Removed from wishlist', 'success');
  }, [navigate, toast, user]);

  const toggleFollow = useCallback(async (authorId: string) => {
    if (!user) {
      toast('Sign in to follow authors', 'info');
      navigate('/login');
      return;
    }
    const res = await apiFetch<{ following: boolean; followersCount: number }>(`/authors/${authorId}/follow`, {
      method: 'POST',
    });
    setLibrary((prev) => ({
      ...prev,
      followingIds: res.following
        ? Array.from(new Set([...prev.followingIds, authorId]))
        : prev.followingIds.filter((id) => id !== authorId),
    }));
    setAuthors((prev) =>
      prev.map((a) => (a.id === authorId ? { ...a, followersCount: res.followersCount } : a))
    );
    toast(res.following ? 'Following author' : 'Unfollowed author');
  }, [navigate, toast, user]);

  const acquirePublication = useCallback(
    async (
      pub: Publication,
      paymentMethod: 'paystack_card' | 'paystack_mpesa' | 'paystack_bank' =
        currency === 'KES' ? 'paystack_mpesa' : 'paystack_card'
    ) => {
      if (!user) {
        toast('Sign in to acquire or purchase this title', 'info');
        navigate('/login');
        return;
      }
      if (!pub.isFree) {
        const checkout = await apiFetch<{ authorizationUrl: string }>('/payments/paystack/initialize', {
          method: 'POST',
          body: JSON.stringify({
            purpose: 'publication_purchase',
            publicationId: pub.id,
            currency,
            paymentMethod,
            idempotencyKey: `${user.id}-${pub.id}-${Date.now()}`,
          }),
        });
        if (!isSafeCheckoutUrl(checkout.authorizationUrl)) {
          throw new Error('Received an invalid payment checkout URL.');
        }
        window.location.assign(checkout.authorizationUrl);
        return;
      }

      await apiFetch<{ purchase: PurchaseRecord | null; entitlement: Entitlement }>('/purchases', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: pub.id,
          currency,
          paymentMethod: 'free',
          idempotencyKey: `${user.id}-${pub.id}-${Date.now()}`,
        }),
      });
      await Promise.all([refreshLibrary(), refreshBootstrap()]);
      toast(`"${pub.title}" added to your library`, 'success');
    },
    [currency, navigate, refreshBootstrap, refreshLibrary, toast, user]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!user) return;
    await apiFetch('/notifications/read-all', { method: 'POST' });
    setLibrary((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, [user]);

  const openReader = useCallback((pub: Publication) => {
    setActiveReaderPub(pub);
  }, []);

  const closeReader = useCallback(() => {
    setActiveReaderPub(null);
    if (user) void refreshLibrary();
  }, [refreshLibrary, user]);

  const playAudiobook = useCallback(
    (pub: Publication, chapterIndex = 0, startSec = 0) => {
      const ch = pub.chapters[chapterIndex] || pub.chapters[0];
      startAmbientAudio(ch?.toneHz || 220);
      setAudio({
        publication: pub,
        chapterIndex,
        isPlaying: true,
        elapsedSec: startSec,
        speed: 1,
        sleepMinutes: null,
        sleepEndsAt: null,
        expanded: false,
      });
    },
    [startAmbientAudio]
  );

  const toggleAudioPlay = useCallback(() => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      if (prev.isPlaying) {
        stopAmbientAudio();
        return { ...prev, isPlaying: false };
      }
      const ch = prev.publication.chapters[prev.chapterIndex];
      startAmbientAudio(ch?.toneHz || 220);
      return { ...prev, isPlaying: true };
    });
  }, [startAmbientAudio, stopAmbientAudio]);

  const seekAudio = useCallback((sec: number) => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      const ch = prev.publication.chapters[prev.chapterIndex];
      const max = ch?.durationSec || 600;
      return { ...prev, elapsedSec: Math.min(max, Math.max(0, sec)) };
    });
  }, []);

  const skipAudio = useCallback((deltaSec: number) => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      const ch = prev.publication.chapters[prev.chapterIndex];
      const max = ch?.durationSec || 600;
      return { ...prev, elapsedSec: Math.min(max, Math.max(0, prev.elapsedSec + deltaSec)) };
    });
  }, []);

  const selectAudioChapter = useCallback(
    (idx: number) => {
      setAudio((prev) => {
        if (!prev.publication || !prev.publication.chapters[idx]) return prev;
        if (prev.isPlaying) startAmbientAudio(prev.publication.chapters[idx]?.toneHz || 220);
        return { ...prev, chapterIndex: idx, elapsedSec: 0 };
      });
    },
    [startAmbientAudio]
  );

  const setAudioSpeed = useCallback((speed: number) => {
    setAudio((prev) => ({ ...prev, speed }));
  }, []);

  const setAudioSleep = useCallback((minutes: number | null) => {
    setAudio((prev) => ({
      ...prev,
      sleepMinutes: minutes,
      sleepEndsAt: minutes && minutes > 0 ? Date.now() + minutes * 60_000 : null,
    }));
    toast(
      minutes === null
        ? 'Sleep timer off'
        : minutes === -1
          ? 'Sleep timer set to end of chapter'
          : `Sleep timer set to ${minutes} min`
    );
  }, [toast]);

  const setAudioExpanded = useCallback((expanded: boolean) => {
    setAudio((prev) => ({ ...prev, expanded }));
  }, []);

  const closeAudioPlayer = useCallback(() => {
    stopAmbientAudio();
    setAudio({
      publication: null,
      chapterIndex: 0,
      isPlaying: false,
      elapsedSec: 0,
      speed: 1,
      sleepMinutes: null,
      sleepEndsAt: null,
      expanded: false,
    });
  }, [stopAmbientAudio]);

  const isAdmin = Boolean(
    user?.roles.some((r) => ['admin', 'super_admin', 'finance_admin', 'content_moderator'].includes(r))
  );
  const isWriter = Boolean(user?.roles.includes('writer'));

  return (
    <AqiliContext.Provider
      value={{
        path,
        navigate,
        theme,
        toggleTheme,
        currency,
        setCurrency,
        loading,
        bootstrapError,
        publications,
        authors,
        offers,
        reviews,
        packages,
        categories,
        settings,
        refreshBootstrap,
        user,
        updateUser: setUser,
        authorProfile,
        login,
        register,
        logout,
        activateWriter,
        isAdmin,
        isWriter,
        library,
        refreshLibrary,
        hasEntitlement,
        getEntitlement,
        toggleWishlist,
        toggleFollow,
        acquirePublication,
        markAllNotificationsRead,
        activeReaderPub,
        openReader,
        closeReader,
        audio,
        playAudiobook,
        toggleAudioPlay,
        seekAudio,
        skipAudio,
        selectAudioChapter,
        setAudioSpeed,
        setAudioSleep,
        setAudioExpanded,
        closeAudioPlayer,
        activeAuthorProfile,
        openAuthorProfile,
        closeAuthorProfile,
        menuDrawerOpen,
        setMenuDrawerOpen,
        searchOverlayOpen,
        setSearchOverlayOpen,
        toast,
        toasts,
      }}
    >
      {children}
    </AqiliContext.Provider>
  );
}

export function useAqili(): AqiliContextValue {
  const ctx = useContext(AqiliContext);
  if (!ctx) throw new Error('useAqili must be used inside AqiliProvider');
  return ctx;
}
