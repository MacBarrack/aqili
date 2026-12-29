import React, { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  formatMoney,
  type AdCampaign,
  type AdPricingPlan,
  type MonetizationApplication,
  type PlatformSettings,
} from '@shared/types';
import { apiFetch, toSafeExternalUrl } from '../lib/api.ts';
import { FolderCard } from './ConsoleShell.tsx';

interface AdminMonetizationPanelProps {
  applications: MonetizationApplication[];
  onRefresh: () => Promise<void>;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONETIZATION_STATUS_STYLE: Record<MonetizationApplication['status'], string> = {
  verified: 'bg-[#E6F4EC] text-[#1D5E45] dark:bg-[#0D2119] dark:text-[#7CE0B5] border border-[#BFE6D1] dark:border-[#1F4A38]',
  pending_review: 'bg-[#FFF3DC] text-[#8E5D12] dark:bg-[#23190B] dark:text-[#F4C46A] border border-[#F5DAA0] dark:border-[#4A3412]',
  needs_info: 'bg-[#FBEBE4] text-[#9E3524] dark:bg-[#24120F] dark:text-[#F4B49C] border border-[#F0C7BA] dark:border-[#4F261F]',
  rejected: 'bg-[#FEEBEB] text-[#9B2226] dark:bg-[#260D0D] dark:text-[#FF8A8A] border border-[#F5B8B8] dark:border-[#521D1D]',
};

export const AdminMonetizationPanel: React.FC<AdminMonetizationPanelProps> = ({
  applications,
  onRefresh,
  toast,
}) => {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const patchApplication = async (
    id: string,
    payload: Partial<
      Pick<
        MonetizationApplication,
        'status' | 'identityVerified' | 'taxVerified' | 'payoutVerified' | 'originalWorkVerified' | 'reviewNote'
      >
    >,
    successMsg: string
  ) => {
    setBusyId(id);
    try {
      await apiFetch(`/admin/monetization/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      await onRefresh();
      toast(successMsg, 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not update verification', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const verifiedCount = applications.filter((a) => a.status === 'verified').length;
  const pendingCount = applications.filter((a) => a.status === 'pending_review').length;
  const needsInfoCount = applications.filter((a) => a.status === 'needs_info').length;
  const rejectedCount = applications.filter((a) => a.status === 'rejected').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Writer Monetization Verification</h1>
        <p className="text-[13px] text-[#6C707A] dark:text-[#A3A3A3]">
          All 4 gates (Legal Identity KYC, Tax ID, Paystack Payout Account, and Original Human-Work Clearance) must pass before approving monetization.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FolderCard tint="amber" title="Pending Review" value={pendingCount} meta="Awaiting checks" />
        <FolderCard tint="mint" title="Verified Writers" value={verifiedCount} meta="Eligible for payouts" />
        <FolderCard tint="peach" title="Needs Info" value={needsInfoCount} meta="Returned to writer" />
        <FolderCard tint="lavender" title="Rejected" value={rejectedCount} meta="Failed compliance" />
      </div>

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] p-10 text-center">
          <ShieldCheck className="h-10 w-10 mx-auto mb-3 text-[#848894]" />
          <p className="text-[15px] font-semibold">No monetization applications yet</p>
          <p className="text-[13px] text-[#6C707A] dark:text-[#A3A3A3] mt-1">
            When writers submit KYC, tax, and payout verification from Writer Studio, they will appear here for review.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => {
            const allGatesPassed =
              app.identityVerified &&
              app.taxVerified &&
              app.payoutVerified &&
              app.originalWorkVerified;
            const noteValue = notes[app.id] ?? app.reviewNote ?? '';
            const busy = busyId === app.id;

            const gates: {
              key: 'identityVerified' | 'taxVerified' | 'payoutVerified' | 'originalWorkVerified';
              label: string;
              detail: string;
              checked: boolean;
            }[] = [
              {
                key: 'identityVerified',
                label: 'Legal Identity KYC',
                detail: `${app.governmentIdType.replace('_', ' ').toUpperCase()} •••• ${app.governmentIdLast4} (${app.country})`,
                checked: app.identityVerified,
              },
              {
                key: 'taxVerified',
                label: 'Tax ID Compliance',
                detail: `TIN •••• ${app.taxIdLast4}`,
                checked: app.taxVerified,
              },
              {
                key: 'payoutVerified',
                label: 'Paystack Payout Account',
                detail: `${app.payoutChannel.toUpperCase()} · ${app.payoutAccountMasked}`,
                checked: app.payoutVerified,
              },
              {
                key: 'originalWorkVerified',
                label: 'Human-Work & Copyright',
                detail:
                  app.humanAuthoredDeclaration && app.copyrightOwnershipDeclaration
                    ? 'Both attestations signed'
                    : 'Missing attestation',
                checked: app.originalWorkVerified,
              },
            ];

            return (
              <div
                key={app.id}
                className="rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 card-depth-shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-[16px] font-bold">{app.legalFullName}</h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${MONETIZATION_STATUS_STYLE[app.status]}`}
                      >
                        {app.status.replace('_', ' ')}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#000000]">
                        {app.complianceScore}% Score
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#6C707A] dark:text-[#A3A3A3] mt-1">
                      Account: {app.writerName} ({app.writerEmail}) · Address: {app.residencyAddress}
                    </p>
                    {toSafeExternalUrl(app.portfolioUrl) && (
                      <a
                        href={toSafeExternalUrl(app.portfolioUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#CF432E] dark:text-[#F4B49C] mt-1 hover:underline"
                      >
                        Portfolio <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6C707A] dark:text-[#A3A3A3] text-right">
                    <div>Submitted {new Date(app.submittedAt).toLocaleDateString()}</div>
                    {app.reviewedAt && (
                      <div>Reviewed {new Date(app.reviewedAt).toLocaleDateString()}</div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {gates.map((gate) => (
                    <button
                      key={gate.key}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void patchApplication(
                          app.id,
                          { [gate.key]: !gate.checked },
                          `${gate.label} marked ${!gate.checked ? 'verified' : 'unverified'}`
                        )
                      }
                      className={`text-left rounded-xl p-3.5 border transition cursor-pointer ${
                        gate.checked
                          ? 'bg-[#E6F4EC] border-[#9AD6B6] dark:bg-[#0D2119] dark:border-[#1F4A38]'
                          : 'bg-[#F8F9FB] border-[#E2E4EC] dark:bg-[#000000] dark:border-[#262626] hover:border-[#CF432E] dark:hover:border-[#F4B49C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold">{gate.label}</span>
                        {gate.checked ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1D5E45] dark:text-[#7CE0B5]" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 shrink-0 text-[#848894]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#555966] dark:text-[#A3A3A3] mt-1.5 truncate">
                        {gate.detail}
                      </p>
                      <p className="text-[10.5px] font-semibold mt-2 text-[#1D5E45] dark:text-[#F4B49C]">
                        {gate.checked ? 'Verified — click to revoke' : 'Click to mark verified'}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col lg:flex-row lg:items-center gap-3 pt-1">
                  <input
                    type="text"
                    value={noteValue}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    placeholder="Reviewer note (visible to writer if Needs Info or Rejected)..."
                    className="flex-1 h-10 px-3.5 rounded-xl border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] text-[13px] outline-none focus:border-[#CF432E] dark:focus:border-[#F4B49C]"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || !allGatesPassed}
                      title={
                        allGatesPassed
                          ? 'Approve monetization'
                          : 'Verify all 4 compliance gates first'
                      }
                      onClick={() =>
                        void patchApplication(
                          app.id,
                          { status: 'verified', reviewNote: noteValue.trim() || undefined },
                          `${app.legalFullName} verified for monetization`
                        )
                      }
                      className={`h-10 px-4 rounded-xl text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                        allGatesPassed
                          ? 'bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#000000]'
                          : 'bg-[#ECEEF3] text-[#848894] dark:bg-[#1A1A1A] dark:text-[#666666] cursor-not-allowed'
                      }`}
                    >
                      <BadgeCheck className="h-3.5 w-3.5" /> Approve Verified
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void patchApplication(
                          app.id,
                          { status: 'needs_info', reviewNote: noteValue.trim() || 'Additional verification documents requested.' },
                          `Requested more info from ${app.legalFullName}`
                        )
                      }
                      className="h-10 px-3.5 rounded-xl border border-[#DCE0E8] dark:border-[#262626] bg-white dark:bg-[#000000] text-[12px] font-semibold cursor-pointer"
                    >
                      Needs Info
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void patchApplication(
                          app.id,
                          { status: 'rejected', reviewNote: noteValue.trim() || 'Did not meet verification requirements.' },
                          `Rejected monetization for ${app.legalFullName}`
                        )
                      }
                      className="h-10 px-3.5 rounded-xl border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] text-[#9B2226] dark:text-[#FF8A8A] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface AdminAdsPanelProps {
  settings: PlatformSettings;
  adPlans: AdPricingPlan[];
  adCampaigns: AdCampaign[];
  onRefresh: () => Promise<void>;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const CAMPAIGN_STATUS_STYLE: Record<AdCampaign['status'], string> = {
  active: 'bg-[#E6F4EC] text-[#1D5E45] dark:bg-[#0D2119] dark:text-[#7CE0B5] border border-[#BFE6D1] dark:border-[#1F4A38]',
  pending_review: 'bg-[#FFF3DC] text-[#8E5D12] dark:bg-[#23190B] dark:text-[#F4C46A] border border-[#F5DAA0] dark:border-[#4A3412]',
  paused: 'bg-[#EFF1F6] text-[#4A4E5A] dark:bg-[#171717] dark:text-[#B5B5B5] border border-[#DCE0E8] dark:border-[#2E2E2E]',
  rejected: 'bg-[#FEEBEB] text-[#9B2226] dark:bg-[#260D0D] dark:text-[#FF8A8A] border border-[#F5B8B8] dark:border-[#521D1D]',
  completed: 'bg-[#EAE9FB] text-[#443B94] dark:bg-[#16142B] dark:text-[#B9B3FF] border border-[#CECAFA] dark:border-[#2F2A59]',
};

export const AdminAdsPanel: React.FC<AdminAdsPanelProps> = ({
  settings,
  adPlans,
  adCampaigns,
  onRefresh,
  toast,
}) => {
  const [adsEnabled, setAdsEnabled] = useState(Boolean(settings.adsEnabled ?? true));
  const [minSubs, setMinSubs] = useState(String(settings.minSubscribersForAds ?? 10000));
  const [savingSettings, setSavingSettings] = useState(false);

  const [planDrafts, setPlanDrafts] = useState<
    Record<string, { priceUsd: string; priceKes: string; durationDays: string; active: boolean }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const getDraft = (plan: AdPricingPlan) =>
    planDrafts[plan.id] || {
      priceUsd: String((plan.priceUsdCents / 100).toFixed(2)),
      priceKes: String(Math.round(plan.priceKesCents / 100)),
      durationDays: String(plan.durationDays),
      active: plan.active,
    };

  const updateDraft = (
    plan: AdPricingPlan,
    patch: Partial<{ priceUsd: string; priceKes: string; durationDays: string; active: boolean }>
  ) => {
    const cur = getDraft(plan);
    setPlanDrafts((prev) => ({ ...prev, [plan.id]: { ...cur, ...patch } }));
  };

  const saveAdSettings = async () => {
    setSavingSettings(true);
    try {
      await apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          adsEnabled,
          minSubscribersForAds: Math.max(0, Number(minSubs) || 0),
        }),
      });
      await onRefresh();
      toast('Advertising settings updated', 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not save settings', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const savePlan = async (plan: AdPricingPlan) => {
    const draft = getDraft(plan);
    setBusyId(plan.id);
    try {
      await apiFetch(`/admin/ads/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          priceUsdCents: Math.max(100, Math.round((Number(draft.priceUsd) || 0) * 100)),
          priceKesCents: Math.max(100, Math.round((Number(draft.priceKes) || 0) * 100)),
          durationDays: Math.max(1, Math.round(Number(draft.durationDays) || plan.durationDays)),
          active: draft.active,
        }),
      });
      await onRefresh();
      toast(`Updated pricing for ${plan.name}`, 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not update ad plan', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const updateCampaign = async (
    id: string,
    status: AdCampaign['status'],
    label: string
  ) => {
    setBusyId(id);
    try {
      await apiFetch(`/admin/ads/campaigns/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onRefresh();
      toast(label, 'success');
    } catch (err) {
      toast((err as Error).message || 'Could not update campaign', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const totalRevenueUsdCents = adCampaigns
    .filter((c) => c.status === 'active' || c.status === 'completed')
    .reduce((sum, c) => sum + c.amountUsdCents, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Ads & Sponsors</h1>
          <p className="text-[13px] text-[#6C707A] dark:text-[#A3A3A3]">
            Control advertising rollout threshold, set USD/KES placement rates, and approve or pause sponsor campaigns.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <FolderCard
          tint="mint"
          title="Active Campaigns"
          value={adCampaigns.filter((c) => c.status === 'active').length}
          meta="Live placements"
        />
        <FolderCard
          tint="amber"
          title="Pending Review"
          value={adCampaigns.filter((c) => c.status === 'pending_review').length}
          meta="Awaiting approval"
        />
        <FolderCard
          tint="peach"
          title="Ad Revenue"
          value={formatMoney(totalRevenueUsdCents, 'USD')}
          meta="Active & completed"
        />
        <FolderCard
          tint="lavender"
          title="Rollout Gate"
          value={adsEnabled ? 'Open' : 'Paused'}
          meta={`${(settings.minSubscribersForAds ?? 1000).toLocaleString('en-US')} reader target`}
        />
      </div>

      {/* Global Ads Rollout Settings */}
      <div className="rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] p-5 flex flex-col md:flex-row md:items-end justify-between gap-4 card-depth-shadow">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4 flex-1">
          <label className="flex items-center gap-3 h-10 px-4 rounded-xl border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] cursor-pointer">
            <input
              type="checkbox"
              checked={adsEnabled}
              onChange={(e) => setAdsEnabled(e.target.checked)}
              className="accent-[#CF432E] h-4 w-4"
            />
            <span className="text-[13px] font-semibold">Accept public ad bookings (/advertise)</span>
          </label>
          <div className="w-full sm:w-56">
            <label className="block text-[11px] font-semibold text-[#6C707A] dark:text-[#A3A3A3] mb-1">
              Target Audience Milestone (Readers)
            </label>
            <input
              type="number"
              min={0}
              value={minSubs}
              onChange={(e) => setMinSubs(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] text-[13px]"
            />
          </div>
        </div>
        <button
          type="button"
          disabled={savingSettings}
          onClick={() => void saveAdSettings()}
          className="h-10 px-5 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#000000] text-[13px] font-bold cursor-pointer"
        >
          {savingSettings ? 'Saving…' : 'Save Ad Settings'}
        </button>
      </div>

      {/* Pricing Plans */}
      <div className="space-y-3">
        <h2 className="text-[17px] font-bold">Placement Pricing Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {adPlans.map((plan) => {
            const draft = getDraft(plan);
            return (
              <div
                key={plan.id}
                className="rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] p-5 space-y-4 card-depth-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-[#CF432E] dark:text-[#F4B49C]" />
                      <h3 className="text-[15px] font-bold">{plan.name}</h3>
                    </div>
                    <p className="text-[12px] text-[#6C707A] dark:text-[#A3A3A3] mt-1">
                      {plan.placement} · {plan.description}
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      onChange={(e) => updateDraft(plan, { active: e.target.checked })}
                      className="accent-[#CF432E]"
                    />
                    Active
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6C707A] dark:text-[#A3A3A3] mb-1">
                      Price (USD)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      value={draft.priceUsd}
                      onChange={(e) => updateDraft(plan, { priceUsd: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6C707A] dark:text-[#A3A3A3] mb-1">
                      Price (KES)
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={draft.priceKes}
                      onChange={(e) => updateDraft(plan, { priceKes: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] text-[12.5px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-semibold text-[#6C707A] dark:text-[#A3A3A3] mb-1">
                      Days
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={draft.durationDays}
                      onChange={(e) => updateDraft(plan, { durationDays: e.target.value })}
                      className="w-full h-9 px-2.5 rounded-lg border border-[#DCE0E8] dark:border-[#262626] bg-[#F8F9FB] dark:bg-[#000000] text-[12.5px]"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busyId === plan.id}
                    onClick={() => void savePlan(plan)}
                    className="h-9 px-4 rounded-xl bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#000000] text-[12px] font-bold cursor-pointer"
                  >
                    {busyId === plan.id ? 'Saving…' : 'Save Rate'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="space-y-3">
        <h2 className="text-[17px] font-bold">Sponsor Campaigns ({adCampaigns.length})</h2>
        <div className="rounded-2xl border border-[#ECEEF3] dark:border-[#262626] bg-white dark:bg-[#0A0A0A] overflow-x-auto card-depth-shadow">
          {adCampaigns.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#6C707A] dark:text-[#A3A3A3]">
              No ad campaigns submitted yet. Bookings from the public Advertise page will appear here.
            </div>
          ) : (
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#ECEEF3] dark:border-[#262626] text-[#6C707A] dark:text-[#A3A3A3]">
                  <th className="py-3 px-4">Sponsor / Campaign</th>
                  <th className="py-3 px-4">Placement</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F5] dark:divide-[#1F1F1F]">
                {adCampaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 px-4">
                      <div className="font-bold">{c.companyName}</div>
                      <div className="text-[12px] text-[#6C707A] dark:text-[#A3A3A3]">{c.headline}</div>
                      {toSafeExternalUrl(c.targetUrl) ? (
                        <a
                          href={toSafeExternalUrl(c.targetUrl)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CF432E] dark:text-[#F4B49C] hover:underline mt-0.5"
                        >
                          {c.advertiserEmail} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="block text-[11px] text-[#6C707A] dark:text-[#A3A3A3] mt-0.5">
                          {c.advertiserEmail}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[12px]">
                      <div className="font-semibold">{c.planName}</div>
                      <div className="text-[#6C707A] dark:text-[#A3A3A3]">{c.placement}</div>
                    </td>
                    <td className="py-3.5 px-4 text-[12px] font-semibold">
                      {c.currency === 'KES'
                        ? formatMoney(c.amountKesCents, 'KES')
                        : formatMoney(c.amountUsdCents, 'USD')}
                      <div className="text-[10.5px] font-normal text-[#6C707A] dark:text-[#A3A3A3]">
                        Ref: {c.paymentReference}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${CAMPAIGN_STATUS_STYLE[c.status]}`}
                      >
                        {c.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      {c.status !== 'active' && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            void updateCampaign(c.id, 'active', `${c.companyName} campaign activated`)
                          }
                          className="h-8 px-3 rounded-lg bg-[#18191D] text-white dark:bg-[#F4B49C] dark:text-[#000000] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="h-3 w-3" /> Approve
                        </button>
                      )}
                      {c.status === 'active' && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            void updateCampaign(c.id, 'paused', `${c.companyName} campaign paused`)
                          }
                          className="h-8 px-3 rounded-lg border border-[#DCE0E8] dark:border-[#262626] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pause className="h-3 w-3" /> Pause
                        </button>
                      )}
                      {c.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busyId === c.id}
                          onClick={() =>
                            void updateCampaign(c.id, 'rejected', `${c.companyName} campaign rejected`)
                          }
                          className="h-8 px-3 rounded-lg border border-[#F0B8B8] dark:border-[#521D1D] bg-[#FEEBEB] dark:bg-[#260D0D] text-[#9B2226] dark:text-[#FF8A8A] text-[11px] font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
