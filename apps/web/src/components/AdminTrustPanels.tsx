import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Megaphone,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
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
import { ConsoleCollapsibleSection, ConsoleDrawer, FolderCard } from './ConsoleShell.tsx';

interface AdminMonetizationPanelProps {
  applications: MonetizationApplication[];
  onRefresh: () => Promise<void>;
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MONETIZATION_STATUS_STYLE: Record<MonetizationApplication['status'], string> = {
  verified: 'console-badge-solid',
  pending_review: 'console-badge-accent',
  needs_info: 'console-badge-soft',
  rejected: 'console-badge-outline',
};

export const AdminMonetizationPanel: React.FC<AdminMonetizationPanelProps> = ({
  applications,
  onRefresh,
  toast,
}) => {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | MonetizationApplication['status']>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const counts = useMemo(
    () => ({
      verified: applications.filter((a) => a.status === 'verified').length,
      pending_review: applications.filter((a) => a.status === 'pending_review').length,
      needs_info: applications.filter((a) => a.status === 'needs_info').length,
      rejected: applications.filter((a) => a.status === 'rejected').length,
    }),
    [applications]
  );

  const filteredApps = useMemo(() => {
    if (statusFilter === 'all') return applications;
    return applications.filter((a) => a.status === statusFilter);
  }, [applications, statusFilter]);

  const activeApp = useMemo(
    () => (selectedId ? applications.find((a) => a.id === selectedId) || null : null),
    [applications, selectedId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
            Writer Monetization Verification
          </h1>
          <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
            Verify all 4 gates — Legal Identity KYC, Tax ID, Paystack Payout Account, and Original Human-Work Clearance.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'pending_review', 'verified', 'needs_info', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`h-8 px-3 rounded-full text-[11.5px] font-semibold capitalize transition cursor-pointer ${
                statusFilter === tab
                  ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                  : 'console-card text-[#5B5A55] dark:text-[#B5B5B5] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              {tab.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <FolderCard tint="amber" title="Pending Review" value={counts.pending_review} meta="Awaiting checks" onClick={() => setStatusFilter('pending_review')} />
        <FolderCard tint="mint" title="Verified Writers" value={counts.verified} meta="Eligible for payouts" onClick={() => setStatusFilter('verified')} />
        <FolderCard tint="peach" title="Needs Info" value={counts.needs_info} meta="Returned to writer" onClick={() => setStatusFilter('needs_info')} />
        <FolderCard tint="lavender" title="Rejected" value={counts.rejected} meta="Failed compliance" onClick={() => setStatusFilter('rejected')} />
      </div>

      {filteredApps.length === 0 ? (
        <div className="console-card rounded-[24px] p-10 text-center">
          <ShieldCheck className="h-10 w-10 mx-auto mb-3 text-[#7B7A74] dark:text-[#A3A3A3]" />
          <p className="text-[15px] font-bold text-[#18181A] dark:text-white">No monetization applications found</p>
          <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">
            {statusFilter === 'all'
              ? 'When writers submit KYC, tax, and payout verification from Writer Studio, they will appear here.'
              : 'Try switching the status filter above.'}
          </p>
        </div>
      ) : (
        <div className="console-card rounded-[24px] overflow-hidden">
          {/* Mobile card stack */}
          <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
            {filteredApps.map((app) => {
              const passed = [
                app.identityVerified,
                app.taxVerified,
                app.payoutVerified,
                app.originalWorkVerified,
              ].filter(Boolean).length;
              return (
                <div key={app.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-bold text-[#18181A] dark:text-white truncate">{app.legalFullName}</h3>
                      <p className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{app.writerEmail}</p>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize shrink-0 ${MONETIZATION_STATUS_STYLE[app.status]}`}>
                      {app.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[12px] text-[#5B5A55] dark:text-[#B5B5B5] font-mono-num">
                    <span>{passed}/4 Gates Passed</span>
                    <span>{app.complianceScore}% Score</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(app.id)}
                    className="w-full h-9 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" /> Open Review Drawer
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                  <th className="py-3.5 px-5 font-semibold">Applicant</th>
                  <th className="py-3.5 px-4 font-semibold">Gates</th>
                  <th className="py-3.5 px-4 font-semibold">Score</th>
                  <th className="py-3.5 px-4 font-semibold">Status</th>
                  <th className="py-3.5 px-4 font-semibold">Submitted</th>
                  <th className="py-3.5 px-5 font-semibold text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8">
                {filteredApps.map((app) => {
                  const passed = [
                    app.identityVerified,
                    app.taxVerified,
                    app.payoutVerified,
                    app.originalWorkVerified,
                  ].filter(Boolean).length;
                  return (
                    <tr key={app.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="font-bold text-[#18181A] dark:text-white">{app.legalFullName}</div>
                        <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{app.writerName} · {app.writerEmail}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1">
                          {[app.identityVerified, app.taxVerified, app.payoutVerified, app.originalWorkVerified].map((ok, idx) => (
                            <span
                              key={idx}
                              className={`h-2 w-5 rounded-full ${
                                ok
                                  ? 'bg-[#222224] dark:bg-white'
                                  : 'bg-[#D8D6CF] dark:bg-white/15'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3] mt-1 block">{passed}/4 verified</span>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num font-bold text-[#18181A] dark:text-white">
                        {app.complianceScore}%
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${MONETIZATION_STATUS_STYLE[app.status]}`}>
                          {app.status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-[12px] font-mono-num text-[#7B7A74] dark:text-[#A3A3A3]">
                        {new Date(app.submittedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedId(app.id)}
                          className="h-8 px-3.5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                        >
                          <SlidersHorizontal className="h-3 w-3" /> Review
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Monetization Compliance Review Drawer */}
      <ConsoleDrawer
        open={Boolean(activeApp)}
        onClose={() => setSelectedId(null)}
        eyebrow="Compliance Verification"
        title={activeApp?.legalFullName || 'Application'}
        subtitle={activeApp ? `${activeApp.writerName} · ${activeApp.writerEmail}` : undefined}
        widthClass="max-w-xl"
      >
        {activeApp && (() => {
          const allGatesPassed =
            activeApp.identityVerified &&
            activeApp.taxVerified &&
            activeApp.payoutVerified &&
            activeApp.originalWorkVerified;
          const noteValue = notes[activeApp.id] ?? activeApp.reviewNote ?? '';
          const busy = busyId === activeApp.id;
          const gates: {
            key: 'identityVerified' | 'taxVerified' | 'payoutVerified' | 'originalWorkVerified';
            label: string;
            detail: string;
            checked: boolean;
          }[] = [
            {
              key: 'identityVerified',
              label: 'Legal Identity KYC',
              detail: `${activeApp.governmentIdType.replace('_', ' ').toUpperCase()} •••• ${activeApp.governmentIdLast4} (${activeApp.country})`,
              checked: activeApp.identityVerified,
            },
            {
              key: 'taxVerified',
              label: 'Tax ID Compliance',
              detail: `TIN •••• ${activeApp.taxIdLast4}`,
              checked: activeApp.taxVerified,
            },
            {
              key: 'payoutVerified',
              label: 'Paystack Payout Account',
              detail: `${activeApp.payoutChannel.toUpperCase()} · ${activeApp.payoutAccountMasked}`,
              checked: activeApp.payoutVerified,
            },
            {
              key: 'originalWorkVerified',
              label: 'Human-Work & Copyright',
              detail:
                activeApp.humanAuthoredDeclaration && activeApp.copyrightOwnershipDeclaration
                  ? 'Both attestations signed'
                  : 'Missing attestation',
              checked: activeApp.originalWorkVerified,
            },
          ];

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize ${MONETIZATION_STATUS_STYLE[activeApp.status]}`}>
                  {activeApp.status.replace('_', ' ')}
                </span>
                <span className="console-badge-soft px-3 py-1 rounded-full text-[11px] font-mono-num font-bold">
                  {activeApp.complianceScore}% Score
                </span>
              </div>

              <div className="console-card rounded-2xl p-4 space-y-2 text-[12.5px]">
                <div className="flex justify-between gap-3">
                  <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Residency Address</span>
                  <span className="font-medium text-right text-[#18181A] dark:text-white">{activeApp.residencyAddress}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Submitted</span>
                  <span className="font-mono-num text-[#18181A] dark:text-white">{new Date(activeApp.submittedAt).toLocaleString()}</span>
                </div>
                {activeApp.reviewedAt && (
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Last Reviewed</span>
                    <span className="font-mono-num text-[#18181A] dark:text-white">{new Date(activeApp.reviewedAt).toLocaleString()}</span>
                  </div>
                )}
                {toSafeExternalUrl(activeApp.portfolioUrl) && (
                  <a
                    href={toSafeExternalUrl(activeApp.portfolioUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#3B538A] dark:text-white pt-1 hover:underline"
                  >
                    Open Writer Portfolio <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                  Toggle Verification Gates
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {gates.map((gate) => (
                    <button
                      key={gate.key}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void patchApplication(
                          activeApp.id,
                          { [gate.key]: !gate.checked },
                          `${gate.label} marked ${!gate.checked ? 'verified' : 'unverified'}`
                        )
                      }
                      className={`text-left rounded-2xl p-3.5 border transition cursor-pointer ${
                        gate.checked
                          ? 'bg-[#222224] text-white border-[#222224] dark:bg-white dark:text-black dark:border-white'
                          : 'bg-[#F0EFEA] text-[#18181A] border-[#DCDAD2] dark:bg-white/5 dark:text-white dark:border-white/15 hover:border-[#6C86C2] dark:hover:border-white/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-bold">{gate.label}</span>
                        {gate.checked ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        ) : (
                          <ShieldAlert className="h-4 w-4 shrink-0 opacity-60" />
                        )}
                      </div>
                      <p className="text-[11px] opacity-80 mt-1.5">{gate.detail}</p>
                      <p className="text-[10.5px] font-semibold mt-2 opacity-90">
                        {gate.checked ? 'Verified — tap to revoke' : 'Tap to verify'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B7A74] dark:text-[#A3A3A3]">
                  Reviewer Note
                </label>
                <textarea
                  rows={3}
                  value={noteValue}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [activeApp.id]: e.target.value }))}
                  placeholder="Optional guidance shown to the writer if Needs Info or Rejected..."
                  className="w-full p-3 rounded-2xl border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-white/6 text-[13px] text-[#18181A] dark:text-white focus:outline-none focus:border-[#6C86C2] dark:focus:border-white/50"
                />
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
                <button
                  type="button"
                  disabled={busy || !allGatesPassed}
                  onClick={() =>
                    void patchApplication(
                      activeApp.id,
                      { status: 'verified', reviewNote: noteValue.trim() || undefined },
                      `${activeApp.legalFullName} verified for monetization`
                    )
                  }
                  className={`flex-1 min-w-[160px] h-10 px-4 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 transition ${
                    allGatesPassed
                      ? 'bg-[#222224] text-white dark:bg-white dark:text-black cursor-pointer hover:opacity-90'
                      : 'bg-[#E2E1DC] text-[#8A8982] dark:bg-white/10 dark:text-white/40 cursor-not-allowed'
                  }`}
                >
                  <BadgeCheck className="h-4 w-4" /> Approve Verified
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void patchApplication(
                      activeApp.id,
                      { status: 'needs_info', reviewNote: noteValue.trim() || 'Additional verification documents requested.' },
                      `Requested more info from ${activeApp.legalFullName}`
                    )
                  }
                  className="h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12.5px] font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                >
                  Needs Info
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void patchApplication(
                      activeApp.id,
                      { status: 'rejected', reviewNote: noteValue.trim() || 'Did not meet verification requirements.' },
                      `Rejected monetization for ${activeApp.legalFullName}`
                    )
                  }
                  className="h-10 px-4 rounded-full border border-[#222224]/30 dark:border-white/25 text-[#18181A] dark:text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/8 dark:hover:bg-white/12"
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </button>
              </div>
            </div>
          );
        })()}
      </ConsoleDrawer>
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
  active: 'console-badge-solid',
  pending_review: 'console-badge-accent',
  paused: 'console-badge-soft',
  rejected: 'console-badge-outline',
  completed: 'console-badge-soft',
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
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | AdCampaign['status']>('all');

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

  const totalRevenueUsdCents = useMemo(
    () =>
      adCampaigns
        .filter((c) => c.status === 'active' || c.status === 'completed')
        .reduce((sum, c) => sum + c.amountUsdCents, 0),
    [adCampaigns]
  );

  const filteredCampaigns = useMemo(() => {
    if (statusFilter === 'all') return adCampaigns;
    return adCampaigns.filter((c) => c.status === statusFilter);
  }, [adCampaigns, statusFilter]);

  const activeCampaign = useMemo(
    () => (selectedCampaignId ? adCampaigns.find((c) => c.id === selectedCampaignId) || null : null),
    [adCampaigns, selectedCampaignId]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-tight text-[#18181A] dark:text-white">
          Ads & Sponsors
        </h1>
        <p className="text-[13px] text-[#7B7A74] dark:text-[#A3A3A3] mt-0.5">
          Control advertising rollout threshold, USD/KES placement rates, and sponsor campaign approvals.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <FolderCard
          tint="mint"
          title="Active Campaigns"
          value={adCampaigns.filter((c) => c.status === 'active').length}
          meta="Live placements"
          onClick={() => setStatusFilter('active')}
        />
        <FolderCard
          tint="amber"
          title="Pending Review"
          value={adCampaigns.filter((c) => c.status === 'pending_review').length}
          meta="Awaiting approval"
          onClick={() => setStatusFilter('pending_review')}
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

      <ConsoleCollapsibleSection
        title="Rollout Controls & Placement Pricing"
        subtitle="Manage public /advertise availability and monthly USD/KES rates"
        count={adPlans.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#E2E1DC] dark:border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-3 flex-1">
              <label className="flex items-center gap-2.5 h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-white/6 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adsEnabled}
                  onChange={(e) => setAdsEnabled(e.target.checked)}
                  className="accent-[#222224] dark:accent-white h-4 w-4"
                />
                <span className="text-[12.5px] font-semibold">Accept public ad bookings</span>
              </label>
              <div className="w-full sm:w-56">
                <label className="block text-[11px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">
                  Target Audience Milestone (Readers)
                </label>
                <input
                  type="number"
                  min={0}
                  value={minSubs}
                  onChange={(e) => setMinSubs(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-full border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-white/6 text-[13px] font-mono-num"
                />
              </div>
            </div>
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void saveAdSettings()}
              className="h-10 px-5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12.5px] font-bold cursor-pointer hover:opacity-90"
            >
              {savingSettings ? 'Saving…' : 'Save Ad Settings'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adPlans.map((plan) => {
              const draft = getDraft(plan);
              return (
                <div key={plan.id} className="rounded-2xl border border-[#E2E1DC] dark:border-white/14 bg-white/70 dark:bg-white/4 p-4 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Megaphone className="h-4 w-4 text-[#6C86C2] dark:text-white shrink-0" />
                        <h3 className="text-[14.5px] font-bold text-[#18181A] dark:text-white truncate">{plan.name}</h3>
                      </div>
                      <p className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] mt-1">
                        {plan.placement} · {plan.description}
                      </p>
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={draft.active}
                        onChange={(e) => updateDraft(plan, { active: e.target.checked })}
                        className="accent-[#222224] dark:accent-white"
                      />
                      Active
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10.5px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">USD</label>
                      <input
                        type="number"
                        step="0.01"
                        min="1"
                        value={draft.priceUsd}
                        onChange={(e) => updateDraft(plan, { priceUsd: e.target.value })}
                        className="w-full h-9 px-2.5 rounded-xl border border-[#D8D6CF] dark:border-white/16 bg-white dark:bg-black/40 text-[12.5px] font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">KES</label>
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={draft.priceKes}
                        onChange={(e) => updateDraft(plan, { priceKes: e.target.value })}
                        className="w-full h-9 px-2.5 rounded-xl border border-[#D8D6CF] dark:border-white/16 bg-white dark:bg-black/40 text-[12.5px] font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-semibold text-[#7B7A74] dark:text-[#A3A3A3] mb-1">Days</label>
                      <input
                        type="number"
                        min="1"
                        value={draft.durationDays}
                        onChange={(e) => updateDraft(plan, { durationDays: e.target.value })}
                        className="w-full h-9 px-2.5 rounded-xl border border-[#D8D6CF] dark:border-white/16 bg-white dark:bg-black/40 text-[12.5px] font-mono-num"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busyId === plan.id}
                      onClick={() => void savePlan(plan)}
                      className="h-8 px-4 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-bold cursor-pointer hover:opacity-90"
                    >
                      {busyId === plan.id ? 'Saving…' : 'Save Rate'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </ConsoleCollapsibleSection>

      {/* Campaigns List */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="text-[17px] font-extrabold text-[#18181A] dark:text-white">
            Sponsor Campaigns ({filteredCampaigns.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pending_review', 'active', 'paused', 'rejected', 'completed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`h-8 px-3 rounded-full text-[11px] font-semibold capitalize transition cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-[#222224] text-white dark:bg-white dark:text-black'
                    : 'console-card text-[#5B5A55] dark:text-[#B5B5B5]'
                }`}
              >
                {tab.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="console-card rounded-[24px] overflow-hidden">
          {filteredCampaigns.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#7B7A74] dark:text-[#A3A3A3]">
              No ad campaigns match this filter yet.
            </div>
          ) : (
            <>
              {/* Mobile cards */}
              <div className="md:hidden divide-y divide-[#E2E1DC] dark:divide-white/10">
                {filteredCampaigns.map((c) => (
                  <div key={c.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[14px] text-[#18181A] dark:text-white truncate">{c.companyName}</div>
                        <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3] truncate">{c.headline}</div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold capitalize shrink-0 ${CAMPAIGN_STATUS_STYLE[c.status]}`}>
                        {c.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[12px] text-[#5B5A55] dark:text-[#B5B5B5]">
                      <span className="truncate">{c.planName}</span>
                      <span className="font-mono-num font-bold text-[#18181A] dark:text-white shrink-0">
                        {c.currency === 'KES' ? formatMoney(c.amountKesCents, 'KES') : formatMoney(c.amountUsdCents, 'USD')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCampaignId(c.id)}
                      className="w-full h-9 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12px] font-semibold cursor-pointer"
                    >
                      Inspect Campaign
                    </button>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[#E2E1DC] dark:border-white/10 text-[#7B7A74] dark:text-[#A3A3A3] text-[11.5px] uppercase tracking-wider">
                      <th className="py-3.5 px-5 font-semibold">Sponsor / Campaign</th>
                      <th className="py-3.5 px-4 font-semibold">Placement</th>
                      <th className="py-3.5 px-4 font-semibold">Amount</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E1DC]/70 dark:divide-white/8">
                    {filteredCampaigns.map((c) => (
                      <tr key={c.id} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-bold text-[#18181A] dark:text-white">{c.companyName}</div>
                          <div className="text-[12px] text-[#7B7A74] dark:text-[#A3A3A3]">{c.headline}</div>
                        </td>
                        <td className="py-3.5 px-4 text-[12px]">
                          <div className="font-semibold text-[#18181A] dark:text-white">{c.planName}</div>
                          <div className="text-[#7B7A74] dark:text-[#A3A3A3]">{c.placement}</div>
                        </td>
                        <td className="py-3.5 px-4 text-[12.5px] font-mono-num font-bold text-[#18181A] dark:text-white">
                          {c.currency === 'KES' ? formatMoney(c.amountKesCents, 'KES') : formatMoney(c.amountUsdCents, 'USD')}
                          <div className="text-[10.5px] font-normal text-[#7B7A74] dark:text-[#A3A3A3]">
                            Ref: {c.paymentReference}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${CAMPAIGN_STATUS_STYLE[c.status]}`}>
                            {c.status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedCampaignId(c.id)}
                            className="h-8 px-3.5 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[11.5px] font-semibold cursor-pointer hover:opacity-90"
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

      {/* Ad Campaign Inspection Drawer */}
      <ConsoleDrawer
        open={Boolean(activeCampaign)}
        onClose={() => setSelectedCampaignId(null)}
        eyebrow="Sponsor Campaign"
        title={activeCampaign?.companyName || 'Campaign'}
        subtitle={activeCampaign?.planName}
      >
        {activeCampaign && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize ${CAMPAIGN_STATUS_STYLE[activeCampaign.status]}`}>
                {activeCampaign.status.replace('_', ' ')}
              </span>
              <span className="console-badge-soft px-3 py-1 rounded-full text-[11px] font-mono-num font-bold">
                {activeCampaign.currency === 'KES'
                  ? formatMoney(activeCampaign.amountKesCents, 'KES')
                  : formatMoney(activeCampaign.amountUsdCents, 'USD')}
              </span>
            </div>

            <div className="console-card rounded-2xl p-4 space-y-2.5 text-[12.5px]">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#7B7A74] dark:text-[#A3A3A3]">Headline</div>
                <div className="font-bold text-[15px] text-[#18181A] dark:text-white mt-0.5">{activeCampaign.headline}</div>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Placement</span>
                <span className="font-semibold text-[#18181A] dark:text-white">{activeCampaign.placement}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Advertiser</span>
                <span className="font-medium text-[#18181A] dark:text-white truncate">{activeCampaign.advertiserEmail}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#7B7A74] dark:text-[#A3A3A3]">Payment Ref</span>
                <span className="font-mono-num text-[#18181A] dark:text-white">{activeCampaign.paymentReference}</span>
              </div>
              {toSafeExternalUrl(activeCampaign.targetUrl) && (
                <a
                  href={toSafeExternalUrl(activeCampaign.targetUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#3B538A] dark:text-white pt-1 hover:underline"
                >
                  Open Destination URL <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E2E1DC] dark:border-white/10">
              {activeCampaign.status !== 'active' && (
                <button
                  type="button"
                  disabled={busyId === activeCampaign.id}
                  onClick={() =>
                    void updateCampaign(activeCampaign.id, 'active', `${activeCampaign.companyName} campaign activated`)
                  }
                  className="flex-1 min-w-[140px] h-10 px-4 rounded-full bg-[#222224] text-white dark:bg-white dark:text-black text-[12.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" /> Approve Live
                </button>
              )}
              {activeCampaign.status === 'active' && (
                <button
                  type="button"
                  disabled={busyId === activeCampaign.id}
                  onClick={() =>
                    void updateCampaign(activeCampaign.id, 'paused', `${activeCampaign.companyName} campaign paused`)
                  }
                  className="flex-1 min-w-[140px] h-10 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause Campaign
                </button>
              )}
              {activeCampaign.status !== 'rejected' && (
                <button
                  type="button"
                  disabled={busyId === activeCampaign.id}
                  onClick={() =>
                    void updateCampaign(activeCampaign.id, 'rejected', `${activeCampaign.companyName} campaign rejected`)
                  }
                  className="h-10 px-4 rounded-full border border-[#222224]/30 dark:border-white/25 text-[12.5px] font-semibold cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
                >
                  Reject
                </button>
              )}
            </div>
          </div>
        )}
      </ConsoleDrawer>
    </div>
  );
};
