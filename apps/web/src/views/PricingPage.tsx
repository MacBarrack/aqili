import React from 'react';
import { Check } from 'lucide-react';
import { formatMoney } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch, isSafeCheckoutUrl } from '../lib/api.ts';

export function PricingPage() {
  const { packages, currency, settings, user, isWriter, activateWriter, navigate, toast } = useAqili();

  const handleSelectPackage = async (pkgCode: 'basic' | 'premium') => {
    if (!user) {
      navigate('/register');
      return;
    }
    try {
      if (!isWriter) {
        await activateWriter({ packageCode: pkgCode });
      } else {
        const checkout = await apiFetch<{ authorizationUrl: string }>('/payments/paystack/initialize', {
          method: 'POST',
          body: JSON.stringify({ purpose: 'writer_subscription', packageCode: pkgCode, currency }),
        });
        if (!isSafeCheckoutUrl(checkout.authorizationUrl)) {
          throw new Error('Received an invalid payment checkout URL.');
        }
        window.location.assign(checkout.authorizationUrl);
        return;
      }
      navigate('/writer/subscription');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to activate package', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 md:px-12 py-16">
      <div className="max-w-2xl pb-12 border-b border-[#E2E2E6] dark:border-[#242428]">
        <p className="text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] mb-2">
          Writer Packages
        </p>
        <h1 className="text-[36px] md:text-[44px] font-extrabold tracking-[-0.03em] leading-[1.08]" style={{ textWrap: 'balance' }}>
          Simple publishing plans. Zero reader fees.
        </h1>
        <p className="mt-4 text-[16px] text-[#5C5C63] dark:text-[#A19D97]">
          Every new writer starts with a <strong>{settings.defaultTrialDays}-day free trial</strong>. Readers never need a subscription to buy, read, or listen. Platform commission on paid sales is currently <span className="font-mono-num font-semibold">{settings.commissionRatePct}%</span>.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-12">
        {packages.map((pkg) => {
          const isPremium = pkg.code === 'premium';
          const priceCents = currency === 'USD' ? pkg.priceUsdCents : pkg.priceKesCents;
          return (
            <div
              key={pkg.id}
              className={`p-8 md:p-10 flex flex-col justify-between border ${
                isPremium
                  ? 'bg-[#141416] text-white border-[#141416] dark:bg-[#1B1B20] dark:border-[#F4B49C]/40'
                  : 'bg-white dark:bg-[#19191D] border-[#E2E2E6] dark:border-[#27272C]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-[22px] font-bold">{pkg.name}</h2>
                  {isPremium && (
                    <span className="text-[11px] font-semibold text-[#F4B49C]">Featured Eligible</span>
                  )}
                </div>
                <p className={`mt-2 text-[14px] ${isPremium ? 'text-[#B5B1AA]' : 'text-[#626268] dark:text-[#96928C]'}`}>
                  {pkg.audience}
                </p>

                <div className="mt-8 pb-8 border-b border-current/12 flex items-baseline gap-2 tabular-nums">
                  <span className="text-[40px] font-extrabold tracking-tight">
                    {formatMoney(priceCents, currency)}
                  </span>
                  <span className={`text-[13px] ${isPremium ? 'text-[#A6A29B]' : 'text-[#6E6E74]'}`}>
                    / {pkg.billingInterval}
                  </span>
                </div>

                <ul className="mt-7 space-y-3.5 text-[14px]">
                  {pkg.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-3">
                      <Check className={`h-4 w-4 shrink-0 mt-0.5 ${isPremium ? 'text-[#F4B49C]' : 'text-[#CF432E] dark:text-[#F4B49C]'}`} />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => void handleSelectPackage(pkg.code)}
                className={`mt-10 h-12 w-full text-[13px] font-semibold transition-colors cursor-pointer ${
                  isPremium
                    ? 'bg-[#F4B49C] text-[#111111] hover:bg-[#F7C5B2]'
                    : 'bg-[#141414] text-white hover:bg-[#CF432E] dark:bg-white dark:text-[#111111]'
                }`}
              >
                {isWriter ? `Switch to ${pkg.name}` : `Start ${pkg.trialDays}-day free trial`}
              </button>
            </div>
          );
        })}
      </div>

      {/* Transparent Comparison Matrix */}
      <div className="mt-16 overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-[#D8D8DE] dark:border-[#2C2C32]">
              <th className="py-3 font-semibold">Limit / Capability</th>
              {packages.map((p) => (
                <th key={p.id} className="py-3 font-semibold text-right tabular-nums">{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E6E6EA] dark:divide-[#242428] tabular-nums">
            <tr>
              <td className="py-3.5 text-[#5C5C63] dark:text-[#A19D97]">Max publications</td>
              {packages.map((p) => <td key={p.id} className="py-3.5 text-right font-mono-num">{p.maxPublications}</td>)}
            </tr>
            <tr>
              <td className="py-3.5 text-[#5C5C63] dark:text-[#A19D97]">Max audiobooks</td>
              {packages.map((p) => <td key={p.id} className="py-3.5 text-right font-mono-num">{p.maxAudiobooks}</td>)}
            </tr>
            <tr>
              <td className="py-3.5 text-[#5C5C63] dark:text-[#A19D97]">Media storage</td>
              {packages.map((p) => <td key={p.id} className="py-3.5 text-right font-mono-num">{p.storageGb} GB</td>)}
            </tr>
            <tr>
              <td className="py-3.5 text-[#5C5C63] dark:text-[#A19D97]">Advanced chapter analytics</td>
              {packages.map((p) => <td key={p.id} className="py-3.5 text-right">{p.advancedAnalytics ? 'Included' : 'Core only'}</td>)}
            </tr>
            <tr>
              <td className="py-3.5 text-[#5C5C63] dark:text-[#A19D97]">Marketplace commission</td>
              {packages.map((p) => <td key={p.id} className="py-3.5 text-right font-mono-num">{settings.commissionRatePct}%</td>)}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
