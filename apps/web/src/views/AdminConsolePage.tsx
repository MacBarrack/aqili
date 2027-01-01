import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Flag,
  Handshake,
  Headphones,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  Megaphone,
  Moon,
  MoreVertical,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AWARD_CATEGORIES,
  formatMoney,
  type AdCampaign,
  type AdPricingPlan,
  type AuditLog,
  type AuthorProfile,
  type AwardWithResults,
  type ModerationReport,
  type MonetizationApplication,
  type PackagePlan,
  type PartnerApplication,
  type PayoutChannel,
  type PayoutRequest,
  type PlatformSettings,
  type Publication,
  type PublicUser,
  type PurchaseRecord,
  type Review,
  type SubscriptionRecord,
  type SupportTicket,
  type UserRole,
} from '@shared/types';
import { AdminAdsPanel, AdminMonetizationPanel } from '../components/AdminTrustPanels.tsx';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliLogo } from '../components/AqiliLogo.tsx';
import { AuthorAvatar } from '../components/AuthorAvatar.tsx';
import { BookCover } from '../components/BookCover.tsx';
import { PasswordInput } from '../components/PasswordInput.tsx';
import { AccountSettingsPanel } from '../components/AccountSettingsPanel.tsx';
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
  ConsoleAvatarStrip,
  ConsoleCollapsibleSection,
  ConsoleDrawer,
  ConsoleModal,
  ConsolePillBarChart,
  ConsoleShell,
  FolderCard,
  LayeredShowcaseCard,
  type ConsoleFavourite,
  type ConsoleNavItem,
} from '../components/ConsoleShell.tsx';
import {
  AqiliDatePicker,
  AqiliNumberStepper,
  AqiliRolePicker,
  AqiliSelect,
  ROLE_META,
} from '../components/StyledPickers.tsx';

const PAYOUT_CHART_CONFIG: ChartConfig = {
  amountUsd: { label: 'Amount (USD)', color: '#7D92C7' },
};

const AWARD_CHART_CONFIG: ChartConfig = {
  votes: { label: 'Votes', color: '#222224' },
};

const AWARD_BAR_COLORS_LIGHT = ['#C65D3B', '#111111', '#B35032', '#3F3F46', '#A84A2C', '#737373'];
const AWARD_BAR_COLORS_DARK = ['#C65D3B', '#FFFFFF', '#B35032', '#A3A3A3', '#A84A2C', '#525252'];

interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    readers: number;
    writers: number;
    totalPublications: number;
    publishedBooks: number;
    publishedAudiobooks: number;
    pendingSubmissions: number;
    totalPurchases: number;
    grossSalesUsdCents: number;
    platformRevenueUsdCents: number;
    writerEarningsUsdCents: number;
    activeSubscriptions: number;
    activeTrials: number;
    pendingPayouts: number;
    openReports: number;
    totalAwardVotes?: number;
    totalAwardRaisedKesCents?: number;
    openAwards?: number;
    pendingMonetization?: number;
    activeAdCampaigns?: number;
    pendingAdCampaigns?: number;
    pendingPartners?: number;
    flaggedAiCount?: number;
    copyrightStruckCount?: number;
  };
  users: PublicUser[];
  authors: AuthorProfile[];
  publications: Publication[];
  payouts: PayoutRequest[];
  purchases: PurchaseRecord[];
  subscriptions: SubscriptionRecord[];
  packages: PackagePlan[];
  reviews: Review[];
  reports: ModerationReport[];
  tickets: SupportTicket[];
  awards: AwardWithResults[];
  adPlans: AdPricingPlan[];
  adCampaigns: AdCampaign[];
  monetizationApplications: MonetizationApplication[];
  partnerApplications?: PartnerApplication[];
  newsletterSubscribers: { email: string; subscribedAt: string }[];
  auditLogs: AuditLog[];
  settings: PlatformSettings;
}

interface SystemStatusData {
  storeMode?: 'postgres' | 'json';
  integrations: {
    storagePathConfigured: boolean;
    appUrlConfigured: boolean;
    postgresConfigured: boolean;
    databaseConfigured: boolean;
    redisConfigured: boolean;
    paystackConfigured: boolean;
    paystackWebhookSignatureConfigured: boolean;
    smtpConfigured: boolean;
    sessionSecretCustom: boolean;
  };
  counts: {
    users: number;
    admins: number;
    authors: number;
    publications: number;
    purchases: number;
    subscriptions: number;
    newsletterSubscribers: number;
    auditLogs: number;
  };
  migrations: { file: string; description: string }[];
  migrationCommand: string;
}

const BANNER_GRADIENTS = [
  'linear-gradient(135deg, #111111 0%, #3F3F46 54%, #C65D3B 100%)',
  'linear-gradient(135deg, #C65D3B 0%, #B35032 58%, #111111 100%)',
  'linear-gradient(135deg, #1C1C1C 0%, #525252 55%, #F9EAE4 100%)',
  'linear-gradient(135deg, #B35032 0%, #C65D3B 55%, #FFFFFF 100%)',
];

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] text-[#111111] dark:text-white placeholder:text-[#8E8D87] dark:placeholder:text-[#7A7A7A] focus:outline-none focus:border-[#C65D3B] dark:focus:border-[#C65D3B]';

const ADMIN_ROLE_LIST: UserRole[] = ['super_admin', 'admin', 'finance_admin', 'content_moderator'];

function formatDurationShort(totalSec?: number): string {
  if (!totalSec || totalSec <= 0) return '—';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.max(1, Math.round((totalSec % 3600) / 60));
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function getPubStatusBadge(status: Publication['status']): string {
  if (status === 'published') return 'console-badge-verified';
  if (status === 'rejected' || status === 'suspended') return 'console-badge-error';
  if (status === 'pending_review') return 'console-badge-accent';
  if (status === 'draft') return 'console-badge-soft';
  return 'console-badge-outline';
}

function getUserStatusBadge(status: PublicUser['status']): string {
  if (status === 'active') return 'console-badge-verified';
  if (status === 'suspended' || status === 'revoked') return 'console-badge-error';
  return 'console-badge-outline';
}

function PackagePricingEditor({
  pkg,
  tintClass,
  onSave,
}: {
  pkg: PackagePlan;
  tintClass: string;
  onSave: (id: string, payload: Record<string, unknown>) => Promise<void>;
}) {
  const [name, setName] = useState(pkg.name);
  const [audience, setAudience] = useState(pkg.audience);
  const [priceUsd, setPriceUsd] = useState(pkg.priceUsdCents / 100);
  const [priceKes, setPriceKes] = useState(Math.round(pkg.priceKesCents / 100));
  const [interval, setInterval] = useState<'month' | 'year'>(pkg.billingInterval);
  const [trialDays, setTrialDays] = useState(pkg.trialDays);
  const [maxPubs, setMaxPubs] = useState(pkg.maxPublications);
  const [maxAudio, setMaxAudio] = useState(pkg.maxAudiobooks);
  const [storageGb, setStorageGb] = useState(pkg.storageGb);
  const [canRunOffers, setCanRunOffers] = useState(pkg.canRunOffers);
  const [advancedAnalytics, setAdvancedAnalytics] = useState(pkg.advancedAnalytics);
  const [featuredEligible, setFeaturedEligible] = useState(pkg.featuredEligible);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(pkg.id, {
        name,
        audience,
        billingInterval: interval,
        priceUsd,
        priceKes,
        trialDays,
        maxPublications: maxPubs,
        maxAudiobooks: maxAudio,
        storageGb,
        canRunOffers,
        advancedAnalytics,
        featuredEligible,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`rounded-2xl p-6 space-y-5 ${tintClass}`}>
      <div className="flex items-center justify-between border-b border-black/8 dark:border-white/10 pb-3.5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B5A55] dark:text-[#D4D4D4]">
            {pkg.code} Tier
          </span>
          <h2 className="text-[20px] font-bold">{pkg.name}</h2>
        </div>
        <div className="text-right font-mono-num">
          <div className="text-[22px] font-extrabold">{formatMoney(Math.round(priceUsd * 100), 'USD')}</div>
          <div className="text-[11px] text-[#6E6E74] dark:text-[#A19D97]">
            KES {Math.round(priceKes).toLocaleString()} / {interval}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Package Name</label>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Billing Cycle</label>
          <AqiliSelect
            value={interval}
            onChange={(v) => setInterval(v)}
            options={[
              { value: 'month', label: 'Monthly' },
              { value: 'year', label: 'Yearly' },
            ]}
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold mb-1.5">Audience Subtitle</label>
        <input type="text" value={audience} onChange={(e) => setAudience(e.target.value)} className={inputCls} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Price (USD)</label>
          <AqiliNumberStepper value={priceUsd} onChange={setPriceUsd} min={0} max={999} step={1} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Price (KES)</label>
          <AqiliNumberStepper value={priceKes} onChange={setPriceKes} min={0} max={200000} step={100} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Trial Days</label>
          <AqiliNumberStepper value={trialDays} onChange={setTrialDays} min={0} max={90} step={1} suffix="d" />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Max Ebooks</label>
          <AqiliNumberStepper value={maxPubs} onChange={setMaxPubs} min={1} max={1000} step={1} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Max Audio</label>
          <AqiliNumberStepper value={maxAudio} onChange={setMaxAudio} min={0} max={500} step={1} />
        </div>
        <div>
          <label className="block text-[11px] font-semibold mb-1.5">Storage</label>
          <AqiliNumberStepper value={storageGb} onChange={setStorageGb} min={1} max={1000} step={5} suffix="GB" />
        </div>
      </div>

      <div className="flex flex-wrap gap-5 pt-1 text-[12px]">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={canRunOffers} onChange={(e) => setCanRunOffers(e.target.checked)} className="accent-[#222224] dark:accent-white" />
          <span>Promotions & Offers</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={advancedAnalytics} onChange={(e) => setAdvancedAnalytics(e.target.checked)} className="accent-[#222224] dark:accent-white" />
          <span>Advanced Analytics</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={featuredEligible} onChange={(e) => setFeaturedEligible(e.target.checked)} className="accent-[#222224] dark:accent-white" />
          <span>Featured Showcase Eligible</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="h-10 px-6 rounded-xl bg-[#111111] hover:opacity-90 dark:bg-[#C65D3B] dark:text-white text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-55 cursor-pointer"
      >
        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {saving ? 'Submitting…' : `Save ${pkg.name} Pricing`}
      </button>
    </form>
  );
}

/**
 * Private isolated sign-in screen rendered exclusively on /admin or /admin/login.
 * Isolated from public navigation and footer chrome.
 */
function PrivateAdminSignIn() {
  const { user, isAdmin, login, logout, navigate, theme, toggleTheme, toast } = useAqili();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const signedIn = await login(email.trim(), password);
      const hasAdmin = signedIn.roles.some((r) => ADMIN_ROLE_LIST.includes(r));
      if (!hasAdmin) {
        logout();
        setErrorMsg('This account does not have administrator privileges.');
        return;
      }
      toast('Signed in to Administration Console', 'success');
      navigate('/admin');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid administrator credentials.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F8] dark:bg-[#0C0C10] text-[#18191D] dark:text-[#F4F3F0] p-5">
      <div className="w-full max-w-[440px] rounded-3xl bg-white dark:bg-[#16161B] border border-[#E6E8EF] dark:border-[#24242D] overflow-hidden shadow-xl">
        <div
          className="h-24 p-6 flex items-start justify-between"
          style={{ background: 'linear-gradient(135deg, #1b1d28 0%, #3b3556 58%, #d79580 100%)' }}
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

        <div className="relative -mt-6 rounded-t-3xl bg-white dark:bg-[#16161B] p-7 space-y-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B5A55] dark:text-[#D4D4D4]">
              <Lock className="h-3.5 w-3.5" />
              <span>Restricted Console</span>
            </div>
            <h1 className="text-[24px] font-extrabold tracking-tight">Administrator Sign In</h1>
            <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
              Enter your provisioned administrator credentials to access platform operations.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="rounded-xl p-3.5 card-tint-amber text-[12.5px] space-y-2">
              <p>You are currently signed in as a non-admin account ({user.email}).</p>
              <button
                type="button"
                onClick={() => logout()}
                className="font-semibold underline cursor-pointer"
              >
                Sign out and switch account
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl p-3.5 card-tint-rose text-[12.5px] font-medium text-[#B91C1C] dark:text-[#F87171]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Administrator Email</label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Password</label>
              <PasswordInput
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                inputClassName={`${inputCls} pr-11`}
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-[#18191D] hover:bg-[#3A3A3D] dark:bg-white dark:text-black dark:hover:bg-white/90 text-white text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Verifying...' : 'Sign In to Console'}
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
            <span className="text-[#9296A1] font-mono-num">RBAC Protected</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminConsolePage({ subPath }: { subPath: string }) {
  const { user, isAdmin, theme, navigate, refreshBootstrap, toast } = useAqili();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [sysData, setSysData] = useState<SystemStatusData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Filters & drafts
  const [globalSearch, setGlobalSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [pubStatusFilter, setPubStatusFilter] = useState('all');
  const [catalogFormatFilter, setCatalogFormatFilter] = useState<'all' | 'ebook' | 'audiobook' | 'bundle'>('all');
  const [catalogViewMode, setCatalogViewMode] = useState<'grid' | 'table'>('grid');
  const [overviewShelfTab, setOverviewShelfTab] = useState<'all' | 'ebook' | 'audiobook'>('all');
  const [salesDate, setSalesDate] = useState('');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [payRefDrafts, setPayRefDrafts] = useState<Record<string, string>>({});
  const [modNoteDrafts, setModNoteDrafts] = useState<Record<string, string>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [payoutFilter, setPayoutFilter] = useState<'all' | 'pending' | 'approved' | 'paid' | 'rejected'>('all');

  // Paystack payout settlement modal
  const [settlingPayout, setSettlingPayout] = useState<PayoutRequest | null>(null);
  const [settleChannel, setSettleChannel] = useState<PayoutChannel>('mpesa');
  const [settleRef, setSettleRef] = useState('');
  const [settleRecipient, setSettleRecipient] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settlingBusy, setSettlingBusy] = useState(false);

  // Awards creation form
  const [awardTitle, setAwardTitle] = useState('');
  const [awardCategory, setAwardCategory] = useState<string>('Overall Excellence');
  const [awardSeason, setAwardSeason] = useState('2026 Season');
  const [awardVotePriceKes, setAwardVotePriceKes] = useState('20');
  const [awardVotePriceUsd, setAwardVotePriceUsd] = useState('2');
  const [awardPrizeGift, setAwardPrizeGift] = useState('Cash award, gifts & global editorial support for rising writers.');
  const [awardDesc, setAwardDesc] = useState('');
  const [awardClosesAt, setAwardClosesAt] = useState('');
  const [awardNominees, setAwardNominees] = useState<string[]>([]);
  const [creatingAward, setCreatingAward] = useState(false);

  // Create Admin form
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminRoles, setNewAdminRoles] = useState<UserRole[]>(['admin']);
  const [promoteExistingAdmin, setPromoteExistingAdmin] = useState(true);
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  // Role edit modal
  const [editingUser, setEditingUser] = useState<PublicUser | null>(null);
  const [editingRoles, setEditingRoles] = useState<UserRole[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);

  // Account revocation modal
  const [revokingUser, setRevokingUser] = useState<PublicUser | null>(null);
  const [revokeReason, setRevokeReason] = useState('Repeated copyright violation or AI-generated content');
  const [revokeUnpublishAll, setRevokeUnpublishAll] = useState(true);
  const [revokingBusy, setRevokingBusy] = useState(false);

  // Partner verification drawer, inspection drawers & live awards popup
  const [reviewingPartner, setReviewingPartner] = useState<PartnerApplication | null>(null);
  const [partnerReviewNote, setPartnerReviewNote] = useState('');
  const [partnerReviewBusy, setPartnerReviewBusy] = useState(false);
  const [awardsPreviewOpen, setAwardsPreviewOpen] = useState(false);
  const [inspectingPubId, setInspectingPubId] = useState<string | null>(null);
  const [inspectingUserId, setInspectingUserId] = useState<string | null>(null);
  const [inspectingAuthorId, setInspectingAuthorId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Global settings
  const [platformName, setPlatformName] = useState('AQILI');
  const [commissionPct, setCommissionPct] = useState(15);
  const [kesPerUsd, setKesPerUsd] = useState(129);
  const [defaultTrialDays, setDefaultTrialDays] = useState(14);
  const [offersEnabled, setOffersEnabled] = useState(true);
  const [allowPublicUploads, setAllowPublicUploads] = useState(true);
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');

  // Combined activity logs filter tab
  const [logTab, setLogTab] = useState<'all' | 'logins' | 'visits' | 'audits' | 'system'>('all');

  const section = subPath.split('/')[0] || 'overview';
  const isSuperAdmin = Boolean(user?.roles.includes('super_admin'));

  const load = async (silent = false) => {
    if (!user || !isAdmin) return;
    if (!silent) setIsRefreshing(true);
    try {
      const [res, sys] = await Promise.all([
        apiFetch<AdminOverviewData>('/admin/overview'),
        apiFetch<SystemStatusData>('/admin/system'),
      ]);
      setData(res);
      setSysData(sys);
      setLastUpdated(new Date());
      if (!silent) {
        setPlatformName(res.settings.platformName);
        setCommissionPct(res.settings.commissionRatePct);
        setKesPerUsd(res.settings.kesPerUsd);
        setDefaultTrialDays(res.settings.defaultTrialDays);
        setOffersEnabled(res.settings.offersEnabled);
        setAllowPublicUploads(res.settings.allowPublicUploads);
        setHeroTitle(res.settings.homepageHeroTitle);
        setHeroSubtitle(res.settings.homepageHeroSubtitle);
      }
    } catch (err) {
      if (!silent) toast(err instanceof Error ? err.message : 'Unable to load Admin Console', 'error');
    } finally {
      if (!silent) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void load();
  }, [user?.id, isAdmin]);

  useEffect(() => {
    if (!user || !isAdmin) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void load(true);
      }
    }, 30000);
    const onFocus = () => {
      void load(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id, isAdmin]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = globalSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      const matchQ = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      const matchR = roleFilter === 'all' || u.roles.includes(roleFilter as UserRole);
      return matchQ && matchR;
    });
  }, [data, globalSearch, roleFilter]);

  const adminUsers = useMemo(
    () => (data?.users || []).filter((u) => u.roles.some((r) => ADMIN_ROLE_LIST.includes(r))),
    [data]
  );

  const activeFormatScope: 'all' | 'ebook' | 'audiobook' | 'bundle' =
    section === 'books'
      ? 'ebook'
      : section === 'audiobooks'
        ? 'audiobook'
        : catalogFormatFilter;

  const filteredPubs = useMemo(() => {
    if (!data) return [];
    const q = globalSearch.trim().toLowerCase();
    return data.publications.filter((p) => {
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchS = pubStatusFilter === 'all' || p.status === pubStatusFilter;
      const matchF =
        activeFormatScope === 'all'
          ? true
          : activeFormatScope === 'ebook'
            ? p.format === 'ebook' || p.format === 'bundle'
            : activeFormatScope === 'audiobook'
              ? p.format === 'audiobook' || p.format === 'bundle'
              : p.format === activeFormatScope;
      return matchQ && matchS && matchF;
    });
  }, [data, globalSearch, pubStatusFilter, activeFormatScope]);

  const inspectingPub = useMemo(
    () => (inspectingPubId && data ? data.publications.find((p) => p.id === inspectingPubId) || null : null),
    [inspectingPubId, data]
  );

  const inspectingUser = useMemo(
    () => (inspectingUserId && data ? data.users.find((u) => u.id === inspectingUserId) || null : null),
    [inspectingUserId, data]
  );

  const inspectingAuthor = useMemo(
    () => (inspectingAuthorId && data ? data.authors.find((a) => a.id === inspectingAuthorId) || null : null),
    [inspectingAuthorId, data]
  );

  const overviewShelfPubs = useMemo(() => {
    if (!data) return [];
    return data.publications
      .filter((p) => {
        if (overviewShelfTab === 'all') return true;
        if (overviewShelfTab === 'ebook') return p.format === 'ebook' || p.format === 'bundle';
        return p.format === 'audiobook' || p.format === 'bundle';
      })
      .slice(0, 8);
  }, [data, overviewShelfTab]);

  const filteredPurchases = useMemo(() => {
    if (!data) return [];
    if (!salesDate) return data.purchases;
    return data.purchases.filter((tx) => tx.createdAt.slice(0, 10) >= salesDate);
  }, [data, salesDate]);

  const filteredAudits = useMemo(() => {
    if (!data) return [];
    const q = globalSearch.trim().toLowerCase();
    if (!q) return data.auditLogs;
    return data.auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q)
    );
  }, [data, globalSearch]);

  if (!user || !isAdmin || section === 'login') {
    return <PrivateAdminSignIn />;
  }

  const updatePub = async (
    id: string,
    body: Record<string, unknown>,
    message: string,
    tone: 'success' | 'error' | 'info' = 'success',
    actionTag = 'update'
  ) => {
    const key = `pub:${id}:${actionTag}`;
    setBusyKey(key);
    try {
      await apiFetch(`/admin/publications/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await Promise.all([load(true), refreshBootstrap()]);
      toast(message, tone, '/admin/moderation');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error', '/admin/moderation');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const updatePayoutStatus = async (
    id: string,
    status: string,
    extra?: Record<string, unknown>
  ) => {
    const key = `payout:${id}:${status}`;
    setBusyKey(key);
    try {
      const resp = await apiFetch<{ payout: PayoutRequest; paystackMode?: string }>(
        `/admin/payouts/${id}`,
        { method: 'PATCH', body: JSON.stringify({ status, ...extra }) }
      );
      await load(true);
      toast(
        status === 'paid'
          ? `Submitted — payout marked paid (${resp.paystackMode === 'live' ? 'live Paystack transfer' : 'ledger'})`
          : status === 'rejected'
            ? `Declined — payout marked rejected`
            : `Submitted — payout marked ${status}`,
        status === 'rejected' ? 'error' : 'success',
        '/admin/payouts'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update payout', 'error', '/admin/payouts');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const openSettleModal = (py: PayoutRequest) => {
    setSettlingPayout(py);
    const destLower = py.destination.toLowerCase();
    const inferred: PayoutChannel =
      py.paystackChannel ||
      (destLower.includes('airtel')
        ? 'airtel_money'
        : destLower.includes('buy goods') || destLower.includes('till')
        ? 'buy_goods'
        : destLower.includes('m-pesa') || destLower.includes('mpesa')
        ? 'mpesa'
        : 'bank');
    setSettleChannel(inferred);
    setSettleRef(py.paystackReference || '');
    setSettleRecipient(py.paystackRecipientCode || '');
    setSettleNote(py.note || '');
  };

  const handleConfirmSettlePayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingPayout) return;
    setSettlingBusy(true);
    try {
      await updatePayoutStatus(settlingPayout.id, 'paid', {
        paystackChannel: settleChannel,
        paystackReference: settleRef.trim() || undefined,
        paystackRecipientCode: settleRecipient.trim() || undefined,
        note: settleNote.trim() || undefined,
      });
      setSettlingPayout(null);
    } finally {
      setSettlingBusy(false);
    }
  };

  const handleCreateAward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (awardNominees.length < 2) {
      toast('Select at least 2 nominated writers.', 'error');
      return;
    }
    setCreatingAward(true);
    try {
      const resp = await apiFetch<{ awards: AwardWithResults[] }>('/admin/awards', {
        method: 'POST',
        body: JSON.stringify({
          title: awardTitle.trim(),
          category: awardCategory.trim(),
          season: awardSeason.trim(),
          votePriceKes: Number(awardVotePriceKes) || 20,
          votePriceUsd: Number(awardVotePriceUsd) || 2,
          prizeGiftNote: awardPrizeGift.trim(),
          description: awardDesc.trim(),
          closesAt: awardClosesAt || undefined,
          nomineeAuthorIds: awardNominees,
        }),
      });
      setData((prev) => (prev ? { ...prev, awards: resp.awards } : prev));
      setAwardTitle('');
      setAwardDesc('');
      setAwardClosesAt('');
      setAwardVotePriceKes('20');
      setAwardVotePriceUsd('2');
      setAwardNominees([]);
      toast('Award created & voting opened', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to create award', 'error');
    } finally {
      setCreatingAward(false);
    }
  };

  const handlePatchAward = async (id: string, body: Record<string, unknown>, message: string) => {
    try {
      const resp = await apiFetch<{ awards: AwardWithResults[] }>(`/admin/awards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setData((prev) => (prev ? { ...prev, awards: resp.awards } : prev));
      toast(message, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to update award', 'error');
    }
  };

  const handleDeleteAward = async (id: string) => {
    const key = `award-del:${id}`;
    setBusyKey(key);
    try {
      const resp = await apiFetch<{ awards: AwardWithResults[] }>(`/admin/awards/${id}`, {
        method: 'DELETE',
      });
      setData((prev) => (prev ? { ...prev, awards: resp.awards } : prev));
      toast('Submitted — award removed', 'info', '/admin/awards');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete award', 'error', '/admin/awards');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const toggleUserStatus = async (target: PublicUser) => {
    const key = `user-status:${target.id}`;
    setBusyKey(key);
    try {
      const next = target.status === 'active' ? 'suspended' : 'active';
      await apiFetch(`/admin/users/${target.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await load(true);
      toast(
        next === 'suspended' ? `Declined — ${target.name} suspended` : `Submitted — ${target.name} reactivated`,
        next === 'suspended' ? 'error' : 'success',
        '/admin/users'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error', '/admin/users');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const openRevokeModal = (target: PublicUser) => {
    setRevokingUser(target);
    setRevokeReason(target.revokedReason || 'Copyright infringement or unverified AI-generated submission');
    setRevokeUnpublishAll(true);
  };

  const handleConfirmRevokeUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revokingUser) return;
    setRevokingBusy(true);
    try {
      await apiFetch(`/admin/users/${revokingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'revoked',
          revokedReason: revokeReason.trim() || 'Account revoked by administrator',
          unpublishAllWorks: revokeUnpublishAll,
        }),
      });
      await Promise.all([load(), refreshBootstrap()]);
      toast(`${revokingUser.name} account revoked${revokeUnpublishAll ? ' and works unpublished' : ''}`, 'success');
      setRevokingUser(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not revoke account', 'error');
    } finally {
      setRevokingBusy(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAdmin(true);
    try {
      const resp = await apiFetch<{ user: PublicUser; promoted?: boolean; provisionedVia: string }>('/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          name: newAdminName.trim(),
          email: newAdminEmail.trim(),
          password: newAdminPassword,
          roles: newAdminRoles,
          promoteExisting: promoteExistingAdmin,
        }),
      });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setNewAdminRoles(['admin']);
      await load();
      toast(
        resp.promoted
          ? `Existing account ${resp.user.email} promoted to admin while keeping their existing roles.`
          : `Admin account created and saved in the AQILI database.`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create admin', 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const saveEditedRoles = async () => {
    if (!editingUser) return;
    setSavingRoles(true);
    try {
      await apiFetch(`/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ roles: editingRoles }),
      });
      setEditingUser(null);
      await load();
      toast(`Updated roles for ${editingUser.name}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Role update failed', 'error');
    } finally {
      setSavingRoles(false);
    }
  };

  const toggleAuthorVerified = async (author: AuthorProfile) => {
    const key = `author-verify:${author.id}`;
    setBusyKey(key);
    try {
      const nextVerified = !author.verified;
      await apiFetch(`/admin/authors/${author.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verified: nextVerified }),
      });
      await Promise.all([load(true), refreshBootstrap()]);
      toast(
        nextVerified ? `Submitted — ${author.name} verified` : `Submitted — verification removed from ${author.name}`,
        nextVerified ? 'success' : 'info',
        '/admin/authors'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update author', 'error', '/admin/authors');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const updateSubscription = async (id: string, body: Record<string, unknown>, msg: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const key = `sub:${id}`;
    setBusyKey(key);
    try {
      await apiFetch(`/admin/subscriptions/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await load(true);
      toast(msg, tone, '/admin/subscriptions');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update subscription', 'error', '/admin/subscriptions');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const removeReview = async (id: string) => {
    const key = `review:${id}`;
    setBusyKey(key);
    try {
      await apiFetch(`/admin/reviews/${id}`, { method: 'DELETE' });
      await Promise.all([load(true), refreshBootstrap()]);
      toast('Submitted — review removed', 'info', '/admin/reports');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove review', 'error', '/admin/reports');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const resolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    const key = `report:${id}:${status}`;
    setBusyKey(key);
    try {
      await apiFetch(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await load(true);
      toast(
        status === 'resolved' ? 'Submitted — report resolved' : 'Submitted — report dismissed',
        status === 'resolved' ? 'success' : 'info',
        '/admin/reports'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update report', 'error', '/admin/reports');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const replyTicket = async (id: string) => {
    const text = (replyDrafts[id] || '').trim();
    if (!text) return;
    const key = `ticket:${id}`;
    setBusyKey(key);
    try {
      await apiFetch(`/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ reply: text }) });
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      await load(true);
      toast('Submitted — support ticket reply sent', 'success', '/admin/reports');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send ticket reply', 'error', '/admin/reports');
    } finally {
      setBusyKey((prev) => (prev === key ? null : prev));
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          platformName,
          commissionRatePct: commissionPct,
          kesPerUsd,
          defaultTrialDays,
          offersEnabled,
          allowPublicUploads,
          homepageHeroTitle: heroTitle,
          homepageHeroSubtitle: heroSubtitle,
        }),
      });
      await Promise.all([load(true), refreshBootstrap()]);
      toast('Submitted — global pricing & platform settings saved', 'success', '/admin/settings');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings', 'error', '/admin/settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const savePackage = async (id: string, payload: Record<string, unknown>) => {
    try {
      await apiFetch(`/admin/packages/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      await Promise.all([load(true), refreshBootstrap()]);
      toast('Submitted — package pricing & limits saved', 'success', '/admin/packages');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save package', 'error', '/admin/packages');
    }
  };

  const exportSubscribersCsv = () => {
    if (!data) return;
    const csvCell = (val: string) => {
      const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [
      'email,subscribed_at',
      ...data.newsletterSubscribers.map((s) => `${csvCell(s.email)},${csvCell(s.subscribedAt)}`),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aqili-newsletter-subscribers.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast('Subscribers CSV downloaded', 'success');
  };

  const openAttention = (data?.metrics.pendingSubmissions || 0) + (data?.metrics.openReports || 0);

  const navItems: ConsoleNavItem[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard, to: '/admin' },
    {
      key: 'group-catalog',
      label: 'Catalog',
      icon: BookOpen,
      to: '/admin/books',
      children: [
        { key: 'books', label: 'Books & Ebooks', icon: BookOpen, to: '/admin/books', badge: data?.metrics.publishedBooks || 0 },
        { key: 'audiobooks', label: 'Audiobooks', icon: Headphones, to: '/admin/audiobooks', badge: data?.metrics.publishedAudiobooks || 0 },
        { key: 'moderation', label: 'Review & Pricing', icon: ShieldAlert, to: '/admin/moderation', badge: data?.metrics.pendingSubmissions || 0 },
        { key: 'awards', label: 'Awards & Voting', icon: Trophy, to: '/admin/awards', badge: data?.metrics.openAwards || 0 },
      ],
    },
    {
      key: 'group-revenue',
      label: 'Revenue',
      icon: Wallet,
      to: '/admin/payouts',
      children: [
        { key: 'payouts', label: 'Payouts & Sales', icon: Wallet, to: '/admin/payouts', badge: data?.metrics.pendingPayouts || 0 },
        { key: 'monetization', label: 'Monetization', icon: BadgeCheck, to: '/admin/monetization', badge: data?.metrics.pendingMonetization || 0 },
        { key: 'ads', label: 'Ads & Sponsors', icon: Megaphone, to: '/admin/ads', badge: data?.metrics.pendingAdCampaigns || 0 },
        { key: 'subscriptions', label: 'Subscriptions', icon: CreditCard, to: '/admin/subscriptions' },
        { key: 'packages', label: 'Packages & Tiers', icon: Package, to: '/admin/packages' },
      ],
    },
    {
      key: 'group-people',
      label: 'People',
      icon: Users,
      to: '/admin/users',
      children: [
        { key: 'users', label: 'Clients & Users', icon: Users, to: '/admin/users' },
        { key: 'authors', label: 'Authors', icon: BadgeCheck, to: '/admin/authors' },
        { key: 'admins', label: 'Admins & Roles', icon: ShieldCheck, to: '/admin/admins' },
        { key: 'partners', label: 'Partners', icon: Handshake, to: '/admin/partners', badge: data?.metrics.pendingPartners || 0 },
      ],
    },
    {
      key: 'group-activity',
      label: 'Activity',
      icon: Clock,
      to: '/admin/system',
      children: [
        { key: 'system', label: 'System & Logs', icon: Database, to: '/admin/system' },
        { key: 'reports', label: 'Reports & Support', icon: Flag, to: '/admin/reports', badge: data?.metrics.openReports || 0 },
      ],
    },
    {
      key: 'group-settings',
      label: 'Settings',
      icon: Settings,
      to: '/admin/settings',
      children: [
        { key: 'settings', label: 'Global Settings', icon: Settings, to: '/admin/settings' },
        { key: 'account', label: 'Profile & Billing', icon: CreditCard, to: '/admin/account' },
        { key: 'company', label: 'Company & Growth', icon: Building2, to: '/admin/company' },
      ],
    },
  ];

  const mobileDockItems: ConsoleNavItem[] = [
    { key: 'overview', label: 'Home', icon: LayoutDashboard, to: '/admin' },
    { key: 'books', label: 'Books', icon: BookOpen, to: '/admin/books' },
    { key: 'audiobooks', label: 'Audio', icon: Headphones, to: '/admin/audiobooks' },
    { key: 'payouts', label: 'Sales', icon: Wallet, to: '/admin/payouts' },
  ];

  const favourites: ConsoleFavourite[] = [
    { label: 'Books & Ebooks', color: '#111111', to: '/admin/books' },
    { label: 'Audiobooks', color: '#B35032', to: '/admin/audiobooks' },
    { label: 'System & Logs', color: '#262626', to: '/admin/system' },
    { label: 'Paystack Payouts', color: '#C65D3B', to: '/admin/payouts' },
  ];

  const loginLogs = filteredAudits.filter((l) => l.action === 'auth.login');
  const visitLogs = filteredAudits.filter((l) => l.action === 'page.visit');
  const actionAuditLogs = filteredAudits.filter((l) => l.action !== 'page.visit' && l.action !== 'auth.login');

  const firstName = (user?.name || 'Admin').split(' ')[0];
  const fullPubCount = Math.max(1, data?.metrics.totalPublications || 1);
  const publishedPct = Math.round(((data?.metrics.publishedBooks || 0) + (data?.metrics.publishedAudiobooks || 0)) / fullPubCount * 100);
  const pillBarData = (() => {
    const base = (data?.purchases || []).slice(0, 5).reverse();
    if (base.length >= 2) {
      return base.map((tx) => ({
        label: new Date(tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: Math.max(1, Math.round(tx.netPaidCents / 100)),
      }));
    }
    return [
      { label: 'Books', value: Math.max(1, data?.metrics.publishedBooks || 0) },
      { label: 'Audio', value: Math.max(1, data?.metrics.publishedAudiobooks || 0) },
      { label: 'Queue', value: Math.max(1, data?.metrics.pendingSubmissions || 0) },
      { label: 'Users', value: Math.max(1, data?.metrics.totalUsers || 0) },
      { label: 'Plans', value: Math.max(1, data?.metrics.activeSubscriptions || 0) },
    ];
  })();

  const revTotal = Math.max(1, data?.metrics.grossSalesUsdCents || 1);
  const writerSharePct = Math.round(((data?.metrics.writerEarningsUsdCents || 0) / revTotal) * 100);
  const platformSharePct = Math.max(0, 100 - writerSharePct);

  const salesSeriesData = (data?.purchases || [])
    .slice()
    .reverse()
    .map((tx) => {
      const rate = tx.currency === 'USD' ? 1 : (data?.settings.kesPerUsd || 129);
      return {
        label: new Date(tx.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        writerNet: Number(((tx.writerEarningsCents / rate) / 100).toFixed(2)),
        commission: Number(((tx.commissionAmountCents / rate) / 100).toFixed(2)),
      };
    });

  const isDark = theme === 'dark';
  const catalogBreakdownData = [
    {
      name: 'Ebooks',
      count: (data?.publications || []).filter((p) => p.format === 'ebook').length,
      fill: isDark ? '#C65D3B' : '#111111',
    },
    {
      name: 'Audiobooks',
      count: (data?.publications || []).filter((p) => p.format === 'audiobook').length,
      fill: isDark ? '#B35032' : '#C65D3B',
    },
    {
      name: 'Bundles',
      count: (data?.publications || []).filter((p) => p.format === 'bundle').length,
      fill: isDark ? '#A3A3A3' : '#525252',
    },
    {
      name: 'Pending',
      count: (data?.publications || []).filter((p) => p.status === 'pending_review').length,
      fill: isDark ? '#F87171' : '#DC2626',
    },
  ];

  const payoutStatusChartData = (['paid', 'pending', 'approved', 'rejected'] as const).map((status) => ({
    status: status.charAt(0).toUpperCase() + status.slice(1),
    amountUsd: Number(
      (
        (data?.payouts || [])
          .filter((p) => p.status === status)
          .reduce((s, p) => s + p.amountUsdCents, 0) / 100
      ).toFixed(2)
    ),
    fill: isDark
      ? status === 'paid'
        ? '#4ADE80'
        : status === 'pending'
          ? '#C65D3B'
          : status === 'approved'
            ? '#FFFFFF'
            : '#F87171'
      : status === 'paid'
        ? '#16A34A'
        : status === 'pending'
          ? '#C65D3B'
          : status === 'approved'
            ? '#111111'
            : '#DC2626',
  }));

  const filteredPayouts = (data?.payouts || []).filter((py) =>
    payoutFilter === 'all' ? true : py.status === payoutFilter
  );

  return (
    <ConsoleShell
      portalLabel={isSuperAdmin ? 'Super Admin' : 'Operations Admin'}
      activeSection={section}
      navItems={navItems}
      notificationCount={openAttention}
      notificationTo="/admin/reports"
      favourites={favourites}
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      searchPlaceholder="Search users, catalog, or logs..."
      onRefresh={() => load(false)}
      isRefreshing={isRefreshing}
      lastUpdated={lastUpdated}
      mobileDockItems={mobileDockItems}
      topRightMeta={
        data
          ? `Fee: ${data.settings.commissionRatePct}% · ${data.settings.kesPerUsd} KES/$`
          : 'Loading...'
      }
    >
      {!data ? (
        <div className="py-16 text-center text-[14px] text-[#6C707A]">Loading administration console...</div>
      ) : (
        <>
          {section === 'overview' && (
            <div className="space-y-6">
              {/* Greeting Row + Avatar Strip matching reference image */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div>
                  <h1 className="text-[32px] sm:text-[38px] font-bold tracking-tight leading-[1.08] text-[#111111] dark:text-white">
                    Hello, <span className="text-[#A84A2C] dark:text-[#C65D3B]">{firstName}</span>
                  </h1>
                  <p className="text-[13.5px] text-[#737373] dark:text-[#A3A3A3] mt-1">
                    Monitor revenue, catalog quality, and team activity from one place.
                  </p>
                </div>
                <ConsoleAvatarStrip
                  items={data.users.slice(0, 7).map((u) => ({
                    key: u.id,
                    label: `${u.name} (${u.email})`,
                    initials: u.initials,
                  }))}
                  onClick={() => navigate('/admin/users')}
                  ariaLabel="Open Clients & Users"
                />
              </div>

              {/* 3-Column Bento Row: Balance Statistics | Focal Balance Card | Analytics Arc Gauge */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="lg:col-span-5 console-card rounded-[26px] p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="text-[14px] font-semibold text-[#18181A] dark:text-white">Revenue Statistics</div>
                    <div className="flex items-baseline gap-2.5 mt-2 flex-wrap">
                      <span className="text-[32px] sm:text-[36px] font-extrabold font-mono-num tracking-tight leading-none text-[#18181A] dark:text-white">
                        {formatMoney(data.metrics.grossSalesUsdCents, 'USD')}
                      </span>
                      <span className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">Total volume</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-end">
                    <div className="sm:col-span-2 space-y-2">
                      <div className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#18181A] dark:text-white">
                        <span className="h-6 w-6 rounded-full border border-[#C9C8C2] dark:border-white/25 inline-flex items-center justify-center">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono-num">{platformSharePct}% fee</span>
                      </div>
                      <p className="text-[11.5px] text-[#7B7A74] dark:text-[#8E8E8E] leading-relaxed">
                        {data.metrics.totalPurchases} orders across {data.metrics.totalUsers} accounts
                      </p>
                    </div>
                    <div className="sm:col-span-3">
                      <ConsolePillBarChart data={pillBarData} height={82} />
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.05 }}
                  onClick={() => navigate('/admin/payouts')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') navigate('/admin/payouts');
                  }}
                  className="lg:col-span-4 console-hero-card rounded-[26px] p-6 flex flex-col justify-between min-h-[214px] relative overflow-hidden cursor-pointer transition-transform hover:-translate-y-0.5"
                >
                  <div className="pointer-events-none absolute -right-10 -bottom-12 h-44 w-44 rounded-full bg-white/30 blur-xl" />
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#111111]/70">
                        AQILI PLATFORM LEDGER
                      </div>
                      <div className="text-[28px] font-extrabold font-mono-num mt-3 leading-none text-[#111111]">
                        {formatMoney(data.metrics.platformRevenueUsdCents, 'USD')}
                      </div>
                    </div>
                    <div className="h-8 w-11 rounded-md bg-black/10 border border-black/15 shrink-0" />
                  </div>
                  <div className="space-y-2 relative z-10">
                    <div className="flex items-center gap-3 font-mono-num text-[13px] tracking-[0.18em] text-[#111111]/85">
                      <span>••••</span>
                      <span>••••</span>
                      <span>••••</span>
                      <span className="tracking-normal font-bold">{String(data.metrics.pendingPayouts).padStart(4, '0')}</span>
                    </div>
                    <div className="flex items-end justify-between gap-2 pt-2">
                      <div>
                        <div className="text-[10.5px] font-medium text-[#111111]/70">Writer Net · Pending Payouts</div>
                        <div className="text-[14px] font-bold font-mono-num text-[#111111]">
                          {formatMoney(data.metrics.writerEarningsUsdCents, 'USD')} · {data.metrics.pendingPayouts} open
                        </div>
                      </div>
                      <div className="flex items-center -space-x-2">
                        <span className="h-6 w-6 rounded-full bg-[#111111]/85" />
                        <span className="h-6 w-6 rounded-full bg-white/85" />
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.08 }}
                  className="lg:col-span-3 console-card rounded-[26px] p-6 flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[14px] font-semibold text-[#18181A] dark:text-white">Analytics</div>
                    <button
                      type="button"
                      onClick={() => navigate('/admin/moderation')}
                      aria-label="Open catalog moderation"
                      className="text-[#7B7A74] hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                  <ConsoleArcGauge
                    percentage={Math.min(100, publishedPct)}
                    centerLabel="Published"
                    segments={[
                      { label: 'Published', value: data.metrics.publishedBooks, lightColor: '#16A34A', darkShade: '#4ADE80' },
                      { label: 'Audiobooks', value: data.metrics.publishedAudiobooks, lightColor: '#C65D3B', darkShade: '#C65D3B' },
                      { label: 'Pending', value: Math.max(0, data.metrics.pendingSubmissions), lightColor: '#DC2626', darkShade: '#F87171' },
                    ]}
                  />
                </motion.div>
              </div>

              {/* 2-Column Bento Row: Recent Activity & Transactions | Split Share + Dark CTA Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 console-card rounded-[26px] p-6 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#111111] dark:text-white">Recent Transactions & Activity</h2>
                      <p className="text-[12px] text-[#737373] dark:text-[#A3A3A3]">
                        Latest orders, sign-ins, and moderation events
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/admin/system')}
                      className="text-[12px] font-semibold text-[#111111] dark:text-[#C65D3B] hover:underline cursor-pointer"
                    >
                      View logs
                    </button>
                  </div>
                  <div className="divide-y divide-[#E6E5DF] dark:divide-white/10">
                    {(data.purchases || []).slice(0, 4).map((tx) => (
                      <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="h-10 w-10 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black font-bold text-[12px] flex items-center justify-center shrink-0">
                            {tx.userName.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold text-[#18181A] dark:text-white truncate">
                              {tx.publicationTitle}
                            </div>
                            <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">
                              {tx.userName} · {new Date(tx.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[14px] font-bold font-mono-num text-[#18181A] dark:text-white">
                            {formatMoney(tx.netPaidCents, tx.currency)}
                          </div>
                          <div className="text-[10.5px] text-[#7B7A74] dark:text-[#8E8E8E] capitalize">{tx.status}</div>
                        </div>
                      </div>
                    ))}
                    {data.purchases.length === 0 && (
                      <div className="py-6 text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                        No completed transactions recorded yet.
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-5">
                  <div className="console-card rounded-[26px] p-6 flex flex-col justify-between flex-1 gap-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[15px] font-bold text-[#18181A] dark:text-white">Writer & Platform Split</h2>
                      <button
                        type="button"
                        onClick={() => navigate('/admin/settings')}
                        aria-label="Adjust split"
                        className="text-[#7B7A74] hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <div className="text-[30px] font-extrabold font-mono-num leading-none text-[#18181A] dark:text-white">
                          {writerSharePct}%
                        </div>
                        <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">Writer Share</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[30px] font-extrabold font-mono-num leading-none text-[#18181A] dark:text-white">
                          {platformSharePct}%
                        </div>
                        <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">Platform Fee</div>
                      </div>
                    </div>
                    <div className="flex gap-2 h-8">
                      <div
                        className="rounded-xl bg-[#111111] dark:bg-white transition-all"
                        style={{ width: `${Math.max(12, writerSharePct)}%` }}
                      />
                      <div
                        className="rounded-xl bg-[#C65D3B] dark:bg-[#C65D3B] transition-all"
                        style={{ width: `${Math.max(12, platformSharePct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="console-cta-card rounded-[26px] p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="h-11 w-11 rounded-2xl bg-white/12 flex items-center justify-center shrink-0">
                        <Sparkles className="h-5 w-5 text-white" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[15px] font-bold text-white truncate">Activity & Settings</div>
                        <div className="text-[12px] text-white/70 truncate">
                          {loginLogs.length} logins · {visitLogs.length} visits tracked
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/admin/system')}
                      className="h-10 px-4 rounded-full bg-white text-[#18181A] dark:text-black text-[12.5px] font-semibold shrink-0 cursor-pointer hover:opacity-90"
                    >
                      Open Logs
                    </button>
                  </div>
                </div>
              </div>

              {/* Books & Audiobooks Quick Shelf */}
              <section className="console-card rounded-[26px] p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[16px] font-bold text-[#18181A] dark:text-white">
                      Books & Audiobooks Catalog ({data.publications.length})
                    </h2>
                    <p className="text-[12px] text-[#7B7A74] dark:text-[#8E8E8E]">
                      {data.metrics.publishedBooks} ebooks · {data.metrics.publishedAudiobooks} audiobooks · {data.metrics.pendingSubmissions} awaiting review
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {([
                      { key: 'all', label: 'All' },
                      { key: 'ebook', label: 'Books' },
                      { key: 'audiobook', label: 'Audiobooks' },
                    ] as const).map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setOverviewShelfTab(t.key)}
                        className={`h-8 px-3 rounded-full text-[11.5px] font-semibold cursor-pointer transition ${
                          overviewShelfTab === t.key
                            ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                            : 'bg-[#ECEBE6] dark:bg-white/8 text-[#5B5A55] dark:text-[#D4D4D4]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => navigate('/admin/books')}
                      className="h-8 px-3 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[11.5px] font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      Open Catalog
                    </button>
                  </div>
                </div>

                {overviewShelfPubs.length === 0 ? (
                  <div className="py-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                    No publications found for this filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {overviewShelfPubs.slice(0, 4).map((pub) => (
                      <button
                        key={pub.id}
                        type="button"
                        onClick={() => setInspectingPubId(pub.id)}
                        className="group text-left rounded-2xl border border-[#E2E1DC] dark:border-white/12 bg-white dark:bg-white/[0.04] overflow-hidden flex flex-col hover:border-[#C65D3B] dark:hover:border-[#C65D3B] transition cursor-pointer"
                      >
                        <div className="relative">
                          <BookCover pub={pub} aspect="portrait" className="dark:grayscale" />
                        </div>
                        <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#737373] dark:text-[#A3A3A3] mb-1">
                              {pub.format === 'audiobook' ? (
                                <Headphones className="h-3 w-3 text-[#C65D3B]" />
                              ) : (
                                <BookOpen className="h-3 w-3 text-[#C65D3B]" />
                              )}
                              <span>{pub.format}</span>
                            </div>
                            <div className="text-[12.5px] font-bold text-[#111111] dark:text-white line-clamp-1">
                              {pub.title}
                            </div>
                            <div className="text-[11px] text-[#737373] dark:text-[#A3A3A3] truncate">
                              {pub.authorName}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#E6E5DF] dark:border-white/10">
                            <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold capitalize ${getPubStatusBadge(pub.status)}`}>
                              {pub.status.replace('_', ' ')}
                            </span>
                            <span className="text-[11px] font-mono-num font-bold text-[#111111] dark:text-white">
                              {pub.isFree ? 'Free' : formatMoney(pub.priceUsdCents, 'USD')}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Collapsible Detailed Charts Section (kept collapsed to keep Overview calm) */}
              <ConsoleCollapsibleSection
                title="Detailed Revenue & Format Analytics"
                subtitle="Expand to inspect time-series revenue flow and catalog mix"
                defaultOpen={false}
              >
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
                  <div className="xl:col-span-3 rounded-2xl p-4 bg-white dark:bg-white/[0.03] border border-[#E2E1DC] dark:border-white/10">
                    <ChartContainer config={{
                      writerNet: { label: 'Writer Net', color: isDark ? '#FFFFFF' : '#111111' },
                      commission: { label: 'Commission', color: '#C65D3B' },
                    }} className="h-[220px] w-full">
                      <AreaChart data={salesSeriesData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="admNetGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={isDark ? '#FFFFFF' : '#111111'} stopOpacity={0.28} />
                            <stop offset="95%" stopColor={isDark ? '#FFFFFF' : '#111111'} stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="admCommGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#C65D3B" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#C65D3B" stopOpacity={0.04} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.22} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} />
                        <YAxis tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent valueFormatter={(v) => `$${v.toFixed(2)}`} />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Area type="monotone" dataKey="writerNet" stackId="1" stroke={isDark ? '#FFFFFF' : '#111111'} strokeWidth={2} fill="url(#admNetGrad)" />
                        <Area type="monotone" dataKey="commission" stackId="1" stroke="#C65D3B" strokeWidth={2} fill="url(#admCommGrad)" />
                      </AreaChart>
                    </ChartContainer>
                  </div>

                  <div className="xl:col-span-2 rounded-2xl p-4 bg-white dark:bg-white/[0.03] border border-[#E2E1DC] dark:border-white/10">
                    <ChartContainer config={{
                      count: { label: 'Titles', color: '#C65D3B' },
                    }} className="h-[220px] w-full">
                      <BarChart data={catalogBreakdownData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.22} />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} />
                        <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent valueFormatter={(v) => `${v} titles`} />} />
                        <Bar dataKey="count" radius={[10, 10, 0, 0]} maxBarSize={38}>
                          {catalogBreakdownData.map((entry) => (
                            <Cell key={entry.name} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  </div>
                </div>
              </ConsoleCollapsibleSection>
            </div>
          )}

          {section === 'admins' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-[26px] font-bold tracking-tight">Admins & RBAC Role Control</h1>
                <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4] mt-1">
                  Configure the first Super Admin on the API service. Once signed in, Super Admins can provision administrators and assign granular permissions.
                </p>
              </div>

              {isSuperAdmin ? (
                <form onSubmit={handleCreateAdmin} className="rounded-2xl card-tint-lavender p-6 space-y-5">
                  <div>
                    <h2 className="text-[17px] font-bold">Provision New Administrator</h2>
                    <p className="text-[12px] text-[#626268] dark:text-[#A19D97] mt-0.5">
                      {sysData?.integrations.databaseConfigured
                        ? 'Database connected — the administrator is stored in AQILI profiles.'
                        : 'Database not configured — local development account is active.'}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11.5px] font-semibold mb-1.5">Full Name {promoteExistingAdmin && <span className="font-normal text-[#626268]">(optional if promoting)</span>}</label>
                      <input type="text" required={!promoteExistingAdmin} minLength={promoteExistingAdmin ? 0 : 2} value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} placeholder="e.g. Nadia Wanjiru" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold mb-1.5">Work Email</label>
                      <input type="email" required value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} placeholder="nadia@company.com" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-[11.5px] font-semibold mb-1.5">{promoteExistingAdmin ? 'Password (leave blank to keep)' : 'Temporary Password'}</label>
                      <PasswordInput
                        required={!promoteExistingAdmin}
                        minLength={newAdminPassword ? 8 : undefined}
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        placeholder={promoteExistingAdmin ? 'Keep existing or min 8 chars' : 'Min 8 characters'}
                        inputClassName={`${inputCls} pr-11`}
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 text-[12.5px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoteExistingAdmin}
                      onChange={(e) => setPromoteExistingAdmin(e.target.checked)}
                      className="mt-0.5 accent-[#222224] dark:accent-white"
                    />
                    <span>
                      <strong>Promote existing account if email already exists</strong> — grants admin access while keeping their writer/reader account and password intact.
                    </span>
                  </label>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-2">Assign Admin Role(s)</label>
                    <AqiliRolePicker selected={newAdminRoles} onChange={setNewAdminRoles} allowedRoles={ADMIN_ROLE_LIST} />
                  </div>
                  <button
                    type="submit"
                    disabled={creatingAdmin}
                    className="h-10 px-6 rounded-xl bg-[#111111] hover:opacity-90 dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {creatingAdmin ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    {creatingAdmin ? 'Submitting…' : promoteExistingAdmin ? 'Create or Promote Admin' : 'Create Administrator'}
                  </button>
                </form>
              ) : (
                <div className="rounded-2xl card-tint-amber p-5 text-[13px]">
                  You are signed in as an Operations Admin. Only a <strong>Super Admin</strong> can create new administrators or change role assignments.
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-[16px] font-bold">Active Administrators ({adminUsers.length})</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {adminUsers.map((adm, idx) => (
                    <LayeredShowcaseCard
                      key={adm.id}
                      bannerStyle={BANNER_GRADIENTS[idx % BANNER_GRADIENTS.length]}
                      eyebrow={`${adm.status.toUpperCase()} · ${adm.email}`}
                      title={adm.name}
                      footerLeft={
                        <span className="text-[11px] font-semibold text-[#5A5E68] dark:text-[#C5C3CE]">
                          {adm.roles.map((r) => ROLE_META[r]?.label || r).join(' · ')}
                        </span>
                      }
                      footerRight={
                        isSuperAdmin ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser(adm);
                                setEditingRoles([...adm.roles]);
                              }}
                              className="h-7 px-2.5 rounded-lg bg-[#222224] text-white dark:bg-white dark:text-black text-[11px] font-semibold cursor-pointer"
                            >
                              Roles
                            </button>
                            {adm.id !== user.id && (
                              <button
                                type="button"
                                onClick={() => void toggleUserStatus(adm)}
                                className="h-7 px-2.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer"
                              >
                                {adm.status === 'active' ? 'Suspend' : 'Restore'}
                              </button>
                            )}
                          </div>
                        ) : undefined
                      }
                    />
                  ))}
                </div>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-hidden">
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10 text-[12.5px]">
                  {[
                    { role: 'Super Admin', perms: ['Admins: Full', 'Settings: Full', 'Payouts: Full', 'Catalog: Full'] },
                    { role: 'Operations Admin', perms: ['Admins: —', 'Settings: Limited', 'Payouts: Full', 'Catalog: Full'] },
                    { role: 'Finance Admin', perms: ['Admins: —', 'Settings: —', 'Payouts: Full', 'Catalog: Read'] },
                    { role: 'Content Moderator', perms: ['Admins: —', 'Settings: —', 'Payouts: —', 'Catalog: Full'] },
                  ].map((row) => (
                    <div key={row.role} className="p-4 space-y-2">
                      <div className="font-bold text-[#18181A] dark:text-white">{row.role}</div>
                      <div className="flex flex-wrap gap-1.5 text-[11px] text-[#5B5A55] dark:text-[#D4D4D4]">
                        {row.perms.map((perm) => (
                          <span key={perm} className="px-2 py-0.5 rounded-full console-badge-soft">{perm}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Create Admins & Roles</th>
                        <th className="py-3 px-4">Global Settings</th>
                        <th className="py-3 px-4">Payouts & Pricing</th>
                        <th className="py-3 px-4">Catalog & Reports</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8">
                      <tr><td className="py-3 px-4 font-bold">Super Admin</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td></tr>
                      <tr><td className="py-3 px-4 font-bold">Operations Admin</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 text-[#7B7A74] dark:text-[#A3A3A3]">Limited</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td></tr>
                      <tr><td className="py-3 px-4 font-bold">Finance Admin</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td><td className="py-3 px-4 text-[#7B7A74] dark:text-[#A3A3A3]">Read</td></tr>
                      <tr><td className="py-3 px-4 font-bold">Content Moderator</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 text-[#8E8D87] dark:text-[#737373]">—</td><td className="py-3 px-4 font-semibold text-[#18181A] dark:text-white">Full</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'users' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
                    Clients & Users ({filteredUsers.length})
                  </h1>
                  <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                    Inspect account profiles, manage RBAC roles, suspend access, or revoke accounts.
                  </p>
                </div>
                <AqiliSelect
                  value={roleFilter}
                  onChange={setRoleFilter}
                  className="w-full sm:w-48"
                  options={[
                    { value: 'all', label: 'Role: All' },
                    { value: 'reader', label: 'Readers' },
                    { value: 'writer', label: 'Writers' },
                    { value: 'super_admin', label: 'Super Admins' },
                    { value: 'admin', label: 'Admins' },
                    { value: 'finance_admin', label: 'Finance Admins' },
                    { value: 'content_moderator', label: 'Moderators' },
                  ]}
                />
              </div>

              <div className="console-card rounded-[24px] overflow-hidden">
                {/* Mobile card stack */}
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                  {filteredUsers.map((u) => (
                    <div key={u.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-9 w-9 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black font-bold text-[11px] flex items-center justify-center shrink-0">
                            {u.initials}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold text-[14px] text-[#18181A] dark:text-white truncate">{u.name}</div>
                            <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{u.email}</div>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize shrink-0 ${getUserStatusBadge(u.status)}`}>
                          {u.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {u.roles.map((r) => (
                          <span key={r} className="console-badge-soft px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize">
                            {r.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setInspectingUserId(u.id)}
                        className="w-full h-9 rounded-full bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" /> Inspect Account
                      </button>
                    </div>
                  ))}
                </div>

                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                        <th className="py-3.5 px-5 font-semibold">Client</th>
                        <th className="py-3.5 px-4 font-semibold">Email</th>
                        <th className="py-3.5 px-4 font-semibold">Roles</th>
                        <th className="py-3.5 px-4 font-semibold">Status</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8">
                      {filteredUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                          <td className="py-3.5 px-5 font-semibold">
                            <div className="flex items-center gap-2.5">
                              <span className="h-8 w-8 rounded-full bg-[#222224] dark:bg-white text-white dark:text-black font-bold text-[10.5px] flex items-center justify-center shrink-0">
                                {u.initials}
                              </span>
                              <span className="text-[#18181A] dark:text-white">{u.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[#7B7A74] dark:text-[#A3A3A3]">{u.email}</td>
                          <td className="py-3.5 px-4 text-[11.5px] capitalize">
                            <div className="flex flex-wrap gap-1">
                              {u.roles.map((r) => (
                                <span key={r} className="console-badge-soft px-2 py-0.5 rounded-full text-[10.5px] font-semibold capitalize">
                                  {r.replace('_', ' ')}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-[12px]">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${getUserStatusBadge(u.status)}`}>
                              {u.status}
                            </span>
                            {u.status === 'revoked' && u.revokedReason && (
                              <div className="text-[10.5px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1 max-w-[200px] truncate" title={u.revokedReason}>
                                {u.revokedReason}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectingUserId(u.id)}
                              className="h-8 px-3 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[11.5px] font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              Inspect
                            </button>
                            {isSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUser(u);
                                  setEditingRoles([...u.roles]);
                                }}
                                className="h-8 px-3 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-semibold cursor-pointer"
                              >
                                Roles
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'authors' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
                  Authors & Publishers ({data.authors.length})
                </h1>
                <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                  Manage verification badges, inspect each author&apos;s books & audiobooks, and review follower reach.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {data.authors.map((a, idx) => (
                  <LayeredShowcaseCard
                    key={a.id}
                    onClick={() => setInspectingAuthorId(a.id)}
                    bannerStyle={
                      isDark
                        ? `linear-gradient(135deg, #262626 0%, ${idx % 2 === 0 ? '#404040' : '#171717'} 100%)`
                        : `linear-gradient(135deg, ${idx % 2 === 0 ? '#111111' : '#C65D3B'} 0%, ${idx % 2 === 0 ? '#B35032' : '#262626'} 100%)`
                    }
                    eyebrow={`${a.location} · ${a.verified ? 'VERIFIED' : 'UNVERIFIED'}`}
                    title={a.name}
                    footerLeft={
                      <div className="flex items-center gap-2 min-w-0">
                        <AuthorAvatar author={a} size="xs" ring />
                        <span className="font-mono-num text-[11.5px] text-[#5B5A55] dark:text-[#B5B5B5] truncate">
                          {a.publicationsCount} titles · {a.followersCount.toLocaleString()} fol.
                        </span>
                      </div>
                    }
                    footerRight={
                      <button
                        type="button"
                        disabled={busyKey === `author-verify:${a.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleAuthorVerified(a);
                        }}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                          a.verified
                            ? 'console-badge-verified'
                            : 'bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white'
                        }`}
                      >
                        {busyKey === `author-verify:${a.id}` && <Loader2 className="h-3 w-3 animate-spin" />}
                        {busyKey === `author-verify:${a.id}` ? '…' : a.verified ? 'Verified' : 'Verify'}
                      </button>
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {(section === 'books' || section === 'audiobooks' || section === 'moderation') && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div>
                  <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
                    {section === 'books'
                      ? `Books & Ebooks (${filteredPubs.length})`
                      : section === 'audiobooks'
                        ? `Audiobooks (${filteredPubs.length})`
                        : `Catalog & Pricing (${filteredPubs.length})`}
                  </h1>
                  <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                    {section === 'books'
                      ? 'Browse every ebook and bundle, check cover art and pricing, and open the review drawer to publish or moderate.'
                      : section === 'audiobooks'
                        ? 'Inspect narrated audiobooks, runtime metadata, payment gates, and hero showcase placements.'
                        : 'Paid ebooks and audiobooks require confirmed payment before publishing live. Click any title to open full controls.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AqiliSelect
                    value={pubStatusFilter}
                    onChange={setPubStatusFilter}
                    className="w-44"
                    options={[
                      { value: 'all', label: 'Status: All' },
                      { value: 'published', label: 'Published' },
                      { value: 'pending_review', label: 'Pending Review' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'rejected', label: 'Rejected' },
                      { value: 'suspended', label: 'Suspended' },
                      { value: 'unpublished', label: 'Unpublished' },
                    ]}
                  />
                  <div className="inline-flex items-center p-1 rounded-full console-card">
                    <button
                      type="button"
                      onClick={() => setCatalogViewMode('grid')}
                      aria-label="Grid view"
                      className={`h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition ${
                        catalogViewMode === 'grid'
                          ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                          : 'text-[#7B7A74] dark:text-[#A3A3A3]'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCatalogViewMode('table')}
                      aria-label="Table view"
                      className={`h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition ${
                        catalogViewMode === 'table'
                          ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                          : 'text-[#7B7A74] dark:text-[#A3A3A3]'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* KPI Folder Summary */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <FolderCard
                  tint="sky"
                  title="Ebooks"
                  value={data.metrics.publishedBooks}
                  meta="Published books"
                  onClick={() => navigate('/admin/books')}
                />
                <FolderCard
                  tint="lavender"
                  title="Audiobooks"
                  value={data.metrics.publishedAudiobooks}
                  meta="Published audio"
                  onClick={() => navigate('/admin/audiobooks')}
                />
                <FolderCard
                  tint="amber"
                  title="Pending Review"
                  value={data.metrics.pendingSubmissions}
                  meta="Needs moderation"
                  onClick={() => {
                    setPubStatusFilter('pending_review');
                    navigate('/admin/moderation');
                  }}
                />
                <FolderCard
                  tint="rose"
                  title="Total Catalog"
                  value={data.publications.length}
                  meta={`${(data.metrics.flaggedAiCount || 0) + (data.metrics.copyrightStruckCount || 0)} flagged`}
                  onClick={() => {
                    setPubStatusFilter('all');
                    setCatalogFormatFilter('all');
                  }}
                />
              </div>

              {/* Format Switcher Pills on Moderation view */}
              {section === 'moderation' && (
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { key: 'all', label: 'All Formats' },
                    { key: 'ebook', label: 'Books & Ebooks' },
                    { key: 'audiobook', label: 'Audiobooks' },
                    { key: 'bundle', label: 'Bundles' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setCatalogFormatFilter(tab.key)}
                      className={`h-8 px-3.5 rounded-full text-[11.5px] font-semibold cursor-pointer transition ${
                        catalogFormatFilter === tab.key
                          ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                          : 'console-card text-[#5B5A55] dark:text-[#B5B5B5]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}

              {filteredPubs.length === 0 ? (
                <div className="console-card rounded-[24px] p-12 text-center space-y-2">
                  {section === 'audiobooks' ? (
                    <Headphones className="h-10 w-10 mx-auto text-[#7B7A74] dark:text-[#A3A3A3]" />
                  ) : (
                    <BookOpen className="h-10 w-10 mx-auto text-[#7B7A74] dark:text-[#A3A3A3]" />
                  )}
                  <div className="text-[15px] font-bold text-[#18181A] dark:text-white">No matching publications</div>
                  <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                    Try clearing the search query or switching the status filter.
                  </p>
                </div>
              ) : catalogViewMode === 'grid' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredPubs.map((pub) => {
                    const requiresPaymentGate = !pub.isFree && pub.priceUsdCents > 0;
                    const blockedFromPublish = requiresPaymentGate && !pub.paymentConfirmed;
                    return (
                      <div
                        key={pub.id}
                        className="group console-card rounded-[24px] overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => setInspectingPubId(pub.id)}
                          className="relative w-full text-left cursor-pointer"
                        >
                          <BookCover pub={pub} aspect="portrait" className="dark:grayscale" />
                          {pub.featuredRank && (
                            <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white text-[#18181A] text-[10px] font-bold font-mono-num shadow-sm">
                              Hero #{pub.featuredRank}
                            </span>
                          )}
                        </button>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECEBE6] dark:bg-white/10 text-[#3F3D39] dark:text-white/90 text-[10px] font-bold uppercase tracking-wider">
                                {pub.format === 'audiobook' ? (
                                  <Headphones className="h-2.5 w-2.5 text-[#C65D3B]" />
                                ) : (
                                  <BookOpen className="h-2.5 w-2.5 text-[#C65D3B]" />
                                )}
                                {pub.format}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${getPubStatusBadge(pub.status)}`}>
                                {pub.status.replace('_', ' ')}
                              </span>
                              {blockedFromPublish && (
                                <span className="console-badge-outline px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                  Payment Pending
                                </span>
                              )}
                              {pub.humanAuthenticityStatus === 'verified_human' && (
                                <span className="console-badge-soft px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                  Human
                                </span>
                              )}
                              {pub.copyrightStatus === 'struck' && (
                                <span className="console-badge-outline px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                  Struck
                                </span>
                              )}
                            </div>

                            <h3 className="text-[14.5px] font-bold text-[#18181A] dark:text-white line-clamp-1">
                              {pub.title}
                            </h3>
                            <p className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">
                              {pub.authorName} · {pub.category}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-[#E2E1DC] dark:border-white/10 space-y-2.5">
                            <div className="flex items-center justify-between text-[12px]">
                              <span className="font-mono-num font-extrabold text-[#18181A] dark:text-white">
                                {pub.isFree ? 'Free' : formatMoney(pub.priceUsdCents, 'USD')}
                              </span>
                              <span className="text-[#7B7A74] dark:text-[#A3A3A3] font-mono-num text-[11px]">
                                {pub.format === 'audiobook'
                                  ? formatDurationShort(pub.totalDurationSec)
                                  : `${pub.pages || 0} pages`}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInspectingPubId(pub.id)}
                              className="w-full h-9 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" /> Review & Manage
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="console-card rounded-[24px] overflow-hidden">
                  {/* Mobile cards even when Table toggle is active */}
                  <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                    {filteredPubs.map((pub) => (
                      <div key={pub.id} className="p-4 flex gap-3 items-start">
                        <div className="w-14 shrink-0 rounded-xl overflow-hidden border border-[#E2E1DC] dark:border-white/15">
                          <BookCover pub={pub} aspect="portrait" className="dark:grayscale" />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="font-bold text-[14px] text-[#18181A] dark:text-white truncate">{pub.title}</div>
                          <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{pub.authorName} · {pub.format}</div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${getPubStatusBadge(pub.status)}`}>
                              {pub.status.replace('_', ' ')}
                            </span>
                            <span className="text-[11.5px] font-mono-num font-bold text-[#18181A] dark:text-white">
                              {pub.isFree ? 'Free' : formatMoney(pub.priceUsdCents, 'USD')}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectingPubId(pub.id)}
                            className="h-8 px-3.5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-semibold cursor-pointer mt-1"
                          >
                            Review
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop clean table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                          <th className="py-3.5 px-5 font-semibold">Title</th>
                          <th className="py-3.5 px-4 font-semibold">Format</th>
                          <th className="py-3.5 px-4 font-semibold">Status</th>
                          <th className="py-3.5 px-4 font-semibold">Payment</th>
                          <th className="py-3.5 px-4 font-semibold">Price</th>
                          <th className="py-3.5 px-4 font-semibold">Hero</th>
                          <th className="py-3.5 px-5 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8">
                        {filteredPubs.map((pub) => (
                          <tr key={pub.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                            <td className="py-3 px-5">
                              <div className="flex items-center gap-3 min-w-[200px]">
                                <div className="w-10 shrink-0 rounded-lg overflow-hidden border border-[#E2E1DC] dark:border-white/15">
                                  <BookCover pub={pub} aspect="portrait" className="dark:grayscale" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-[#18181A] dark:text-white truncate max-w-[220px]">{pub.title}</div>
                                  <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{pub.authorName}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 capitalize text-[12px] text-[#5B5A55] dark:text-[#D4D4D4]">
                              <span className="inline-flex items-center gap-1.5">
                                {pub.format === 'audiobook' ? <Headphones className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                                {pub.format}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize ${getPubStatusBadge(pub.status)}`}>
                                {pub.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-[12px]">
                              {pub.isFree ? (
                                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Free edition</span>
                              ) : pub.paymentConfirmed ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#18181A] dark:text-white">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[#7B7A74] dark:text-[#A3A3A3]">
                                  <AlertCircle className="h-3.5 w-3.5" /> Pending
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono-num font-bold text-[#18181A] dark:text-white">
                              {pub.isFree ? 'Free' : formatMoney(pub.priceUsdCents, 'USD')}
                            </td>
                            <td className="py-3 px-4 font-mono-num text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">
                              {pub.featuredRank ? `Slot ${pub.featuredRank}` : '—'}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <button
                                type="button"
                                onClick={() => setInspectingPubId(pub.id)}
                                className="h-8 px-3.5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                              >
                                <SlidersHorizontal className="h-3 w-3" /> Review
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {section === 'awards' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">Awards & Writer Voting</h1>
                  <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
                    Launch award categories, nominate writers, track live community votes, and declare official winners.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAwardsPreviewOpen(true)}
                  className="h-9 px-4 rounded-xl border border-[#E2E4EC] dark:border-[#2C2C36] bg-white dark:bg-[#1B1B22] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trophy className="h-3.5 w-3.5" /> Live Standings Popup
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <FolderCard tint="amber" title="Total Awards" value={(data.awards || []).length} meta="Contestant categories" />
                <FolderCard tint="mint" title="Open Polls" value={(data.awards || []).filter((a) => a.status === 'open').length} meta="USD $2 / KES 20 per vote" />
                <FolderCard tint="peach" title="Votes Cast" value={(data.awards || []).reduce((s, a) => s + a.totalVotes, 0).toLocaleString()} meta="Paid & verified" />
                <FolderCard
                  tint="sky"
                  title="Prize & Writer Fund"
                  value={`$${((data.awards || []).reduce((s, a) => s + (a.totalRaisedUsdCents || 0), 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  meta={`KES ${Math.round((data.awards || []).reduce((s, a) => s + (a.totalRaisedKesCents || 0), 0) / 100).toLocaleString()} equivalent`}
                />
              </div>

              {/* Create Award Form */}
              <form onSubmit={handleCreateAward} className="rounded-2xl card-tint-lavender p-6 space-y-5">
                <div>
                  <h2 className="text-[17px] font-bold flex items-center gap-2">
                    <Plus className="h-4 w-4 text-[#5B5A55] dark:text-[#D4D4D4]" /> Create New Award Category
                  </h2>
                  <p className="text-[12px] text-[#626268] dark:text-[#A19D97] mt-0.5">
                    Select at least two writers to open reader voting immediately.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-2">
                    <label className="block text-[11.5px] font-semibold mb-1.5">Award Title</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={awardTitle}
                      onChange={(e) => setAwardTitle(e.target.value)}
                      placeholder="e.g. Debut Author of the Year"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1.5">Category</label>
                    <AqiliSelect
                      value={awardCategory}
                      onChange={setAwardCategory}
                      options={AWARD_CATEGORIES.map((c) => ({ value: c, label: c }))}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1.5">Season</label>
                    <input
                      type="text"
                      required
                      value={awardSeason}
                      onChange={(e) => setAwardSeason(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-start">
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1.5">Vote Price (USD)</label>
                    <input
                      type="number"
                      min={0.5}
                      max={100}
                      step={0.5}
                      required
                      value={awardVotePriceUsd}
                      onChange={(e) => setAwardVotePriceUsd(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1.5">Vote Price (KES)</label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      required
                      value={awardVotePriceKes}
                      onChange={(e) => setAwardVotePriceKes(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11.5px] font-semibold mb-1.5">Contestant Gift / Prize Note</label>
                    <input
                      type="text"
                      value={awardPrizeGift}
                      onChange={(e) => setAwardPrizeGift(e.target.value)}
                      placeholder="e.g. Cash prize, gift hamper & publishing grant"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-semibold mb-1.5">Closing Date (optional)</label>
                    <AqiliDatePicker value={awardClosesAt} onChange={setAwardClosesAt} label="Pick date" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold mb-1.5">Description</label>
                  <input
                    type="text"
                    value={awardDesc}
                    onChange={(e) => setAwardDesc(e.target.value)}
                    placeholder="Short editorial citation explaining what readers are voting for..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="block text-[11.5px] font-semibold mb-2">Nominated Writers ({awardNominees.length} selected)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    {data.authors.map((a) => {
                      const checked = awardNominees.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            setAwardNominees((prev) =>
                              prev.includes(a.id) ? prev.filter((id) => id !== a.id) : [...prev, a.id]
                            )
                          }
                          className={`rounded-xl p-2.5 border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#222224]/10 dark:bg-white/15 border-[#222224] dark:border-white'
                              : 'bg-white/70 dark:bg-black/20 border-black/10 dark:border-white/10'
                          }`}
                        >
                          <AuthorAvatar author={a} size="xs" ring />
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold truncate">{a.name}</div>
                            <div className="text-[10.5px] text-[#6C707A] truncate">{a.publicationsCount} works</div>
                          </div>
                          {checked && <Check className="h-3.5 w-3.5 text-[#5B5A55] dark:text-[#D4D4D4] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingAward}
                  className="h-10 px-6 rounded-xl bg-[#111111] hover:opacity-90 dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {creatingAward ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />}
                  {creatingAward ? 'Submitting…' : 'Launch Award & Open Voting'}
                </button>
              </form>

              {/* Active & Past Awards Management Cards */}
              <div className="space-y-5">
                {(data.awards || []).map((award) => {
                  const palette = isDark ? AWARD_BAR_COLORS_DARK : AWARD_BAR_COLORS_LIGHT;
                  const chartRows = award.nominees.map((n, idx) => ({
                    name: n.author.name.split(' ')[0],
                    votes: n.votes,
                    fill: n.isWinner ? (isDark ? '#FFFFFF' : '#222224') : palette[idx % palette.length],
                  }));
                  return (
                    <div key={award.id} className="rounded-2xl card-tint-neutral p-6 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEF3] dark:border-[#24242D] pb-4">
                        <div>
                          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em]">
                            <span className="text-[#5B5A55] dark:text-[#D4D4D4]">{award.category}</span>
                            <span>·</span>
                            <span className="text-[#6C707A]">{award.season}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              ${((award.votePriceUsdCents || 200) / 100).toFixed(2)} / KES {Math.round((award.votePriceKesCents || 2000) / 100)}
                            </span>
                            <span>·</span>
                            <span className="text-[#18181A] dark:text-white font-mono-num">
                              ${((award.totalRaisedUsdCents || 0) / 100).toFixed(2)} · KES {Math.round((award.totalRaisedKesCents || 0) / 100).toLocaleString()} raised
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.06em] ${award.status === 'open' ? 'console-badge-solid' : 'console-badge-soft'}`}>
                              {award.status}
                            </span>
                          </div>
                          <h3 className="text-[20px] font-bold mt-1">{award.title}</h3>
                          <p className="text-[12.5px] text-[#6C707A] dark:text-[#9E9AA4] mt-0.5">{award.description}</p>
                          {award.prizeGiftNote && (
                            <p className="text-[12px] font-medium text-[#5B5A55] dark:text-[#D4D4D4] mt-1">
                              Prize & Writer Gift: {award.prizeGiftNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handlePatchAward(
                                award.id,
                                { status: award.status === 'open' ? 'closed' : 'open' },
                                award.status === 'open' ? 'Voting closed' : 'Voting reopened'
                              )
                            }
                            className="h-8 px-3 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11.5px] font-semibold cursor-pointer"
                          >
                            {award.status === 'open' ? 'Close Poll' : 'Reopen Poll'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteAward(award.id)}
                            className="h-8 px-3 rounded-full console-badge-outline text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
                        <div className="space-y-2.5">
                          {award.nominees.map((nominee) => (
                            <div
                              key={nominee.author.id}
                              className="flex items-center justify-between gap-3 rounded-xl p-3 bg-[#F0EFEA] dark:bg-white/[0.06]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <AuthorAvatar author={nominee.author} size="sm" ring />
                                <div className="min-w-0">
                                  <div className="text-[13px] font-bold flex items-center gap-1.5 truncate">
                                    <span>{nominee.author.name}</span>
                                    {nominee.isWinner && <Crown className="h-3.5 w-3.5 text-[#18181A] dark:text-white shrink-0" />}
                                  </div>
                                  <div className="text-[11.5px] text-[#6C707A] font-mono-num">
                                    {nominee.votes} votes · {nominee.sharePct}%
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void handlePatchAward(
                                    award.id,
                                    { winnerAuthorId: nominee.isWinner ? null : nominee.author.id },
                                    nominee.isWinner
                                      ? 'Winner cleared'
                                      : `${nominee.author.name} declared winner`
                                  )
                                }
                                className={`h-7 px-3 rounded-full text-[11px] font-semibold cursor-pointer ${
                                  nominee.isWinner
                                    ? 'console-badge-solid'
                                    : 'bg-[#222224] text-white dark:bg-white dark:text-black hover:opacity-90'
                                }`}
                              >
                                {nominee.isWinner ? 'Winner ✓' : 'Declare Winner'}
                              </button>
                            </div>
                          ))}
                        </div>

                        <ChartContainer config={AWARD_CHART_CONFIG} className="h-[220px] w-full">
                          <BarChart data={chartRows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                            <CartesianGrid horizontal={false} strokeDasharray="3 3" opacity={0.3} />
                            <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                            <YAxis dataKey="name" type="category" width={72} tickLine={false} axisLine={false} />
                            <ChartTooltip content={<ChartTooltipContent valueFormatter={(v) => `${v} votes`} />} />
                            <Bar dataKey="votes" radius={[0, 8, 8, 0]} maxBarSize={24}>
                              {chartRows.map((entry, idx) => (
                                <Cell key={`${entry.name}-${idx}`} fill={entry.fill} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ChartContainer>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'packages' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[26px] font-bold tracking-tight">Writer Packages & Pricing Control</h1>
                <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
                  Updates propagate immediately to the public Pricing page and Writer Studio subscriptions.
                </p>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {data.packages.map((pkg, i) => (
                  <PackagePricingEditor
                    key={pkg.id}
                    pkg={pkg}
                    tintClass={i % 2 === 0 ? 'card-tint-sky' : 'card-tint-peach'}
                    onSave={savePackage}
                  />
                ))}
              </div>
            </div>
          )}

          {section === 'subscriptions' && (
            <div className="space-y-5">
              <div>
                <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
                  Writer Subscriptions & Trials ({data.subscriptions.length})
                </h1>
                <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                  Extend active trials, activate accounts, or suspend subscriptions.
                </p>
              </div>
              <div className="console-card rounded-[24px] overflow-hidden">
                <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                  {data.subscriptions.map((sub) => (
                    <div key={sub.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[14px] text-[#18181A] dark:text-white truncate">{sub.packageName}</div>
                          <div className="font-mono-num text-[11px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{sub.writerId}</div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize shrink-0 ${sub.status === 'active' ? 'console-badge-verified' : sub.status === 'suspended' ? 'console-badge-error' : 'console-badge-soft'}`}>
                          {sub.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[12px] font-mono-num text-[#5B5A55] dark:text-[#B5B5B5]">
                        <span>Ends {new Date(sub.currentPeriodEnd).toLocaleDateString()}</span>
                        <span className="font-bold text-[#111111] dark:text-white">{formatMoney(sub.amountUsdCents, 'USD')}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { extendDays: 14 }, 'Submitted — extended 14 days', 'success')} className="h-8 px-3 rounded-full console-badge-soft text-[11px] font-semibold cursor-pointer disabled:opacity-50">+14d</button>
                        <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { status: 'active' }, 'Submitted — subscription activated', 'success')} className="h-8 px-3 rounded-full bg-[#15803D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50">Activate</button>
                        <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { status: 'suspended' }, 'Declined — subscription suspended', 'error')} className="h-8 px-3 rounded-full border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#DC2626]/16 dark:text-[#F87171] dark:border-[#F87171]/45 text-[11px] font-semibold cursor-pointer disabled:opacity-50">Suspend</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                        <th className="py-3.5 px-5 font-semibold">Writer ID</th>
                        <th className="py-3.5 px-4 font-semibold">Plan</th>
                        <th className="py-3.5 px-4 font-semibold">Status</th>
                        <th className="py-3.5 px-4 font-semibold">Period End</th>
                        <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                        <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8 tabular-nums">
                      {data.subscriptions.map((sub) => (
                        <tr key={sub.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                          <td className="py-3.5 px-5 font-mono-num text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{sub.writerId}</td>
                          <td className="py-3.5 px-4 font-semibold text-[#111111] dark:text-white">{sub.packageName}</td>
                          <td className="py-3.5 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize ${sub.status === 'active' ? 'console-badge-verified' : sub.status === 'suspended' ? 'console-badge-error' : 'console-badge-soft'}`}>
                              {sub.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono-num text-[12px] text-[#5B5A55] dark:text-[#B5B5B5]">{new Date(sub.currentPeriodEnd).toLocaleDateString()}</td>
                          <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#111111] dark:text-white">{formatMoney(sub.amountUsdCents, 'USD')}</td>
                          <td className="py-3.5 px-5 text-right space-x-1.5 whitespace-nowrap">
                            <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { extendDays: 14 }, 'Submitted — extended 14 days', 'success')} className="h-8 px-3 rounded-full console-badge-soft text-[11px] font-semibold cursor-pointer disabled:opacity-50">+14d</button>
                            <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { status: 'active' }, 'Submitted — subscription activated', 'success')} className="h-8 px-3 rounded-full bg-[#15803D] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50">Activate</button>
                            <button type="button" disabled={busyKey === `sub:${sub.id}`} onClick={() => void updateSubscription(sub.id, { status: 'suspended' }, 'Declined — subscription suspended', 'error')} className="h-8 px-3 rounded-full border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#DC2626]/16 dark:text-[#F87171] dark:border-[#F87171]/45 text-[11px] font-semibold cursor-pointer disabled:opacity-50">Suspend</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {section === 'payouts' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[26px] font-bold tracking-tight">Paystack Payouts & Sales Ledger</h1>
                <AqiliDatePicker value={salesDate} onChange={setSalesDate} label="Date: Any" className="w-56" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <FolderCard tint="mint" title="Paid via Paystack" value={formatMoney(data.payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountUsdCents, 0), 'USD')} meta={`${data.payouts.filter((p) => p.status === 'paid').length} settled`} />
                <FolderCard tint="peach" title="Pending Payouts" value={data.payouts.filter((p) => p.status === 'pending').length} meta="Needs review" />
                <FolderCard tint="sky" title="Filtered Orders" value={filteredPurchases.length} meta="Paystack ledger" />
                <FolderCard tint="lavender" title="Exchange Rate" value={`${data.settings.kesPerUsd}`} meta="KES per USD" />
              </div>

              <div className="rounded-2xl card-tint-neutral p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-[15px] font-bold">Paystack Payout Summary (USD)</h2>
                    <p className="text-[12px] text-[#6C707A] dark:text-[#9E9AA4]">
                      {sysData?.integrations.paystackConfigured
                        ? 'Live Paystack Transfer API enabled when a recipient code is supplied.'
                        : 'Ledger recording active — add PAYSTACK_SECRET_KEY in env to dispatch live transfers.'}
                    </p>
                  </div>
                </div>
                <ChartContainer config={PAYOUT_CHART_CONFIG} className="h-[220px] w-full">
                  <BarChart data={payoutStatusChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="status" tickLine={false} axisLine={false} />
                    <YAxis tickLine={false} axisLine={false} />
                    <ChartTooltip content={<ChartTooltipContent valueFormatter={(v) => `$${v.toFixed(2)}`} />} />
                    <Bar dataKey="amountUsd" radius={[10, 10, 0, 0]} maxBarSize={48}>
                      {payoutStatusChartData.map((entry) => (
                        <Cell key={entry.status} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[16px] font-bold">Paystack Payout Ledger ({filteredPayouts.length})</h2>
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', 'pending', 'approved', 'paid', 'rejected'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPayoutFilter(st)}
                        className={`h-8 px-3 rounded-full text-[11.5px] font-semibold capitalize cursor-pointer transition-colors ${
                          payoutFilter === st
                            ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                            : 'bg-white dark:bg-[#1B1B22] border border-[#E2E4EC] dark:border-[#2C2C36] text-[#6C707A]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl card-tint-neutral overflow-hidden">
                  <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                    {filteredPayouts.length === 0 ? (
                      <div className="py-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">No payouts match this filter.</div>
                    ) : (
                      filteredPayouts.map((py) => (
                        <div key={`m-py-${py.id}`} className="p-4 space-y-2.5 text-[12.5px]">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="font-bold text-[#18181A] dark:text-white truncate">{py.writerName}</div>
                              <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{py.destination}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(py.amountUsdCents, 'USD')}</div>
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize ${
                                  py.status === 'paid'
                                    ? 'console-badge-verified'
                                    : py.status === 'pending'
                                      ? 'console-badge-accent'
                                      : py.status === 'rejected'
                                        ? 'console-badge-error'
                                        : 'console-badge-soft'
                                }`}
                              >
                                {py.status}
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#7B7A74] dark:text-[#A3A3A3]">
                            <span className="font-mono-num">{py.paystackReference || py.paystackChannel || 'Pending ref'}</span>
                            {(py.status === 'pending' || py.status === 'approved') && (
                              <div className="flex items-center gap-1.5">
                                <button type="button" onClick={() => openSettleModal(py)} className="px-3 py-1.5 rounded-full bg-[#15803D] text-white text-[11px] font-semibold cursor-pointer">
                                  Pay via Paystack
                                </button>
                                <button type="button" disabled={busyKey === `payout:${py.id}:rejected`} onClick={() => void updatePayoutStatus(py.id, 'rejected')} className="px-3 py-1.5 rounded-full console-badge-error text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                                  {busyKey === `payout:${py.id}:rejected` && <Loader2 className="h-3 w-3 animate-spin" />}
                                  Decline
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                          <th className="py-3 px-4">Writer</th>
                          <th className="py-3 px-4">Destination</th>
                          <th className="py-3 px-4">Channel</th>
                          <th className="py-3 px-4">Paystack Ref / Code</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Processed</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4 text-right">Process</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                        {filteredPayouts.length === 0 ? (
                          <tr><td colSpan={8} className="py-8 text-center text-[#7B7A74] dark:text-[#A3A3A3]">No payouts match this filter.</td></tr>
                        ) : (
                          filteredPayouts.map((py) => (
                            <tr key={py.id}>
                              <td className="py-3.5 px-4 font-semibold whitespace-nowrap">{py.writerName}</td>
                              <td className="py-3.5 px-4 text-[12px]">{py.destination}</td>
                              <td className="py-3.5 px-4 uppercase text-[11px] text-[#7B7A74] dark:text-[#A3A3A3]">{py.paystackChannel || '—'}</td>
                              <td className="py-3.5 px-4 font-mono-num text-[11px]">
                                <div>{py.paystackReference || '—'}</div>
                                {py.paystackTransferCode && (
                                  <div className="text-[10px] text-[#8E8D87]">{py.paystackTransferCode}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 capitalize text-[12px] font-semibold">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize ${
                                    py.status === 'paid'
                                      ? 'console-badge-verified'
                                      : py.status === 'pending'
                                        ? 'console-badge-accent'
                                        : py.status === 'rejected'
                                          ? 'console-badge-error'
                                          : 'console-badge-soft'
                                  }`}
                                >
                                  {py.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] whitespace-nowrap">
                                {py.paystackPaidAt || py.processedAt
                                  ? new Date(py.paystackPaidAt || py.processedAt!).toLocaleDateString()
                                  : '—'}
                                {py.processedBy && <div className="text-[10px] text-[#8E8D87]">{py.processedBy}</div>}
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(py.amountUsdCents, 'USD')}</td>
                              <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                                {(py.status === 'pending' || py.status === 'approved') && (
                                  <>
                                    <button type="button" onClick={() => openSettleModal(py)} className="px-3 py-1.5 rounded-full bg-[#15803D] text-white text-[11px] font-semibold cursor-pointer">
                                      Pay via Paystack
                                    </button>
                                    <button type="button" disabled={busyKey === `payout:${py.id}:rejected`} onClick={() => void updatePayoutStatus(py.id, 'rejected')} className="px-3 py-1.5 rounded-full console-badge-error text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                                      {busyKey === `payout:${py.id}:rejected` && <Loader2 className="h-3 w-3 animate-spin" />}
                                      Decline
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-[16px] font-bold">Transactions & Commissions ({filteredPurchases.length})</h2>
                <div className="rounded-2xl card-tint-neutral overflow-hidden">
                  <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                    {filteredPurchases.map((tx) => (
                      <div key={`m-tx-${tx.id}`} className="p-4 flex items-start justify-between gap-3 text-[12.5px]">
                        <div className="min-w-0">
                          <div className="font-bold text-[#18181A] dark:text-white truncate">{tx.publicationTitle}</div>
                          <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{tx.userName} · {tx.paymentMethod.replace('_', ' ')}</div>
                          <div className="text-[10.5px] font-mono-num text-[#8E8D87] mt-0.5">{tx.reference}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num font-bold text-[#18181A] dark:text-white">{formatMoney(tx.netPaidCents, tx.currency)}</div>
                          <div className="text-[10.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">Net {formatMoney(tx.writerEarningsCents, tx.currency)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E2E1DC] dark:border-white/12 text-[#7B7A74] dark:text-[#A3A3A3]">
                          <th className="py-3 px-4">Reference</th>
                          <th className="py-3 px-4">Title</th>
                          <th className="py-3 px-4">Buyer</th>
                          <th className="py-3 px-4">Channel</th>
                          <th className="py-3 px-4 text-right">Paid</th>
                          <th className="py-3 px-4 text-right">Commission</th>
                          <th className="py-3 px-4 text-right">Writer Net</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E7E1] dark:divide-white/8 tabular-nums">
                        {filteredPurchases.map((tx) => (
                          <tr key={tx.id}>
                            <td className="py-3.5 px-4 font-mono-num text-[11px]">{tx.reference}</td>
                            <td className="py-3.5 px-4 font-medium">{tx.publicationTitle}</td>
                            <td className="py-3.5 px-4 text-[#7B7A74] dark:text-[#A3A3A3]">{tx.userName}</td>
                            <td className="py-3.5 px-4 uppercase text-[11px]">{tx.paymentMethod.replace('_', ' ')}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num">{formatMoney(tx.netPaidCents, tx.currency)}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num text-[#5B5A55] dark:text-[#D4D4D4]">{formatMoney(tx.commissionAmountCents, tx.currency)}</td>
                            <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(tx.writerEarningsCents, tx.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {section === 'reports' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-[26px] font-bold tracking-tight mb-4">Moderation & Copyright Reports</h1>
                <div className="space-y-3">
                  {data.reports.map((rep) => (
                    <div key={rep.id} className="rounded-2xl card-tint-rose p-5 flex flex-wrap items-center justify-between gap-4 text-[13px]">
                      <div>
                        <div className="font-bold">
                          {rep.targetTitle} · <span className="capitalize font-normal text-[#6C707A]">{rep.type}</span>
                        </div>
                        <div className="text-[#5C5C63] dark:text-[#C0BAC2] mt-1">{rep.reason}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="capitalize text-[12px] text-[#6C707A] mr-2">{rep.status}</span>
                        {rep.status === 'open' && (
                          <>
                            <button type="button" disabled={busyKey === `report:${rep.id}:resolved`} onClick={() => void resolveReport(rep.id, 'resolved')} className="px-3.5 py-1.5 rounded-lg bg-[#15803D] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                              {busyKey === `report:${rep.id}:resolved` && <Loader2 className="h-3 w-3 animate-spin" />}
                              Resolve
                            </button>
                            <button type="button" disabled={busyKey === `report:${rep.id}:dismissed`} onClick={() => void resolveReport(rep.id, 'dismissed')} className="px-3.5 py-1.5 rounded-lg border border-black/20 dark:border-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50">
                              {busyKey === `report:${rep.id}:dismissed` && <Loader2 className="h-3 w-3 animate-spin" />}
                              Dismiss
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-[19px] font-bold mb-4">Support Tickets ({data.tickets.length})</h2>
                {data.tickets.length === 0 ? (
                  <div className="rounded-2xl card-tint-mint p-6 text-[13px]">No open support tickets — inbox is clear.</div>
                ) : (
                  <div className="space-y-3">
                    {data.tickets.map((t) => (
                      <div key={t.id} className="rounded-2xl card-tint-amber p-5 space-y-3 text-[13px]">
                        <div className="flex justify-between">
                          <strong>{t.subject} · <span className="font-normal text-[#6C707A]">{t.topic}</span></strong>
                          <span className="capitalize text-[12px] text-[#5B5A55] dark:text-[#D4D4D4]">{t.status}</span>
                        </div>
                        <p className="text-[#5C5C63] dark:text-[#C2BCAE]">{t.message}</p>
                        <div className="text-[11px] text-[#6C707A]">From {t.userName} ({t.userEmail})</div>
                        {t.reply ? (
                          <p className="pt-2 text-[12px] font-medium text-[#15803D] dark:text-[#4ADE80]">Reply sent: {t.reply}</p>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={replyDrafts[t.id] || ''}
                              onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              placeholder="Write reply..."
                              className={inputCls}
                            />
                            <button type="button" disabled={busyKey === `ticket:${t.id}`} onClick={() => void replyTicket(t.id)} className="h-10 px-4 rounded-xl bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50">
                              {busyKey === `ticket:${t.id}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                              {busyKey === `ticket:${t.id}` ? 'Sending…' : 'Send Reply'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h2 className="text-[19px] font-bold mb-4">Reviews Moderation ({data.reviews.length})</h2>
                <div className="rounded-2xl card-tint-neutral divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                  {data.reviews.map((r) => (
                    <div key={r.id} className="p-4 flex items-start justify-between gap-4 text-[13px]">
                      <div>
                        <div className="font-semibold">{r.userName} · <span className="text-[#6C707A] font-normal">{r.targetTitle}</span> · {'★'.repeat(r.rating)}</div>
                        <p className="text-[12.5px] text-[#626268] dark:text-[#A19D97] mt-1">{r.body}</p>
                      </div>
                      <button type="button" disabled={busyKey === `review:${r.id}`} onClick={() => void removeReview(r.id)} className="h-8 px-3 rounded-lg console-badge-error inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 cursor-pointer disabled:opacity-50">
                        {busyKey === `review:${r.id}` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />} Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'company' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">Company & Growth</h1>
                  <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">Manage {data.settings.platformName} audience, newsletter subscribers, and brand channels.</p>
                </div>
                <button
                  type="button"
                  onClick={exportSubscribersCsv}
                  className="h-9 px-4 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Export Subscribers CSV
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FolderCard tint="peach" title="Brand Identity" value={data.settings.platformName} meta={data.settings.homepageHeroTitle} />
                <FolderCard tint="mint" title="Newsletter List" value={data.newsletterSubscribers.length} meta="Opted-in readers" />
                <FolderCard tint="sky" title="Verified Authors" value={data.authors.filter((a) => a.verified).length} meta={`of ${data.authors.length} profiles`} />
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <div className="px-5 py-4 border-b border-[#ECEEF3] dark:border-[#24242D] font-bold text-[14px]">Newsletter Subscribers</div>
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4 text-right">Subscribed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                    {data.newsletterSubscribers.map((sub) => (
                      <tr key={sub.email}>
                        <td className="py-3.5 px-4 font-medium">{sub.email}</td>
                        <td className="py-3.5 px-4 text-right font-mono-num text-[12px] text-[#6C707A]">{new Date(sub.subscribedAt).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(section === 'system' || section === 'audit-logs') && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-[28px] font-bold tracking-tight text-[#18181A] dark:text-white">
                    System & Activity Logs
                  </h1>
                  <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">
                    Track user sign-in times, page visits, administrative audit events, and environment readiness in one place.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { key: 'all', label: 'All' },
                    { key: 'logins', label: `Logins (${loginLogs.length})` },
                    { key: 'visits', label: `Page Visits (${visitLogs.length})` },
                    { key: 'audits', label: `Audit (${actionAuditLogs.length})` },
                    { key: 'system', label: 'Readiness' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setLogTab(tab.key)}
                      className={`h-8 px-3.5 rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                        logTab === tab.key
                          ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                          : 'border border-[#D8D6CF] dark:border-white/15 text-[#54534E] dark:text-[#D4D4D4] hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {(logTab === 'all' || logTab === 'logins') && (
                <ConsoleCollapsibleSection
                  title="User Login Times"
                  subtitle="Latest authenticated sign-ins across Reader, Writer, and Admin portals"
                  count={loginLogs.length}
                  defaultOpen={true}
                >
                  {loginLogs.length === 0 ? (
                    <div className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                      No sign-ins recorded yet. New logins will appear here automatically.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E6E5DF] dark:divide-white/10 -my-2">
                      {loginLogs.slice(0, 60).map((log) => (
                        <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#18181A] dark:text-white">{log.actorName}</span>
                            <span className="mx-1.5 text-[#A3A29B]">·</span>
                            <span className="text-[12px] capitalize text-[#7B7A74] dark:text-[#A3A3A3]">
                              {log.actorRole.replace(/_/g, ' ')}
                            </span>
                            <div className="text-[12px] text-[#7B7A74] dark:text-[#8E8E8E] truncate">{log.detail}</div>
                          </div>
                          <span className="font-mono-num text-[11.5px] text-[#54534E] dark:text-[#D4D4D4]">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </ConsoleCollapsibleSection>
              )}

              {(logTab === 'all' || logTab === 'visits') && (
                <ConsoleCollapsibleSection
                  title="Page Visits"
                  subtitle="Recent pages opened by authenticated users (deduplicated per route)"
                  count={visitLogs.length}
                  defaultOpen={logTab === 'visits'}
                >
                  {visitLogs.length === 0 ? (
                    <div className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                      No page visits recorded yet. Navigation activity appears here as signed-in users browse.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E6E5DF] dark:divide-white/10 -my-2">
                      {visitLogs.slice(0, 80).map((log) => (
                        <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="font-mono-num text-[12px] font-semibold text-[#111111] dark:text-[#C65D3B]">
                              {log.entityId}
                            </span>
                            <span className="text-[#A3A29B]">·</span>
                            <span className="text-[12.5px] text-[#54534E] dark:text-[#B5B5B5]">{log.actorName}</span>
                          </div>
                          <span className="font-mono-num text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3]">
                            {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </ConsoleCollapsibleSection>
              )}

              {(logTab === 'all' || logTab === 'audits') && (
                <ConsoleCollapsibleSection
                  title="Administrative Audit Trail"
                  subtitle="Approvals, payouts, role changes, and moderation decisions"
                  count={actionAuditLogs.length}
                  defaultOpen={logTab === 'audits'}
                >
                  {actionAuditLogs.length === 0 ? (
                    <div className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">No audit events match your search.</div>
                  ) : (
                    <div className="divide-y divide-[#E6E5DF] dark:divide-white/10 -my-2">
                      {actionAuditLogs.slice(0, 100).map((log) => (
                        <div key={log.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                          <div className="min-w-0">
                            <span className="font-mono-num text-[12px] font-semibold text-[#111111] dark:text-[#C65D3B]">
                              {log.action}
                            </span>
                            <span className="mx-2 text-[#A3A29B]">·</span>
                            <span className="font-medium text-[#18181A] dark:text-[#E5E5E5]">{log.detail}</span>
                          </div>
                          <span className="text-[11px] text-[#7B7A74] dark:text-[#A3A3A3] font-mono-num">
                            {log.actorName} ({log.actorRole}) · {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </ConsoleCollapsibleSection>
              )}

              {(logTab === 'all' || logTab === 'system') && sysData && (
                <ConsoleCollapsibleSection
                  title="System Readiness & Database Migrations"
                  subtitle={`Store mode: ${sysData.storeMode === 'postgres' ? 'PostgreSQL / Supabase' : 'JSON (local dev/test)'}`}
                  count={sysData.migrations.length}
                  defaultOpen={logTab === 'system'}
                >
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[
                        { label: 'Active Store', ok: sysData.storeMode === 'postgres', env: sysData.storeMode === 'postgres' ? 'PostgreSQL' : 'JSON (local dev)' },
                        { label: 'Persistent storage path', ok: sysData.integrations.storagePathConfigured, env: 'AQILI_STORAGE_DIR' },
                        { label: 'Website origin', ok: sysData.integrations.appUrlConfigured, env: 'APP_URL' },
                        { label: 'PostgreSQL schema', ok: sysData.integrations.postgresConfigured, env: 'DATABASE_URL' },
                        { label: 'Redis (optional)', ok: sysData.integrations.redisConfigured, env: 'REDIS_URL' },
                        { label: 'Paystack Live Keys', ok: sysData.integrations.paystackConfigured, env: 'PAYSTACK_SECRET_KEY' },
                        { label: 'Paystack Webhook Signature', ok: sysData.integrations.paystackWebhookSignatureConfigured, env: 'PAYSTACK_SECRET_KEY' },
                        { label: 'SMTP Email', ok: sysData.integrations.smtpConfigured, env: 'SMTP_HOST / SMTP_USER' },
                        { label: 'Custom Session Secret', ok: sysData.integrations.sessionSecretCustom, env: 'SESSION_SECRET' },
                      ].map((item) => (
                        <div key={item.label} className="rounded-2xl border border-[#E2E1DC] dark:border-white/12 bg-white/60 dark:bg-white/[0.04] p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12.5px] font-bold text-[#18181A] dark:text-white">{item.label}</span>
                            <span className="text-[10.5px] font-semibold uppercase text-[#54534E] dark:text-[#D4D4D4]">
                              {item.ok ? 'Configured' : 'Needs env'}
                            </span>
                          </div>
                          <div className="mt-1 font-mono-num text-[11px] text-[#7B7A74] dark:text-[#8E8E8E] truncate">{item.env}</div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl border border-[#E2E1DC] dark:border-white/12 bg-white/50 dark:bg-white/[0.03] p-4 text-[12px] text-[#5B5A55] dark:text-[#B5B5B5] space-y-1.5">
                      <div className="font-bold text-[#18181A] dark:text-white">Migrations command</div>
                      <p>
                        Builds do not run migrations. Apply schema updates manually with <code className="font-mono-num">{sysData.migrationCommand}</code>.
                      </p>
                    </div>

                    <div className="divide-y divide-[#E6E5DF] dark:divide-white/10">
                      {sysData.migrations.map((m) => (
                        <div key={m.file} className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                          <div>
                            <div className="font-mono-num text-[12px] font-semibold text-[#111111] dark:text-[#C65D3B]">{m.file}</div>
                            <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">{m.description}</div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#54534E] dark:text-[#D4D4D4]">
                            <Check className="h-3.5 w-3.5" /> Included
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </ConsoleCollapsibleSection>
              )}
            </div>
          )}

          {section === 'settings' && (
            <form onSubmit={saveSettings} className="max-w-2xl rounded-2xl card-tint-peach p-6 md:p-8 space-y-5">
              <h1 className="text-[22px] font-bold">Global Pricing & Platform Settings</h1>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Platform Name</label>
                <input type="text" value={platformName} onChange={(e) => setPlatformName(e.target.value)} className={inputCls} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Commission (%)</label>
                  <AqiliNumberStepper value={commissionPct} onChange={setCommissionPct} min={0} max={60} step={0.5} suffix="%" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">KES per 1 USD</label>
                  <AqiliNumberStepper value={kesPerUsd} onChange={setKesPerUsd} min={50} max={500} step={1} />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Default Trial</label>
                  <AqiliNumberStepper value={defaultTrialDays} onChange={setDefaultTrialDays} min={0} max={90} step={1} suffix="d" />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Homepage Hero Headline</label>
                <input type="text" value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Homepage Subtitle</label>
                <input type="text" value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} className={inputCls} />
              </div>
              <div className="flex flex-wrap gap-6 text-[13px]">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={offersEnabled} onChange={(e) => setOffersEnabled(e.target.checked)} className="accent-[#222224] dark:accent-white" />
                  <span>Allow writer offers</span>
                </label>
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={allowPublicUploads} onChange={(e) => setAllowPublicUploads(e.target.checked)} className="accent-[#222224] dark:accent-white" />
                  <span>Allow public submissions</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="h-10 px-6 rounded-xl bg-[#111111] hover:opacity-90 dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-55"
              >
                {savingSettings && <Loader2 className="h-4 w-4 animate-spin" />}
                {savingSettings ? 'Submitting…' : 'Save Global Settings'}
              </button>
            </form>
          )}

          {section === 'account' && (
            <AccountSettingsPanel portalLabel="Admin" initialTab="profile" />
          )}

          {section === 'monetization' && (
            <AdminMonetizationPanel
              applications={data.monetizationApplications || []}
              onRefresh={load}
              toast={toast}
            />
          )}

          {section === 'ads' && (
            <AdminAdsPanel
              settings={data.settings}
              adPlans={data.adPlans || []}
              adCampaigns={data.adCampaigns || []}
              onRefresh={async () => {
                await Promise.all([load(), refreshBootstrap()]);
              }}
              toast={toast}
            />
          )}

          {section === 'partners' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
                    Partner Verification Applications
                  </h1>
                  <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
                    Review multi-step partner submissions before granting official AQILI partner status.
                  </p>
                </div>
                <span className="console-badge-accent self-start sm:self-auto px-3 py-1.5 rounded-full text-[12px] font-bold">
                  {data.metrics.pendingPartners || 0} pending review
                </span>
              </div>

              <div className="console-card rounded-[24px] overflow-hidden">
                {!(data.partnerApplications || []).length ? (
                  <div className="py-10 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
                    No partner applications submitted yet.
                  </div>
                ) : (
                  <>
                    <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                      {(data.partnerApplications || []).map((app) => (
                        <div key={app.id} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-[14px] text-[#18181A] dark:text-white truncate">{app.organizationName}</div>
                              <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{app.applicantName} · {app.country}</div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold capitalize shrink-0 ${
                                app.status === 'approved'
                                  ? 'console-badge-verified'
                                  : app.status === 'rejected'
                                    ? 'console-badge-error'
                                    : app.status === 'changes_requested'
                                      ? 'console-badge-accent'
                                      : 'console-badge-soft'
                              }`}
                            >
                              {app.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingPartner(app);
                              setPartnerReviewNote(app.reviewNote || '');
                            }}
                            className="w-full h-9 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer"
                          >
                            Review Application
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-[13px]">
                        <thead>
                          <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                            <th className="py-3.5 px-5 font-semibold">Organization</th>
                            <th className="py-3.5 px-4 font-semibold">Type</th>
                            <th className="py-3.5 px-4 font-semibold">Applicant</th>
                            <th className="py-3.5 px-4 font-semibold">Country</th>
                            <th className="py-3.5 px-4 font-semibold">Masked IDs</th>
                            <th className="py-3.5 px-4 font-semibold">Status</th>
                            <th className="py-3.5 px-5 font-semibold text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8">
                          {(data.partnerApplications || []).map((app) => (
                            <tr key={app.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                              <td className="py-3.5 px-5">
                                <div className="font-bold text-[#18181A] dark:text-white">{app.organizationName}</div>
                                <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3] truncate max-w-[200px]">{app.websiteUrl}</div>
                              </td>
                              <td className="py-3.5 px-4 capitalize text-[12px]">{app.partnershipType.replace(/_/g, ' ')}</td>
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-[#18181A] dark:text-white">{app.applicantName}</div>
                                <div className="text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3]">{app.applicantEmail}</div>
                              </td>
                              <td className="py-3.5 px-4 text-[12.5px]">{app.country}</td>
                              <td className="py-3.5 px-4 font-mono-num text-[11.5px] text-[#7B7A74] dark:text-[#A3A3A3]">
                                <div>Reg: {app.registrationIdLast4 ? `•••• ${app.registrationIdLast4}` : '—'}</div>
                                <div>Tax: {app.taxIdLast4 ? `•••• ${app.taxIdLast4}` : '—'}</div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold capitalize ${
                                    app.status === 'approved'
                                      ? 'console-badge-verified'
                                      : app.status === 'rejected'
                                        ? 'console-badge-error'
                                        : app.status === 'changes_requested'
                                          ? 'console-badge-accent'
                                          : 'console-badge-soft'
                                  }`}
                                >
                                  {app.status.replace(/_/g, ' ')}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewingPartner(app);
                                    setPartnerReviewNote(app.reviewNote || '');
                                  }}
                                  className="h-8 px-3.5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer hover:opacity-90"
                                >
                                  Review
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* audit-logs is unified into the collapsible System & Activity Logs view above */}
        </>
      )}

      {/* Role Assignment Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setEditingUser(null)}>
          <div className="w-full max-w-2xl rounded-2xl card-tint-neutral p-6 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-[#ECEEF3] dark:border-[#24242D] pb-3.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B5A55] dark:text-[#D4D4D4]">Assign RBAC Roles</div>
                <h2 className="text-[20px] font-bold">{editingUser.name}</h2>
                <div className="text-[12px] text-[#6C707A]">{editingUser.email}</div>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="text-[#6C707A] hover:text-[#18191D] dark:hover:text-white cursor-pointer" aria-label="Close modal">
                <X className="h-5 w-5" />
              </button>
            </div>
            <AqiliRolePicker selected={editingRoles} onChange={setEditingRoles} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingUser(null)} className="h-10 px-5 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={savingRoles}
                onClick={() => void saveEditedRoles()}
                className="h-10 px-6 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {savingRoles ? 'Saving...' : 'Save Roles'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Paystack Payout Settlement Modal */}
      {settlingPayout && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setSettlingPayout(null)}>
          <form
            onSubmit={handleConfirmSettlePayout}
            className="w-full max-w-lg rounded-2xl card-tint-neutral p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#ECEEF3] dark:border-[#24242D] pb-3.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#5B5A55] dark:text-[#D4D4D4]">Paystack Settlement</div>
                <h2 className="text-[20px] font-bold">{settlingPayout.writerName}</h2>
                <div className="text-[12.5px] font-mono-num text-[#6C707A]">
                  {formatMoney(settlingPayout.amountUsdCents, 'USD')} · {settlingPayout.destination}
                </div>
              </div>
              <button type="button" onClick={() => setSettlingPayout(null)} className="text-[#6C707A] hover:text-[#18191D] dark:hover:text-white cursor-pointer" aria-label="Close modal">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11.5px] font-semibold mb-1.5">Paystack Channel</label>
                <AqiliSelect
                  value={settleChannel}
                  onChange={(v) => setSettleChannel(v as PayoutChannel)}
                  options={[
                    { value: 'mpesa', label: 'M-Pesa' },
                    { value: 'airtel_money', label: 'Airtel Money' },
                    { value: 'buy_goods', label: 'Buy Goods (Till)' },
                    { value: 'bank', label: 'Bank Transfer' },
                    { value: 'mobile_money', label: 'Mobile Money' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-semibold mb-1.5">Reference (optional)</label>
                <input
                  type="text"
                  value={settleRef}
                  onChange={(e) => setSettleRef(e.target.value)}
                  placeholder="Auto-generated if empty"
                  className={`${inputCls} font-mono-num`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold mb-1.5">Paystack Recipient Code (for live transfer API)</label>
              <input
                type="text"
                value={settleRecipient}
                onChange={(e) => setSettleRecipient(e.target.value)}
                placeholder="RCP_xxxxxxxxxxxx (optional for ledger record)"
                className={`${inputCls} font-mono-num`}
              />
            </div>

            <div>
              <label className="block text-[11.5px] font-semibold mb-1.5">Admin Note (optional)</label>
              <input
                type="text"
                value={settleNote}
                onChange={(e) => setSettleNote(e.target.value)}
                placeholder="Settlement batch or verification memo"
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSettlingPayout(null)} className="h-10 px-5 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={settlingBusy}
                className="h-10 px-6 rounded-xl bg-[#222224] hover:bg-[#3A3A3D] text-white dark:bg-white dark:text-black dark:hover:bg-white/90 text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {settlingBusy ? 'Processing…' : 'Confirm Paid via Paystack'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Revoke Account Modal */}
      {revokingUser && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-4" onClick={() => setRevokingUser(null)}>
          <form
            onSubmit={handleConfirmRevokeUser}
            className="console-glass-modal w-full max-w-lg rounded-[26px] p-5 sm:p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#E2E1DC] dark:border-white/12 pb-3.5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#5B5A55] dark:text-[#A3A3A3]">
                  Permanent Account Revocation
                </div>
                <h2 className="text-[20px] font-bold text-[#18181A] dark:text-white">{revokingUser.name}</h2>
                <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{revokingUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setRevokingUser(null)}
                className="text-[#7B7A74] hover:text-[#18181A] dark:hover:text-white cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Revocation Reason</label>
              <textarea
                required
                rows={3}
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="State copyright infringement, stolen work, or AI-generated content reason..."
                className="w-full rounded-2xl border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-white/[0.06] p-3 text-[13px] outline-none focus:border-[#222224] dark:focus:border-white/50"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl console-card cursor-pointer">
              <input
                type="checkbox"
                checked={revokeUnpublishAll}
                onChange={(e) => setRevokeUnpublishAll(e.target.checked)}
                className="mt-0.5 accent-[#222224] dark:accent-white"
              />
              <span className="text-[12.5px] font-medium text-[#18181A] dark:text-white">
                Unpublish all books and audiobooks belonging to this writer immediately.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRevokingUser(null)}
                className="h-10 px-5 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revokingBusy}
                className="h-10 px-6 rounded-full bg-[#B91C1C] text-white dark:bg-[#DC2626] dark:text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {revokingBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {revokingBusy ? 'Submitting…' : 'Revoke Account'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Partner Verification Drawer */}
      <ConsoleDrawer
        open={Boolean(reviewingPartner)}
        onClose={() => setReviewingPartner(null)}
        eyebrow="Partner Verification"
        title={reviewingPartner?.organizationName || ''}
        subtitle={reviewingPartner ? `${reviewingPartner.applicantName} · ${reviewingPartner.applicantEmail}` : undefined}
        widthClass="max-w-lg"
      >
        {reviewingPartner && (
          <div className="space-y-5 text-[13px]">
            <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-4 space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-[#6C707A]">Partnership Type</span>
                <span className="font-semibold capitalize">{reviewingPartner.partnershipType.replace(/_/g, ' ')}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6C707A]">Website</span>
                <span className="font-mono-num text-[12px] truncate max-w-[240px]">{reviewingPartner.websiteUrl}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6C707A]">Country / Regions</span>
                <span className="font-medium">{reviewingPartner.country} · {reviewingPartner.regionsServed}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6C707A]">Estimated Audience</span>
                <span className="font-medium">{reviewingPartner.audienceSize || 'Not specified'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6C707A]">Reg. ID / Tax ID</span>
                <span className="font-mono-num text-[12px]">
                  {reviewingPartner.registrationIdLast4 ? `•••• ${reviewingPartner.registrationIdLast4}` : '—'} / {reviewingPartner.taxIdLast4 ? `•••• ${reviewingPartner.taxIdLast4}` : '—'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6C707A]">Proposal Summary</div>
              <p className="rounded-xl bg-[#F6F7FA] dark:bg-[#1A1A22] p-3.5 leading-relaxed">
                {reviewingPartner.proposalSummary}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-[11.5px]">
              <span className={`px-2.5 py-1 rounded-full font-semibold ${reviewingPartner.authenticityDeclaration ? 'console-badge-solid' : 'console-badge-outline'}`}>
                Human-Authored Policy {reviewingPartner.authenticityDeclaration ? 'Accepted' : 'Missing'}
              </span>
              <span className={`px-2.5 py-1 rounded-full font-semibold ${reviewingPartner.termsDeclaration ? 'console-badge-solid' : 'console-badge-outline'}`}>
                Partner Terms {reviewingPartner.termsDeclaration ? 'Accepted' : 'Missing'}
              </span>
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Reviewer Note (sent to applicant)</label>
              <textarea
                rows={3}
                value={partnerReviewNote}
                onChange={(e) => setPartnerReviewNote(e.target.value)}
                placeholder="Include verification feedback, onboarding next steps, or requested documents..."
                className="w-full rounded-2xl border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-white/6 p-3 text-[13px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              {(['approved', 'changes_requested', 'rejected'] as const).map((nextStatus) => (
                <button
                  key={nextStatus}
                  type="button"
                  disabled={partnerReviewBusy}
                  onClick={async () => {
                    setPartnerReviewBusy(true);
                    try {
                      await apiFetch(`/admin/partners/${reviewingPartner.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          status: nextStatus,
                          reviewNote: partnerReviewNote.trim(),
                        }),
                      });
                      setReviewingPartner(null);
                      await load(true);
                      toast(
                        nextStatus === 'approved'
                          ? `Submitted — ${reviewingPartner.organizationName} approved`
                          : nextStatus === 'rejected'
                            ? `Declined — ${reviewingPartner.organizationName} rejected`
                            : `Submitted — requested more info from ${reviewingPartner.organizationName}`,
                        nextStatus === 'approved' ? 'success' : nextStatus === 'rejected' ? 'error' : 'info',
                        '/admin/partners'
                      );
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Unable to update application', 'error', '/admin/partners');
                    } finally {
                      setPartnerReviewBusy(false);
                    }
                  }}
                  className={`h-10 rounded-full text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    nextStatus === 'approved'
                      ? 'bg-[#15803D] text-white hover:opacity-90'
                      : nextStatus === 'rejected'
                        ? 'border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#DC2626]/16 dark:text-[#F87171] dark:border-[#F87171]/45 hover:opacity-90'
                        : 'console-badge-accent'
                  }`}
                >
                  {partnerReviewBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {partnerReviewBusy ? '…' : nextStatus === 'approved' ? 'Approve' : nextStatus === 'rejected' ? 'Decline' : 'Request Info'}
                </button>
              ))}
            </div>
          </div>
        )}
      </ConsoleDrawer>

      {/* In-Console Live Award Standings Modal */}
      <ConsoleModal
        open={awardsPreviewOpen}
        onClose={() => setAwardsPreviewOpen(false)}
        eyebrow="Live Standings"
        title="Awards Overview"
        description="Snapshot of active categories and verified votes without leaving the Admin Console."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          {(data?.awards || []).length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#6C707A]">No award categories created yet.</div>
          ) : (
            (data?.awards || []).map((a) => (
              <div key={a.id} className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-[14px]">{a.title}</div>
                  <span className="px-2 py-0.5 rounded bg-[#F2F3F7] dark:bg-[#22222A] text-[10.5px] font-bold uppercase">{a.status}</span>
                </div>
                <div className="text-[12px] font-mono-num text-[#5B5A55] dark:text-[#D4D4D4]">
                  {a.totalVotes.toLocaleString()} votes · {a.nominees.length} nominees
                </div>
              </div>
            ))
          )}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setAwardsPreviewOpen(false)}
            className="h-9 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[12.5px] font-semibold cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              setAwardsPreviewOpen(false);
              navigate('/awards');
            }}
            className="h-9 px-4 rounded-xl bg-[#222224] text-white dark:bg-white dark:text-black text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page
          </button>
        </div>
      </ConsoleModal>

      {/* Publication Review, Pricing & Payment Gate Drawer */}
      <ConsoleDrawer
        open={Boolean(inspectingPub)}
        onClose={() => setInspectingPubId(null)}
        eyebrow={inspectingPub ? `${inspectingPub.format.toUpperCase()} · ${inspectingPub.category}` : 'Publication'}
        title={inspectingPub?.title || 'Publication'}
        subtitle={inspectingPub ? `by ${inspectingPub.authorName}` : undefined}
        widthClass="max-w-xl"
      >
        {inspectingPub && (() => {
          const draft = priceDrafts[inspectingPub.id] ?? (inspectingPub.priceUsdCents / 100).toFixed(2);
          const payRef = payRefDrafts[inspectingPub.id] ?? (inspectingPub.paymentReference || '');
          const noteDraft = modNoteDrafts[inspectingPub.id] ?? (inspectingPub.moderationNote || '');
          const requiresPaymentGate = !inspectingPub.isFree && inspectingPub.priceUsdCents > 0;
          const blockedFromPublish = requiresPaymentGate && !inspectingPub.paymentConfirmed;

          return (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="w-28 sm:w-32 shrink-0 rounded-2xl overflow-hidden border border-[#E2E1DC] dark:border-white/15 self-start">
                  <BookCover pub={inspectingPub} aspect="portrait" className="dark:grayscale" />
                </div>
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize ${getPubStatusBadge(inspectingPub.status)}`}>
                      {inspectingPub.status.replace('_', ' ')}
                    </span>
                    {inspectingPub.humanAuthenticityStatus === 'verified_human' && (
                      <span className="console-badge-soft px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold">
                        Human-Verified
                      </span>
                    )}
                    {inspectingPub.humanAuthenticityStatus === 'flagged_ai' && (
                      <span className="console-badge-outline px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold">
                        Flagged AI
                      </span>
                    )}
                    {inspectingPub.humanAuthenticityStatus === 'rejected_ai' && (
                      <span className="console-badge-outline px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold">
                        Rejected AI
                      </span>
                    )}
                    {inspectingPub.copyrightStatus === 'struck' && (
                      <span className="console-badge-outline px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold">
                        Copyright Struck
                      </span>
                    )}
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-[#5B5A55] dark:text-[#C5C5C5] line-clamp-4">
                    {inspectingPub.description || inspectingPub.subtitle}
                  </p>
                  <div className="flex flex-wrap gap-3 text-[11.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3] pt-1">
                    <span>{inspectingPub.language}</span>
                    {inspectingPub.pages ? <span>{inspectingPub.pages} pages</span> : null}
                    {inspectingPub.totalDurationSec ? <span>{formatDurationShort(inspectingPub.totalDurationSec)}</span> : null}
                    <span>{inspectingPub.purchasesCount} sales</span>
                    <span>{inspectingPub.viewsCount} views</span>
                  </div>
                </div>
              </div>

              {/* Pricing & Hero Showcase Controls */}
              <div className="console-card rounded-2xl p-4 space-y-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                  Pricing & Showcase Slot
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">USD Price (0 = Free)</label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={draft}
                        onChange={(e) => setPriceDrafts((p) => ({ ...p, [inspectingPub.id]: e.target.value }))}
                        className={`${inputCls} font-mono-num`}
                      />
                      <button
                        type="button"
                        disabled={busyKey === `pub:${inspectingPub.id}:price`}
                        onClick={() => {
                          const val = Number(draft);
                          void updatePub(
                            inspectingPub.id,
                            val <= 0 ? { isFree: true } : { isFree: false, priceUsd: val },
                            `Submitted — updated price for ${inspectingPub.title}`,
                            'success',
                            'price'
                          );
                        }}
                        className="h-10 px-4 rounded-xl bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-55"
                      >
                        {busyKey === `pub:${inspectingPub.id}:price` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {busyKey === `pub:${inspectingPub.id}:price` ? '…' : 'Set'}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">Homepage Hero Slot</label>
                    <AqiliSelect
                      value={inspectingPub.featuredRank ? String(inspectingPub.featuredRank) : 'none'}
                      onChange={(val) =>
                        void updatePub(
                          inspectingPub.id,
                          { featuredRank: val === 'none' ? null : Number(val) },
                          `Submitted — updated hero slot for ${inspectingPub.title}`,
                          'success',
                          'slot'
                        )
                      }
                      options={[
                        { value: 'none', label: 'None' },
                        { value: '1', label: 'Slot 1' },
                        { value: '2', label: 'Slot 2' },
                        { value: '3', label: 'Slot 3' },
                        { value: '4', label: 'Slot 4' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* Payment Verification Gate */}
              <div className="console-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                    Paystack Payment Gate
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${inspectingPub.isFree || inspectingPub.paymentConfirmed ? 'console-badge-verified' : 'console-badge-error'}`}>
                    {inspectingPub.isFree ? 'Free Edition' : inspectingPub.paymentConfirmed ? 'Confirmed' : 'Unconfirmed'}
                  </span>
                </div>
                {!inspectingPub.isFree && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRefDrafts((m) => ({ ...m, [inspectingPub.id]: e.target.value }))}
                      placeholder="Paystack reference e.g. PSK-..."
                      className={`${inputCls} font-mono-num`}
                    />
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:pay`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          {
                            paymentConfirmed: !inspectingPub.paymentConfirmed,
                            paymentReference: payRef.trim() || undefined,
                          },
                          !inspectingPub.paymentConfirmed
                            ? `Submitted — payment confirmed for ${inspectingPub.title}`
                            : `Declined — payment revoked for ${inspectingPub.title}`,
                          !inspectingPub.paymentConfirmed ? 'success' : 'error',
                          'pay'
                        )
                      }
                      className={`h-10 px-4 rounded-xl text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-55 ${
                        inspectingPub.paymentConfirmed ? 'console-badge-error' : 'bg-[#15803D] text-white'
                      }`}
                    >
                      {busyKey === `pub:${inspectingPub.id}:pay` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {inspectingPub.paymentConfirmed ? 'Revoke' : 'Confirm Paid'}
                    </button>
                  </div>
                )}
              </div>

              {/* Editorial Note */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                  Editorial / Moderation Note
                </label>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setModNoteDrafts((m) => ({ ...m, [inspectingPub.id]: e.target.value }))}
                  placeholder="Optional editorial feedback or policy memo..."
                  className="w-full p-3 rounded-2xl border border-[#D8D6CF] dark:border-white/16 bg-white dark:bg-white/[0.06] text-[13px] text-[#111111] dark:text-white focus:outline-none focus:border-[#C65D3B]"
                />
              </div>

              {/* Publish / Status Actions */}
              <div className="space-y-2.5 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
                <div className="flex flex-wrap gap-2">
                  {inspectingPub.status !== 'published' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:publish`}
                      title={blockedFromPublish ? 'Confirm payment before publishing this paid edition' : 'Publish live'}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          { status: 'published', moderationNote: noteDraft.trim() || undefined },
                          `Submitted — ${inspectingPub.title} published live`,
                          'success',
                          'publish'
                        )
                      }
                      className={`flex-1 min-w-[130px] h-10 px-4 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55 ${
                        blockedFromPublish
                          ? 'bg-[#E2E1DC] text-[#7B7A74] dark:bg-white/10 dark:text-white/50'
                          : 'bg-[#15803D] text-white'
                      }`}
                    >
                      {busyKey === `pub:${inspectingPub.id}:publish` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {busyKey === `pub:${inspectingPub.id}:publish` ? 'Submitting…' : 'Publish Live'}
                    </button>
                  )}
                  {inspectingPub.status === 'published' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:suspend`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          { status: 'suspended', moderationNote: noteDraft.trim() || undefined },
                          `Declined — ${inspectingPub.title} suspended`,
                          'error',
                          'suspend'
                        )
                      }
                      className="flex-1 min-w-[130px] h-10 px-4 rounded-full console-badge-error text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
                    >
                      {busyKey === `pub:${inspectingPub.id}:suspend` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Suspend
                    </button>
                  )}
                  {inspectingPub.status === 'pending_review' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:reject`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          { status: 'rejected', moderationNote: noteDraft.trim() || undefined },
                          `Declined — ${inspectingPub.title} rejected`,
                          'error',
                          'reject'
                        )
                      }
                      className="h-10 px-4 rounded-full console-badge-error text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                    >
                      {busyKey === `pub:${inspectingPub.id}:reject` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Decline
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {inspectingPub.humanAuthenticityStatus !== 'verified_human' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:verify`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          {
                            humanAuthenticityStatus: 'verified_human',
                            copyrightStatus: 'clear',
                            moderationNote: noteDraft.trim() || undefined,
                          },
                          `Submitted — ${inspectingPub.title} verified as human-authored`,
                          'success',
                          'verify'
                        )
                      }
                      className="h-9 px-3.5 rounded-full console-badge-verified text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                    >
                      {busyKey === `pub:${inspectingPub.id}:verify` && <Loader2 className="h-3 w-3 animate-spin" />}
                      Verify Human
                    </button>
                  )}
                  {inspectingPub.humanAuthenticityStatus !== 'rejected_ai' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:ai`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          {
                            humanAuthenticityStatus: 'rejected_ai',
                            status: 'unpublished',
                            moderationNote: noteDraft.trim() || 'Unpublished: suspected AI-generated work',
                          },
                          `Declined — ${inspectingPub.title} rejected for AI policy`,
                          'error',
                          'ai'
                        )
                      }
                      className="h-9 px-3.5 rounded-full console-badge-error text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                    >
                      {busyKey === `pub:${inspectingPub.id}:ai` && <Loader2 className="h-3 w-3 animate-spin" />}
                      Reject AI
                    </button>
                  )}
                  {inspectingPub.copyrightStatus !== 'struck' && (
                    <button
                      type="button"
                      disabled={busyKey === `pub:${inspectingPub.id}:strike`}
                      onClick={() =>
                        void updatePub(
                          inspectingPub.id,
                          {
                            copyrightStatus: 'struck',
                            copyrightNote: noteDraft.trim() || 'Unpublished due to copyright concern',
                            status: 'unpublished',
                          },
                          `Declined — ${inspectingPub.title} struck for copyright`,
                          'error',
                          'strike'
                        )
                      }
                      className="h-9 px-3.5 rounded-full console-badge-error text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-55"
                    >
                      {busyKey === `pub:${inspectingPub.id}:strike` && <Loader2 className="h-3 w-3 animate-spin" />}
                      Copyright Strike
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </ConsoleDrawer>

      {/* User Detail Drawer (live derived from data.users) */}
      <ConsoleDrawer
        open={Boolean(inspectingUser)}
        onClose={() => setInspectingUserId(null)}
        eyebrow="Account Inspection"
        title={inspectingUser?.name || 'User'}
        subtitle={inspectingUser?.email}
      >
        {inspectingUser && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize ${getUserStatusBadge(inspectingUser.status)}`}>
                {inspectingUser.status}
              </span>
              {inspectingUser.roles.map((r) => (
                <span key={r} className="console-badge-soft px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize">
                  {r.replace('_', ' ')}
                </span>
              ))}
            </div>

            <div className="console-card rounded-2xl p-4 space-y-2.5 text-[12.5px]">
              <div className="flex justify-between gap-3">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Account ID</span>
                <span className="font-mono-num text-[#111111] dark:text-white truncate">{inspectingUser.id}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Preferred Currency</span>
                <span className="font-mono-num font-bold text-[#111111] dark:text-white">{inspectingUser.preferredCurrency}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Joined</span>
                <span className="font-mono-num text-[#111111] dark:text-white">{new Date(inspectingUser.createdAt).toLocaleDateString()}</span>
              </div>
              {inspectingUser.revokedReason && (
                <div className="pt-2 border-t border-[#E2E1DC] dark:border-white/10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#B91C1C] dark:text-[#F87171]">Revocation Reason</div>
                  <p className="text-[12.5px] mt-1">{inspectingUser.revokedReason}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectingUser;
                    setInspectingUserId(null);
                    setEditingUser(target);
                    setEditingRoles([...target.roles]);
                  }}
                  className="flex-1 min-w-[140px] h-10 px-4 rounded-full bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[12.5px] font-bold cursor-pointer"
                >
                  Edit RBAC Roles
                </button>
              )}
              {inspectingUser.id !== user.id && (
                <>
                  <button
                    type="button"
                    disabled={busyKey === `user-status:${inspectingUser.id}`}
                    onClick={() => void toggleUserStatus(inspectingUser)}
                    className={`h-10 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55 ${
                      inspectingUser.status === 'active' ? 'console-badge-error' : 'bg-[#15803D] text-white'
                    }`}
                  >
                    {busyKey === `user-status:${inspectingUser.id}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {inspectingUser.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </button>
                  {inspectingUser.status !== 'revoked' && (
                    <button
                      type="button"
                      onClick={() => {
                        const target = inspectingUser;
                        setInspectingUserId(null);
                        openRevokeModal(target);
                      }}
                      className="h-10 px-4 rounded-full console-badge-error text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="h-3.5 w-3.5" /> Revoke
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </ConsoleDrawer>

      {/* Author Detail Drawer (live derived from data.authors) */}
      <ConsoleDrawer
        open={Boolean(inspectingAuthor)}
        onClose={() => setInspectingAuthorId(null)}
        eyebrow="Author Profile"
        title={inspectingAuthor?.name || 'Author'}
        subtitle={inspectingAuthor?.location}
      >
        {inspectingAuthor && (() => {
          const authorPubs = (data?.publications || []).filter((p) => p.authorId === inspectingAuthor.id || p.authorName === inspectingAuthor.name);
          const verifying = busyKey === `author-verify:${inspectingAuthor.id}`;
          return (
            <div className="space-y-5">
              <div className="flex items-center gap-4">
                <AuthorAvatar author={inspectingAuthor} size="lg" ring />
                <div className="space-y-1 min-w-0">
                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold ${inspectingAuthor.verified ? 'console-badge-verified' : 'console-badge-outline'}`}>
                    {inspectingAuthor.verified ? 'Verified Author' : 'Unverified'}
                  </span>
                  <div className="text-[12.5px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                    {inspectingAuthor.publicationsCount} titles · {inspectingAuthor.followersCount.toLocaleString()} followers
                  </div>
                </div>
              </div>

              {inspectingAuthor.bio && (
                <p className="text-[13px] leading-relaxed text-[#5B5A55] dark:text-[#C5C5C5]">
                  {inspectingAuthor.bio}
                </p>
              )}

              <button
                type="button"
                disabled={verifying}
                onClick={() => void toggleAuthorVerified(inspectingAuthor)}
                className={`w-full h-10 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 ${
                  inspectingAuthor.verified
                    ? 'console-badge-error'
                    : 'bg-[#15803D] text-white'
                }`}
              >
                {verifying && <Loader2 className="h-4 w-4 animate-spin" />}
                {verifying ? 'Submitting…' : inspectingAuthor.verified ? 'Remove Verification Badge' : 'Verify Author Badge'}
              </button>

              <div className="space-y-2.5 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                  Catalog by {inspectingAuthor.name} ({authorPubs.length})
                </div>
                {authorPubs.length === 0 ? (
                  <p className="text-[12.5px] text-[#7B7A74] dark:text-[#A3A3A3]">No titles linked to this author profile yet.</p>
                ) : (
                  <div className="space-y-2">
                    {authorPubs.map((pub) => (
                      <button
                        key={pub.id}
                        type="button"
                        onClick={() => {
                          setInspectingAuthorId(null);
                          setInspectingPubId(pub.id);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-2xl console-card hover:border-[#C65D3B] dark:hover:border-[#C65D3B] text-left cursor-pointer transition"
                      >
                        <div className="w-10 shrink-0 rounded-lg overflow-hidden border border-[#E2E1DC] dark:border-white/15">
                          <BookCover pub={pub} aspect="portrait" className="dark:grayscale" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-bold text-[#18181A] dark:text-white truncate">{pub.title}</div>
                          <div className="text-[11px] text-[#7B7A74] dark:text-[#A3A3A3] capitalize">{pub.format} · {pub.status.replace('_', ' ')}</div>
                        </div>
                        <span className="font-mono-num text-[11.5px] font-bold shrink-0">
                          {pub.isFree ? 'Free' : formatMoney(pub.priceUsdCents, 'USD')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </ConsoleDrawer>
    </ConsoleShell>
  );
}
