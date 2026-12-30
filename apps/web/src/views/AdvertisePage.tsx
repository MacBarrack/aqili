import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Globe,
  Headphones,
  Landmark,
  Mail,
  Megaphone,
  Smartphone,
  Sparkles,
  Star,
} from 'lucide-react';
import type { AdPricingPlan, CurrencyCode } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';

function formatPlanPrice(plan: AdPricingPlan, curr: CurrencyCode): string {
  if (curr === 'USD') return `$${(plan.priceUsdCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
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

export function AdvertisePage() {
  const { currency, setCurrency, user, toast } = useAqili();
  const [plans, setPlans] = useState<AdPricingPlan[]>([]);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const [advertiserName, setAdvertiserName] = useState(user?.name || '');
  const [advertiserEmail, setAdvertiserEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState(user?.billingContact?.companyName || '');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [paymentMethod, setPaymentMethod] = useState<'paystack_card' | 'paystack_mpesa' | 'paystack_bank'>('paystack_card');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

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

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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

  return (
    <div className="mx-auto max-w-[1280px] px-6 md:px-12 py-12 md:py-16 space-y-12">
      {/* Hero Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E2E6] dark:border-[#262626]">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C] mb-3">
            <Megaphone className="h-4 w-4" />
            <span>Advertise on AQILI Web &amp; Mobile</span>
          </div>
          <h1 className="text-[36px] md:text-[48px] font-extrabold tracking-[-0.035em] leading-[1.04]">
            Start reaching readers from <span className="text-[#CF432E] dark:text-[#F4B49C]">$21/month</span>.
          </h1>
          <p className="mt-3 text-[15px] text-[#5C5C63] dark:text-[#B5B5B5] leading-relaxed">
            Promote books, podcasts, learning platforms, events, and thoughtful brands inside clean, editorial placements across AQILI web, mobile Reader, audiobook previews, and our weekly dispatch.
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] shrink-0">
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
      </div>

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

      {/* Campaign Booking Form + Live Preview */}
      {adsEnabled && selectedPlan && (
        submittedRef ? (
          <div className="rounded-[28px] p-8 md:p-10 card-tint-mint space-y-3 card-depth-shadow">
            <div className="flex items-center gap-2 text-[18px] font-extrabold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-[#4ADE80]" />
              <span>Campaign Booking Received</span>
            </div>
            <p className="text-[14px] text-[#3D3D44] dark:text-[#E5E5E5]">
              Reference <strong className="font-mono-num">{submittedRef}</strong> has been logged for <strong>{selectedPlan.name}</strong> ({formatPlanPrice(selectedPlan, currency)}). Track it anytime under <strong>Account &amp; Billing</strong>. Our editorial review team checks every sponsor before going live.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setHeadline('');
                setSummary('');
              }}
              className="mt-2 h-10 px-5 rounded-full bg-[#141414] text-white dark:bg-[#F4B49C] dark:text-[#111113] text-[12.5px] font-bold cursor-pointer"
            >
              Book another placement
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSubmit}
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
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">Work Email</label>
                  <input
                    type="email"
                    required
                    value={advertiserEmail}
                    onChange={(e) => setAdvertiserEmail(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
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
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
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
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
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
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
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
                  className="w-full p-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#000000] border border-[#E2E2E6] dark:border-[#262626] text-[13.5px]"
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
    </div>
  );
}
