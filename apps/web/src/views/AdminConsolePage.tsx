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
  Building2,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Database,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Handshake,
  LayoutDashboard,
  Lock,
  Megaphone,
  Moon,
  MoreVertical,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShieldCheck,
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

const SALES_CHART_CONFIG: ChartConfig = {
  writerNet: { label: 'Writer Net', color: '#F4B49C' },
  commission: { label: 'Commission', color: '#CF432E' },
};

const CATALOG_CHART_CONFIG: ChartConfig = {
  count: { label: 'Titles', color: '#6F63D9' },
};

const PAYOUT_CHART_CONFIG: ChartConfig = {
  amountUsd: { label: 'Amount (USD)', color: '#2C6E6A' },
};

const AWARD_CHART_CONFIG: ChartConfig = {
  votes: { label: 'Votes', color: '#CF432E' },
};

const AWARD_BAR_COLORS = ['#CF432E', '#F4B49C', '#6F63D9', '#2C6E6A', '#C88D2E', '#475234'];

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
  'linear-gradient(135deg, #273c75 0%, #576574 52%, #e8b59f 100%)',
  'linear-gradient(135deg, #3c3b6e 0%, #7d6b91 52%, #f4b49c 100%)',
  'linear-gradient(135deg, #1d5b5e 0%, #4b8e8d 55%, #b8e0d2 100%)',
  'linear-gradient(135deg, #5d2a42 0%, #a24e63 55%, #f4c6b8 100%)',
];

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white/90 dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[13px] placeholder:text-[#9296A1] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]';

const ADMIN_ROLE_LIST: UserRole[] = ['super_admin', 'admin', 'finance_admin', 'content_moderator'];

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
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C]">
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
          <input type="checkbox" checked={canRunOffers} onChange={(e) => setCanRunOffers(e.target.checked)} className="accent-[#CF432E] dark:accent-[#F4B49C]" />
          <span>Promotions & Offers</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={advancedAnalytics} onChange={(e) => setAdvancedAnalytics(e.target.checked)} className="accent-[#CF432E] dark:accent-[#F4B49C]" />
          <span>Advanced Analytics</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={featuredEligible} onChange={(e) => setFeaturedEligible(e.target.checked)} className="accent-[#CF432E] dark:accent-[#F4B49C]" />
          <span>Featured Showcase Eligible</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="h-10 px-6 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] dark:hover:bg-[#F7C5B2] text-white text-[12.5px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
      >
        {saving ? 'Saving...' : `Save ${pkg.name} Pricing`}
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
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C]">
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
            <div className="rounded-xl p-3.5 card-tint-rose text-[12.5px] font-medium text-[#8D3D4A] dark:text-[#F4B2BF]">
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
              className="w-full h-11 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] dark:hover:bg-[#F7C5B2] text-white text-[13px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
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
  const { user, isAdmin, navigate, refreshBootstrap, toast } = useAqili();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [sysData, setSysData] = useState<SystemStatusData | null>(null);

  // Filters & drafts
  const [globalSearch, setGlobalSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [pubStatusFilter, setPubStatusFilter] = useState('all');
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

  // Partner verification drawer & live awards popup
  const [reviewingPartner, setReviewingPartner] = useState<PartnerApplication | null>(null);
  const [partnerReviewNote, setPartnerReviewNote] = useState('');
  const [partnerReviewBusy, setPartnerReviewBusy] = useState(false);
  const [awardsPreviewOpen, setAwardsPreviewOpen] = useState(false);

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

  const load = async () => {
    if (!user || !isAdmin) return;
    try {
      const [res, sys] = await Promise.all([
        apiFetch<AdminOverviewData>('/admin/overview'),
        apiFetch<SystemStatusData>('/admin/system'),
      ]);
      setData(res);
      setSysData(sys);
      setPlatformName(res.settings.platformName);
      setCommissionPct(res.settings.commissionRatePct);
      setKesPerUsd(res.settings.kesPerUsd);
      setDefaultTrialDays(res.settings.defaultTrialDays);
      setOffersEnabled(res.settings.offersEnabled);
      setAllowPublicUploads(res.settings.allowPublicUploads);
      setHeroTitle(res.settings.homepageHeroTitle);
      setHeroSubtitle(res.settings.homepageHeroSubtitle);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to load Admin Console', 'error');
    }
  };

  useEffect(() => {
    void load();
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

  const filteredPubs = useMemo(() => {
    if (!data) return [];
    const q = globalSearch.trim().toLowerCase();
    return data.publications.filter((p) => {
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q);
      const matchS = pubStatusFilter === 'all' || p.status === pubStatusFilter;
      return matchQ && matchS;
    });
  }, [data, globalSearch, pubStatusFilter]);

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

  const updatePub = async (id: string, body: Record<string, unknown>, message: string) => {
    try {
      await apiFetch(`/admin/publications/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await Promise.all([load(), refreshBootstrap()]);
      toast(message, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const updatePayoutStatus = async (
    id: string,
    status: string,
    extra?: Record<string, unknown>
  ) => {
    try {
      const resp = await apiFetch<{ payout: PayoutRequest; paystackMode?: string }>(
        `/admin/payouts/${id}`,
        { method: 'PATCH', body: JSON.stringify({ status, ...extra }) }
      );
      await load();
      toast(
        status === 'paid'
          ? `Payout marked paid (${resp.paystackMode === 'live' ? 'live Paystack transfer' : 'recorded in ledger'})`
          : `Payout marked ${status}`,
        'success'
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update payout', 'error');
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
    try {
      const resp = await apiFetch<{ awards: AwardWithResults[] }>(`/admin/awards/${id}`, {
        method: 'DELETE',
      });
      setData((prev) => (prev ? { ...prev, awards: resp.awards } : prev));
      toast('Award removed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to delete award', 'error');
    }
  };

  const toggleUserStatus = async (target: PublicUser) => {
    try {
      const next = target.status === 'active' ? 'suspended' : 'active';
      await apiFetch(`/admin/users/${target.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      await load();
      toast(`${target.name} ${next}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error');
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
    try {
      await apiFetch(`/admin/authors/${author.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ verified: !author.verified }),
      });
      await Promise.all([load(), refreshBootstrap()]);
      toast(`${author.name} ${!author.verified ? 'verified' : 'unverified'}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update author', 'error');
    }
  };

  const updateSubscription = async (id: string, body: Record<string, unknown>, msg: string) => {
    try {
      await apiFetch(`/admin/subscriptions/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      await load();
      toast(msg, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update subscription', 'error');
    }
  };

  const removeReview = async (id: string) => {
    try {
      await apiFetch(`/admin/reviews/${id}`, { method: 'DELETE' });
      await Promise.all([load(), refreshBootstrap()]);
      toast('Review removed', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove review', 'error');
    }
  };

  const resolveReport = async (id: string, status: 'resolved' | 'dismissed') => {
    try {
      await apiFetch(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await load();
      toast(`Report ${status}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update report', 'error');
    }
  };

  const replyTicket = async (id: string) => {
    const text = (replyDrafts[id] || '').trim();
    if (!text) return;
    try {
      await apiFetch(`/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ reply: text }) });
      setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
      await load();
      toast('Support ticket answered', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send ticket reply', 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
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
      await Promise.all([load(), refreshBootstrap()]);
      toast('Global pricing & platform settings saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save settings', 'error');
    }
  };

  const savePackage = async (id: string, payload: Record<string, unknown>) => {
    try {
      await apiFetch(`/admin/packages/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      await Promise.all([load(), refreshBootstrap()]);
      toast('Package pricing & limits saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save package', 'error');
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
      key: 'group-activity',
      label: 'Activity & Logs',
      icon: Clock,
      to: '/admin/system',
      children: [
        { key: 'system', label: 'System & Activity Logs', icon: Database, to: '/admin/system' },
        { key: 'reports', label: 'Reports & Support', icon: Flag, to: '/admin/reports', badge: data?.metrics.openReports || 0 },
      ],
    },
    {
      key: 'group-people',
      label: 'People & Partners',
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
      key: 'group-commerce',
      label: 'Commerce & Content',
      icon: Wallet,
      to: '/admin/moderation',
      children: [
        { key: 'moderation', label: 'Catalog & Pricing', icon: ShieldAlert, to: '/admin/moderation', badge: data?.metrics.pendingSubmissions || 0 },
        { key: 'monetization', label: 'Monetization', icon: BadgeCheck, to: '/admin/monetization', badge: data?.metrics.pendingMonetization || 0 },
        { key: 'awards', label: 'Awards & Voting', icon: Trophy, to: '/admin/awards', badge: data?.metrics.openAwards || 0 },
        { key: 'ads', label: 'Ads & Sponsors', icon: Megaphone, to: '/admin/ads', badge: data?.metrics.pendingAdCampaigns || 0 },
        { key: 'packages', label: 'Packages & Tiers', icon: Package, to: '/admin/packages' },
        { key: 'subscriptions', label: 'Subscriptions', icon: CreditCard, to: '/admin/subscriptions' },
        { key: 'payouts', label: 'Payouts & Sales', icon: Wallet, to: '/admin/payouts', badge: data?.metrics.pendingPayouts || 0 },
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

  const favourites: ConsoleFavourite[] = [
    { label: 'Catalog Moderation', color: '#6C86C2', to: '/admin/moderation' },
    { label: 'System & Logs', color: '#8B7968', to: '/admin/system' },
    { label: 'Paystack Payouts', color: '#526D67', to: '/admin/payouts' },
    { label: 'Admins & RBAC', color: '#4B5563', to: '/admin/admins' },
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

  const catalogBreakdownData = [
    {
      name: 'Ebooks',
      count: (data?.publications || []).filter((p) => p.format === 'ebook').length,
      fill: '#6F63D9',
    },
    {
      name: 'Audiobooks',
      count: (data?.publications || []).filter((p) => p.format === 'audiobook').length,
      fill: '#2C6E6A',
    },
    {
      name: 'Bundles',
      count: (data?.publications || []).filter((p) => p.format === 'bundle').length,
      fill: '#CF432E',
    },
    {
      name: 'Pending',
      count: (data?.publications || []).filter((p) => p.status === 'pending_review').length,
      fill: '#C88D2E',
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
    fill:
      status === 'paid'
        ? '#2C6E6A'
        : status === 'pending'
          ? '#C88D2E'
          : status === 'approved'
            ? '#6F63D9'
            : '#B84A58',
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
      topRightMeta={
        data
          ? `Commission: ${data.settings.commissionRatePct}% · FX: ${data.settings.kesPerUsd} KES/$`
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
                  <h1 className="text-[32px] sm:text-[38px] font-bold tracking-tight leading-[1.08] text-[#18181A] dark:text-white">
                    Hello, <span className="text-[#7D94C4] dark:text-[#A3A3A3]">{firstName}</span>
                  </h1>
                  <p className="text-[13.5px] text-[#7B7A74] dark:text-[#8E8E8E] mt-1">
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
                  <div className="pointer-events-none absolute -right-10 -bottom-12 h-44 w-44 rounded-full bg-white/15 blur-xl" />
                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div>
                      <div className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-white/80">
                        AQILI PLATFORM LEDGER
                      </div>
                      <div className="text-[28px] font-extrabold font-mono-num mt-3 leading-none">
                        {formatMoney(data.metrics.platformRevenueUsdCents, 'USD')}
                      </div>
                    </div>
                    <div className="h-8 w-11 rounded-md bg-white/25 dark:bg-white/15 border border-white/30 backdrop-blur-sm shrink-0" />
                  </div>
                  <div className="space-y-2 relative z-10">
                    <div className="flex items-center gap-3 font-mono-num text-[13px] tracking-[0.18em] text-white/90">
                      <span>••••</span>
                      <span>••••</span>
                      <span>••••</span>
                      <span className="tracking-normal font-semibold">{String(data.metrics.pendingPayouts).padStart(4, '0')}</span>
                    </div>
                    <div className="flex items-end justify-between gap-2 pt-2">
                      <div>
                        <div className="text-[10.5px] text-white/75">Writer Net · Pending Payouts</div>
                        <div className="text-[14px] font-semibold font-mono-num">
                          {formatMoney(data.metrics.writerEarningsUsdCents, 'USD')} · {data.metrics.pendingPayouts} open
                        </div>
                      </div>
                      <div className="flex items-center -space-x-2">
                        <span className="h-6 w-6 rounded-full bg-white/70 dark:bg-white/40" />
                        <span className="h-6 w-6 rounded-full bg-white/35 dark:bg-white/20" />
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
                      { label: 'Books', value: data.metrics.publishedBooks, lightColor: '#7D94C4', darkShade: '#FFFFFF' },
                      { label: 'Audiobooks', value: data.metrics.publishedAudiobooks, lightColor: '#E3CE91', darkShade: '#A3A3A3' },
                      { label: 'Pending', value: Math.max(0, data.metrics.pendingSubmissions), lightColor: '#DE949C', darkShade: '#525252' },
                    ]}
                  />
                </motion.div>
              </div>

              {/* 2-Column Bento Row: Recent Activity & Transactions | Split Share + Dark CTA Card */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 console-card rounded-[26px] p-6 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-[16px] font-bold text-[#18181A] dark:text-white">Recent Transactions & Activity</h2>
                      <p className="text-[12px] text-[#7B7A74] dark:text-[#8E8E8E]">
                        Latest orders, sign-ins, and moderation events
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('/admin/system')}
                      className="text-[12px] font-semibold text-[#6C86C2] dark:text-white hover:underline cursor-pointer"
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
                        className="rounded-xl bg-[#7D94C4] dark:bg-white transition-all"
                        style={{ width: `${Math.max(12, writerSharePct)}%` }}
                      />
                      <div
                        className="rounded-xl bg-[#E8D59A] dark:bg-white/25 transition-all"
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

              {/* Collapsible Detailed Charts Section */}
              <ConsoleCollapsibleSection
                title="Detailed Revenue & Format Analytics"
                subtitle="Expand to inspect time-series revenue flow and catalog mix"
                defaultOpen={false}
              >
                <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
                  <div className="xl:col-span-3 rounded-2xl p-4 bg-white/50 dark:bg-white/[0.03] border border-[#E2E1DC] dark:border-white/10">
                    <ChartContainer config={SALES_CHART_CONFIG} className="h-[220px] w-full">
                      <AreaChart data={salesSeriesData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <defs>
                          <linearGradient id="admNetGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#7D94C4" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#7D94C4" stopOpacity={0.04} />
                          </linearGradient>
                          <linearGradient id="admCommGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#E3CE91" stopOpacity={0.45} />
                            <stop offset="95%" stopColor="#E3CE91" stopOpacity={0.04} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} />
                        <YAxis tickLine={false} axisLine={false} />
                        <ChartTooltip content={<ChartTooltipContent valueFormatter={(v) => `$${v.toFixed(2)}`} />} />
                        <ChartLegend content={<ChartLegendContent />} />
                        <Area type="monotone" dataKey="writerNet" stackId="1" stroke="#7D94C4" strokeWidth={2} fill="url(#admNetGrad)" />
                        <Area type="monotone" dataKey="commission" stackId="1" stroke="#C7AC63" strokeWidth={2} fill="url(#admCommGrad)" />
                      </AreaChart>
                    </ChartContainer>
                  </div>

                  <div className="xl:col-span-2 rounded-2xl p-4 bg-white/50 dark:bg-white/[0.03] border border-[#E2E1DC] dark:border-white/10">
                    <ChartContainer config={CATALOG_CHART_CONFIG} className="h-[220px] w-full">
                      <BarChart data={catalogBreakdownData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.25} />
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
                      className="mt-0.5 accent-[#CF432E] dark:accent-[#F4B49C]"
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
                    className="h-10 px-6 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="h-4 w-4" />
                    {creatingAdmin ? 'Saving Admin...' : promoteExistingAdmin ? 'Create or Promote Admin' : 'Create Administrator'}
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
                              className="h-7 px-2.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer"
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

              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Create Admins & Roles</th>
                      <th className="py-3 px-4">Global Settings</th>
                      <th className="py-3 px-4">Payouts & Pricing</th>
                      <th className="py-3 px-4">Catalog & Reports</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                    <tr><td className="py-3 px-4 font-bold">Super Admin</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td></tr>
                    <tr><td className="py-3 px-4 font-bold">Operations Admin</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#848894]">Limited</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td></tr>
                    <tr><td className="py-3 px-4 font-bold">Finance Admin</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td><td className="py-3 px-4 text-[#848894]">Read</td></tr>
                    <tr><td className="py-3 px-4 font-bold">Content Moderator</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#848894]">—</td><td className="py-3 px-4 text-[#2A7254] dark:text-[#8BE0B7]">Full</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'users' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-[26px] font-bold tracking-tight">Clients & Users ({filteredUsers.length})</h1>
                <AqiliSelect
                  value={roleFilter}
                  onChange={setRoleFilter}
                  className="w-48"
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
              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Roles</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                    {filteredUsers.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3.5 px-4 font-semibold">{u.name}</td>
                        <td className="py-3.5 px-4 text-[#6C707A] dark:text-[#9E9AA4]">{u.email}</td>
                        <td className="py-3.5 px-4 text-[12px] capitalize">{u.roles.map((r) => r.replace('_', ' ')).join(' · ')}</td>
                        <td className="py-3.5 px-4 text-[12px]">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                              u.status === 'active'
                                ? 'bg-[#E6F4EC] text-[#1D5E45] dark:bg-[#0D2119] dark:text-[#7CE0B5]'
                                : u.status === 'revoked'
                                  ? 'bg-[#FEEBEB] text-[#9B2226] dark:bg-[#260D0D] dark:text-[#FF8A8A]'
                                  : 'bg-[#FFF3DC] text-[#8E5D12] dark:bg-[#23190B] dark:text-[#F4C46A]'
                            }`}
                          >
                            {u.status}
                          </span>
                          {u.status === 'revoked' && u.revokedReason && (
                            <div className="text-[10.5px] text-[#9B2226] dark:text-[#FF8A8A] mt-1 max-w-[200px] truncate" title={u.revokedReason}>
                              {u.revokedReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingUser(u);
                                setEditingRoles([...u.roles]);
                              }}
                              className="px-3 py-1.5 rounded-lg card-tint-lavender text-[11px] font-semibold cursor-pointer"
                            >
                              Roles
                            </button>
                          )}
                          {u.id !== user.id && (
                            <>
                              <button
                                type="button"
                                onClick={() => void toggleUserStatus(u)}
                                className="px-3 py-1.5 rounded-lg border border-[#DCDFE8] dark:border-[#262626] text-[11px] font-semibold cursor-pointer"
                              >
                                {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                              </button>
                              {u.status !== 'revoked' && (
                                <button
                                  type="button"
                                  onClick={() => openRevokeModal(u)}
                                  className="px-3 py-1.5 rounded-lg border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] text-[#9B2226] dark:text-[#FF8A8A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Ban className="h-3 w-3" /> Revoke
                                </button>
                              )}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'authors' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-[26px] font-bold tracking-tight">Authors & Publishers ({data.authors.length})</h1>
                <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">Manage verification badges, catalog footprint, and reader reach.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {data.authors.map((a, idx) => (
                  <LayeredShowcaseCard
                    key={a.id}
                    bannerStyle={`linear-gradient(135deg, ${a.avatarBg} 0%, ${idx % 2 === 0 ? '#6e7aa8' : '#b87664'} 100%)`}
                    eyebrow={`${a.location} · ${a.verified ? 'VERIFIED' : 'UNVERIFIED'}`}
                    title={a.name}
                    footerLeft={
                      <div className="flex items-center gap-2 min-w-0">
                        <AuthorAvatar author={a} size="xs" ring />
                        <span className="font-mono-num text-[11.5px] text-[#626670] dark:text-[#A4A1AA] truncate">
                          {a.publicationsCount} titles · {a.followersCount.toLocaleString()} fol.
                        </span>
                      </div>
                    }
                    footerRight={
                      <button
                        type="button"
                        onClick={() => void toggleAuthorVerified(a)}
                        className="h-7 px-3 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer"
                      >
                        {a.verified ? 'Unverify' : 'Verify'}
                      </button>
                    }
                  />
                ))}
              </div>
            </div>
          )}

          {section === 'moderation' && (
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="text-[26px] font-bold tracking-tight">Catalog Review, Payment Gate & Pricing</h1>
                    <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
                      Paid ebooks and audiobooks must have confirmed payment before they can be published live.
                    </p>
                  </div>
                  <AqiliSelect
                    value={pubStatusFilter}
                    onChange={setPubStatusFilter}
                    className="w-48"
                    options={[
                      { value: 'all', label: 'Status: All' },
                      { value: 'published', label: 'Published' },
                      { value: 'pending_review', label: 'Pending Review' },
                      { value: 'draft', label: 'Draft' },
                      { value: 'rejected', label: 'Rejected' },
                      { value: 'suspended', label: 'Suspended' },
                    ]}
                  />
                </div>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Title & Review Note</th>
                      <th className="py-3 px-4">Author</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Payment Verification</th>
                      <th className="py-3 px-4">USD Price</th>
                      <th className="py-3 px-4">Hero Slot</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                    {filteredPubs.map((pub) => {
                      const draft = priceDrafts[pub.id] ?? (pub.priceUsdCents / 100).toFixed(2);
                      const payRef = payRefDrafts[pub.id] ?? (pub.paymentReference || '');
                      const noteDraft = modNoteDrafts[pub.id] ?? (pub.moderationNote || '');
                      const requiresPaymentGate = !pub.isFree && pub.priceUsdCents > 0;
                      const blockedFromPublish = requiresPaymentGate && !pub.paymentConfirmed;
                      return (
                        <tr key={pub.id}>
                          <td className="py-3 px-4 min-w-[210px]">
                            <div className="font-semibold">{pub.title}</div>
                            <input
                              type="text"
                              value={noteDraft}
                              onChange={(e) => setModNoteDrafts((m) => ({ ...m, [pub.id]: e.target.value }))}
                              placeholder="Optional editorial note..."
                              className="mt-1.5 w-full h-7 px-2 rounded-lg bg-[#F6F7FA] dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[11px]"
                            />
                          </td>
                          <td className="py-3 px-4 text-[#6C707A] dark:text-[#9E9AA4] whitespace-nowrap">{pub.authorName}</td>
                          <td className="py-3 px-4 capitalize text-[12px] whitespace-nowrap">
                            <div>{pub.status.replace('_', ' ')}</div>
                            {pub.reviewedBy && (
                              <div className="text-[10.5px] text-[#848894]">by {pub.reviewedBy}</div>
                            )}
                            <div className="flex flex-wrap gap-1 mt-1">
                              {pub.humanAuthenticityStatus === 'verified_human' && (
                                <span className="px-1.5 py-0.5 rounded bg-[#E6F4EC] text-[#1D5E45] dark:bg-[#0D2119] dark:text-[#7CE0B5] text-[9.5px] font-bold normal-case">
                                  Human-Verified
                                </span>
                              )}
                              {pub.humanAuthenticityStatus === 'flagged_ai' && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FFF3DC] text-[#8E5D12] dark:bg-[#23190B] dark:text-[#F4C46A] text-[9.5px] font-bold normal-case">
                                  Flagged AI
                                </span>
                              )}
                              {pub.humanAuthenticityStatus === 'rejected_ai' && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FEEBEB] text-[#9B2226] dark:bg-[#260D0D] dark:text-[#FF8A8A] text-[9.5px] font-bold normal-case">
                                  Rejected AI
                                </span>
                              )}
                              {pub.copyrightStatus === 'struck' && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FEEBEB] text-[#9B2226] dark:bg-[#260D0D] dark:text-[#FF8A8A] text-[9.5px] font-bold normal-case">
                                  Copyright Struck
                                </span>
                              )}
                              {pub.copyrightStatus === 'under_review' && (
                                <span className="px-1.5 py-0.5 rounded bg-[#FFF3DC] text-[#8E5D12] dark:bg-[#23190B] dark:text-[#F4C46A] text-[9.5px] font-bold normal-case">
                                  Copyright Review
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 min-w-[220px]">
                            {pub.isFree ? (
                              <span className="inline-flex items-center gap-1 text-[11.5px] text-[#6C707A]">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Free edition
                              </span>
                            ) : (
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  {pub.paymentConfirmed ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                      <AlertCircle className="h-3.5 w-3.5" /> Unconfirmed
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void updatePub(
                                        pub.id,
                                        {
                                          paymentConfirmed: !pub.paymentConfirmed,
                                          paymentReference: payRef.trim() || undefined,
                                        },
                                        !pub.paymentConfirmed
                                          ? `Payment confirmed for ${pub.title}`
                                          : `Payment confirmation removed for ${pub.title}`
                                      )
                                    }
                                    className={`ml-auto h-6 px-2 rounded-md text-[10.5px] font-semibold cursor-pointer ${
                                      pub.paymentConfirmed
                                        ? 'border border-[#DCDFE8] dark:border-[#32323E] text-[#6C707A]'
                                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    }`}
                                  >
                                    {pub.paymentConfirmed ? 'Revoke' : 'Confirm Paid'}
                                  </button>
                                </div>
                                <input
                                  type="text"
                                  value={payRef}
                                  onChange={(e) => setPayRefDrafts((m) => ({ ...m, [pub.id]: e.target.value }))}
                                  placeholder="Paystack ref e.g. PSK-..."
                                  className="w-full h-7 px-2 rounded-lg font-mono-num bg-[#F6F7FA] dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[10.5px]"
                                />
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                value={draft}
                                onChange={(e) => setPriceDrafts((p) => ({ ...p, [pub.id]: e.target.value }))}
                                className="w-20 h-8 px-2 rounded-lg font-mono-num bg-[#F6F7FA] dark:bg-[#131317] border border-[#E0E2EA] dark:border-[#2C2C36] text-[12px]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const val = Number(draft);
                                  void updatePub(
                                    pub.id,
                                    val <= 0 ? { isFree: true } : { isFree: false, priceUsd: val },
                                    `Updated price for ${pub.title}`
                                  );
                                }}
                                className="h-8 px-2.5 rounded-lg card-tint-peach text-[11px] font-semibold cursor-pointer"
                              >
                                Set
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <AqiliSelect
                              size="sm"
                              className="w-28"
                              value={pub.featuredRank ? String(pub.featuredRank) : 'none'}
                              onChange={(val) =>
                                void updatePub(
                                  pub.id,
                                  { featuredRank: val === 'none' ? null : Number(val) },
                                  `Updated hero slot for ${pub.title}`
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
                          </td>
                          <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                            {pub.status !== 'published' && (
                              <button
                                type="button"
                                title={blockedFromPublish ? 'Confirm payment before publishing this paid edition' : 'Publish live'}
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    {
                                      status: 'published',
                                      moderationNote: noteDraft.trim() || undefined,
                                    },
                                    `${pub.title} published`
                                  )
                                }
                                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  blockedFromPublish
                                    ? 'bg-black/15 dark:bg-white/10 text-[#6C707A] dark:text-[#9E9AA4]'
                                    : 'bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115]'
                                }`}
                              >
                                Publish
                              </button>
                            )}
                            {pub.status === 'pending_review' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    { status: 'rejected', moderationNote: noteDraft.trim() || undefined },
                                    `${pub.title} rejected`
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            {pub.status === 'published' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    { status: 'suspended', moderationNote: noteDraft.trim() || undefined },
                                    `${pub.title} suspended`
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg border border-[#DCDFE8] dark:border-[#262626] text-[11px] font-semibold cursor-pointer"
                              >
                                Suspend
                              </button>
                            )}
                            {pub.humanAuthenticityStatus !== 'verified_human' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    {
                                      humanAuthenticityStatus: 'verified_human',
                                      copyrightStatus: 'clear',
                                      moderationNote: noteDraft.trim() || undefined,
                                    },
                                    `${pub.title} verified as human-authored`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#9AD6B6] dark:border-[#1F4A38] bg-[#E6F4EC] dark:bg-[#0D2119] text-[#1D5E45] dark:text-[#7CE0B5] text-[10.5px] font-semibold cursor-pointer"
                              >
                                Verify Human
                              </button>
                            )}
                            {pub.humanAuthenticityStatus !== 'rejected_ai' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    {
                                      humanAuthenticityStatus: 'rejected_ai',
                                      status: 'unpublished',
                                      moderationNote: noteDraft.trim() || 'Unpublished: suspected AI-generated work',
                                    },
                                    `${pub.title} rejected for AI policy and unpublished`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] text-[#9B2226] dark:text-[#FF8A8A] text-[10.5px] font-semibold cursor-pointer"
                              >
                                Reject AI
                              </button>
                            )}
                            {pub.copyrightStatus !== 'struck' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void updatePub(
                                    pub.id,
                                    {
                                      copyrightStatus: 'struck',
                                      copyrightNote: noteDraft.trim() || 'Unpublished due to copyright concern',
                                      status: 'unpublished',
                                    },
                                    `${pub.title} unpublished for copyright concern`
                                  )
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] text-[#9B2226] dark:text-[#FF8A8A] text-[10.5px] font-semibold cursor-pointer"
                              >
                                Copyright Strike
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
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
                    <Plus className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" /> Create New Award Category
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
                              ? 'bg-[#CF432E]/10 dark:bg-[#F4B49C]/15 border-[#CF432E] dark:border-[#F4B49C]'
                              : 'bg-white/70 dark:bg-black/20 border-black/10 dark:border-white/10'
                          }`}
                        >
                          <AuthorAvatar author={a} size="xs" ring />
                          <div className="min-w-0 flex-1">
                            <div className="text-[12.5px] font-semibold truncate">{a.name}</div>
                            <div className="text-[10.5px] text-[#6C707A] truncate">{a.publicationsCount} works</div>
                          </div>
                          {checked && <Check className="h-3.5 w-3.5 text-[#CF432E] dark:text-[#F4B49C] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creatingAward}
                  className="h-10 px-6 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Trophy className="h-4 w-4" />
                  {creatingAward ? 'Creating...' : 'Launch Award & Open Voting'}
                </button>
              </form>

              {/* Active & Past Awards Management Cards */}
              <div className="space-y-5">
                {(data.awards || []).map((award) => {
                  const chartRows = award.nominees.map((n, idx) => ({
                    name: n.author.name.split(' ')[0],
                    votes: n.votes,
                    fill: n.isWinner ? '#C88D2E' : AWARD_BAR_COLORS[idx % AWARD_BAR_COLORS.length],
                  }));
                  return (
                    <div key={award.id} className="rounded-2xl card-tint-neutral p-6 space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEF3] dark:border-[#24242D] pb-4">
                        <div>
                          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em]">
                            <span className="text-[#CF432E] dark:text-[#F4B49C]">{award.category}</span>
                            <span>·</span>
                            <span className="text-[#6C707A]">{award.season}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              ${((award.votePriceUsdCents || 200) / 100).toFixed(2)} / KES {Math.round((award.votePriceKesCents || 2000) / 100)}
                            </span>
                            <span>·</span>
                            <span className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                              ${((award.totalRaisedUsdCents || 0) / 100).toFixed(2)} · KES {Math.round((award.totalRaisedKesCents || 0) / 100).toLocaleString()} raised
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] ${award.status === 'open' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'}`}>
                              {award.status}
                            </span>
                          </div>
                          <h3 className="text-[20px] font-bold mt-1">{award.title}</h3>
                          <p className="text-[12.5px] text-[#6C707A] dark:text-[#9E9AA4] mt-0.5">{award.description}</p>
                          {award.prizeGiftNote && (
                            <p className="text-[12px] font-medium text-[#CF432E] dark:text-[#F4B49C] mt-1">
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
                            className="h-8 px-3 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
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
                              className="flex items-center justify-between gap-3 rounded-xl p-3 bg-[#F6F7FA] dark:bg-[#1C1C24]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <AuthorAvatar author={nominee.author} size="sm" ring />
                                <div className="min-w-0">
                                  <div className="text-[13px] font-bold flex items-center gap-1.5 truncate">
                                    <span>{nominee.author.name}</span>
                                    {nominee.isWinner && <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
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
                                className={`h-7 px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                  nominee.isWinner
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115]'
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
            <div className="space-y-6">
              <h1 className="text-[26px] font-bold tracking-tight">Writer Subscriptions & Trials ({data.subscriptions.length})</h1>
              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Writer ID</th>
                      <th className="py-3 px-4">Plan</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Period End</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D] tabular-nums">
                    {data.subscriptions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-3.5 px-4 font-mono-num text-[12px]">{sub.writerId}</td>
                        <td className="py-3.5 px-4 font-semibold">{sub.packageName}</td>
                        <td className="py-3.5 px-4 capitalize text-[12px]">{sub.status}</td>
                        <td className="py-3.5 px-4 font-mono-num text-[12px]">{new Date(sub.currentPeriodEnd).toLocaleDateString()}</td>
                        <td className="py-3.5 px-4 text-right font-mono-num">{formatMoney(sub.amountUsdCents, 'USD')}</td>
                        <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => void updateSubscription(sub.id, { extendDays: 14 }, 'Extended 14 days')} className="px-2.5 py-1 rounded-lg card-tint-mint text-[11px] font-semibold cursor-pointer">+14d</button>
                          <button type="button" onClick={() => void updateSubscription(sub.id, { status: 'active' }, 'Subscription activated')} className="px-2.5 py-1 rounded-lg card-tint-sky text-[11px] font-semibold cursor-pointer">Activate</button>
                          <button type="button" onClick={() => void updateSubscription(sub.id, { status: 'suspended' }, 'Subscription suspended')} className="px-2.5 py-1 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer">Suspend</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                            ? 'bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115]'
                            : 'bg-white dark:bg-[#1B1B22] border border-[#E2E4EC] dark:border-[#2C2C36] text-[#6C707A]'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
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
                    <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D] tabular-nums">
                      {filteredPayouts.length === 0 ? (
                        <tr><td colSpan={8} className="py-8 text-center text-[#6C707A]">No payouts match this filter.</td></tr>
                      ) : (
                        filteredPayouts.map((py) => (
                          <tr key={py.id}>
                            <td className="py-3.5 px-4 font-semibold whitespace-nowrap">{py.writerName}</td>
                            <td className="py-3.5 px-4 text-[12px]">{py.destination}</td>
                            <td className="py-3.5 px-4 uppercase text-[11px] text-[#6C707A]">{py.paystackChannel || '—'}</td>
                            <td className="py-3.5 px-4 font-mono-num text-[11px]">
                              <div>{py.paystackReference || '—'}</div>
                              {py.paystackTransferCode && (
                                <div className="text-[10px] text-[#848894]">{py.paystackTransferCode}</div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 capitalize text-[12px] font-semibold">
                              <span className={
                                py.status === 'paid'
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : py.status === 'pending'
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : py.status === 'rejected'
                                      ? 'text-red-600 dark:text-red-400'
                                      : ''
                              }>
                                {py.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-[11.5px] text-[#6C707A] whitespace-nowrap">
                              {py.paystackPaidAt || py.processedAt
                                ? new Date(py.paystackPaidAt || py.processedAt!).toLocaleDateString()
                                : '—'}
                              {py.processedBy && <div className="text-[10px] text-[#848894]">{py.processedBy}</div>}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(py.amountUsdCents, 'USD')}</td>
                            <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                              {(py.status === 'pending' || py.status === 'approved') && (
                                <>
                                  <button type="button" onClick={() => openSettleModal(py)} className="px-3 py-1.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer">
                                    Pay via Paystack
                                  </button>
                                  <button type="button" onClick={() => void updatePayoutStatus(py.id, 'rejected')} className="px-3 py-1.5 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[11px] font-semibold cursor-pointer">
                                    Reject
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

              <div className="space-y-3">
                <h2 className="text-[16px] font-bold">Transactions & Commissions ({filteredPurchases.length})</h2>
                <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4">Buyer</th>
                        <th className="py-3 px-4">Channel</th>
                        <th className="py-3 px-4 text-right">Paid</th>
                        <th className="py-3 px-4 text-right">Commission</th>
                        <th className="py-3 px-4 text-right">Writer Net</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D] tabular-nums">
                      {filteredPurchases.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-3.5 px-4 font-mono-num text-[11px]">{tx.reference}</td>
                          <td className="py-3.5 px-4 font-medium">{tx.publicationTitle}</td>
                          <td className="py-3.5 px-4 text-[#6C707A] dark:text-[#9E9AA4]">{tx.userName}</td>
                          <td className="py-3.5 px-4 uppercase text-[11px]">{tx.paymentMethod.replace('_', ' ')}</td>
                          <td className="py-3.5 px-4 text-right font-mono-num">{formatMoney(tx.netPaidCents, tx.currency)}</td>
                          <td className="py-3.5 px-4 text-right font-mono-num text-[#CF432E] dark:text-[#F4B49C]">{formatMoney(tx.commissionAmountCents, tx.currency)}</td>
                          <td className="py-3.5 px-4 text-right font-mono-num font-semibold">{formatMoney(tx.writerEarningsCents, tx.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
                            <button type="button" onClick={() => void resolveReport(rep.id, 'resolved')} className="px-3.5 py-1.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[11px] font-semibold cursor-pointer">Resolve</button>
                            <button type="button" onClick={() => void resolveReport(rep.id, 'dismissed')} className="px-3.5 py-1.5 rounded-lg border border-black/20 dark:border-white/20 text-[11px] font-semibold cursor-pointer">Dismiss</button>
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
                          <span className="capitalize text-[12px] text-[#CF432E] dark:text-[#F4B49C]">{t.status}</span>
                        </div>
                        <p className="text-[#5C5C63] dark:text-[#C2BCAE]">{t.message}</p>
                        <div className="text-[11px] text-[#6C707A]">From {t.userName} ({t.userEmail})</div>
                        {t.reply ? (
                          <p className="pt-2 text-[12px] font-medium text-[#2A7254] dark:text-[#8BE0B7]">Reply sent: {t.reply}</p>
                        ) : (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={replyDrafts[t.id] || ''}
                              onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              placeholder="Write reply..."
                              className={inputCls}
                            />
                            <button type="button" onClick={() => void replyTicket(t.id)} className="h-10 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12px] font-semibold shrink-0 cursor-pointer">
                              Send Reply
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
                      <button type="button" onClick={() => void removeReview(r.id)} className="h-8 px-3 rounded-lg border border-[#DCDFE8] dark:border-[#32323E] text-[#CF432E] dark:text-[#F4B49C] inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 cursor-pointer">
                        <Trash2 className="h-3 w-3" /> Remove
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
                  className="h-9 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12px] font-semibold inline-flex items-center gap-2 cursor-pointer"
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
                            <span className="font-mono-num text-[12px] font-semibold text-[#6C86C2] dark:text-white">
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
                            <span className="font-mono-num text-[12px] font-semibold text-[#6C86C2] dark:text-white">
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
                            <div className="font-mono-num text-[12px] font-semibold text-[#6C86C2] dark:text-white">{m.file}</div>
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
                  <input type="checkbox" checked={offersEnabled} onChange={(e) => setOffersEnabled(e.target.checked)} className="accent-[#CF432E] dark:accent-[#F4B49C]" />
                  <span>Allow writer offers</span>
                </label>
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={allowPublicUploads} onChange={(e) => setAllowPublicUploads(e.target.checked)} className="accent-[#CF432E] dark:accent-[#F4B49C]" />
                  <span>Allow public submissions</span>
                </label>
              </div>
              <button type="submit" className="h-10 px-6 rounded-xl bg-[#18191D] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-semibold cursor-pointer">
                Save Global Settings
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
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">Partner Verification Applications</h1>
                  <p className="text-[13px] text-[#6C707A] dark:text-[#9E9AA4]">
                    Review multi-step partner submissions before granting official AQILI partner status.
                  </p>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-[#FFF2EC] dark:bg-[#2A1914] text-[#CF432E] dark:text-[#F4B49C] text-[12px] font-bold">
                  {data.metrics.pendingPartners || 0} pending review
                </span>
              </div>

              <div className="rounded-2xl card-tint-neutral overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#ECEEF3] dark:border-[#24242D] text-[#6C707A]">
                      <th className="py-3 px-4">Organization</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Applicant</th>
                      <th className="py-3 px-4">Country</th>
                      <th className="py-3 px-4">Masked IDs</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#24242D]">
                    {!(data.partnerApplications || []).length ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-[#6C707A]">
                          No partner applications submitted yet.
                        </td>
                      </tr>
                    ) : (
                      (data.partnerApplications || []).map((app) => (
                        <tr key={app.id}>
                          <td className="py-3.5 px-4">
                            <div className="font-bold">{app.organizationName}</div>
                            <div className="text-[11.5px] text-[#6C707A] truncate max-w-[200px]">{app.websiteUrl}</div>
                          </td>
                          <td className="py-3.5 px-4 capitalize text-[12px]">{app.partnershipType.replace(/_/g, ' ')}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium">{app.applicantName}</div>
                            <div className="text-[11.5px] text-[#6C707A]">{app.applicantEmail}</div>
                          </td>
                          <td className="py-3.5 px-4 text-[12.5px]">{app.country}</td>
                          <td className="py-3.5 px-4 font-mono-num text-[11.5px] text-[#6C707A]">
                            <div>Reg: {app.registrationIdLast4 ? `•••• ${app.registrationIdLast4}` : '—'}</div>
                            <div>Tax: {app.taxIdLast4 ? `•••• ${app.taxIdLast4}` : '—'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize ${
                                app.status === 'approved'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : app.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                    : app.status === 'changes_requested'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                      : 'bg-[#F2F3F7] text-[#3F434D] dark:bg-[#22222A] dark:text-[#D4D4D8]'
                              }`}
                            >
                              {app.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setReviewingPartner(app);
                                setPartnerReviewNote(app.reviewNote || '');
                              }}
                              className="h-8 px-3.5 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12px] font-semibold cursor-pointer"
                            >
                              Review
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

          {/* audit-logs is unified into the collapsible System & Activity Logs view above */}
        </>
      )}

      {/* Role Assignment Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4" onClick={() => setEditingUser(null)}>
          <div className="w-full max-w-2xl rounded-2xl card-tint-neutral p-6 space-y-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between border-b border-[#ECEEF3] dark:border-[#24242D] pb-3.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C]">Assign RBAC Roles</div>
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
                className="h-10 px-6 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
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
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C]">Paystack Settlement</div>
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
                className="h-10 px-6 rounded-xl bg-[#18191D] hover:bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[13px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {settlingBusy ? 'Processing…' : 'Confirm Paid via Paystack'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Revoke Account Modal */}
      {revokingUser && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setRevokingUser(null)}>
          <form
            onSubmit={handleConfirmRevokeUser}
            className="w-full max-w-lg rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] p-6 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#ECEEF3] dark:border-[#262626] pb-3.5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#9B2226] dark:text-[#FF8A8A]">
                  Permanent Account Revocation
                </div>
                <h2 className="text-[20px] font-bold">{revokingUser.name}</h2>
                <div className="text-[12px] text-[#6C707A] dark:text-[#A3A3A3]">{revokingUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setRevokingUser(null)}
                className="text-[#6C707A] hover:text-[#18191D] dark:hover:text-white cursor-pointer"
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
                className="w-full rounded-xl border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] p-3 text-[13px] outline-none focus:border-[#9B2226] dark:focus:border-[#FF8A8A]"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] cursor-pointer">
              <input
                type="checkbox"
                checked={revokeUnpublishAll}
                onChange={(e) => setRevokeUnpublishAll(e.target.checked)}
                className="mt-0.5 accent-[#9B2226]"
              />
              <span className="text-[12.5px] font-medium text-[#7A1B1E] dark:text-[#FFB3B3]">
                Unpublish all books and audiobooks belonging to this writer immediately.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRevokingUser(null)}
                className="h-10 px-5 rounded-xl border border-[#DCDFE8] dark:border-[#262626] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={revokingBusy}
                className="h-10 px-6 rounded-xl bg-[#9B2226] hover:bg-[#7A1B1E] text-white text-[13px] font-bold cursor-pointer disabled:opacity-50"
              >
                {revokingBusy ? 'Revoking…' : 'Revoke Account'}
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
              <span className={`px-2.5 py-1 rounded-md font-semibold ${reviewingPartner.authenticityDeclaration ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-800'}`}>
                Human-Authored Policy {reviewingPartner.authenticityDeclaration ? 'Accepted' : 'Missing'}
              </span>
              <span className={`px-2.5 py-1 rounded-md font-semibold ${reviewingPartner.termsDeclaration ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-rose-100 text-rose-800'}`}>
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
                className="w-full rounded-xl border border-[#DCE0E8] dark:border-[#26262F] bg-white dark:bg-[#0C0C10] p-3 text-[13px]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2">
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
                      await load();
                      toast(`Partner application marked ${nextStatus.replace(/_/g, ' ')}`, 'success');
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Unable to update application', 'error');
                    } finally {
                      setPartnerReviewBusy(false);
                    }
                  }}
                  className={`h-10 rounded-xl text-[12px] font-bold cursor-pointer disabled:opacity-50 ${
                    nextStatus === 'approved'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : nextStatus === 'rejected'
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : 'border border-amber-400 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40'
                  }`}
                >
                  {nextStatus === 'approved' ? 'Approve' : nextStatus === 'rejected' ? 'Reject' : 'Request Info'}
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
                <div className="text-[12px] font-mono-num text-[#CF432E] dark:text-[#F4B49C]">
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
            className="h-9 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#111115] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page
          </button>
        </div>
      </ConsoleModal>
    </ConsoleShell>
  );
}
