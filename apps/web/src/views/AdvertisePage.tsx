import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Globe,
  Handshake,
  Headphones,
  Landmark,
  Lock,
  Mail,
  Megaphone,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
} from 'lucide-react';
import type {
  AdPricingPlan,
  CurrencyCode,
  PartnerApplication,
  PartnershipType,
} from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';

function formatPlanPrice(plan: AdPricingPlan, curr: CurrencyCode): string {
  if (curr === 'USD') {
    return `$${(plan.priceUsdCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  }
  return `KES ${Math.round(plan.priceKesCents / 100).toLocaleString('en-US')}`;
}

function getPlanMeta(code: string): {
  badge?: string;
  channels: string[];
  icon: React.ComponentType<{ className?: string }>;
  cadence: string;
} {
  switch (code) {
    case 'starter_monthly':
      return {
        badge: 'Best Value · $21/mo',
        channels: ['Web Discover', 'Mobile App'],
        icon: Star,
        cadence: 'per month',
      };
    case 'newsletter_feature':
      return {
        badge: 'High Open Rate',
        channels: ['Weekly Email', 'In-App Digest'],
        icon: Mail,
        cadence: 'per 30 days',
      };
    case 'category_banner':
      return {
        badge: 'Web + Mobile',
        channels: ['Genre Catalogs', 'Mobile Reader'],
        icon: Smartphone,
        cadence: 'per 30 days',
      };
    case 'audio_pre_roll':
      return {
        badge: 'Listener Focus',
        channels: ['Audiobook Player', 'Web & Mobile'],
        icon: Headphones,
        cadence: 'per 30 days',
      };
    case 'homepage_spotlight':
      return {
        badge: 'Top Visibility',
        channels: ['Homepage Hero', 'App Rail'],
        icon: Globe,
        cadence: 'per 30 days',
      };
    case 'annual_partner_pass':
      return {
        badge: 'Save 40%+ Yearly',
        channels: ['All Placements', 'Quarterly Dispatch'],
        icon: Sparkles,
        cadence: 'per year',
      };
    default:
      return {
        channels: ['Web & Mobile'],
        icon: Megaphone,
        cadence: 'per term',
      };
  }
}

const PARTNERSHIP_TYPES: Array<{ value: PartnershipType; label: string; desc: string }> = [
  { value: 'publisher', label: 'Publisher / Imprint', desc: 'Catalog distribution & verified titles' },
  { value: 'distributor', label: 'Distribution Partner', desc: 'Regional book & audio networks' },
  { value: 'sponsor', label: 'Brand Sponsor', desc: 'Annual campaigns & editorial sponsorships' },
  { value: 'literary_org', label: 'Literary Organization', desc: 'Festivals, writing guilds & awards' },
  { value: 'institution', label: 'University / Library', desc: 'Campus & reading program access' },
  { value: 'media', label: 'Media Partner', desc: 'Editorial syndication & press collaborations' },
];

const inputCls =
  'w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#0C0C10] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]';

export function AdvertisePage({ initialTab = 'advertise' }: { initialTab?: 'advertise' | 'partner' }) {
  const { currency, setCurrency, user, navigate, toast } = useAqili();
  const [activeTab, setActiveTab] = useState<'advertise' | 'partner'>(initialTab);
  const [plans, setPlans] = useState<AdPricingPlan[]>([]);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  // Ad booking state
  const [advertiserName, setAdvertiserName] = useState(user?.name || '');
  const [advertiserEmail, setAdvertiserEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState(user?.billingContact?.companyName || '');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_mpesa' | 'paystack_bank'>('paystack_card');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  // Partner onboarding state
  const [partnerApps, setPartnerApps] = useState<PartnerApplication[]>([]);
  const [loadingPartner, setLoadingPartner] = useState(false);
  const [partnerWizardOpen, setPartnerWizardOpen] = useState(false);
  const [partnerStep, setPartnerStep] = useState<1 | 2 | 3 | 4>(1);
  const [orgName, setOrgName] = useState('');
  const [partnershipType, setPartnershipType] = useState<PartnershipType>('publisher');
  const [websiteUrl, setWebsiteUrl] = useState('https://');
  const [country, setCountry] = useState('');
  const [regionsServed, setRegionsServed] = useState('East Africa');
  const [audienceSize, setAudienceSize] = useState('');
  const [proposalSummary, setProposalSummary] = useState('');
  const [registrationId, setRegistrationId] = useState('');
  const [taxId, setTaxId] = useState('');
  const [humanAuthoredAccepted, setHumanAuthoredAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submittingPartner, setSubmittingPartner] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    setAdvertiserName((prev) => prev || user.name || '');
    setAdvertiserEmail((prev) => prev || user.email || '');
    setCompanyName((prev) => prev || user.billingContact?.companyName || '');
  }, [user]);

  useEffect(() => {
    apiFetch<{ adsEnabled: boolean; plans: AdPricingPlan[] }>('/ads/plans')
      .then((res) => {
        setAdsEnabled(res.adsEnabled);
        const sorted = [...res.plans].sort((a, b) => a.priceUsdCents - b.priceUsdCents);
        setPlans(sorted);
        const starter = sorted.find((p) => p.code === 'starter_monthly') || sorted[0];
        if (starter) setSelectedPlanId(starter.id);
      })
      .catch(() => {
        toast('Unable to load advertising packages', 'error');
      })
      .finally(() => setLoading(false));
  }, [toast]);

  const loadMyPartnerApps = useCallback(async () => {
    if (!user) {
      setPartnerApps([]);
      return;
    }
    setLoadingPartner(true);
    try {
      const res = await apiFetch<{ application: PartnerApplication | null }>('/partners/me');
      setPartnerApps(res.application ? [res.application] : []);
    } catch {
      // Quietly ignore if user just signed in or table pending migration
    } finally {
      setLoadingPartner(false);
    }
  }, [user]);

  useEffect(() => {
    void loadMyPartnerApps();
  }, [loadMyPartnerApps]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];
  const latestApp = partnerApps[0] || null;

  const handleSubmitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast('Please sign in or create an account to advertise on AQILI.', 'error');
      return;
    }
    if (!selectedPlan) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ campaign: { paymentReference: string } }>('/ads/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan.id,
          advertiserName,
          advertiserEmail,
          companyName,
          headline,
          summary,
          targetUrl,
          currency,
          paymentMethod,
        }),
      });
      setSubmittedRef(res.campaign.paymentReference);
      toast('Ad campaign submitted for editorial approval', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to book campaign', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitPartner = async () => {
    if (!user) {
      toast('Please sign in or create an account to apply as a partner.', 'error');
      return;
    }
    if (!humanAuthoredAccepted || !termsAccepted) {
      toast('Please accept both compliance declarations before submitting.', 'error');
      return;
    }
    setSubmittingPartner(true);
    try {
      await apiFetch('/partners/apply', {
        method: 'POST',
        body: JSON.stringify({
          organizationName: orgName.trim(),
          partnershipType,
          websiteUrl: websiteUrl.trim(),
          country: country.trim(),
          regionsServed: regionsServed.trim(),
          audienceSize: audienceSize.trim(),
          proposalSummary: proposalSummary.trim(),
          registrationId: registrationId.trim(),
          taxId: taxId.trim(),
          authenticityDeclaration: humanAuthoredAccepted,
          termsDeclaration: termsAccepted,
        }),
      });
      toast('Partner application submitted for admin verification', 'success');
      setPartnerWizardOpen(false);
      setPartnerStep(1);
      await loadMyPartnerApps();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit application', 'error');
    } finally {
      setSubmittingPartner(false);
    }
  };

  const canAdvanceStep1 = orgName.trim().length >= 2 && /^https?:\/\//i.test(websiteUrl.trim()) && country.trim().length >= 2;
  const canAdvanceStep2 = proposalSummary.trim().length >= 20;
  const canAdvanceStep3 = humanAuthoredAccepted && termsAccepted;

  return (
    <div className="mx-auto max-w-[1280px] px-6 md:px-12 py-12 md:py-16 space-y-10">
      {/* Hero Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E2E6] dark:border-[#262626]">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C] mb-3">
            {activeTab === 'partner' ? <Handshake className="h-4 w-4" /> : <Megaphone className="h-4 w-4" />}
            <span>{activeTab === 'partner' ? 'AQILI Partner Program' : 'Advertise on AQILI Web & Mobile'}</span>
          </div>
          <h1 className="text-[36px] md:text-[48px] font-extrabold tracking-[-0.035em] leading-[1.04]">
            {activeTab === 'partner' ? (
              <>
                Partner with <span className="text-[#CF432E] dark:text-[#F4B49C]">AQILI</span> through verified onboarding.
              </>
            ) : (
              <>
                Start reaching readers from <span className="text-[#CF432E] dark:text-[#F4B49C]">$21/month</span>.
              </>
            )}
          </h1>
          <p className="mt-3 text-[15px] text-[#5C5C63] dark:text-[#B5B5B5] leading-relaxed">
            {activeTab === 'partner'
              ? 'Publishers, libraries, distributors, and sponsors follow our 4-step verification workflow and await approval from the AQILI admin team.'
              : 'Promote books, podcasts, learning platforms, events, and thoughtful brands inside clean, editorial placements across web and mobile.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {activeTab === 'advertise' && (
            <div className="inline-flex items-center p-1 rounded-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626]">
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`px-4 h-8 rounded-full text-[12px] font-bold cursor-pointer ${
                  currency === 'USD'
                    ? 'bg-[#141414] text-[#FFFFFF] dark:bg-[#F4B49C] dark:text-[#000000]'
                    : 'text-[#626268] dark:text-[#B5B5B5]'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setCurrency('KES')}
                className={`px-4 h-8 rounded-full text-[12px] font-bold cursor-pointer ${
                  currency === 'KES'
                    ? 'bg-[#141414] text-[#FFFFFF] dark:bg-[#F4B49C] dark:text-[#000000]'
                    : 'text-[#626268] dark:text-[#B5B5B5]'
                }`}
              >
                KES
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex p-1.5 rounded-2xl bg-white dark:bg-[#111115] border border-[#E2E2E6] dark:border-[#262626] gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('advertise')}
          className={`h-10 px-5 rounded-xl text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'advertise'
              ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111115]'
              : 'text-[#626268] dark:text-[#A4A1AA] hover:text-[#141414] dark:hover:text-white'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          <span>Advertise ($21/mo+)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('partner')}
          className={`h-10 px-5 rounded-xl text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'partner'
              ? 'bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111115]'
              : 'text-[#626268] dark:text-[#A4A1AA] hover:text-[#141414] dark:hover:text-white'
          }`}
        >
          <Handshake className="h-4 w-4" />
          <span>Become a Partner</span>
        </button>
      </div>

      {activeTab === 'advertise' ? (
        <>
          {!adsEnabled && (
            <div className="rounded-[24px] p-6 bg-[#FFF2EC] dark:bg-[#160C08] border border-[#F4B49C] text-[14px]">
              Advertising bookings are currently paused as AQILI scales its readership audience. Check back soon or email <strong>lteaqili@gmail.com</strong> for early partnerships.
            </div>
          )}

          {/* Creative Packages Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-60 rounded-[24px] bg-[#E8E8ED] dark:bg-[#0A0A0A] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const active = selectedPlan?.id === plan.id;
                const meta = getPlanMeta(plan.code);
                const Icon = meta.icon;
                const isStarter = plan.code === 'starter_monthly';
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`text-left rounded-[26px] p-6 border transition-all card-depth-shadow cursor-pointer flex flex-col justify-between relative ${
                      active
                        ? 'bg-[#FFFFFF] dark:bg-[#1A120E] border-[#CF432E] dark:border-[#F4B49C] ring-1 ring-[#CF432E]/20'
                        : isStarter
                          ? 'bg-[#FFFBF9] dark:bg-[#14100E] border-[#F0B8A8] dark:border-[#6A3B2F] hover:border-[#CF432E]'
                          : 'bg-[#FFFFFF] dark:bg-[#0A0A0A] border-[#E2E2E6] dark:border-[#262626] hover:border-[#CF432E] dark:hover:border-[#F4B49C]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="w-9 h-9 rounded-xl bg-[#FCEEEB] dark:bg-[#35221C] text-[#CF432E] dark:text-[#F4B49C] flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        {meta.badge && (
                          <span
                            className={`px-2.5 py-1 rounded-md text-[10.5px] font-bold uppercase tracking-wide ${
                              isStarter
                                ? 'bg-[#CF432E] text-white dark:bg-[#F4B49C] dark:text-[#111113]'
                                : 'bg-[#F2F3F7] text-[#3F434D] dark:bg-[#222226] dark:text-[#D4D4D8]'
                            }`}
                          >
                            {meta.badge}
                          </span>
                        )}
                      </div>
                      <h2 className="text-[19px] font-extrabold tracking-[-0.02em]">{plan.name}</h2>
                      <p className="text-[12px] font-semibold text-[#626268] dark:text-[#B5B5B5] mt-0.5">
                        {plan.placement} · {plan.durationDays} days
                      </p>
                      <p className="text-[13px] text-[#52525B] dark:text-[#D4D4D4] mt-3 leading-relaxed">
                        {plan.description}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-4">
                        {meta.channels.map((ch) => (
                          <span
                            key={ch}
                            className="px-2 py-0.5 rounded-md border border-[#E6E8EF] dark:border-[#262629] text-[11px] font-medium text-[#52525B] dark:text-[#A1A1AA]"
                          >
                            {ch}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-6 pt-4 border-t border-[#ECEEF3] dark:border-[#262626] flex items-end justify-between">
                      <div>
                        <div className="text-[26px] font-extrabold tabular-nums leading-none">
                          {formatPlanPrice(plan, currency)}
                        </div>
                        <div className="text-[11px] text-[#6E6E74] dark:text-[#B5B5B5] mt-1">
                          {meta.cadence}
                        </div>
                      </div>
                      <span
                        className={`text-[12px] font-bold ${
                          active ? 'text-[#CF432E] dark:text-[#F4B49C]' : 'text-[#6E6E74] dark:text-[#A1A1AA]'
                        }`}
                      >
                        {active ? 'Selected' : 'Select →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Account-Gated Campaign Booking Form + Live Preview */}
          {adsEnabled && selectedPlan && (
            submittedRef ? (
              <div className="rounded-[28px] p-8 md:p-10 card-tint-mint space-y-3 card-depth-shadow">
                <div className="flex items-center gap-2 text-[18px] font-extrabold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-[#4ADE80]" />
                  <span>Campaign Booking Received</span>
                </div>
                <p className="text-[14px] text-[#3D3D44] dark:text-[#E5E5E5]">
                  Reference <strong className="font-mono-num">{submittedRef}</strong> has been logged for <strong>{selectedPlan.name}</strong> ({formatPlanPrice(selectedPlan, currency)}). Track it anytime under <strong>Account &amp; Billing</strong> inside your console.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedRef(null);
                      setHeadline('');
                      setSummary('');
                    }}
                    className="h-10 px-5 rounded-full bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111113] text-[12.5px] font-bold cursor-pointer"
                  >
                    Book another placement
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/reader/billing')}
                    className="h-10 px-5 rounded-full border border-[#D2D4DC] dark:border-[#32323E] text-[12.5px] font-bold cursor-pointer"
                  >
                    Open Billing Console
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {!user ? (
                  <div className="lg:col-span-8 rounded-[28px] bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-8 md:p-10 space-y-5 card-depth-shadow">
                    <div className="w-12 h-12 rounded-2xl bg-[#FCEEEB] dark:bg-[#35221C] text-[#CF432E] dark:text-[#F4B49C] flex items-center justify-center">
                      <Lock className="h-5 w-5" />
                    </div>
                    <div className="space-y-2 max-w-xl">
                      <h2 className="text-[24px] font-extrabold tracking-tight">Create an account to book an ad</h2>
                      <p className="text-[14px] text-[#5C5C63] dark:text-[#B5B5B5] leading-relaxed">
                        Every advertising booking on AQILI is linked to a verified account so you can track approval status, billing receipts, and campaign dates securely. Selected package: <strong>{selectedPlan.name} ({formatPlanPrice(selectedPlan, currency)})</strong>.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate('/register')}
                        className="h-11 px-6 rounded-full bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-bold cursor-pointer"
                      >
                        Create Account
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/login')}
                        className="h-11 px-6 rounded-full border border-[#D2D4DC] dark:border-[#32323E] text-[13px] font-bold cursor-pointer hover:bg-[#F6F7FA] dark:hover:bg-[#1E1E26]"
                      >
                        Sign In
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmitAd}
                    className="lg:col-span-8 rounded-[28px] bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-6 md:p-10 space-y-6 card-depth-shadow"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E6EA] dark:border-[#262626] pb-4">
                      <div>
                        <h2 className="text-[22px] font-extrabold">Book: {selectedPlan.name}</h2>
                        <p className="text-[13px] text-[#626268] dark:text-[#B5B5B5]">
                          {selectedPlan.placement} · {selectedPlan.durationDays} days · Human-reviewed before launch.
                        </p>
                      </div>
                      <div className="text-[24px] font-extrabold text-[#CF432E] dark:text-[#F4B49C] tabular-nums">
                        {formatPlanPrice(selectedPlan, currency)}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1.5">Contact Name</label>
                        <input
                          type="text"
                          required
                          value={advertiserName}
                          onChange={(e) => setAdvertiserName(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1.5">Work Email</label>
                        <input
                          type="email"
                          required
                          value={advertiserEmail}
                          onChange={(e) => setAdvertiserEmail(e.target.value)}
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1.5">Brand / Publisher Name</label>
                        <input
                          type="text"
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g. Savannah Press"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[12px] font-semibold mb-1.5">Campaign Headline</label>
                        <input
                          type="text"
                          required
                          value={headline}
                          onChange={(e) => setHeadline(e.target.value)}
                          placeholder="Short editorial sponsor title"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold mb-1.5">Destination URL (https://)</label>
                        <input
                          type="url"
                          required
                          value={targetUrl}
                          onChange={(e) => setTargetUrl(e.target.value)}
                          placeholder="https://yourbrand.com"
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold mb-1.5">Campaign Summary</label>
                      <textarea
                        rows={3}
                        required
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="Describe your product, book launch, or event..."
                        className="w-full p-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#0C0C10] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
                      />
                    </div>

                    <div className="space-y-2">
                      <span className="text-[12px] font-semibold">Paystack Billing Method</span>
                      <div className="grid grid-cols-3 gap-2.5 max-w-md">
                        {[
                          { id: 'paystack_card' as const, label: 'Card', icon: CreditCard },
                          { id: 'paystack_mpesa' as const, label: 'M-Pesa', icon: Smartphone },
                          { id: 'paystack_bank' as const, label: 'Bank', icon: Landmark },
                        ].map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setPaymentMethod(ch.id)}
                            className={`h-11 rounded-xl border text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                              paymentMethod === ch.id
                                ? 'border-[#CF432E] bg-[#CF432E] text-[#FFFFFF] dark:border-[#F4B49C] dark:bg-[#F4B49C] dark:text-[#000000]'
                                : 'border-[#E2E2E6] dark:border-[#262626]'
                            }`}
                          >
                            <ch.icon className="h-3.5 w-3.5" />
                            <span>{ch.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="h-12 px-8 rounded-full bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:hover:bg-[#F7C5B2] text-[#FFFFFF] dark:text-[#000000] text-[13.5px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {submitting
                          ? 'Submitting...'
                          : `Submit Campaign · ${formatPlanPrice(selectedPlan, currency)}`}
                      </span>
                    </button>
                  </form>
                )}

                {/* Live Sponsor Card Preview */}
                <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
                  <div className="rounded-[26px] bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 space-y-4 card-depth-shadow">
                    <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#6E6E74] dark:text-[#A1A1AA]">
                      Live Placement Preview
                    </div>
                    <div className="rounded-2xl bg-[#FFFBF9] dark:bg-[#1E1715] border border-[#F0B8A8]/70 dark:border-[#5D362A] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-[#CF432E] dark:text-[#F4B49C]">
                        <span>Sponsored · {companyName || 'Your Brand'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </div>
                      <div className="text-[16px] font-extrabold leading-snug text-[#141416] dark:text-white">
                        {headline || 'Your book, launch, or story featured here'}
                      </div>
                      <p className="text-[12.5px] leading-relaxed text-[#5C5C63] dark:text-[#C5C3C9]">
                        {summary || 'Clean editorial placements appear smoothly inside Discover feeds on both web and mobile Reader apps without interrupting playback.'}
                      </p>
                      <div className="pt-1 text-[11.5px] font-semibold text-[#CF432E] dark:text-[#F4B49C]">
                        Visit sponsor →
                      </div>
                    </div>
                    <div className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA] space-y-1 pt-2 border-t border-[#ECEEF3] dark:border-[#262629]">
                      <div><strong>Package:</strong> {selectedPlan.name}</div>
                      <div><strong>Duration:</strong> {selectedPlan.durationDays} days</div>
                      <div><strong>Server-verified price:</strong> {formatPlanPrice(selectedPlan, currency)}</div>
                    </div>
                  </div>
                </aside>
              </div>
            )
          )}
        </>
      ) : (
        /* Become a Partner — Account-Gated Multi-Step Verification Workflow */
        <div className="space-y-8">
          {!user ? (
            <div className="max-w-2xl rounded-[28px] bg-white dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-8 md:p-10 space-y-5 card-depth-shadow">
              <div className="w-12 h-12 rounded-2xl bg-[#FCEEEB] dark:bg-[#35221C] text-[#CF432E] dark:text-[#F4B49C] flex items-center justify-center">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="space-y-2">
                <h2 className="text-[26px] font-extrabold tracking-tight">Account required to apply as a Partner</h2>
                <p className="text-[14px] text-[#5C5C63] dark:text-[#B5B5B5] leading-relaxed">
                  To protect readers and creators, every partner organization must create an AQILI account, complete our 4-step verification form, and await review from an AQILI administrator.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/register')}
                  className="h-11 px-6 rounded-full bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-bold cursor-pointer"
                >
                  Create Partner Account
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="h-11 px-6 rounded-full border border-[#D2D4DC] dark:border-[#32323E] text-[13px] font-bold cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            </div>
          ) : loadingPartner ? (
            <div className="h-48 rounded-[24px] bg-[#E8E8ED] dark:bg-[#0A0A0A] animate-pulse" />
          ) : latestApp && !partnerWizardOpen ? (
            /* Existing Application Status Tracker */
            <div className="max-w-3xl rounded-[28px] bg-white dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-8 space-y-6 card-depth-shadow">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#ECEEF3] dark:border-[#262629] pb-5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C]">
                    Partner Verification Status
                  </div>
                  <h2 className="text-[24px] font-extrabold mt-1">{latestApp.organizationName}</h2>
                  <p className="text-[13px] text-[#6C707A] dark:text-[#A4A1AA] capitalize">
                    {latestApp.partnershipType.replace(/_/g, ' ')} · Submitted {new Date(latestApp.submittedAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[12px] font-bold capitalize ${
                    latestApp.status === 'approved'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : latestApp.status === 'rejected'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        : latestApp.status === 'changes_requested'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          : 'bg-[#FFF2EC] text-[#CF432E] dark:bg-[#2A1914] dark:text-[#F4B49C]'
                  }`}
                >
                  {latestApp.status === 'approved' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : latestApp.status === 'rejected' || latestApp.status === 'changes_requested' ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                  <span>{latestApp.status === 'pending_review' ? 'Awaiting Admin Verification' : latestApp.status.replace(/_/g, ' ')}</span>
                </span>
              </div>

              {latestApp.reviewNote && (
                <div className="rounded-2xl bg-[#F6F7FA] dark:bg-[#16161C] border border-[#E6E8EF] dark:border-[#26262F] p-4 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#6C707A]">Admin Reviewer Note</div>
                  <p className="text-[13.5px]">{latestApp.reviewNote}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
                  <div className="text-[11px] text-[#6C707A]">Website</div>
                  <div className="font-mono-num font-semibold truncate">{latestApp.websiteUrl}</div>
                </div>
                <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
                  <div className="text-[11px] text-[#6C707A]">Verified Masked IDs</div>
                  <div className="font-mono-num font-semibold">
                    Reg: {latestApp.registrationIdLast4 ? `•••• ${latestApp.registrationIdLast4}` : '—'} · Tax: {latestApp.taxIdLast4 ? `•••• ${latestApp.taxIdLast4}` : '—'}
                  </div>
                </div>
              </div>

              {(latestApp.status === 'changes_requested' || latestApp.status === 'rejected') && (
                <button
                  type="button"
                  onClick={() => {
                    setOrgName(latestApp.organizationName);
                    setPartnershipType(latestApp.partnershipType);
                    setWebsiteUrl(latestApp.websiteUrl);
                    setCountry(latestApp.country);
                    setRegionsServed(latestApp.regionsServed);
                    setAudienceSize(latestApp.audienceSize || '');
                    setProposalSummary(latestApp.proposalSummary);
                    setPartnerStep(1);
                    setPartnerWizardOpen(true);
                  }}
                  className="h-11 px-6 rounded-full bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-bold cursor-pointer"
                >
                  Edit &amp; Submit Updated Application
                </button>
              )}
            </div>
          ) : (
            /* 4-Step Partner Onboarding Wizard */
            <div className="max-w-3xl rounded-[28px] bg-white dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-6 md:p-10 space-y-6 card-depth-shadow">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-[12px] font-bold">
                  <span className="text-[#CF432E] dark:text-[#F4B49C] uppercase tracking-[0.12em]">
                    Step {partnerStep} of 4
                  </span>
                  <span className="text-[#6C707A] dark:text-[#A4A1AA]">
                    {partnerStep === 1 && 'Organization Profile'}
                    {partnerStep === 2 && 'Audience & Proposal'}
                    {partnerStep === 3 && 'Verification & Compliance'}
                    {partnerStep === 4 && 'Review & Submit'}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEEF3] dark:bg-[#22222A] overflow-hidden">
                  <div
                    className="h-full bg-[#CF432E] dark:bg-[#F4B49C] transition-all duration-300"
                    style={{ width: `${(partnerStep / 4) * 100}%` }}
                  />
                </div>
              </div>

              {partnerStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Organization / Company Name</label>
                    <input type="text" required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Rift Valley Literary Press" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Partnership Type</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {PARTNERSHIP_TYPES.map((t) => (
                        <button
                          key={t.value}
                          type="button"
                          onClick={() => setPartnershipType(t.value)}
                          className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                            partnershipType === t.value
                              ? 'border-[#CF432E] bg-[#FFF2EC] dark:bg-[#241612] dark:border-[#F4B49C]'
                              : 'border-[#E2E2E6] dark:border-[#262626]'
                          }`}
                        >
                          <div className="text-[13px] font-bold">{t.label}</div>
                          <div className="text-[11.5px] text-[#6C707A] dark:text-[#A4A1AA]">{t.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1">
                      <label className="block text-[12px] font-semibold mb-1.5">Website (https://)</label>
                      <input type="url" required value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://example.org" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1.5">Country</label>
                      <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Kenya" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1.5">Regions Served</label>
                      <input type="text" value={regionsServed} onChange={(e) => setRegionsServed(e.target.value)} placeholder="East Africa, Global" className={inputCls} />
                    </div>
                  </div>
                </div>
              )}

              {partnerStep === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Estimated Audience / Catalog Size</label>
                    <input type="text" value={audienceSize} onChange={(e) => setAudienceSize(e.target.value)} placeholder="e.g. 120 titles, 45,000 monthly readers" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1.5">Partnership Proposal (min. 20 characters)</label>
                    <textarea
                      rows={5}
                      required
                      value={proposalSummary}
                      onChange={(e) => setProposalSummary(e.target.value)}
                      placeholder="Explain how your organization would like to collaborate with AQILI readers, writers, or audio listeners..."
                      className="w-full p-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#0C0C10] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
                    />
                  </div>
                </div>
              )}

              {partnerStep === 3 && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-[#F6F7FA] dark:bg-[#16161C] border border-[#E6E8EF] dark:border-[#26262F] p-3.5 text-[12.5px] text-[#5C5C63] dark:text-[#B5B5B5]">
                    For security, business registration and tax numbers are automatically masked to their <strong>last 4 digits</strong> when stored for admin verification.
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12px] font-semibold mb-1.5">Business Registration ID (optional)</label>
                      <input type="text" value={registrationId} onChange={(e) => setRegistrationId(e.target.value)} placeholder="Registration reference" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold mb-1.5">Tax / KRA / VAT ID (optional)</label>
                      <input type="text" value={taxId} onChange={(e) => setTaxId(e.target.value)} placeholder="Tax identifier" className={inputCls} />
                    </div>
                  </div>
                  <div className="space-y-3 pt-2">
                    <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E2E2E6] dark:border-[#262626] cursor-pointer">
                      <input type="checkbox" checked={humanAuthoredAccepted} onChange={(e) => setHumanAuthoredAccepted(e.target.checked)} className="mt-0.5 accent-[#CF432E]" />
                      <span className="text-[13px]">I confirm our organization respects AQILI's human-authored content and intellectual property standards.</span>
                    </label>
                    <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[#E2E2E6] dark:border-[#262626] cursor-pointer">
                      <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-0.5 accent-[#CF432E]" />
                      <span className="text-[13px]">I agree to await manual admin verification before using official AQILI partner badges or placements.</span>
                    </label>
                  </div>
                </div>
              )}

              {partnerStep === 4 && (
                <div className="space-y-4">
                  <h3 className="text-[18px] font-bold">Review your application</h3>
                  <dl className="rounded-2xl border border-[#E6E8EF] dark:border-[#26262F] divide-y divide-[#ECEEF3] dark:divide-[#24242D] text-[13px]">
                    <div className="p-3.5 flex justify-between gap-4"><dt className="text-[#6C707A]">Organization</dt><dd className="font-bold text-right">{orgName}</dd></div>
                    <div className="p-3.5 flex justify-between gap-4"><dt className="text-[#6C707A]">Partnership Type</dt><dd className="font-semibold capitalize">{partnershipType.replace(/_/g, ' ')}</dd></div>
                    <div className="p-3.5 flex justify-between gap-4"><dt className="text-[#6C707A]">Website</dt><dd className="font-mono-num truncate max-w-[260px]">{websiteUrl}</dd></div>
                    <div className="p-3.5 flex justify-between gap-4"><dt className="text-[#6C707A]">Country / Regions</dt><dd>{country} · {regionsServed}</dd></div>
                    <div className="p-3.5 flex justify-between gap-4"><dt className="text-[#6C707A]">Audience</dt><dd>{audienceSize || 'Not specified'}</dd></div>
                    <div className="p-3.5 space-y-1"><dt className="text-[#6C707A]">Proposal</dt><dd className="leading-relaxed">{proposalSummary}</dd></div>
                  </dl>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#ECEEF3] dark:border-[#262629]">
                <button
                  type="button"
                  onClick={() => (partnerStep === 1 ? setPartnerWizardOpen(false) : setPartnerStep((s) => (s - 1) as 1 | 2 | 3 | 4))}
                  className="h-10 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{partnerStep === 1 ? 'Cancel' : 'Back'}</span>
                </button>
                {partnerStep < 4 ? (
                  <button
                    type="button"
                    disabled={(partnerStep === 1 && !canAdvanceStep1) || (partnerStep === 2 && !canAdvanceStep2) || (partnerStep === 3 && !canAdvanceStep3)}
                    onClick={() => setPartnerStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                    className="h-10 px-6 rounded-xl bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingPartner}
                    onClick={() => void handleSubmitPartner()}
                    className="h-11 px-7 rounded-full bg-[#CF432E] hover:bg-[#B83926] dark:bg-[#F4B49C] dark:text-[#111115] text-white text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>{submittingPartner ? 'Submitting...' : 'Submit for Admin Verification'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
