import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Landmark, Megaphone, Smartphone, Sparkles } from 'lucide-react';
import type { AdPricingPlan, CurrencyCode } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';

function formatPlanPrice(plan: AdPricingPlan, curr: CurrencyCode): string {
  if (curr === 'USD') return `$${(plan.priceUsdCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  return `KES ${Math.round(plan.priceKesCents / 100).toLocaleString('en-US')}`;
}

export function AdvertisePage() {
  const { currency, setCurrency, user, toast } = useAqili();
  const [plans, setPlans] = useState<AdPricingPlan[]>([]);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState('');

  const [advertiserName, setAdvertiserName] = useState(user?.name || '');
  const [advertiserEmail, setAdvertiserEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState('');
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
  }, [user]);

  useEffect(() => {
    apiFetch<{ adsEnabled: boolean; plans: AdPricingPlan[] }>('/ads/plans')
      .then((res) => {
        setAdsEnabled(res.adsEnabled);
        setPlans(res.plans);
        if (res.plans.length > 0) setSelectedPlanId(res.plans[0].id);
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
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E2E6] dark:border-[#262626]">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#CF432E] dark:text-[#F4B49C] mb-3">
            <Megaphone className="h-4 w-4" />
            <span>Advertise with AQILI</span>
          </div>
          <h1 className="text-[36px] md:text-[46px] font-extrabold tracking-[-0.035em] leading-[1.05]">
            Reach engaged readers, listeners &amp; independent authors.
          </h1>
          <p className="mt-3 text-[15px] text-[#5C5C63] dark:text-[#B5B5B5] leading-relaxed">
            Book clean, human-reviewed sponsorships across the AQILI homepage, genre catalogs, audiobook previews, and reader newsletter at transparent rates set by our editorial team.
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

      {/* Pricing Plans Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-[24px] bg-[#E8E8ED] dark:bg-[#0A0A0A] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {plans.map((plan) => {
            const active = selectedPlan?.id === plan.id;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setSelectedPlanId(plan.id)}
                className={`text-left rounded-[24px] p-6 border transition-all card-depth-shadow cursor-pointer flex flex-col justify-between ${
                  active
                    ? 'bg-[#FFFFFF] dark:bg-[#160C08] border-[#CF432E] dark:border-[#F4B49C]'
                    : 'bg-[#FFFFFF] dark:bg-[#0A0A0A] border-[#E2E2E6] dark:border-[#262626] hover:border-[#CF432E] dark:hover:border-[#F4B49C]'
                }`}
              >
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#CF432E] dark:text-[#F4B49C]">
                    {plan.durationDays} Days
                  </div>
                  <h2 className="text-[18px] font-extrabold mt-1">{plan.name}</h2>
                  <p className="text-[12px] font-semibold text-[#626268] dark:text-[#B5B5B5] mt-0.5">
                    {plan.placement}
                  </p>
                  <p className="text-[13px] text-[#52525B] dark:text-[#D4D4D4] mt-3 leading-relaxed">
                    {plan.description}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#E6E6EA] dark:border-[#262626]">
                  <div className="text-[24px] font-extrabold tabular-nums">
                    {formatPlanPrice(plan, currency)}
                  </div>
                  <div className="text-[11px] text-[#6E6E74] dark:text-[#B5B5B5]">
                    {active ? 'Selected package' : 'Click to select'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Campaign Booking Form */}
      {adsEnabled && selectedPlan && (
        submittedRef ? (
          <div className="rounded-[28px] p-8 md:p-10 card-tint-mint space-y-3 card-depth-shadow">
            <div className="flex items-center gap-2 text-[18px] font-extrabold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-[#4ADE80]" />
              <span>Campaign Booking Received</span>
            </div>
            <p className="text-[14px] text-[#3D3D44] dark:text-[#E5E5E5]">
              Reference <strong className="font-mono-num">{submittedRef}</strong> has been logged for <strong>{selectedPlan.name}</strong> ({formatPlanPrice(selectedPlan, currency)}). Our editorial review team checks every sponsor against our human-authenticity and brand standards before going live.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-[28px] bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#E2E2E6] dark:border-[#262626] p-6 md:p-10 space-y-6 card-depth-shadow"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E6EA] dark:border-[#262626] pb-4">
              <div>
                <h2 className="text-[22px] font-extrabold">Book: {selectedPlan.name}</h2>
                <p className="text-[13px] text-[#626268] dark:text-[#B5B5B5]">
                  {selectedPlan.placement} · {selectedPlan.durationDays} days · All campaigns are reviewed by admin before launch.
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
        )
      )}
    </div>
  );
}
