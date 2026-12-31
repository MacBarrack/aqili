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
import { ApiError, apiFetch, getStoredToken, isSafeCheckoutUrl, setStoredToken } from '../lib/api.ts';

export type AudioRepeatMode = 'off' | 'all' | 'one';

export interface AudioPlayerState {
  publication: Publication | null;
  chapterIndex: number;
  isPlaying: boolean;
  elapsedSec: number;
  durationSec: number | null;
  hasRealAudio: boolean;
  speed: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeatMode: AudioRepeatMode;
  sleepMinutes: number | null; // null = off, -1 = end of chapter
  sleepEndsAt: number | null;
  expanded: boolean;
}

interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
  createdAt: string;
  targetPath?: string;
}

export interface ConsoleAlertItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
  createdAt: string;
  read: boolean;
  targetPath?: string;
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
  pathHydrated: boolean;
  loading: boolean;
  authLoading: boolean;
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
  setAudioVolume: (volume: number) => void;
  toggleAudioMute: () => void;
  toggleAudioShuffle: () => void;
  cycleAudioRepeat: () => void;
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
  toast: (message: string, tone?: ToastItem['tone'], targetPath?: string) => void;
  toasts: ToastItem[];
  consoleAlerts: ConsoleAlertItem[];
  unreadConsoleAlertsCount: number;
  markConsoleAlertsRead: () => void;
  clearConsoleAlerts: () => void;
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
  const [pathHydrated, setPathHydrated] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [currency, setCurrencyState] = useState<CurrencyCode>('USD');
  const prefsHydratedRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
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
  const [consoleAlerts, setConsoleAlerts] = useState<ConsoleAlertItem[]>([]);

  const [audio, setAudio] = useState<AudioPlayerState>({
    publication: null,
    chapterIndex: 0,
    isPlaying: false,
    elapsedSec: 0,
    durationSec: null,
    hasRealAudio: false,
    speed: 1,
    volume: 0.85,
    muted: false,
    shuffle: false,
    repeatMode: 'off',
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

  // Real HTMLAudioElement for writer-uploaded audio files
  const mediaAudioRef = useRef<HTMLAudioElement | null>(null);
  const mediaSrcRef = useRef<string>('');
  const audioRef = useRef<AudioPlayerState>(audio);
  const entitlementsRef = useRef<Entitlement[]>(library.entitlements);

  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);

  useEffect(() => {
    entitlementsRef.current = library.entitlements;
  }, [library.entitlements]);

  const stopMediaAudio = useCallback(() => {
    const el = mediaAudioRef.current;
    if (el) {
      el.pause();
    }
  }, []);

  const ensureMediaAudio = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!mediaAudioRef.current) {
      const el = new Audio();
      el.preload = 'metadata';
      el.crossOrigin = 'anonymous';
      mediaAudioRef.current = el;
    }
    return mediaAudioRef.current;
  }, []);

  // Hydrate client URL path and saved preferences after mount
  useEffect(() => {
    setPath(window.location.pathname || '/');
    setPathHydrated(true);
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

  const lastVisitedRef = useRef<string>('');
  useEffect(() => {
    if (!user?.id || !path || !prefsHydratedRef.current) return;
    const cleanPath = path.split('?')[0].split('#')[0].slice(0, 120);
    if (!cleanPath.startsWith('/')) return;
    const key = `${user.id}:${cleanPath}`;
    if (lastVisitedRef.current === key) return;
    lastVisitedRef.current = key;
    void apiFetch('/activity/visit', {
      method: 'POST',
      body: JSON.stringify({ path: cleanPath }),
    }).catch(() => undefined);
  }, [path, user?.id]);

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

  const toast = useCallback((message: string, tone: ToastItem['tone'] = 'info', targetPath?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const createdAt = new Date().toISOString();
    setToasts((prev) => [...prev.slice(-2), { id, message, tone, createdAt, targetPath }]);
    setConsoleAlerts((prev) => [{ id, message, tone, createdAt, read: false, targetPath }, ...prev].slice(0, 30));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const markConsoleAlertsRead = useCallback(() => {
    setConsoleAlerts((prev) => prev.map((a) => (a.read ? a : { ...a, read: true })));
  }, []);

  const clearConsoleAlerts = useCallback(() => {
    setConsoleAlerts([]);
  }, []);

  const unreadConsoleAlertsCount = consoleAlerts.filter((a) => !a.read).length;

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

  // Boot fetch: verify stored auth token before unlocking console routes
  useEffect(() => {
    void refreshBootstrap();
    const token = getStoredToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    apiFetch<{ user: PublicUser; author?: AuthorProfile }>('/auth/me')
      .then((res) => {
        setUser(res.user);
        setAuthorProfile(res.author || null);
        return refreshLibrary();
      })
      .catch((err) => {
        // Only wipe token on explicit unauthorized/forbidden responses.
        // Keep session intact on transient 500/502/503 or offline cold starts.
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setStoredToken(null);
          setUser(null);
          setAuthorProfile(null);
        } else {
          setBootstrapError(
            err instanceof Error ? err.message : 'Unable to verify your session right now. Please retry.'
          );
        }
      })
      .finally(() => {
        setAuthLoading(false);
      });
  }, [refreshBootstrap, refreshLibrary]);

  // Sync real HTMLAudioElement when playing uploaded audio URLs
  useEffect(() => {
    const el = mediaAudioRef.current;
    const chapter = audio.publication?.chapters[audio.chapterIndex];
    const url = chapter?.audioUrl;

    if (!audio.publication || !url) {
      if (el) {
        el.pause();
        mediaSrcRef.current = '';
      }
      return;
    }

    const activeEl = ensureMediaAudio();
    if (!activeEl) return;

    if (mediaSrcRef.current !== url) {
      activeEl.src = url;
      mediaSrcRef.current = url;
      activeEl.currentTime = Math.max(0, audio.elapsedSec);
    }

    activeEl.playbackRate = audio.speed;
    activeEl.volume = audio.muted ? 0 : Math.min(1, Math.max(0, audio.volume));
    activeEl.muted = audio.muted;

    if (audio.isPlaying) {
      stopAmbientAudio();
      activeEl.play().catch(() => {
        // Fallback smoothly if browser blocks autoplay
      });
    } else {
      activeEl.pause();
    }
  }, [
    audio.publication,
    audio.chapterIndex,
    audio.isPlaying,
    audio.speed,
    audio.volume,
    audio.muted,
    ensureMediaAudio,
    stopAmbientAudio,
  ]);

  // Wire real HTMLAudioElement metadata, timeupdate, and ended handlers once
  useEffect(() => {
    const el = ensureMediaAudio();
    if (!el) return;

    const handleLoaded = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setAudio((prev) => ({ ...prev, durationSec: el.duration, hasRealAudio: true }));
      }
    };

    const handleTime = () => {
      const current = audioRef.current;
      if (current.sleepEndsAt && Date.now() >= current.sleepEndsAt) {
        el.pause();
        setAudio((prev) => ({ ...prev, isPlaying: false, sleepMinutes: null, sleepEndsAt: null }));
        return;
      }
      setAudio((prev) =>
        prev.hasRealAudio ? { ...prev, elapsedSec: el.currentTime } : prev
      );
    };

    const handleEnded = () => {
      setAudio((prev) => {
        if (!prev.publication) return prev;
        if (prev.sleepMinutes === -1) {
          return { ...prev, isPlaying: false, sleepMinutes: null, sleepEndsAt: null };
        }
        if (prev.repeatMode === 'one') {
          el.currentTime = 0;
          el.play().catch(() => undefined);
          return { ...prev, elapsedSec: 0, isPlaying: true };
        }
        const total = prev.publication.chapters.length;
        let nextIdx = prev.chapterIndex + 1;
        if (prev.shuffle && total > 1) {
          const candidates = Array.from({ length: total }, (_, i) => i).filter(
            (i) => i !== prev.chapterIndex
          );
          nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
        } else if (nextIdx >= total) {
          if (prev.repeatMode === 'all' && total > 0) {
            nextIdx = 0;
          } else {
            return { ...prev, isPlaying: false };
          }
        }
        const nextCh = prev.publication.chapters[nextIdx];
        if (!nextCh?.audioUrl) {
          startAmbientAudio(nextCh?.toneHz || 220);
        }
        return {
          ...prev,
          chapterIndex: nextIdx,
          elapsedSec: 0,
          durationSec: null,
          hasRealAudio: Boolean(nextCh?.audioUrl),
        };
      });
    };

    const handleError = () => {
      const current = audioRef.current;
      const ch = current.publication?.chapters[current.chapterIndex];
      if (current.isPlaying && ch) {
        startAmbientAudio(ch.toneHz || 220);
      }
      setAudio((prev) => ({ ...prev, hasRealAudio: false }));
    };

    el.addEventListener('loadedmetadata', handleLoaded);
    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);
    return () => {
      el.removeEventListener('loadedmetadata', handleLoaded);
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
    };
  }, [ensureMediaAudio, startAmbientAudio]);

  // Audiobook tick & sleep timer for demo ambient tracks without uploaded audioUrl
  useEffect(() => {
    if (!audio.isPlaying || !audio.publication || audio.hasRealAudio) return;
    const interval = setInterval(() => {
      setAudio((prev) => {
        if (!prev.publication || !prev.isPlaying || prev.hasRealAudio) return prev;
        if (prev.sleepEndsAt && Date.now() >= prev.sleepEndsAt) {
          stopAmbientAudio();
          return { ...prev, isPlaying: false, sleepMinutes: null, sleepEndsAt: null };
        }
        const chapter = prev.publication.chapters[prev.chapterIndex];
        const chDuration = prev.durationSec || chapter?.durationSec || 600;
        const nextSec = prev.elapsedSec + prev.speed;
        if (nextSec >= chDuration) {
          if (prev.sleepMinutes === -1) {
            stopAmbientAudio();
            return { ...prev, elapsedSec: chDuration, isPlaying: false, sleepMinutes: null, sleepEndsAt: null };
          }
          if (prev.repeatMode === 'one') {
            return { ...prev, elapsedSec: 0 };
          }
          const total = prev.publication.chapters.length;
          let nextIdx = prev.chapterIndex + 1;
          if (prev.shuffle && total > 1) {
            const candidates = Array.from({ length: total }, (_, i) => i).filter((i) => i !== prev.chapterIndex);
            nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
          } else if (nextIdx >= total) {
            if (prev.repeatMode === 'all' && total > 0) {
              nextIdx = 0;
            } else {
              stopAmbientAudio();
              return { ...prev, elapsedSec: chDuration, isPlaying: false };
            }
          }
          const nextCh = prev.publication.chapters[nextIdx];
          if (!nextCh?.audioUrl) {
            startAmbientAudio(nextCh?.toneHz || 220);
          } else {
            stopAmbientAudio();
          }
          return {
            ...prev,
            chapterIndex: nextIdx,
            elapsedSec: 0,
            durationSec: null,
            hasRealAudio: Boolean(nextCh?.audioUrl),
          };
        }
        return { ...prev, elapsedSec: nextSec };
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [audio.isPlaying, audio.publication, audio.hasRealAudio, startAmbientAudio, stopAmbientAudio]);

  // Periodic server sync for listening progress (uses refs so timer never resets each tick)
  useEffect(() => {
    if (!audio.isPlaying || !audio.publication || !user) return;
    const syncTimer = setInterval(() => {
      const current = audioRef.current;
      if (!current.publication) return;
      if (!entitlementsRef.current.some((e) => e.publicationId === current.publication!.id)) return;
      void apiFetch('/listening/progress', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: current.publication.id,
          chapterIndex: current.chapterIndex,
          seconds: Math.round(current.elapsedSec),
        }),
      }).catch(() => undefined);
    }, 12000);
    return () => clearInterval(syncTimer);
  }, [audio.isPlaying, audio.publication?.id, user?.id]);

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
      const hasUrl = Boolean(ch?.audioUrl);
      if (hasUrl) {
        stopAmbientAudio();
      } else {
        stopMediaAudio();
        startAmbientAudio(ch?.toneHz || 220);
      }
      setAudio((prev) => ({
        ...prev,
        publication: pub,
        chapterIndex,
        isPlaying: true,
        elapsedSec: startSec,
        durationSec: null,
        hasRealAudio: hasUrl,
        sleepMinutes: null,
        sleepEndsAt: null,
        expanded: false,
      }));
    },
    [startAmbientAudio, stopAmbientAudio, stopMediaAudio]
  );

  const toggleAudioPlay = useCallback(() => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      if (prev.isPlaying) {
        stopAmbientAudio();
        stopMediaAudio();
        return { ...prev, isPlaying: false };
      }
      const ch = prev.publication.chapters[prev.chapterIndex];
      if (!ch?.audioUrl) {
        startAmbientAudio(ch?.toneHz || 220);
      }
      return { ...prev, isPlaying: true, hasRealAudio: Boolean(ch?.audioUrl) };
    });
  }, [startAmbientAudio, stopAmbientAudio, stopMediaAudio]);

  const seekAudio = useCallback((sec: number) => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      const ch = prev.publication.chapters[prev.chapterIndex];
      const max = prev.durationSec || ch?.durationSec || 600;
      const next = Math.min(max, Math.max(0, sec));
      if (prev.hasRealAudio && mediaAudioRef.current) {
        try {
          mediaAudioRef.current.currentTime = next;
        } catch {
          // ignore if not seekable yet
        }
      }
      return { ...prev, elapsedSec: next };
    });
  }, []);

  const skipAudio = useCallback((deltaSec: number) => {
    setAudio((prev) => {
      if (!prev.publication) return prev;
      const ch = prev.publication.chapters[prev.chapterIndex];
      const max = prev.durationSec || ch?.durationSec || 600;
      const next = Math.min(max, Math.max(0, prev.elapsedSec + deltaSec));
      if (prev.hasRealAudio && mediaAudioRef.current) {
        try {
          mediaAudioRef.current.currentTime = next;
        } catch {
          // ignore if not seekable yet
        }
      }
      return { ...prev, elapsedSec: next };
    });
  }, []);

  const selectAudioChapter = useCallback(
    (idx: number) => {
      setAudio((prev) => {
        if (!prev.publication || !prev.publication.chapters[idx]) return prev;
        const ch = prev.publication.chapters[idx];
        const hasUrl = Boolean(ch?.audioUrl);
        if (hasUrl) {
          stopAmbientAudio();
        } else {
          stopMediaAudio();
          if (prev.isPlaying) startAmbientAudio(ch?.toneHz || 220);
        }
        return {
          ...prev,
          chapterIndex: idx,
          elapsedSec: 0,
          durationSec: null,
          hasRealAudio: hasUrl,
        };
      });
    },
    [startAmbientAudio, stopAmbientAudio, stopMediaAudio]
  );

  const setAudioSpeed = useCallback((speed: number) => {
    setAudio((prev) => ({ ...prev, speed }));
  }, []);

  const setAudioVolume = useCallback((volume: number) => {
    const clamped = Math.min(1, Math.max(0, volume));
    setAudio((prev) => ({ ...prev, volume: clamped, muted: clamped === 0 }));
    if (gainRef.current) {
      gainRef.current.gain.value = clamped * 0.035;
    }
  }, []);

  const toggleAudioMute = useCallback(() => {
    setAudio((prev) => {
      const nextMuted = !prev.muted;
      if (gainRef.current) {
        gainRef.current.gain.value = nextMuted ? 0 : prev.volume * 0.035;
      }
      return { ...prev, muted: nextMuted };
    });
  }, []);

  const toggleAudioShuffle = useCallback(() => {
    setAudio((prev) => ({ ...prev, shuffle: !prev.shuffle }));
  }, []);

  const cycleAudioRepeat = useCallback(() => {
    setAudio((prev) => {
      const order: AudioRepeatMode[] = ['off', 'all', 'one'];
      const next = order[(order.indexOf(prev.repeatMode) + 1) % order.length];
      return { ...prev, repeatMode: next };
    });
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
    stopMediaAudio();
    mediaSrcRef.current = '';
    setAudio((prev) => ({
      ...prev,
      publication: null,
      chapterIndex: 0,
      isPlaying: false,
      elapsedSec: 0,
      durationSec: null,
      hasRealAudio: false,
      speed: 1,
      sleepMinutes: null,
      sleepEndsAt: null,
      expanded: false,
    }));
  }, [stopAmbientAudio, stopMediaAudio]);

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
        pathHydrated,
        loading,
        authLoading,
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
        setAudioVolume,
        toggleAudioMute,
        toggleAudioShuffle,
        cycleAudioRepeat,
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
        consoleAlerts,
        unreadConsoleAlertsCount,
        markConsoleAlertsRead,
        clearConsoleAlerts,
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
