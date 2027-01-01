import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Crown,
  ExternalLink,
  FileText,
  Flame,
  Headphones,
  LayoutDashboard,
  MessageSquare,
  MicOff,
  Moon,
  MoreVertical,
  Pencil,
  PenTool,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Tag,
  Trash2,
  Upload,
  UserCircle,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AccountSettingsPanel } from '../components/AccountSettingsPanel.tsx';
import { AqiliWrappedModal } from '../components/AqiliWrappedModal.tsx';
import { PasswordInput } from '../components/PasswordInput.tsx';
import {
  BOOK_CATEGORIES,
  formatMoney,
  type AuthorProfile,
  type Offer,
  type PayoutChannel,
  type PayoutRequest,
  type Publication,
  type PublicationFormat,
  type PurchaseRecord,
  type Review,
  type SubscriptionRecord,
  type TopReaderInfo,
  type WriterFollowerInfo,
} from '@shared/types';
import { GamificationPanel, StreakMiniWidget } from '../components/GamificationPanel.tsx';
import { WriterStudioComposer } from '../components/WriterStudioComposer.tsx';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch, compressCoverImage, getStoredToken, isSafeCheckoutUrl } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import { BookCover } from '../components/BookCover.tsx';
import { WriterMonetizationPanel } from '../components/WriterMonetizationPanel.tsx';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../components/ui/chart.tsx';
import {
  ConsoleArcGauge,
  ConsoleAssetCard,
  ConsoleAvatarStrip,
  ConsoleCollapsibleSection,
  ConsolePillBarChart,
  ConsolePortfolioCard,
  ConsolePromoCard,
  ConsoleSectionHeader,
  ConsoleShell,
  FolderCard,
  LayeredShowcaseCard,
  type ConsoleFavourite,
  type ConsoleNavItem,
} from '../components/ConsoleShell.tsx';
import {
  AqiliDatePicker,
  AqiliNumberStepper,
  AqiliSelect,
} from '../components/StyledPickers.tsx';

const PURCHASE_CHART_CONFIG: ChartConfig = {
  purchases: { label: 'Completed purchases', color: '#6C86C2' },
};

interface WriterDashboardData {
  author: AuthorProfile;
  metrics: {
    totalPublications: number;
    publishedCount: number;
    totalViews: number;
    uniqueVisitors: number;
    totalAcquisitions: number;
    totalPurchases: number;
    totalListeningHours: number;
    activeOffers: number;
    grossUsdCents: number;
    discountsUsdCents: number;
    commissionUsdCents: number;
    netEarnedUsdCents: number;
    paidOutUsdCents: number;
    pendingPayoutUsdCents: number;
    availableUsdCents: number;
    avgRating: number;
    ratingCount: number;
  };
  publications: Publication[];
  offers: Offer[];
  purchases: PurchaseRecord[];
  payouts: PayoutRequest[];
  reviews: Review[];
  subscription?: SubscriptionRecord;
  followers?: WriterFollowerInfo[];
  topReaders?: TopReaderInfo[];
}

interface DraftChapter {
  title: string;
  content: string;
  durationMin: string;
  audioUrl?: string;
  audioFileName?: string;
  uploadingAudio?: boolean;
  manuscriptName?: string;
  uploadingDoc?: boolean;
}

const BANNER_GRADIENTS = [
  'linear-gradient(135deg, #273c75 0%, #576574 52%, #e8b59f 100%)',
  'linear-gradient(135deg, #3c3b6e 0%, #7d6b91 52%, #C65D3B 100%)',
  'linear-gradient(135deg, #1d5b5e 0%, #4b8e8d 55%, #b8e0d2 100%)',
  'linear-gradient(135deg, #5d2a42 0%, #a24e63 55%, #f4c6b8 100%)',
];

const FAV_COLORS = ['#111111', '#A84A2C', '#525252'];

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white/90 dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] text-[#18181A] dark:text-white placeholder:text-[#8E8D87] dark:placeholder:text-[#7A7A7A] focus:outline-none focus:border-[#A84A2C] dark:focus:border-[#C65D3B]';

function formatPaymentLabel(method: string): string {
  switch (method) {
    case 'paystack_mpesa':
      return 'Paystack · M-Pesa';
    case 'paystack_card':
      return 'Paystack · Card';
    case 'paystack_bank':
      return 'Paystack · Bank';
    case 'mpesa':
      return 'M-Pesa';
    case 'usd_card':
    case 'card':
      return 'Card';
    default:
      return method;
  }
}

/**
 * Dedicated Writer Studio sign-in & creator sign-up screen mirroring PrivateAdminSignIn style.
 * Kept separate from Admin and public Reader auth pages.
 */
function PrivateWriterSignIn() {
  const { login, register, navigate, theme, toggleTheme, toast } = useAqili();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const signedIn = await login(email.trim(), password);
        toast('Signed in to Writer Studio', 'success');
        if (!signedIn.roles.includes('writer')) {
          navigate('/writer');
        }
      } else {
        await register({
          name: name.trim(),
          email: email.trim(),
          password,
          activateWriter: true,
        });
        toast('Writer Studio account created', 'success');
        navigate('/writer');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed. Please check your details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F8] dark:bg-[#0C0C10] text-[#18191D] dark:text-[#F4F3F0] p-5">
      <div className="w-full max-w-[440px] rounded-3xl bg-white dark:bg-[#16161B] border border-[#E6E8EF] dark:border-[#24242D] overflow-hidden shadow-xl">
        <div
          className="h-24 p-6 flex items-start justify-between"
          style={{ background: 'linear-gradient(135deg, #111111 0%, #3A2A24 52%, #C65D3B 100%)' }}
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
              <PenTool className="h-3.5 w-3.5" />
              <span>Writer Studio · Creator Auth</span>
            </div>
            <h1 className="text-[24px] font-extrabold tracking-tight">
              {mode === 'login' ? 'Author Sign In' : 'Create Writer Account'}
            </h1>
            <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
              Publish ebooks and audiobooks, launch discount offers, track analytics, and receive Paystack payouts.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F4F5F8] dark:bg-[#1E1E26] border border-[#E6E8EF] dark:border-[#2A2A34]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`h-9 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#141418] text-[#18191D] dark:text-white shadow-sm'
                  : 'text-[#6C707A] dark:text-[#9E9AA4]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`h-9 rounded-lg text-[12.5px] font-semibold cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#141418] text-[#18191D] dark:text-white shadow-sm'
                  : 'text-[#6C707A] dark:text-[#9E9AA4]'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl p-3.5 card-tint-rose text-[12.5px] font-medium text-[#8D3D4A] dark:text-[#F4B2BF]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Author / Pen Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name or pen name"
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Writer Email</label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="author@domain.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Password</label>
              <PasswordInput
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'login' ? 'Enter password' : 'Minimum 8 characters'}
                inputClassName={`${inputCls} pr-11`}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#18191D] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In to Writer Studio'
                  : 'Create Writer Account'}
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
            <span className="text-[#9296A1] font-mono-num">RBAC &amp; Human-Authored</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Matching Admin-style opt-in card letting an authenticated Reader toggle "Become a Writer" by choice.
 */
function BecomeWriterToggleCard({
  email,
  trialDays,
  onActivate,
}: {
  email: string;
  trialDays: number;
  onActivate: () => Promise<void>;
}) {
  const { navigate, theme, toggleTheme } = useAqili();
  const [optedIn, setOptedIn] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onActivate();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F8] dark:bg-[#0C0C10] text-[#18191D] dark:text-[#F4F3F0] p-5">
      <div className="w-full max-w-[460px] rounded-3xl bg-white dark:bg-[#16161B] border border-[#E6E8EF] dark:border-[#24242D] overflow-hidden shadow-xl">
        <div
          className="h-24 p-6 flex items-start justify-between"
          style={{ background: 'linear-gradient(135deg, #1b2845 0%, #4a4e7a 56%, #cf6a50 100%)' }}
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
              <Sparkles className="h-3.5 w-3.5" />
              <span>Optional Role Toggle</span>
            </div>
            <h1 className="text-[24px] font-extrabold tracking-tight">Become a Writer</h1>
            <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
              You are signed in as <strong>{email}</strong>. Enable Writer Studio anytime—your existing Reader library and roles remain intact.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setOptedIn((prev) => !prev)}
            role="switch"
            aria-checked={optedIn}
            className="w-full p-4 rounded-2xl border border-[#E6E8EF] dark:border-[#2A2A34] bg-[#F8F9FB] dark:bg-[#1D1D24] flex items-center justify-between gap-4 text-left cursor-pointer"
          >
            <div>
              <div className="text-[13.5px] font-bold">Enable Writer Studio ({trialDays}-day free trial)</div>
              <div className="text-[12px] text-[#6C707A] dark:text-[#9E9AA4]">Publish human-authored books &amp; audiobooks</div>
            </div>
            <span
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                optedIn ? 'bg-[#C65D3B] justify-end' : 'bg-[#C9CCD6] dark:bg-[#3A3A46] justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow" />
            </span>
          </button>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={!optedIn || busy}
              onClick={() => void handleConfirm()}
              className="w-full h-11 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Activating Writer Studio...' : 'Activate Writer Studio'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/reader')}
              className="w-full h-10 rounded-xl border border-[#E2E4EC] dark:border-[#2C2C36] text-[12.5px] font-semibold cursor-pointer hover:bg-[#F6F7FA] dark:hover:bg-[#1E1E26]"
            >
              Stay in Reader Portal
            </button>
          </div>

          <div className="pt-4 border-t border-[#ECEEF3] dark:border-[#23232A] flex items-center justify-between text-[12px]">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 text-[#5A5E68] dark:text-[#A4A1AA] hover:text-[#18191D] dark:hover:text-white font-medium cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Visit Public Page</span>
            </button>
            <span className="text-[#9296A1] font-mono-num">Same Email Supported</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WriterPortalPage({ subPath }: { subPath: string }) {
  const { user, updateUser, isWriter, activateWriter, packages, settings, currency, theme, navigate, refreshBootstrap, toast } = useAqili();
  const [data, setData] = useState<WriterDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Catalog filter & inline edit
  const [globalSearch, setGlobalSearch] = useState('');
  const [bookStatus, setBookStatus] = useState<string>('all');
  const [editingPubId, setEditingPubId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editPriceUsd, setEditPriceUsd] = useState('');
  const [editIsFree, setEditIsFree] = useState(false);
  const [editCategory, setEditCategory] = useState('Literary Fiction');
  const [editDescription, setEditDescription] = useState('');
  const [editHumanAttested, setEditHumanAttested] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  // Publish form with dynamic multi-chapter builder
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Literary Fiction');
  const [format, setFormat] = useState<PublicationFormat>('bundle');
  const [isFree, setIsFree] = useState(false);
  const [priceUsd, setPriceUsd] = useState('11.99');
  const [chapters, setChapters] = useState<DraftChapter[]>([
    { title: 'Chapter 1: Opening', content: '', durationMin: '15' },
  ]);
  const [humanAuthoredAttestation, setHumanAuthoredAttestation] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);

  // Offer form
  const [offerPubId, setOfferPubId] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerType, setOfferType] = useState<'percent' | 'fixed_usd_cents'>('percent');
  const [offerValue, setOfferValue] = useState(20);
  const [offerDays, setOfferDays] = useState(14);

  // Payout form & filter
  const [payoutAmt, setPayoutAmt] = useState('');
  const [payoutChannel, setPayoutChannel] = useState<PayoutChannel>(
    user?.billingContact?.payoutPreference && user.billingContact.payoutPreference !== 'card'
      ? user.billingContact.payoutPreference
      : 'mpesa'
  );
  const [payoutDest, setPayoutDest] = useState(() => {
    const prov = user?.billingContact?.payoutProvider || '';
    const mask = user?.billingContact?.payoutMask || '';
    if (prov && mask) return `${prov} · ${mask}`;
    return mask || prov || '';
  });
  const [salesFromDate, setSalesFromDate] = useState('');
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [scheduleWeekOffset, setScheduleWeekOffset] = useState(0);

  // Review reply drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  // Author Profile form & portrait upload
  const [authorName, setAuthorName] = useState('');
  const [authorHeadline, setAuthorHeadline] = useState('');
  const [authorBio, setAuthorBio] = useState('');
  const [authorLocation, setAuthorLocation] = useState('');
  const [authorWebsite, setAuthorWebsite] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);
  const portraitInputRef = useRef<HTMLInputElement | null>(null);

  const section = subPath.split('/')[0] || 'overview';

  const loadDashboard = async (silent = false) => {
    if (!user || !isWriter) return;
    if (!silent) {
      if (!data) setLoading(true);
      setIsRefreshing(true);
    }
    try {
      const res = await apiFetch<WriterDashboardData>('/writer/dashboard');
      setData(res);
      setLastUpdated(new Date());
      if (!silent) {
        setAuthorName(res.author.name);
        setAuthorHeadline(res.author.headline);
        setAuthorBio(res.author.bio);
        setAuthorLocation(res.author.location);
        setAuthorWebsite(res.author.website || '');
      }
      if (!offerPubId && res.publications.length > 0) {
        const paid = res.publications.find((p) => !p.isFree);
        if (paid) setOfferPubId(paid.id);
      }
    } catch (err) {
      if (!silent) toast(err instanceof Error ? err.message : 'Unable to load Writer Studio', 'error');
    } finally {
      if (!silent) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [user?.id, isWriter]);

  useEffect(() => {
    if (!user || !isWriter) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadDashboard(true);
      }
    }, 30000);
    const onFocus = () => {
      void loadDashboard(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id, isWriter]);

  const filteredBooks = useMemo(() => {
    if (!data) return [];
    const q = globalSearch.trim().toLowerCase();
    return data.publications.filter((p) => {
      if (bookStatus !== 'all' && p.status !== bookStatus) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, globalSearch, bookStatus]);

  const filteredSales = useMemo(() => {
    if (!data) return [];
    if (!salesFromDate) return data.purchases;
    return data.purchases.filter((tx) => tx.createdAt.slice(0, 10) >= salesFromDate);
  }, [data, salesFromDate]);

  const topTitles = useMemo(() => {
    if (!data) return [];
    return [...data.publications]
      .sort((a, b) => b.purchasesCount * 10 + b.viewsCount - (a.purchasesCount * 10 + a.viewsCount))
      .slice(0, 6);
  }, [data]);

  const purchaseTrend = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(now);
      day.setUTCHours(0, 0, 0, 0);
      day.setUTCDate(day.getUTCDate() - (6 - index));
      return {
        key: day.toISOString().slice(0, 10),
        label: day.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
        purchases: 0,
      };
    });
    const byDate = new Map(buckets.map((bucket) => [bucket.key, bucket]));
    for (const purchase of data?.purchases || []) {
      if (purchase.status !== 'completed') continue;
      const bucket = byDate.get(purchase.createdAt.slice(0, 10));
      if (bucket) bucket.purchases += 1;
    }
    return buckets;
  }, [data]);

  const selectedOfferPub = useMemo(
    () => data?.publications.find((p) => p.id === offerPubId),
    [data, offerPubId]
  );

  const offerPreviewCents = useMemo(() => {
    if (!selectedOfferPub) return null;
    const base = selectedOfferPub.priceUsdCents;
    if (offerType === 'percent') {
      const clamped = Math.max(0, Math.min(90, offerValue));
      return Math.max(0, Math.round(base * (1 - clamped / 100)));
    }
    return Math.max(0, base - Math.round(offerValue * 100));
  }, [selectedOfferPub, offerType, offerValue]);

  if (!user) {
    return <PrivateWriterSignIn />;
  }

  if (!isWriter) {
    return (
      <BecomeWriterToggleCard
        email={user.email}
        trialDays={settings.defaultTrialDays}
        onActivate={async () => {
          await activateWriter();
          await loadDashboard();
        }}
      />
    );
  }

  const startEditPub = (pub: Publication) => {
    setEditingPubId(pub.id);
    setEditTitle(pub.title);
    setEditSubtitle(pub.subtitle || '');
    setEditIsFree(pub.isFree);
    setEditPriceUsd((pub.priceUsdCents / 100).toFixed(2));
    setEditCategory(pub.category || 'Literary Fiction');
    setEditDescription(pub.description || '');
    setEditHumanAttested(Boolean(pub.humanAuthoredAttestation));
  };

  const handleSaveEditPub = async (pubId: string) => {
    setEditSaving(true);
    try {
      await apiFetch(`/publications/${pubId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          subtitle: editSubtitle,
          category: editCategory,
          description: editDescription,
          humanAuthoredAttestation: editHumanAttested,
          isFree: editIsFree,
          priceUsd: editIsFree ? 0 : Number(editPriceUsd),
        }),
      });
      setEditingPubId(null);
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Publication updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const handleStatusChange = async (pub: Publication, nextStatus: 'pending_review' | 'unpublished' | 'draft') => {
    try {
      await apiFetch(`/publications/${pub.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast(`Status updated to ${nextStatus.replace('_', ' ')}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const addChapter = () => {
    setChapters((prev) => [
      ...prev,
      { title: `Chapter ${prev.length + 1}`, content: '', durationMin: '15' },
    ]);
  };

  const updateChapter = (index: number, patch: Partial<DraftChapter>) => {
    setChapters((prev) => prev.map((ch, idx) => (idx === index ? { ...ch, ...patch } : ch)));
  };

  const removeChapter = (index: number) => {
    setChapters((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const handleChapterManuscriptUpload = async (index: number, file: File | null) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast('Manuscript file must be 15 MB or smaller.', 'error');
      return;
    }
    updateChapter(index, { uploadingDoc: true });
    try {
      const token = getStoredToken();
      const res = await fetch('/api/v1/writer/uploads/manuscript', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-File-Name': file.name,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
      });
      const json = (await res.json().catch(() => null)) as {
        extractedText?: string;
        format?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(json?.error || `Upload failed (${res.status})`);
      }
      updateChapter(index, {
        manuscriptName: file.name,
        uploadingDoc: false,
        ...(json?.extractedText
          ? { content: json.extractedText }
          : {}),
      });
      toast(
        json?.extractedText
          ? `Imported text from ${file.name}`
          : `${file.name} attached to Chapter ${index + 1}`,
        'success'
      );
    } catch (err) {
      updateChapter(index, { uploadingDoc: false });
      toast(err instanceof Error ? err.message : 'Manuscript upload failed', 'error');
    }
  };

  const handleChapterAudioUpload = async (index: number, file: File | null) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast('Audio file must be 25 MB or smaller.', 'error');
      return;
    }
    updateChapter(index, { uploadingAudio: true });
    try {
      const token = getStoredToken();
      const res = await fetch('/api/v1/writer/uploads/audio', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'audio/mpeg',
          'X-File-Name': file.name,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
      });
      const json = (await res.json().catch(() => null)) as {
        audioUrl?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.audioUrl) {
        throw new Error(json?.error || `Audio upload failed (${res.status})`);
      }
      const audioUrl = json.audioUrl;
      updateChapter(index, {
        audioUrl,
        audioFileName: file.name,
        uploadingAudio: false,
      });

      // Auto-detect real audio duration in browser
      const probe = new Audio();
      probe.preload = 'metadata';
      probe.src = audioUrl;
      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          const mins = Math.max(0.5, Number((probe.duration / 60).toFixed(1)));
          updateChapter(index, { durationMin: String(mins) });
        }
      };

      toast(`Audio uploaded: ${file.name}. Listen below to preview!`, 'success');
    } catch (err) {
      updateChapter(index, { uploadingAudio: false });
      toast(err instanceof Error ? err.message : 'Audio upload failed', 'error');
    }
  };

  const handlePublish = async (e: React.FormEvent, asDraft = false) => {
    e.preventDefault();
    setPublishBusy(true);
    try {
      await apiFetch('/publications', {
        method: 'POST',
        body: JSON.stringify({
          title,
          subtitle,
          description,
          category,
          format,
          isFree,
          priceUsd: Number(priceUsd),
          status: asDraft ? 'draft' : 'pending_review',
          humanAuthoredAttestation,
          chapters: chapters.map((ch, idx) => ({
            title: ch.title.trim() || `Chapter ${idx + 1}`,
            content: ch.content.trim() || description,
            durationSec: Math.max(15, Math.round((Number(ch.durationMin) || 15) * 60)),
            ...(ch.audioUrl ? { audioUrl: ch.audioUrl } : {}),
          })),
        }),
      });
      setTitle('');
      setSubtitle('');
      setDescription('');
      setHumanAuthoredAttestation(false);
      setChapters([{ title: 'Chapter 1: Opening', content: '', durationMin: '15' }]);
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast(asDraft ? 'Saved as draft' : 'Submitted for editorial review', 'success');
      navigate('/writer/books');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Publishing failed', 'error');
    } finally {
      setPublishBusy(false);
    }
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerPubId) {
      toast('Select a paid publication before creating an offer', 'error');
      return;
    }
    try {
      await apiFetch('/offers', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: offerPubId,
          title: offerTitle,
          discountType: offerType,
          discountValue: offerType === 'percent' ? offerValue : Math.round(offerValue * 100),
          durationDays: offerDays,
        }),
      });
      setOfferTitle('');
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Offer activated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create offer', 'error');
    }
  };

  const handleSetOfferStatus = async (offer: Offer, nextStatus: 'active' | 'paused' | 'ended') => {
    try {
      await apiFetch(`/offers/${offer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast(`Offer ${nextStatus}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update offer', 'error');
    }
  };

  const handlePayoutRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const channelLabel =
        payoutChannel === 'mpesa'
          ? 'M-Pesa'
          : payoutChannel === 'airtel_money'
          ? 'Airtel Money'
          : payoutChannel === 'buy_goods'
          ? 'Buy Goods (Till)'
          : 'Bank Transfer';
      const normalizedDest = payoutDest.trim()
        ? `${channelLabel} · ${payoutDest.trim()}`
        : `${channelLabel} · ${user?.billingContact?.payoutMask || ''}`.trim();
      const isLocalMobile =
        payoutChannel === 'mpesa' || payoutChannel === 'airtel_money' || payoutChannel === 'buy_goods';
      await apiFetch('/writer/payouts', {
        method: 'POST',
        body: JSON.stringify({
          amountUsd: Number(payoutAmt),
          destination: normalizedDest,
          channel: payoutChannel,
          currency: isLocalMobile ? 'KES' : 'USD',
        }),
      });
      setPayoutAmt('');
      await loadDashboard();
      toast(`${channelLabel} payout request submitted for review`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Payout request failed', 'error');
    }
  };

  const handleSwitchPlan = async (pkgCode: 'basic' | 'premium') => {
    try {
      const checkout = await apiFetch<{ authorizationUrl: string }>('/payments/paystack/initialize', {
        method: 'POST',
        body: JSON.stringify({ purpose: 'writer_subscription', packageCode: pkgCode, currency }),
      });
      if (!isSafeCheckoutUrl(checkout.authorizationUrl)) {
        throw new Error('Received an invalid payment checkout URL.');
      }
      window.location.assign(checkout.authorizationUrl);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not switch plan', 'error');
    }
  };

  const handleReplySubmit = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (!reply) return;
    setReplyingId(reviewId);
    try {
      await apiFetch(`/reviews/${reviewId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply }),
      });
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Reply published', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not publish reply', 'error');
    } finally {
      setReplyingId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/writer/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: authorName,
          headline: authorHeadline,
          bio: authorBio,
          location: authorLocation,
          website: authorWebsite,
        }),
      });
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Public author profile saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save author profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePortraitUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('Please choose a JPG, PNG, or WebP portrait image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Portrait photo must be under 5 MB.', 'error');
      return;
    }
    setUploadingPortrait(true);
    try {
      const dataUrl = await compressCoverImage(file, 400, 0.85);
      const res = await apiFetch<{ portraitUrl?: string; user?: typeof user }>('/writer/portrait', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      if (res.user) updateUser(res.user);
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Portrait photo updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to upload portrait photo', 'error');
    } finally {
      setUploadingPortrait(false);
    }
  };

  const handleRemovePortrait = async () => {
    setUploadingPortrait(true);
    try {
      const res = await apiFetch<{ user?: typeof user }>('/writer/profile', {
        method: 'PATCH',
        body: JSON.stringify({ portraitUrl: null }),
      });
      if (res.user) updateUser(res.user);
      await Promise.all([loadDashboard(), refreshBootstrap()]);
      toast('Portrait photo removed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to remove portrait photo', 'error');
    } finally {
      setUploadingPortrait(false);
    }
  };

  const navItems: ConsoleNavItem[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard, to: '/writer' },
    { key: 'streaks', label: 'Streaks & Badges', icon: Flame, to: '/writer/streaks' },
    {
      key: 'group-catalog',
      label: 'Studio & Catalog',
      icon: BookOpen,
      to: '/writer/books',
      children: [
        { key: 'books', label: 'My Publications', icon: BookOpen, to: '/writer/books' },
        { key: 'publish', label: 'Writer Studio', icon: Plus, to: '/writer/publish' },
        { key: 'offers', label: 'Offers', icon: Tag, to: '/writer/offers' },
      ],
    },
    {
      key: 'group-audience',
      label: 'Audience & Reviews',
      icon: Users,
      to: '/writer/audience',
      children: [
        { key: 'audience', label: 'Followers & Top Readers', icon: Users, to: '/writer/audience' },
        { key: 'analytics', label: 'Analytics', icon: BarChart3, to: '/writer/analytics' },
        { key: 'reviews', label: 'Reviews', icon: MessageSquare, to: '/writer/reviews' },
      ],
    },
    {
      key: 'group-earnings',
      label: 'Earnings',
      icon: Wallet,
      to: '/writer/earnings',
      children: [
        { key: 'earnings', label: 'Earnings & Payouts', icon: Wallet, to: '/writer/earnings' },
        { key: 'monetization', label: 'Monetization', icon: ShieldCheck, to: '/writer/monetization' },
        { key: 'subscription', label: 'Subscription', icon: CreditCard, to: '/writer/subscription' },
      ],
    },
    {
      key: 'group-settings',
      label: 'Settings',
      icon: Settings,
      to: '/writer/profile',
      children: [
        { key: 'profile', label: 'Author Profile', icon: UserCircle, to: '/writer/profile' },
        { key: 'account', label: 'Account & Billing', icon: CreditCard, to: '/writer/account' },
      ],
    },
  ];

  const favourites: ConsoleFavourite[] = topTitles.slice(0, 3).map((pub, idx) => ({
    label: pub.title,
    color: FAV_COLORS[idx % FAV_COLORS.length],
    to: `/writer/books`,
  }));

  const writerFirstName = (data?.author?.name || user?.name || 'Author').split(' ')[0];
  const writerPubTotal = Math.max(1, data?.metrics.totalPublications || 1);
  const writerPublishedPct = Math.round(((data?.metrics.publishedCount || 0) / writerPubTotal) * 100);
  const writerPillData = (purchaseTrend.slice(-5).length >= 2
    ? purchaseTrend.slice(-5).map((pt) => ({ label: pt.label, value: Math.max(1, pt.purchases) }))
    : [
        { label: 'Views', value: Math.max(1, data?.metrics.totalViews || 0) },
        { label: 'Unique', value: Math.max(1, data?.metrics.uniqueVisitors || 0) },
        { label: 'Saved', value: Math.max(1, data?.metrics.totalAcquisitions || 0) },
        { label: 'Paid', value: Math.max(1, data?.metrics.totalPurchases || 0) },
        { label: 'Audio', value: Math.max(1, data?.metrics.totalListeningHours || 0) },
      ]);
  const writerEbookCount = (data?.publications || []).filter((p) => p.format === 'ebook').length;
  const writerAudioCount = (data?.publications || []).filter((p) => p.format !== 'ebook').length;
  const writerDraftCount = Math.max(0, (data?.metrics.totalPublications || 0) - (data?.metrics.publishedCount || 0));
  const netSharePct = data && data.metrics.grossUsdCents > 0
    ? Math.round((data.metrics.netEarnedUsdCents / data.metrics.grossUsdCents) * 100)
    : 85;
  const feeSharePct = Math.max(0, 100 - netSharePct);

  const conversionRate =
    data && data.metrics.totalViews > 0
      ? ((data.metrics.totalPurchases / data.metrics.totalViews) * 100).toFixed(2)
      : '0.00';

  const pubChartData = (data?.publications || []).slice(0, 6).map((p) => ({
    title: p.title.length > 14 ? `${p.title.slice(0, 14)}…` : p.title,
    revenue: Number(((p.purchasesCount * p.priceUsdCents) / 100).toFixed(2)),
    listeningHrs: p.listeningHours,
  }));

  const paidPubOptions = (data?.publications || [])
    .filter((p) => !p.isFree)
    .map((p) => ({ value: p.id, label: `${p.title} (${formatMoney(p.priceUsdCents, 'USD')})` }));

  const writerMobileDock: ConsoleNavItem[] = [
    { key: 'overview', label: 'Home', icon: LayoutDashboard, to: '/writer' },
    { key: 'books', label: 'Books', icon: BookOpen, to: '/writer/books' },
    { key: 'publish', label: 'Publish', icon: Plus, to: '/writer/publish' },
    { key: 'earnings', label: 'Earnings', icon: Wallet, to: '/writer/earnings' },
  ];
  const isDark = theme === 'dark';

  return (
    <ConsoleShell
      portalLabel="Writer Studio"
      activeSection={section}
      navItems={navItems}
      favourites={favourites}
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      searchPlaceholder="Search your publications..."
      onRefresh={() => loadDashboard(false)}
      isRefreshing={isRefreshing}
      lastUpdated={lastUpdated}
      mobileDockItems={writerMobileDock}
      topRightMeta={
        data
          ? `Available: ${formatMoney(data.metrics.availableUsdCents, 'USD')} · ${data.subscription?.packageName || 'Trial'}`
          : 'Loading...'
      }
    >
      {loading && !data ? (
        <div className="py-16 text-center text-[14px] text-[#6C707A]">Loading writer studio...</div>
      ) : data ? (
        <>
          {section === 'overview' && (() => {
            const spotlightPub = topTitles[0] || data.publications[0] || null;
            const shelfPubs = (topTitles.length > 0 ? topTitles : data.publications).slice(0, 4);
            const activePurchaseDays = new Set(
              (data.purchases || []).map((tx) => tx.createdAt.slice(0, 10))
            );
            const todayIso = new Date().toISOString().slice(0, 10);
            const weekStart = new Date();
            weekStart.setHours(0, 0, 0, 0);
            weekStart.setDate(weekStart.getDate() - weekStart.getDay() + scheduleWeekOffset * 7);
            const weekDays = Array.from({ length: 7 }, (_, i) => {
              const d = new Date(weekStart);
              d.setDate(weekStart.getDate() + i);
              const iso = d.toISOString().slice(0, 10);
              return {
                iso,
                label: d.toLocaleDateString('en-US', { weekday: 'short' }),
                dayNum: d.getDate(),
                isToday: iso === todayIso,
                isSun: i === 0,
                hasActivity: activePurchaseDays.has(iso),
              };
            });

            const formatRelative = (iso?: string) => {
              if (!iso) return '';
              const diffMs = Date.now() - new Date(iso).getTime();
              const mins = Math.max(1, Math.floor(diffMs / 60000));
              if (mins < 60) return `${mins}m ago`;
              const hrs = Math.floor(mins / 60);
              if (hrs < 24) return `${hrs}h ago`;
              const days = Math.floor(hrs / 24);
              if (days < 30) return `${days}d ago`;
              return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
            };

            const activityFeed = (() => {
              const items: {
                id: string;
                name: string;
                initials: string;
                quote: string;
                tag: string;
                time: string;
                tone: 'green' | 'sky';
              }[] = [];

              for (const rev of (data.reviews || []).slice(0, 2)) {
                items.push({
                  id: `rev-${rev.id}`,
                  name: rev.userName,
                  initials: rev.userInitials || rev.userName.slice(0, 2).toUpperCase(),
                  quote: rev.body || rev.title || `Left a ${rev.rating}-star review.`,
                  tag: `${rev.targetTitle} · ${rev.rating}★`,
                  time: formatRelative(rev.createdAt),
                  tone: 'green',
                });
              }

              if (items.length < 2) {
                for (const tx of (data.purchases || []).slice(0, 3 - items.length)) {
                  items.push({
                    id: `tx-${tx.id}`,
                    name: tx.userName,
                    initials: tx.userName.slice(0, 2).toUpperCase(),
                    quote: `Picked up a copy for ${formatMoney(tx.netPaidCents, tx.currency)}.`,
                    tag: tx.publicationTitle,
                    time: formatRelative(tx.createdAt),
                    tone: 'sky',
                  });
                }
              }

              if (items.length < 2) {
                for (const fol of (data.followers || []).slice(0, 2 - items.length)) {
                  items.push({
                    id: `fol-${fol.userId}`,
                    name: fol.name,
                    initials: fol.initials || fol.name.slice(0, 2).toUpperCase(),
                    quote: `Started following your studio (${fol.booksOwned} owned).`,
                    tag: 'New follower',
                    time: formatRelative(fol.followedAt),
                    tone: 'sky',
                  });
                }
              }

              return items;
            })();

            return (
              <div className="space-y-6">
                {/* Editorial Two-Column Split matching reference layout with console palette */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8 items-start">
                  {/* Left Editorial Column */}
                  <div className="xl:col-span-7 min-w-0 space-y-8">
                    {/* Greeting Hero */}
                    <div className="pt-1 space-y-4">
                      <h2 className="font-serif-read text-[36px] sm:text-[46px] font-normal tracking-[-0.025em] leading-[1.06] text-[#111317] dark:text-white">
                        Happy writing,
                        <br />
                        {writerFirstName}
                      </h2>
                      <p className="text-[13.5px] leading-relaxed text-[#525660] dark:text-[#A4AAB7] max-w-[420px]">
                        {data.metrics.publishedCount > 0
                          ? `You have ${data.metrics.publishedCount} live ${data.metrics.publishedCount === 1 ? 'release' : 'releases'} reaching ${data.metrics.totalViews.toLocaleString()} readers with ${formatMoney(data.metrics.netEarnedUsdCents, 'USD')} earned.`
                          : 'Draft, style, and publish your ebooks and audiobooks directly from Studio to reach readers worldwide.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => navigate('/writer/publish')}
                          className="h-10 px-5 rounded-full bg-[#141416] text-white dark:bg-[#C7DFF6] dark:text-[#111317] text-[13px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer"
                        >
                          <span>Start writing</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setWrappedOpen(true)}
                          className="h-10 px-4 rounded-full border border-[#E4E6EC] dark:border-white/14 text-[12.5px] font-medium text-[#2F333D] dark:text-[#E5E7EB] hover:bg-[#F3F5F8] dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>My Wrapped</span>
                        </button>
                      </div>
                    </div>

                    {/* Compact Pastel KPI Strip (exact colors from other consoles) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <button
                        type="button"
                        onClick={() => navigate('/writer/books')}
                        className="console-pastel-lavender rounded-[18px] px-4 py-3.5 text-left flex items-center justify-between gap-2 hover:-translate-y-0.5 transition-transform cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[#525660] dark:text-[#B4B8C4]">Published</div>
                          <div className="text-[19px] font-bold font-mono-num text-[#111317] dark:text-white leading-tight mt-0.5">
                            {data.metrics.publishedCount}
                          </div>
                          <div className="text-[11px] font-semibold text-[#8C74B8] dark:text-[#C5B3EE] mt-0.5">
                            {writerPublishedPct}% live
                          </div>
                        </div>
                        <span className="h-9 w-9 rounded-xl bg-white dark:bg-black/35 flex items-center justify-center shrink-0 text-[#1E192B] dark:text-[#E9E3F5] shadow-sm">
                          <BookOpen className="h-4 w-4" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate('/writer/analytics')}
                        className="console-pastel-mint rounded-[18px] px-4 py-3.5 text-left flex items-center justify-between gap-2 hover:-translate-y-0.5 transition-transform cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[#525660] dark:text-[#B4B8C4]">Reader views</div>
                          <div className="text-[19px] font-bold font-mono-num text-[#111317] dark:text-white leading-tight mt-0.5">
                            {data.metrics.totalViews.toLocaleString()}
                          </div>
                          <div className="text-[11px] font-semibold text-[#3F9359] dark:text-[#7BD898] mt-0.5">
                            {data.metrics.avgRating.toFixed(1)} ★ rating
                          </div>
                        </div>
                        <span className="h-9 w-9 rounded-xl bg-white dark:bg-black/35 flex items-center justify-center shrink-0 text-[#122619] dark:text-[#D7F3E0] shadow-sm">
                          <Users className="h-4 w-4" />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate('/writer/earnings')}
                        className="console-pastel-cream rounded-[18px] px-4 py-3.5 text-left flex items-center justify-between gap-2 hover:-translate-y-0.5 transition-transform cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-medium text-[#525660] dark:text-[#B4B8C4]">Available</div>
                          <div className="text-[19px] font-bold font-mono-num text-[#111317] dark:text-white leading-tight mt-0.5 truncate">
                            {formatMoney(data.metrics.availableUsdCents, 'USD')}
                          </div>
                          <div className="text-[11px] font-semibold text-[#C1982B] dark:text-[#F0CC6B] mt-0.5">
                            {netSharePct}% net
                          </div>
                        </div>
                        <span className="h-9 w-9 rounded-xl bg-white dark:bg-black/35 flex items-center justify-center shrink-0 text-[#2B230C] dark:text-[#FAF1D2] shadow-sm">
                          <Wallet className="h-4 w-4" />
                        </span>
                      </button>
                    </div>

                    {/* Popular Now / Upright Book Cover Shelf */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif-read text-[20px] font-normal tracking-[-0.015em] text-[#111317] dark:text-white">
                          Your Publications
                        </h3>
                        <button
                          type="button"
                          onClick={() => navigate('/writer/books')}
                          className="text-[12px] font-semibold text-[#6E7482] hover:text-[#111317] dark:text-[#9CA3AF] dark:hover:text-white cursor-pointer tracking-widest"
                          aria-label="Manage all publications"
                          title="Manage all publications"
                        >
                          ••
                        </button>
                      </div>

                      {shelfPubs.length === 0 ? (
                        <div className="rounded-[20px] border border-dashed border-[#D8DCE5] dark:border-white/15 p-8 text-center space-y-3">
                          <p className="text-[13.5px] text-[#6E7482] dark:text-[#9CA3AF]">
                            No publications yet. Upload a cover and start writing your first release.
                          </p>
                          <button
                            type="button"
                            onClick={() => navigate('/writer/publish')}
                            className="h-9 px-4 rounded-full bg-[#141416] text-white dark:bg-[#C7DFF6] dark:text-[#111317] text-[12px] font-semibold cursor-pointer"
                          >
                            Create first title
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
                          {shelfPubs.map((pub) => (
                            <button
                              key={pub.id}
                              type="button"
                              onClick={() => navigate('/writer/books')}
                              className="group text-left flex flex-col gap-2.5 cursor-pointer"
                            >
                              <div className="rounded-[6px] overflow-hidden shadow-[0_14px_24px_-10px_rgba(17,19,23,0.28)] dark:shadow-[0_14px_24px_-10px_rgba(0,0,0,0.75)] ring-1 ring-black/5 dark:ring-white/10 transition-transform duration-300 group-hover:-translate-y-1">
                                <BookCover pub={pub} aspect="portrait" />
                              </div>
                              <div className="min-w-0 px-0.5">
                                <div className="text-[13px] font-semibold text-[#111317] dark:text-white leading-snug line-clamp-2">
                                  {pub.title}
                                </div>
                                <div className="text-[11.5px] italic text-[#7B808C] dark:text-[#949AA8] mt-0.5 truncate">
                                  {pub.format === 'audiobook' ? 'Audiobook' : pub.format === 'bundle' ? 'Bundle' : 'Ebook'}
                                  {' · '}
                                  {pub.isFree ? 'Free' : `${pub.purchasesCount} sales`}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* New Series Collection / Latest Release Row */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif-read text-[20px] font-normal tracking-[-0.015em] text-[#111317] dark:text-white">
                          Studio Collection
                        </h3>
                        <button
                          type="button"
                          onClick={() => navigate('/writer/analytics')}
                          className="text-[12px] font-semibold text-[#6E7482] hover:text-[#111317] dark:text-[#9CA3AF] dark:hover:text-white cursor-pointer tracking-widest"
                          aria-label="Open analytics"
                          title="Open analytics"
                        >
                          ••
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigate('/writer/books')}
                        className="w-full rounded-[18px] bg-[#F7F9FC] dark:bg-white/[0.04] border border-[#EAEDF2] dark:border-white/[0.08] p-3.5 sm:p-4 flex items-center justify-between gap-4 hover:bg-[#EFF4FA] dark:hover:bg-white/[0.06] transition text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="flex items-center -space-x-3 shrink-0">
                            {(shelfPubs.length > 0 ? shelfPubs.slice(0, 2) : []).map((p, idx) => (
                              <div
                                key={p.id}
                                className={`w-10 rounded-[4px] overflow-hidden shadow-md ring-1 ring-white dark:ring-[#15161B] ${
                                  idx === 0 ? 'relative z-10 -rotate-3' : 'rotate-3 opacity-90'
                                }`}
                              >
                                <BookCover pub={p} aspect="portrait" />
                              </div>
                            ))}
                            {shelfPubs.length === 0 && (
                              <span className="h-12 w-10 rounded-md bg-[#E8F3FC] dark:bg-[#0F1C28] text-[#285D8E] dark:text-[#9ECBFA] flex items-center justify-center">
                                <BookOpen className="h-5 w-5" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[14px] font-semibold text-[#111317] dark:text-white truncate">
                              {data.author?.name || writerFirstName}&apos;s Complete Catalog
                            </div>
                            <div className="text-[12px] italic text-[#7B808C] dark:text-[#949AA8] truncate mt-0.5">
                              {writerEbookCount} ebooks · {writerAudioCount} audio · {data.metrics.totalListeningHours}h listened
                            </div>
                          </div>
                        </div>
                        <span className="text-[12.5px] font-bold font-mono-num text-[#111317] dark:text-white whitespace-nowrap shrink-0">
                          {data.metrics.totalPublications} {data.metrics.totalPublications === 1 ? 'vol' : 'vols'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Right Spotlight Column (subtle cool surface matching the split panel in reference) */}
                  <aside className="xl:col-span-5 min-w-0 rounded-[24px] bg-[#F7F9FC] dark:bg-white/[0.03] border border-[#EAEDF2] dark:border-white/[0.08] p-5 sm:p-6 space-y-7">
                    {/* Open-Book Featured Spotlight on Ice Sky Card */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(spotlightPub ? '/writer/books' : '/writer/publish')}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          navigate(spotlightPub ? '/writer/books' : '/writer/publish');
                        }
                      }}
                      className="console-sky-card rounded-[20px] p-4 sm:p-5 cursor-pointer transition-transform hover:-translate-y-0.5"
                    >
                      {spotlightPub ? (
                        <div className="grid grid-cols-12 gap-4 items-center">
                          {/* Open-book paired spread visual */}
                          <div className="col-span-6 flex items-stretch justify-center">
                            <div className="relative flex w-full max-w-[180px] shadow-[0_18px_28px_-14px_rgba(17,19,23,0.35)] rounded-[4px] overflow-hidden ring-1 ring-black/10">
                              <div className="w-1/2 bg-white dark:bg-[#1E2027] p-2.5 flex flex-col justify-between border-r border-[#E2E6ED] dark:border-white/10">
                                <div className="space-y-1.5">
                                  <div className="text-[7px] uppercase tracking-[0.14em] text-[#7B808C] font-semibold">
                                    Ch. 1
                                  </div>
                                  <div className="h-1 w-full rounded bg-[#E4E8EE] dark:bg-white/15" />
                                  <div className="h-1 w-5/6 rounded bg-[#E4E8EE] dark:bg-white/15" />
                                  <div className="h-1 w-full rounded bg-[#E4E8EE] dark:bg-white/15" />
                                  <div className="h-1 w-4/5 rounded bg-[#E4E8EE] dark:bg-white/15" />
                                  <div className="h-1 w-full rounded bg-[#E4E8EE] dark:bg-white/15" />
                                  <div className="h-1 w-3/4 rounded bg-[#E4E8EE] dark:bg-white/15" />
                                </div>
                                <div className="text-[6.5px] font-mono-num text-[#9AA2AF] text-center">
                                  {spotlightPub.pages ? `1 / ${spotlightPub.pages}` : 'Aqili'}
                                </div>
                              </div>
                              <div className="w-1/2 relative">
                                <BookCover pub={spotlightPub} aspect="portrait" className="h-full" />
                                <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent" />
                              </div>
                            </div>
                          </div>

                          {/* Featured Book Details */}
                          <div className="col-span-6 space-y-2 min-w-0">
                            <h3 className="font-serif-read text-[20px] sm:text-[22px] leading-[1.15] text-[#111317] dark:text-white line-clamp-2">
                              {spotlightPub.title}
                            </h3>
                            <div className="text-[12.5px] font-mono-num text-[#4F6175] dark:text-[#98B4CE]">
                              <span className="font-bold text-[#285D8E] dark:text-[#9ECBFA]">
                                {spotlightPub.purchasesCount}
                              </span>{' '}
                              / {spotlightPub.viewsCount.toLocaleString()} views
                            </div>
                            <p className="text-[11.5px] leading-relaxed text-[#4F6175] dark:text-[#B4C6D8] line-clamp-3">
                              {spotlightPub.description || spotlightPub.subtitle || 'Active release inside your Aqili catalog.'}
                            </p>
                            <div className="text-[11px] italic text-[#52657A] dark:text-[#98B4CE] text-right pt-0.5 truncate">
                              – {spotlightPub.authorName}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="py-4 space-y-2 text-center">
                          <h3 className="font-serif-read text-[22px] text-[#111317] dark:text-white">
                            Your Next Release
                          </h3>
                          <p className="text-[12.5px] text-[#4F6175] dark:text-[#98B4CE]">
                            Open Studio to design a cover and publish your first book or audiobook.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Schedule Writing — Interactive Sun–Sat Week Strip */}
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif-read text-[19px] font-normal text-[#111317] dark:text-white">
                          Schedule Writing
                        </h3>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setScheduleWeekOffset((w) => w - 1)}
                            aria-label="Previous week"
                            className="h-7 w-7 rounded-full flex items-center justify-center text-[#525660] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setScheduleWeekOffset((w) => w + 1)}
                            aria-label="Next week"
                            className="h-7 w-7 rounded-full flex items-center justify-center text-[#525660] hover:bg-black/5 dark:text-[#9CA3AF] dark:hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {weekDays.map((day) => (
                          <button
                            key={day.iso}
                            type="button"
                            onClick={() => navigate('/writer/streaks')}
                            className={`py-2.5 px-1 rounded-full flex flex-col items-center gap-1.5 transition cursor-pointer ${
                              day.isToday
                                ? 'bg-[#E8F3FC] text-[#111317] dark:bg-[#C7DFF6] dark:text-[#111317] shadow-sm'
                                : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#111317] dark:text-white'
                            }`}
                          >
                            <span
                              className={`text-[10.5px] font-medium ${
                                day.isToday
                                  ? 'text-[#285D8E]'
                                  : day.isSun
                                    ? 'text-[#C64545] dark:text-[#F87171]'
                                    : 'text-[#7B808C] dark:text-[#949AA8]'
                              }`}
                            >
                              {day.label}
                            </span>
                            <span className="text-[12.5px] font-bold font-mono-num leading-none">
                              {day.dayNum}
                            </span>
                            <span
                              className={`h-1 w-1 rounded-full ${
                                day.hasActivity ? 'bg-[#3F9359] dark:bg-[#246C3F]' : 'bg-transparent'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Reader Activity Timeline ("Reader Friends" style) */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif-read text-[19px] font-normal text-[#111317] dark:text-white">
                          Reader Activity
                        </h3>
                        <button
                          type="button"
                          onClick={() => navigate('/writer/reviews')}
                          className="text-[12px] font-semibold text-[#6E7482] hover:text-[#111317] dark:text-[#9CA3AF] dark:hover:text-white cursor-pointer tracking-widest"
                          aria-label="Open reviews"
                          title="Open reviews"
                        >
                          ••
                        </button>
                      </div>

                      {activityFeed.length === 0 ? (
                        <div className="rounded-[16px] bg-white dark:bg-[#15161B] border border-[#EAEDF2] dark:border-white/[0.08] p-4 text-[12.5px] text-[#7B808C] dark:text-[#949AA8]">
                          Reader reviews, purchases, and new followers will appear here in real time.
                        </div>
                      ) : (
                        <div className="relative pl-0.5 space-y-5">
                          <div className="pointer-events-none absolute left-[19px] top-8 bottom-4 border-l border-dashed border-[#D3D9E3] dark:border-white/14" />
                          {activityFeed.map((item) => (
                            <div key={item.id} className="relative flex items-start gap-3.5">
                              <span className="h-9 w-9 rounded-full bg-[#141416] text-white dark:bg-[#E9E3F5] dark:text-[#141416] text-[11px] font-bold flex items-center justify-center shrink-0 ring-4 ring-[#F7F9FC] dark:ring-[#15161B] z-10">
                                {item.initials}
                              </span>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-[13.5px] font-semibold text-[#111317] dark:text-white truncate">
                                  {item.name}
                                </div>
                                <p className="text-[12px] italic leading-relaxed text-[#5D6370] dark:text-[#A6ACB8] line-clamp-2">
                                  {item.quote}
                                </p>
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                  <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-semibold truncate ${
                                      item.tone === 'green'
                                        ? 'text-[#3F9359] dark:text-[#7BD898]'
                                        : 'text-[#285D8E] dark:text-[#9ECBFA]'
                                    }`}
                                  >
                                    <Check className="h-3 w-3 shrink-0" />
                                    <span className="truncate">{item.tag}</span>
                                  </span>
                                  <span className="text-[10.5px] font-mono-num text-[#8B909C] whitespace-nowrap shrink-0">
                                    {item.time}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </aside>
                </div>

                {/* Compact Streak Progress Bar & Collapsible 7-Day Sales Chart */}
                <StreakMiniWidget track="writer" onOpenFull={() => navigate('/writer/streaks')} />

                <ConsoleCollapsibleSection
                  title="7-Day Completed Purchases"
                  subtitle="Transactions recorded for your publications"
                  defaultOpen={false}
                >
                <ChartContainer config={PURCHASE_CHART_CONFIG} className="h-[220px] w-full">
                  <AreaChart data={purchaseTrend} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="writerPurchasesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7D94C4" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#7D94C4" stopOpacity={0.04} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area type="monotone" dataKey="purchases" stroke="#7D94C4" strokeWidth={2.2} fill="url(#writerPurchasesGrad)" />
                  </AreaChart>
                </ChartContainer>
              </ConsoleCollapsibleSection>
              </div>
            );
          })()}

          {section === 'analytics' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[26px] font-bold tracking-tight">Readership & Listening Analytics</h1>
                <span className="text-[12px] text-[#6C707A] font-mono-num">{data.metrics.ratingCount} verified ratings</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <FolderCard tint="peach" title="Conversion Rate" value={`${conversionRate}%`} meta={`${data.metrics.totalPurchases}/${data.metrics.totalViews}`} />
                <FolderCard tint="sky" title="Unique Visitors" value={data.metrics.uniqueVisitors.toLocaleString()} meta="Readers reached" />
                <FolderCard tint="mint" title="Listening Hours" value={`${data.metrics.totalListeningHours}h`} meta="Audio playtime" />
                <FolderCard tint="amber" title="Average Rating" value={`${data.metrics.avgRating.toFixed(1)} ★`} meta={`${data.metrics.ratingCount} reviews`} />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="rounded-2xl card-tint-neutral p-6">
                  <h2 className="text-[16px] font-bold mb-4">7-Day Completed Purchases</h2>
                  <ChartContainer
                    config={{
                      purchases: {
                        label: 'Completed purchases',
                        color: isDark ? '#FFFFFF' : '#6C86C2',
                      },
                    }}
                    className="h-[240px] w-full"
                  >
                    <AreaChart data={purchaseTrend} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="analyticsPurchasesGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={isDark ? '#FFFFFF' : '#6C86C2'} stopOpacity={0.32} />
                          <stop offset="95%" stopColor={isDark ? '#FFFFFF' : '#6C86C2'} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} allowDecimals={false} />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Area
                        type="monotone"
                        dataKey="purchases"
                        stroke={isDark ? '#FFFFFF' : '#6C86C2'}
                        strokeWidth={2.2}
                        fill="url(#analyticsPurchasesGrad)"
                      />
                    </AreaChart>
                  </ChartContainer>
                </div>

                <div className="rounded-2xl card-tint-neutral p-6">
                  <h2 className="text-[16px] font-bold mb-4">Revenue & Audio Hours by Title</h2>
                  <ChartContainer
                    config={{
                      revenue: { label: 'Revenue (USD)', color: isDark ? '#FFFFFF' : '#222224' },
                      listeningHrs: { label: 'Listening Hrs', color: isDark ? '#8C8C8C' : '#7D94C4' },
                    }}
                    className="h-[240px] w-full"
                  >
                    <BarChart data={pubChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="title" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} />
                      <ChartTooltip
                        content={
                          <ChartTooltipContent
                            valueFormatter={(v, name) =>
                              name.toLowerCase().includes('revenue') ? `$${v.toFixed(2)}` : `${v}h`
                            }
                          />
                        }
                      />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar dataKey="revenue" fill={isDark ? '#FFFFFF' : '#222224'} radius={[8, 8, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="listeningHrs" fill={isDark ? '#7A7A7A' : '#7D94C4'} radius={[8, 8, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ChartContainer>
                </div>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E1DC] dark:border-white/12 font-bold text-[14px]">Per-Publication Performance</div>
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                  {data.publications.map((p) => {
                    const conv = p.viewsCount > 0 ? ((p.purchasesCount / p.viewsCount) * 100).toFixed(1) : '0.0';
                    return (
                      <div key={`m-perf-${p.id}`} className="p-4 flex items-center justify-between gap-3 text-[12.5px]">
                        <div className="min-w-0">
                          <div className="font-bold text-[#18181A] dark:text-white truncate">{p.title}</div>
                          <div className="text-[11.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                            {p.viewsCount.toLocaleString()} views · {p.purchasesCount} sales · {conv}%
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(p.purchasesCount * p.priceUsdCents, 'USD')}</div>
                          <div className="text-[11px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">{p.ratingAvg.toFixed(1)} ★</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4 text-right">Views</th>
                        <th className="py-3 px-4 text-right">Sales</th>
                        <th className="py-3 px-4 text-right">Conv.</th>
                        <th className="py-3 px-4 text-right">Est. Revenue</th>
                        <th className="py-3 px-4 text-right">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                      {data.publications.map((p) => {
                        const conv = p.viewsCount > 0 ? ((p.purchasesCount / p.viewsCount) * 100).toFixed(1) : '0.0';
                        return (
                          <tr key={p.id}>
                            <td className="py-3.5 px-4 font-semibold">{p.title}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{p.viewsCount.toLocaleString()}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{p.purchasesCount}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{conv}%</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{formatMoney(p.purchasesCount * p.priceUsdCents, 'USD')}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{p.ratingAvg.toFixed(1)} ★</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'books' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[26px] font-bold tracking-tight">My Publications ({filteredBooks.length})</h1>
                <div className="flex flex-wrap items-center gap-2">
                  <AqiliSelect
                    value={bookStatus}
                    onChange={setBookStatus}
                    className="w-44"
                    options={[
                      { value: 'all', label: 'Status: All' },
                      { value: 'published', label: 'Published' },
                      { value: 'pending_review', label: 'Pending review' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'unpublished', label: 'Unpublished' },
                      { value: 'rejected', label: 'Rejected' },
                    ]}
                  />
                  <button type="button" onClick={() => navigate('/writer/publish')} className="h-10 px-4 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer">
                    + New Edition
                  </button>
                </div>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Title</th>
                      <th className="py-3 px-4">Format</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Review & Payment</th>
                      <th className="py-3 px-4 text-right">Price (USD)</th>
                      <th className="py-3 px-4 text-right">Views</th>
                      <th className="py-3 px-4 text-right">Sales</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D] tabular-nums">
                    {filteredBooks.length === 0 ? (
                      <tr><td colSpan={8} className="py-8 text-center text-[#6C707A]">No publications match this filter.</td></tr>
                    ) : (
                      filteredBooks.map((p) => {
                        const isEditing = editingPubId === p.id;
                        return (
                          <React.Fragment key={p.id}>
                            <tr>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold">{p.title}</div>
                                {p.moderationNote && (
                                  <div className="text-[11px] text-[#5B5A55] dark:text-[#D4D4D4] mt-0.5 line-clamp-1">
                                    Note: {p.moderationNote}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 capitalize text-[#6C707A]">{p.format}</td>
                              <td className="py-3.5 px-4 capitalize text-[12px]">{p.status.replace('_', ' ')}</td>
                              <td className="py-3.5 px-4 text-[11.5px]">
                                {p.isFree ? (
                                  <span className="inline-flex items-center gap-1 text-[#6C707A]">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#18181A] dark:text-white" /> Free edition
                                  </span>
                                ) : p.paymentConfirmed ? (
                                  <span className="inline-flex items-center gap-1 text-[#18181A] dark:text-white font-medium">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                                    {p.paymentReference ? ` · ${p.paymentReference}` : ''}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[#5B5A55] dark:text-[#D4D4D4] font-medium">
                                    {p.status === 'pending_review' ? <Clock className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                                    Awaiting payment confirmation
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-num">{p.isFree ? 'Free' : formatMoney(p.priceUsdCents, 'USD')}</td>
                              <td className="py-3.5 px-4 text-right font-mono-num">{p.viewsCount.toLocaleString()}</td>
                              <td className="py-3.5 px-4 text-right font-mono-num">{p.purchasesCount}</td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => (isEditing ? setEditingPubId(null) : startEditPub(p))}
                                    className="h-7 px-2.5 rounded-lg card-tint-sky text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    {isEditing ? <X className="h-3 w-3" /> : <Pencil className="h-3 w-3" />}
                                    {isEditing ? 'Close' : 'Edit'}
                                  </button>
                                  {p.status === 'published' ? (
                                    <button type="button" onClick={() => void handleStatusChange(p, 'unpublished')} className="h-7 px-2.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer">
                                      Unpublish
                                    </button>
                                  ) : (
                                    <button type="button" onClick={() => void handleStatusChange(p, 'pending_review')} className="h-7 px-2.5 rounded-lg bg-[#222224] text-white dark:bg-white dark:text-black text-[11px] font-semibold cursor-pointer">
                                      Submit
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                            {isEditing && (
                              <tr className="bg-[#F6F7FA] dark:bg-[#131317]">
                                <td colSpan={8} className="p-4 space-y-3">
                                  <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
                                    <div className="md:col-span-2">
                                      <label className="block text-[11px] font-semibold mb-1">Title</label>
                                      <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className={inputCls} />
                                    </div>
                                    <div>
                                      <label className="block text-[11px] font-semibold mb-1">Subtitle</label>
                                      <input type="text" value={editSubtitle} onChange={(e) => setEditSubtitle(e.target.value)} className={inputCls} />
                                    </div>
                                    <div className="flex items-end gap-2">
                                      <label className="flex items-center gap-1.5 h-10 text-[12px] whitespace-nowrap cursor-pointer">
                                        <input type="checkbox" checked={editIsFree} onChange={(e) => setEditIsFree(e.target.checked)} className="accent-[#222224] dark:accent-white" />
                                        Free
                                      </label>
                                      {!editIsFree && (
                                        <div className="flex-1 min-w-[80px]">
                                          <label className="block text-[11px] font-semibold mb-1">USD</label>
                                          <input type="number" step="0.01" min="0.50" value={editPriceUsd} onChange={(e) => setEditPriceUsd(e.target.value)} className={`${inputCls} font-mono-num`} />
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      disabled={editSaving}
                                      onClick={() => void handleSaveEditPub(p.id)}
                                      className="h-10 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {editSaving ? 'Saving...' : 'Save'}
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                                    <div>
                                      <label className="block text-[11px] font-semibold mb-1">Category</label>
                                      <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className={inputCls}>
                                        {BOOK_CATEGORIES.map((cat) => (
                                          <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                      </select>
                                    </div>
                                    <div className="md:col-span-2">
                                      <label className="block text-[11px] font-semibold mb-1">Synopsis</label>
                                      <input type="text" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className={inputCls} />
                                    </div>
                                  </div>
                                  <label className="inline-flex items-center gap-2 text-[12px] text-[#555661] dark:text-[#C5C2BC] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={editHumanAttested}
                                      onChange={(e) => setEditHumanAttested(e.target.checked)}
                                      className="accent-[#222224] dark:accent-white"
                                    />
                                    I attest this work is 100% human-authored (required before editorial submission).
                                  </label>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'publish' && (
            <form onSubmit={(e) => void handlePublish(e, false)} className="max-w-3xl rounded-2xl card-tint-peach p-6 md:p-8 space-y-6">
              <div>
                <h1 className="text-[24px] font-bold">Publish Ebook or Audiobook</h1>
                <p className="text-[13px] text-[#6C707A] dark:text-[#A19D97] mt-1">
                  Add chapters below. Chapter 1 is automatically available as a free preview sample.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Title</label>
                  <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Category</label>
                  <AqiliSelect
                    value={category}
                    onChange={setCategory}
                    options={BOOK_CATEGORIES.map((name) => ({ value: name, label: name }))}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Subtitle</label>
                <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Description</label>
                <textarea rows={3} required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full p-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Format</label>
                  <AqiliSelect
                    value={format}
                    onChange={(v) => setFormat(v as PublicationFormat)}
                    options={[
                      { value: 'ebook', label: 'Ebook (EPUB/PDF)' },
                      { value: 'audiobook', label: 'Audiobook (MP3/M4A)' },
                      { value: 'bundle', label: 'Ebook + Audio Bundle' },
                    ]}
                  />
                </div>
                <label className="flex items-center gap-2 h-10 text-[13px] cursor-pointer">
                  <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="accent-[#222224] dark:accent-white" />
                  <span>Publish as Free</span>
                </label>
                {!isFree && (
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Price (USD)</label>
                    <input type="number" step="0.01" min="0.50" value={priceUsd} onChange={(e) => setPriceUsd(e.target.value)} className={`${inputCls} font-mono-num`} />
                  </div>
                )}
              </div>

              <div className="pt-5 border-t border-black/10 dark:border-white/10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-bold">Chapters ({chapters.length})</h2>
                    <p className="text-[12px] text-[#6C707A] dark:text-[#A19D97]">
                      Write directly below or upload manuscript files (.txt, .md, .html, .pdf, .epub) from your device.
                    </p>
                  </div>
                  <button type="button" onClick={addChapter} className="h-8 px-3 rounded-lg bg-white/85 dark:bg-black/30 border border-black/15 dark:border-white/15 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                    <Plus className="h-3.5 w-3.5" /> Add Chapter
                  </button>
                </div>

                {format !== 'ebook' && (
                  <div className="rounded-xl p-3.5 bg-white/75 dark:bg-[#131317]/90 border border-black/10 dark:border-white/10 flex items-start gap-2.5 text-[12.5px]">
                    <MicOff className="h-4 w-4 text-[#5B5A55] dark:text-[#D4D4D4] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Live audio recording is coming soon.</span>{' '}
                      <span className="text-[#5A5E68] dark:text-[#B4B2BE]">
                        For now, upload your recorded audio files from your device (MP3, M4A, WAV, OGG, AAC, or WebM · max 25 MB per chapter) and play them below to verify before submitting.
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {chapters.map((ch, idx) => (
                    <div key={idx} className="rounded-xl p-4 bg-white/75 dark:bg-[#131317]/85 border border-black/10 dark:border-white/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6C707A]">
                          Chapter {idx + 1} {idx === 0 ? '· Free Preview' : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#1C1C23] border border-black/15 dark:border-white/15 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[#222224] dark:hover:border-white/45">
                            <FileText className="h-3 w-3" />
                            <span>{ch.uploadingDoc ? 'Uploading...' : 'Upload Manuscript'}</span>
                            <input
                              type="file"
                              accept=".txt,.md,.html,.pdf,.epub,text/plain,text/markdown,text/html,application/pdf,application/epub+zip"
                              className="hidden"
                              disabled={ch.uploadingDoc}
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                void handleChapterManuscriptUpload(idx, file);
                                e.currentTarget.value = '';
                              }}
                            />
                          </label>
                          {chapters.length > 1 && (
                            <button type="button" onClick={() => removeChapter(idx)} className="text-[11px] text-[#5B5A55] dark:text-[#D4D4D4] inline-flex items-center gap-1 cursor-pointer">
                              <Trash2 className="h-3 w-3" /> Remove
                            </button>
                          )}
                        </div>
                      </div>

                      {ch.manuscriptName && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E9F7F1] dark:bg-[#173028] text-[#1A6B52] dark:text-[#7EE8C7] text-[11.5px] font-medium">
                          <FileText className="h-3 w-3" />
                          <span>Attached: {ch.manuscriptName}</span>
                          <button
                            type="button"
                            onClick={() => updateChapter(idx, { manuscriptName: undefined })}
                            className="ml-1 hover:opacity-70 cursor-pointer"
                            aria-label="Clear manuscript badge"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input type="text" value={ch.title} onChange={(e) => updateChapter(idx, { title: e.target.value })} placeholder={`Chapter ${idx + 1} title`} className="sm:col-span-3 h-9 px-3 rounded-lg bg-white dark:bg-[#19191E] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
                        {format !== 'ebook' && (
                          <div className="relative">
                            <input type="number" step="0.1" min="0.5" max="300" value={ch.durationMin} onChange={(e) => updateChapter(idx, { durationMin: e.target.value })} className="w-full h-9 px-3 pr-10 rounded-lg font-mono-num bg-white dark:bg-[#19191E] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#6C707A]">min</span>
                          </div>
                        )}
                      </div>

                      <textarea rows={3} value={ch.content} onChange={(e) => updateChapter(idx, { content: e.target.value })} placeholder="Write chapter prose here, or upload a manuscript file from your device above..." className="w-full p-3 rounded-lg bg-white dark:bg-[#19191E] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px] font-serif-read" />

                      {format !== 'ebook' && (
                        <div className="rounded-xl p-3 bg-[#F7F7FA] dark:bg-[#1A1A22] border border-black/8 dark:border-white/10 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[12px] font-semibold">
                              <Headphones className="h-3.5 w-3.5 text-[#5B5A55] dark:text-[#D4D4D4]" />
                              <span>{ch.audioFileName ? ch.audioFileName : 'Chapter Audio File'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="h-8 px-3 rounded-lg bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                                <Upload className="h-3 w-3" />
                                <span>{ch.uploadingAudio ? 'Uploading...' : ch.audioUrl ? 'Replace Audio' : 'Upload Audio File'}</span>
                                <input
                                  type="file"
                                  accept=".mp3,.m4a,.wav,.ogg,.aac,.webm,audio/*"
                                  className="hidden"
                                  disabled={ch.uploadingAudio}
                                  onChange={(e) => {
                                    const file = e.target.files?.[0] || null;
                                    void handleChapterAudioUpload(idx, file);
                                    e.currentTarget.value = '';
                                  }}
                                />
                              </label>
                              {ch.audioUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateChapter(idx, { audioUrl: undefined, audioFileName: undefined })}
                                  className="h-8 px-2.5 rounded-lg border border-black/15 dark:border-white/15 text-[11px] font-semibold text-[#5B5A55] dark:text-[#D4D4D4] cursor-pointer"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {ch.audioUrl && (
                            <div className="space-y-1">
                              <audio controls preload="metadata" src={ch.audioUrl} className="w-full h-9" />
                              <div className="text-[11px] text-[#6C707A] dark:text-[#A19D97]">
                                Preview your uploaded recording before publishing. Duration auto-syncs to your audiobook player.
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-xl bg-[#FFFFFF] dark:bg-[#000000] border border-[#D8D6CF] dark:border-white/24 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanAuthoredAttestation}
                  onChange={(e) => setHumanAuthoredAttestation(e.target.checked)}
                  className="mt-1 accent-[#222224] dark:accent-white"
                />
                <span className="text-[12.5px] leading-relaxed text-[#3D3D44] dark:text-[#FFFFFF]">
                  <strong>Human Authenticity &amp; Copyright Pledge (Required):</strong> I certify that this ebook or audiobook is 100% human-authored and human-narrated with zero AI-generated text or synthetic voices, and that I own full copyright.
                </span>
              </label>

              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={publishBusy} className="h-11 px-6 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50">
                  {publishBusy ? 'Submitting...' : 'Submit for Review'}
                </button>
                <button type="button" disabled={publishBusy} onClick={(e) => void handlePublish(e as unknown as React.FormEvent, true)} className="h-11 px-5 rounded-xl border border-black/20 dark:border-white/20 text-[13px] font-semibold cursor-pointer">
                  Save Draft
                </button>
              </div>
            </form>
          )}

          {section === 'monetization' && <WriterMonetizationPanel />}

          {section === 'offers' && (
            <div className="space-y-8">
              <h1 className="text-[26px] font-bold tracking-tight">Offers & Promotions</h1>
              <form onSubmit={handleCreateOffer} className="rounded-2xl card-tint-lavender p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                  <div className="md:col-span-2">
                    <label className="block text-[12px] font-semibold mb-1.5">Publication</label>
                    <AqiliSelect value={offerPubId} onChange={setOfferPubId} options={paidPubOptions} placeholder="Select paid book" />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Offer Label</label>
                    <input type="text" required value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} placeholder="Weekend 20% Off" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Type</label>
                    <AqiliSelect
                      value={offerType}
                      onChange={(v) => setOfferType(v as 'percent' | 'fixed_usd_cents')}
                      options={[
                        { value: 'percent', label: '% Off' },
                        { value: 'fixed_usd_cents', label: '$ Off' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Value</label>
                    <AqiliNumberStepper value={offerValue} onChange={setOfferValue} min={1} max={offerType === 'percent' ? 90 : 100} step={1} suffix={offerType === 'percent' ? '%' : '$'} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Days</label>
                    <AqiliNumberStepper value={offerDays} onChange={setOfferDays} min={1} max={180} step={1} suffix="d" />
                  </div>
                </div>
                <div className="pt-3 border-t border-black/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  {selectedOfferPub && offerPreviewCents !== null ? (
                    <div className="text-[13px]">
                      <span className="text-[#6C707A] dark:text-[#A19D97]">Live preview: </span>
                      <span className="font-mono-num line-through text-[#6C707A] mr-2">{formatMoney(selectedOfferPub.priceUsdCents, 'USD')}</span>
                      <span className="font-mono-num font-bold text-[#5B5A55] dark:text-[#D4D4D4]">{formatMoney(offerPreviewCents, 'USD')}</span>
                      <span className="text-[#6C707A] ml-2 font-mono-num">({formatMoney(Math.round(offerPreviewCents * settings.kesPerUsd), 'KES')})</span>
                    </div>
                  ) : (
                    <span />
                  )}
                  <button type="submit" className="h-10 px-5 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer">
                    Launch Offer
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {data.offers.length === 0 ? (
                  <div className="rounded-2xl card-tint-neutral p-8 text-[13px] text-[#6C707A] text-center">No promotional offers launched yet.</div>
                ) : (
                  data.offers.map((off, idx) => (
                    <div key={off.id} className={`rounded-2xl ${idx % 2 === 0 ? 'card-tint-amber' : 'card-tint-rose'} p-5 flex flex-wrap items-center justify-between gap-4 text-[13px]`}>
                      <div>
                        <div className="font-bold">{off.title} · {off.publicationTitle}</div>
                        <div className="text-[12px] text-[#6C707A] dark:text-[#A19D97] tabular-nums mt-0.5">
                          {off.discountType === 'percent' ? `${off.discountValue}% off` : `$${(off.discountValue / 100).toFixed(2)} off`} · {off.redemptionsCount} redemptions · {formatMoney(off.revenueUsdCents, 'USD')} revenue · Status: <span className="capitalize">{off.status}</span>
                        </div>
                      </div>
                      {off.status !== 'ended' && (
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void handleSetOfferStatus(off, off.status === 'active' ? 'paused' : 'active')} className="h-8 px-3 rounded-lg bg-white/80 dark:bg-black/30 border border-black/15 dark:border-white/15 text-[12px] font-semibold cursor-pointer">
                            {off.status === 'active' ? 'Pause' : 'Activate'}
                          </button>
                          <button type="button" onClick={() => void handleSetOfferStatus(off, 'ended')} className="h-8 px-3 rounded-lg border border-black/15 dark:border-white/15 text-[12px] font-semibold text-[#5B5A55] dark:text-[#D4D4D4] cursor-pointer">
                            End
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'earnings' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[26px] font-bold tracking-tight">Earnings & Payouts</h1>
                <AqiliDatePicker value={salesFromDate} onChange={setSalesFromDate} label="Date: Any" className="w-52" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <FolderCard tint="sky" title="Gross Sales" value={formatMoney(data.metrics.grossUsdCents, 'USD')} meta={`Disc. ${formatMoney(data.metrics.discountsUsdCents, 'USD')}`} />
                <FolderCard tint="rose" title="Commission" value={formatMoney(data.metrics.commissionUsdCents, 'USD')} meta={`${settings.commissionRatePct}% fee`} />
                <FolderCard tint="mint" title="Net Earned" value={formatMoney(data.metrics.netEarnedUsdCents, 'USD')} meta={`Paid ${formatMoney(data.metrics.paidOutUsdCents, 'USD')}`} />
                <FolderCard tint="peach" title="Available" value={formatMoney(data.metrics.availableUsdCents, 'USD')} meta={`Pend. ${formatMoney(data.metrics.pendingPayoutUsdCents, 'USD')}`} />
              </div>

              <form onSubmit={handlePayoutRequest} className="rounded-2xl card-tint-amber p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Payout Channel</label>
                    <AqiliSelect
                      value={payoutChannel}
                      onChange={(v) => setPayoutChannel(v as PayoutChannel)}
                      options={[
                        { value: 'mpesa', label: 'M-Pesa' },
                        { value: 'airtel_money', label: 'Airtel Money' },
                        { value: 'buy_goods', label: 'Buy Goods (Till)' },
                        { value: 'bank', label: 'Bank Transfer' },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Amount (USD)</label>
                    <input type="number" step="0.01" min="1" required value={payoutAmt} onChange={(e) => setPayoutAmt(e.target.value)} placeholder="5.00" className={`${inputCls} font-mono-num`} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">
                      {payoutChannel === 'buy_goods'
                        ? 'Till Number / Business Name'
                        : payoutChannel === 'bank'
                        ? 'Bank & Account (masked)'
                        : payoutChannel === 'airtel_money'
                        ? 'Airtel Money Number'
                        : 'M-Pesa Phone Number'}
                    </label>
                    <input
                      type="text"
                      required
                      value={payoutDest}
                      onChange={(e) => setPayoutDest(e.target.value)}
                      placeholder={
                        payoutChannel === 'buy_goods'
                          ? 'Till 556789 · Bookshop'
                          : payoutChannel === 'bank'
                          ? 'Equity Bank · •••• 4321'
                          : payoutChannel === 'airtel_money'
                          ? '+254 73X XXX XXX'
                          : '+254 7XX XXX XXX'
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[12px] text-[#6C707A] dark:text-[#A19D97]">
                    Tip: Save your default payout channel in Profile &amp; Settings so it pre-fills here.
                  </span>
                  <button type="submit" className="h-10 px-5 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold cursor-pointer">
                    Request Payout
                  </button>
                </div>
              </form>

              <div className="rounded-2xl card-tint-neutral overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E1DC] dark:border-white/12 font-bold text-[14px]">Paystack Payout Requests</div>
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                  {data.payouts.length === 0 ? (
                    <div className="py-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">No payout requests yet.</div>
                  ) : (
                    data.payouts.map((py) => (
                      <div key={`m-wpy-${py.id}`} className="p-4 flex items-start justify-between gap-3 text-[12.5px]">
                        <div className="min-w-0">
                          <div className="font-bold text-[#18181A] dark:text-white truncate">{py.destination}</div>
                          <div className="text-[11px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                            {py.paystackReference || 'Pending ref'} · {new Date(py.paystackPaidAt || py.requestedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(py.amountUsdCents, 'USD')}</div>
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${py.status === 'paid' ? 'console-badge-solid' : 'console-badge-soft'}`}>
                            {py.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                        <th className="py-3 px-4">Destination</th>
                        <th className="py-3 px-4">Channel</th>
                        <th className="py-3 px-4">Paystack Ref</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                      {data.payouts.length === 0 ? (
                        <tr><td colSpan={6} className="py-8 text-center text-[#7B7A74] dark:text-[#A3A3A3]">No payout requests yet.</td></tr>
                      ) : (
                        data.payouts.map((py) => (
                          <tr key={py.id}>
                            <td className="py-3.5 px-4">{py.destination}</td>
                            <td className="py-3.5 px-4 uppercase text-[11px] text-[#7B7A74] dark:text-[#A3A3A3]">{py.paystackChannel || '—'}</td>
                            <td className="py-3.5 px-4 font-mono-num text-[11.5px]">{py.paystackReference || 'Pending'}</td>
                            <td className="py-3.5 px-4">
                              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize ${py.status === 'paid' ? 'console-badge-solid' : 'console-badge-soft'}`}>
                                {py.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(py.amountUsdCents, 'USD')}</td>
                            <td className="py-3.5 px-4 text-right text-[#7B7A74] dark:text-[#A3A3A3] text-[12px]">
                              {new Date(py.paystackPaidAt || py.requestedAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E2E1DC] dark:border-white/12 font-bold text-[14px]">Sales & Commission Ledger ({filteredSales.length})</div>
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                  {filteredSales.length === 0 ? (
                    <div className="py-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">No sales recorded in this range.</div>
                  ) : (
                    filteredSales.map((tx) => (
                      <div key={`m-ws-${tx.id}`} className="p-4 flex items-start justify-between gap-3 text-[12.5px]">
                        <div className="min-w-0">
                          <div className="font-bold text-[#18181A] dark:text-white truncate">{tx.publicationTitle}</div>
                          <div className="text-[11px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">{formatPaymentLabel(tx.paymentMethod)} · {new Date(tx.createdAt).toLocaleDateString()}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(tx.writerEarningsCents, tx.currency)}</div>
                          <div className="text-[10.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">Paid {formatMoney(tx.netPaidCents, tx.currency)}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                        <th className="py-3 px-4">Ref</th>
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4">Channel</th>
                        <th className="py-3 px-4 text-right">Paid</th>
                        <th className="py-3 px-4 text-right">Fee</th>
                        <th className="py-3 px-4 text-right">Your Share</th>
                        <th className="py-3 px-4 text-right">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                      {filteredSales.length === 0 ? (
                        <tr><td colSpan={7} className="py-8 text-center text-[#7B7A74] dark:text-[#A3A3A3]">No sales recorded in this range.</td></tr>
                      ) : (
                        filteredSales.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-3.5 px-4 font-mono-num text-[12px]">{tx.reference}</td>
                            <td className="py-3.5 px-4 font-medium">{tx.publicationTitle}</td>
                            <td className="py-3.5 px-4 text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{formatPaymentLabel(tx.paymentMethod)}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{formatMoney(tx.netPaidCents, tx.currency)}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">{formatMoney(tx.commissionAmountCents, tx.currency)}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(tx.writerEarningsCents, tx.currency)}</td>
                            <td className="py-3.5 px-4 text-right text-[#7B7A74] dark:text-[#A3A3A3]">{new Date(tx.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'subscription' && (
            <div className="space-y-6">
              <h1 className="text-[26px] font-bold tracking-tight">Writer Subscription</h1>
              <div className="rounded-2xl card-tint-mint p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[12px] text-[#5B5A55] dark:text-[#D4D4D4]">Current Plan</div>
                  <div className="text-[22px] font-bold">{data.subscription?.packageName || 'Basic Writer'}</div>
                  <div className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] capitalize">
                    Status: {data.subscription?.status || 'trial'} · Renews {data.subscription ? new Date(data.subscription.currentPeriodEnd).toLocaleDateString() : 'soon'}
                  </div>
                </div>
                <div className="text-right text-[12px] text-[#6C707A]">Billed via Paystack · Cancel anytime</div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {packages.map((pkg, idx) => {
                  const displayCents = currency === 'KES' ? pkg.priceKesCents : pkg.priceUsdCents;
                  const altCents = currency === 'KES' ? pkg.priceUsdCents : pkg.priceKesCents;
                  const altCurrency = currency === 'KES' ? 'USD' : 'KES';
                  return (
                    <div key={pkg.id} className={`rounded-2xl ${idx % 2 === 0 ? 'card-tint-sky' : 'card-tint-peach'} p-6 flex flex-col justify-between`}>
                      <div>
                        <div className="text-[11px] uppercase tracking-[0.08em] text-[#6C707A]">{pkg.audience}</div>
                        <h3 className="text-[19px] font-bold mt-1">{pkg.name}</h3>
                        <p className="text-[30px] font-extrabold font-mono-num mt-2">
                          {formatMoney(displayCents, currency)}
                          <span className="text-[13px] font-normal text-[#6C707A]">/{pkg.billingInterval}</span>
                        </p>
                        <p className="text-[12px] text-[#6C707A] font-mono-num">{formatMoney(altCents, altCurrency)} · {pkg.trialDays}-day free trial</p>
                        <p className="text-[13px] text-[#52525B] dark:text-[#B4B0A8] mt-4">{pkg.maxPublications} ebooks · {pkg.maxAudiobooks} audiobooks · {pkg.storageGb} GB storage</p>
                        <ul className="mt-3 space-y-1.5 text-[12px] text-[#6C707A] dark:text-[#A19D97]">
                          <li>{pkg.canRunOffers ? '✓' : '—'} Promotional offers & discounts</li>
                          <li>{pkg.advancedAnalytics ? '✓' : '—'} Advanced conversion analytics</li>
                          <li>{pkg.featuredEligible ? '✓' : '—'} Eligible for homepage spotlight</li>
                        </ul>
                      </div>
                      <button
                        type="button"
                        disabled={data.subscription?.packageCode === pkg.code}
                        onClick={() => void handleSwitchPlan(pkg.code)}
                        className="mt-6 h-10 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        {data.subscription?.packageCode === pkg.code ? 'Active Plan' : `Switch to ${pkg.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'reviews' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-[12px] font-semibold text-[#A84A2C] dark:text-[#C65D3B]">Feedback on Your Work</p>
                  <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight mt-0.5">
                    Reader Reviews ({data.reviews.length})
                  </h1>
                </div>
                <div className="text-[13px] font-mono-num text-[#55534E] dark:text-[#B5B5B5]">
                  Avg Rating: <strong className="text-[#111111] dark:text-white">{data.metrics.avgRating.toFixed(1)}</strong> / 5.0
                </div>
              </div>
              <div className="space-y-3">
                {data.reviews.length === 0 ? (
                  <div className="console-card rounded-[24px] p-10 text-[13px] text-[#6E6C66] dark:text-[#A3A3A3] text-center">
                    No reader reviews yet. Readers can leave reviews directly on any of your published books or audiobooks.
                  </div>
                ) : (
                  data.reviews.map((r) => (
                    <div key={r.id} className="console-card rounded-[24px] p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <span className="font-bold">
                          {r.userName} · <span className="font-normal text-[#6E6C66] dark:text-[#A3A3A3]">{r.targetTitle}</span>
                          {r.verifiedPurchase && (
                            <span className="ml-2 text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
                              Verified reader
                            </span>
                          )}
                        </span>
                        <span className="text-[#A84A2C] dark:text-[#C65D3B] tracking-wider">{'★'.repeat(r.rating)}</span>
                      </div>
                      {r.title && <div className="text-[14.5px] font-bold">{r.title}</div>}
                      <p className="text-[13.5px] text-[#4A4844] dark:text-[#C5C3BE] leading-relaxed">{r.body}</p>
                      {r.authorReply ? (
                        <div className="rounded-xl p-3.5 bg-[#F9EAE4] dark:bg-white/[0.06] border border-[#C65D3B]/50 dark:border-white/12 text-[13px]">
                          <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#8C4A32] dark:text-[#C65D3B]">
                            Your Reply {r.authorReplyAt && `· ${new Date(r.authorReplyAt).toLocaleDateString()}`}
                          </div>
                          <p className="mt-1">{r.authorReply}</p>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={replyDrafts[r.id] || ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
                            placeholder="Write a public reply to this reader..."
                            className={inputCls}
                          />
                          <button
                            type="button"
                            disabled={replyingId === r.id || !(replyDrafts[r.id] || '').trim()}
                            onClick={() => void handleReplySubmit(r.id)}
                            className="h-10 px-5 rounded-full bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[12px] font-bold shrink-0 disabled:opacity-40 cursor-pointer"
                          >
                            {replyingId === r.id ? 'Submitting…' : 'Post Reply'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {section === 'profile' && (
            <form onSubmit={handleSaveProfile} className="max-w-2xl rounded-2xl card-tint-mint p-6 md:p-8 space-y-6">
              <div>
                <h1 className="text-[22px] font-bold">Public Author Profile</h1>
                <p className="text-[13px] text-[#4E695E] dark:text-[#9BB5A8]">Displayed on your author page, Awards nominations, and next to all published ebooks & audiobooks.</p>
              </div>

              {/* Writer Portrait Photo Uploader */}
              <div className="rounded-2xl p-5 bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-5">
                <AuthorAvatar author={data.author} size="xl" ring eager />
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="text-[14px] font-bold">Writer Portrait Photo</div>
                  <p className="text-[12px] text-[#52645D] dark:text-[#A4B8B0]">
                    Upload a clear headshot (JPG, PNG, or WebP, max 2 MB). It appears across your profile, Awards polls, and catalog cards.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePortraitUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPortrait}
                      onClick={() => portraitInputRef.current?.click()}
                      className="h-9 px-4 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingPortrait ? 'Uploading…' : data.author.portraitUrl ? 'Change Portrait' : 'Upload Portrait'}</span>
                    </button>
                    {data.author.portraitUrl && (
                      <button
                        type="button"
                        disabled={uploadingPortrait}
                        onClick={() => void handleRemovePortrait()}
                        className="h-9 px-3.5 rounded-xl border border-black/15 dark:border-white/15 text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Pen Name / Display Name</label>
                  <input type="text" required value={authorName} onChange={(e) => setAuthorName(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Location</label>
                  <input type="text" value={authorLocation} onChange={(e) => setAuthorLocation(e.target.value)} placeholder="Nairobi, Kenya" className={inputCls} />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Headline</label>
                <input type="text" value={authorHeadline} onChange={(e) => setAuthorHeadline(e.target.value)} placeholder="Novelist & Essayist" className={inputCls} />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Biography</label>
                <textarea rows={4} value={authorBio} onChange={(e) => setAuthorBio(e.target.value)} className="w-full p-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px]" />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Website</label>
                <input type="url" value={authorWebsite} onChange={(e) => setAuthorWebsite(e.target.value)} placeholder="https://" className={inputCls} />
              </div>
              <button type="submit" disabled={savingProfile} className="h-10 px-6 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50">
                {savingProfile ? 'Saving...' : 'Save Author Profile'}
              </button>
            </form>
          )}

          {section === 'streaks' && (
            <GamificationPanel defaultTrack="writer" />
          )}

          {section === 'audience' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[24px] sm:text-[28px] font-bold tracking-tight text-[#18181A] dark:text-white">
                  Followers &amp; Top Readers
                </h1>
                <p className="text-[13.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">
                  See who follows your studio, reads the most, and supports your releases.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="console-card rounded-[22px] p-4 sm:p-5">
                  <div className="text-[11.5px] font-medium text-[#7B7A74] dark:text-[#A3A3A3]">Followers</div>
                  <div className="text-[24px] sm:text-[28px] font-extrabold font-mono-num mt-1 text-[#18181A] dark:text-white">
                    {(data.followers || []).length}
                  </div>
                </div>
                <div className="console-card rounded-[22px] p-4 sm:p-5">
                  <div className="text-[11.5px] font-medium text-[#7B7A74] dark:text-[#A3A3A3]">Top Readers</div>
                  <div className="text-[24px] sm:text-[28px] font-extrabold font-mono-num mt-1 text-[#18181A] dark:text-white">
                    {(data.topReaders || []).length}
                  </div>
                </div>
                <div className="console-card rounded-[22px] p-4 sm:p-5">
                  <div className="text-[11.5px] font-medium text-[#7B7A74] dark:text-[#A3A3A3]">Books Owned by Followers</div>
                  <div className="text-[24px] sm:text-[28px] font-extrabold font-mono-num mt-1 text-[#18181A] dark:text-white">
                    {(data.followers || []).reduce((sum, f) => sum + (f.booksOwned || 0), 0)}
                  </div>
                </div>
                <div className="console-card rounded-[22px] p-4 sm:p-5">
                  <div className="text-[11.5px] font-medium text-[#7B7A74] dark:text-[#A3A3A3]">Top Reader Spend</div>
                  <div className="text-[24px] sm:text-[28px] font-extrabold font-mono-num mt-1 text-[#A84A2C] dark:text-[#C65D3B]">
                    {formatMoney((data.topReaders || []).reduce((sum, r) => sum + (r.spentUsdCents || 0), 0), 'USD')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <section className="console-card rounded-[24px] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[15.5px] font-bold text-[#18181A] dark:text-white">Top Readers</h2>
                    <span className="text-[11.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                      {(data.topReaders || []).length} ranked
                    </span>
                  </div>
                  {(data.topReaders || []).length === 0 ? (
                    <div className="py-10 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                      Readers who purchase or finish your titles will appear here.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECEAE4] dark:divide-white/10">
                      {(data.topReaders || []).map((reader, idx) => (
                        <div key={reader.userId} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                          <span className={`h-7 w-7 rounded-full text-[11px] font-bold font-mono-num flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[#C65D3B] text-white'
                              : 'bg-[#ECEBE6] dark:bg-white/10 text-[#18181A] dark:text-white'
                          }`}>
                            {idx + 1}
                          </span>
                          <div className="h-9 w-9 rounded-full bg-[#1C1C1E] dark:bg-white text-white dark:text-black text-[12px] font-bold flex items-center justify-center shrink-0">
                            {reader.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#18181A] dark:text-white truncate">
                              {reader.name}
                            </div>
                            <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">
                              {reader.emailMasked} · {reader.ownedCount} owned · {reader.purchasesCount} bought
                            </div>
                            <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#EAE8E3] dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#C65D3B]"
                                style={{ width: `${Math.max(4, Math.min(100, reader.avgProgressPct || 0))}%` }}
                              />
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[12.5px] font-bold font-mono-num text-[#18181A] dark:text-white">
                              {formatMoney(reader.spentUsdCents || 0, 'USD')}
                            </div>
                            <div className="text-[10.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                              {Math.round(reader.avgProgressPct || 0)}% read
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="console-card rounded-[24px] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[15.5px] font-bold text-[#18181A] dark:text-white">Followers</h2>
                    <span className="text-[11.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                      {(data.followers || []).length} total
                    </span>
                  </div>
                  {(data.followers || []).length === 0 ? (
                    <div className="py-10 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                      No followers yet. Share your author page to grow your audience.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#ECEAE4] dark:divide-white/10">
                      {(data.followers || []).map((follower) => (
                        <div key={follower.userId} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3">
                          <div className="h-9 w-9 rounded-full bg-[#F9EAE4] dark:bg-[#C65D3B]/20 text-[#8A3B22] dark:text-[#E89678] text-[12px] font-bold flex items-center justify-center shrink-0">
                            {follower.initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[13px] font-semibold text-[#18181A] dark:text-white truncate">
                              {follower.name}
                            </div>
                            <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">
                              {follower.emailMasked}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[12px] font-semibold text-[#18181A] dark:text-white">
                              {follower.booksOwned} {follower.booksOwned === 1 ? 'book' : 'books'}
                            </div>
                            <div className="text-[10.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                              {new Date(follower.followedAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {section === 'account' && (
            <AccountSettingsPanel portalLabel="Writer" initialTab="billing" />
          )}
        </>
      ) : null}
      <AqiliWrappedModal
        open={wrappedOpen}
        onClose={() => setWrappedOpen(false)}
        mode="writer"
        writerMetrics={data?.metrics}
        writerTopTitle={topTitles[0]?.title}
      />
    </ConsoleShell>
  );
}
