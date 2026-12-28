import React, { useEffect, useState } from 'react';
import { BadgeCheck, CheckCircle2, Clock, FileCheck, Landmark, ShieldCheck, UserCheck } from 'lucide-react';
import type { MonetizationApplication } from '../../shared/types.ts';
import { apiFetch } from '../lib/api.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliSelect } from './StyledPickers.tsx';

const inputCls =
  'w-full h-10 px-3.5 rounded-xl bg-white dark:bg-[#000000] border border-[#E0E2EA] dark:border-[#262626] text-[13px] placeholder:text-[#9296A1] focus:outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]';

export function WriterMonetizationPanel() {
  const { toast } = useAqili();
  const [app, setApp] = useState<MonetizationApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [legalFullName, setLegalFullName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [governmentIdType, setGovernmentIdType] = useState<'national_id' | 'passport' | 'drivers_license'>('national_id');
  const [governmentIdNumber, setGovernmentIdNumber] = useState('');
  const [taxIdNumber, setTaxIdNumber] = useState('');
  const [residencyAddress, setResidencyAddress] = useState('');
  const [payoutChannel, setPayoutChannel] = useState<'mpesa' | 'bank'>('mpesa');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [humanAuthoredDeclaration, setHumanAuthoredDeclaration] = useState(false);
  const [copyrightOwnershipDeclaration, setCopyrightOwnershipDeclaration] = useState(false);

  useEffect(() => {
    apiFetch<{ application: MonetizationApplication | null }>('/writer/monetization')
      .then((res) => {
        setApp(res.application);
        if (res.application) {
          setLegalFullName(res.application.legalFullName);
          setCountry(res.application.country);
          setGovernmentIdType(res.application.governmentIdType);
          setResidencyAddress(res.application.residencyAddress);
          setPayoutChannel(res.application.payoutChannel);
          setPortfolioUrl(res.application.portfolioUrl || '');
          setHumanAuthoredDeclaration(res.application.humanAuthoredDeclaration);
          setCopyrightOwnershipDeclaration(res.application.copyrightOwnershipDeclaration);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ application: MonetizationApplication }>('/writer/monetization', {
        method: 'POST',
        body: JSON.stringify({
          legalFullName,
          country,
          governmentIdType,
          governmentIdNumber,
          taxIdNumber,
          residencyAddress,
          payoutChannel,
          payoutAccount,
          portfolioUrl: portfolioUrl.trim() || undefined,
          humanAuthoredDeclaration,
          copyrightOwnershipDeclaration,
        }),
      });
      setApp(res.application);
      setGovernmentIdNumber('');
      setTaxIdNumber('');
      setPayoutAccount('');
      toast('Monetization verification dossier submitted', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to submit verification', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-60 rounded-2xl card-tint-neutral animate-pulse" />;
  }

  const gates = [
    { label: 'Legal Identity Check', done: Boolean(app?.identityVerified), icon: UserCheck, desc: 'Government ID matched to legal name' },
    { label: 'Tax Profile Compliance', done: Boolean(app?.taxVerified), icon: FileCheck, desc: 'Tax ID verified for payout reporting' },
    { label: 'Paystack Payout Account', done: Boolean(app?.payoutVerified), icon: Landmark, desc: 'Bank or M-Pesa ownership validated' },
    { label: 'Human Authorship & Rights', done: Boolean(app?.originalWorkVerified), icon: ShieldCheck, desc: 'Zero AI content & copyright cleared' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Monetization &amp; Verification</h1>
        <p className="text-[13px] text-[#6C707A] dark:text-[#B5B5B5] mt-1">
          All four compliance checks must be approved by AQILI administration before commercial payouts are released. Sensitive IDs and tax numbers are masked server-side to retain only the last 4 digits.
        </p>
      </div>

      {/* Verification Status Gates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {gates.map((g) => (
          <div
            key={g.label}
            className={`rounded-2xl p-4 space-y-2 ${g.done ? 'card-tint-mint' : 'card-tint-neutral'}`}
          >
            <div className="flex items-center justify-between">
              <g.icon className={`h-4 w-4 ${g.done ? 'text-emerald-600 dark:text-[#4ADE80]' : 'text-[#6C707A] dark:text-[#B5B5B5]'}`} />
              {g.done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-[#4ADE80]" />
              ) : (
                <Clock className="h-4 w-4 text-amber-500" />
              )}
            </div>
            <div className="text-[13px] font-bold">{g.label}</div>
            <div className="text-[11px] text-[#6C707A] dark:text-[#B5B5B5]">{g.desc}</div>
          </div>
        ))}
      </div>

      {app && (
        <div className="rounded-2xl card-tint-peach p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-[#CF432E] dark:text-[#F4B49C]">
              <BadgeCheck className="h-4 w-4" />
              <span>Status: {app.status.replace('_', ' ')}</span>
            </div>
            <p className="text-[13px] text-[#3D3D44] dark:text-[#FFFFFF]">
              Compliance score: <strong className="font-mono-num">{app.complianceScore}%</strong> · ID ••••{app.governmentIdLast4} · Tax ••••{app.taxIdLast4} · Payout {app.payoutAccountMasked}
            </p>
            {app.reviewNote && (
              <p className="text-[12.5px] text-[#CF432E] dark:text-[#F4B49C]">
                Admin note: {app.reviewNote}
              </p>
            )}
          </div>
          <div className="w-40 h-2.5 rounded-full bg-black/10 dark:bg-[#262626] overflow-hidden">
            <div
              className="h-full bg-[#CF432E] dark:bg-[#F4B49C] transition-all"
              style={{ width: `${app.complianceScore}%` }}
            />
          </div>
        </div>
      )}

      {/* Submission / Re-verification Form */}
      <form onSubmit={handleSubmit} className="rounded-2xl card-tint-neutral p-6 md:p-7 space-y-5">
        <h2 className="text-[16px] font-bold">
          {app ? 'Update Verification Dossier' : 'Apply for Writer Monetization'}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Legal Full Name (as on ID)</label>
            <input type="text" required value={legalFullName} onChange={(e) => setLegalFullName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Country of Residence</label>
            <input type="text" required value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Government ID Type</label>
            <AqiliSelect
              value={governmentIdType}
              onChange={(v) => setGovernmentIdType(v as 'national_id' | 'passport' | 'drivers_license')}
              options={[
                { value: 'national_id', label: 'National ID' },
                { value: 'passport', label: 'Passport' },
                { value: 'drivers_license', label: "Driver's License" },
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">ID Number (last 4 stored)</label>
            <input type="password" required value={governmentIdNumber} onChange={(e) => setGovernmentIdNumber(e.target.value)} placeholder="Enter ID number" className={inputCls} />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Tax PIN / TIN (last 4 stored)</label>
            <input type="password" required value={taxIdNumber} onChange={(e) => setTaxIdNumber(e.target.value)} placeholder="Enter tax ID" className={inputCls} />
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-semibold mb-1.5">Residential Address</label>
          <input type="text" required value={residencyAddress} onChange={(e) => setResidencyAddress(e.target.value)} placeholder="Street, city, postal code" className={inputCls} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Payout Channel</label>
            <AqiliSelect
              value={payoutChannel}
              onChange={(v) => setPayoutChannel(v as 'mpesa' | 'bank')}
              options={[
                { value: 'mpesa', label: 'Paystack · M-Pesa' },
                { value: 'bank', label: 'Paystack · Bank Account' },
              ]}
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">M-Pesa Phone / Bank Account</label>
            <input type="password" required value={payoutAccount} onChange={(e) => setPayoutAccount(e.target.value)} placeholder="+254... or acct no." className={inputCls} />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Portfolio / Proof Link (optional)</label>
            <input type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://..." className={inputCls} />
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#E6E8EF] dark:border-[#262626]">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={humanAuthoredDeclaration}
              onChange={(e) => setHumanAuthoredDeclaration(e.target.checked)}
              className="mt-1 accent-[#CF432E] dark:accent-[#F4B49C]"
            />
            <span className="text-[13px] text-[#3D3D44] dark:text-[#FFFFFF]">
              I declare that all ebooks and audiobook recordings I publish on AQILI are <strong>100% human-created</strong> with zero AI-generated text or synthetic voice cloning.
            </span>
          </label>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              required
              checked={copyrightOwnershipDeclaration}
              onChange={(e) => setCopyrightOwnershipDeclaration(e.target.checked)}
              className="mt-1 accent-[#CF432E] dark:accent-[#F4B49C]"
            />
            <span className="text-[13px] text-[#3D3D44] dark:text-[#FFFFFF]">
              I confirm that I hold lawful copyright or written distribution rights to all works submitted for monetization and payouts.
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="h-11 px-6 rounded-xl bg-[#141414] hover:bg-[#CF432E] dark:bg-[#F4B49C] dark:text-[#000000] dark:hover:bg-[#F7C5B2] text-white text-[13px] font-bold cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Submitting...' : app ? 'Resubmit Verification Dossier' : 'Submit Verification Dossier'}
        </button>
      </form>
    </div>
  );
}
