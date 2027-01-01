'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  Camera,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Receipt,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import {
  formatMoney,
  type AccountBillingSummary,
  type BillingPayoutPreference,
  type CurrencyCode,
  type NotificationPrefs,
  type PublicUser,
} from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch, compressCoverImage } from '../lib/api.ts';
import { PasswordInput } from './PasswordInput.tsx';
import { AqiliSelect } from './StyledPickers.tsx';
import { ConsoleModal } from './ConsoleShell.tsx';
import { UserAvatar } from './UserAvatar.tsx';

type SettingsTab = 'profile' | 'preferences' | 'security' | 'billing';

const DEFAULT_PREFS: NotificationPrefs = {
  emailUpdates: true,
  salesAlerts: true,
  releaseAlerts: true,
  marketing: false,
};

const LANGUAGES = ['English', 'Kiswahili', 'French', 'Arabic', 'Portuguese'];

export function AccountSettingsPanel({
  initialTab = 'profile',
  portalLabel = 'Account',
}: {
  initialTab?: SettingsTab;
  portalLabel?: 'Reader' | 'Writer' | 'Admin' | 'Account';
}) {
  const {
    user,
    updateUser,
    currency,
    theme,
    toggleTheme,
    setCurrency,
    logout,
    navigate,
    toast,
  } = useAqili();

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [infoModal, setInfoModal] = useState<'plans' | 'ads' | null>(null);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>(
    user?.preferredCurrency || currency
  );
  const [preferredLanguage, setPreferredLanguage] = useState(user?.preferredLanguage || 'English');
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(
    user?.notificationPrefs || DEFAULT_PREFS
  );
  const [companyName, setCompanyName] = useState(user?.billingContact?.companyName || '');
  const [billingEmail, setBillingEmail] = useState(user?.billingContact?.billingEmail || user?.email || '');
  const [country, setCountry] = useState(user?.billingContact?.country || 'Kenya');
  const [payoutPreference, setPayoutPreference] = useState<BillingPayoutPreference>(
    user?.billingContact?.payoutPreference || 'mpesa'
  );
  const [payoutProvider, setPayoutProvider] = useState(user?.billingContact?.payoutProvider || '');
  const [payoutMask, setPayoutMask] = useState(user?.billingContact?.payoutMask || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [billing, setBilling] = useState<AccountBillingSummary | null>(null);
  const [loadingBilling, setLoadingBilling] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [savingBilling, setSavingBilling] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setBio(user.bio || '');
    setPreferredCurrency(user.preferredCurrency || currency);
    setPreferredLanguage(user.preferredLanguage || 'English');
    setNotifPrefs(user.notificationPrefs || DEFAULT_PREFS);
    setCompanyName(user.billingContact?.companyName || '');
    setBillingEmail(user.billingContact?.billingEmail || user.email || '');
    setCountry(user.billingContact?.country || 'Kenya');
    setPayoutPreference(user.billingContact?.payoutPreference || 'mpesa');
    setPayoutProvider(user.billingContact?.payoutProvider || '');
    setPayoutMask(user.billingContact?.payoutMask || '');
  }, [user, currency]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoadingBilling(true);
    apiFetch<AccountBillingSummary>('/account/billing')
      .then((res) => {
        if (active) setBilling(res);
      })
      .catch((err) => {
        console.warn('Could not load billing summary:', err);
      })
      .finally(() => {
        if (active) setLoadingBilling(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id, tab]);

  if (!user) return null;

  const isAdmin = user.roles.some((r) =>
    ['super_admin', 'admin', 'finance_admin', 'content_moderator'].includes(r)
  );
  const isWriter = user.roles.includes('writer');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          bio: bio.trim(),
          preferredCurrency,
          preferredLanguage,
        }),
      });
      setCurrency(preferredCurrency);
      if (res?.user) updateUser(res.user);
      toast('Profile updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please choose a JPG, PNG, or WebP photo.', 'error');
      return;
    }
    setUploadingAvatar(true);
    try {
      const optimized = await compressCoverImage(file, 400, 0.85);
      const res = await apiFetch<{ avatarUrl: string; user: PublicUser }>('/auth/uploads/avatar', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: optimized }),
      });
      if (res.user) updateUser(res.user);
      toast('Profile picture updated.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not upload profile photo.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setUploadingAvatar(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: null }),
      });
      if (res.user) updateUser(res.user);
      toast('Profile picture removed.', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove photo.', 'error');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const savePreferences = async () => {
    setSavingPrefs(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          preferredCurrency,
          preferredLanguage,
          notificationPrefs: notifPrefs,
        }),
      });
      setCurrency(preferredCurrency);
      if (res?.user) updateUser(res.user);
      toast('Preferences saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const saveBillingContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBilling(true);
    try {
      const res = await apiFetch<{ user: PublicUser }>(
        '/auth/profile',
        {
          method: 'PATCH',
          body: JSON.stringify({
            billingContact: {
              companyName: companyName.trim(),
              billingEmail: billingEmail.trim(),
              country: country.trim(),
              payoutPreference,
              payoutProvider: payoutProvider.trim(),
              payoutMask: payoutMask.trim(),
            },
          }),
        }
      );
      if (res.user?.billingContact?.payoutMask !== undefined) {
        setPayoutMask(res.user.billingContact.payoutMask || '');
      }
      if (res.user?.billingContact?.payoutProvider !== undefined) {
        setPayoutProvider(res.user.billingContact.payoutProvider || '');
      }
      if (res?.user) updateUser(res.user);
      toast('Billing account details saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save billing details.', 'error');
    } finally {
      setSavingBilling(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast('New password must be at least 8 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast('New passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await apiFetch('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password updated successfully.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update password.', 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'preferences', label: 'Preferences', icon: Bell },
    { id: 'security', label: 'Security & Password', icon: KeyRound },
    { id: 'billing', label: 'Billing & Accounts', icon: CreditCard },
  ];

  const inputClass =
    'w-full h-11 px-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#111113] border border-[#E2E2E6] dark:border-[#2A2A2E] text-[13.5px] text-[#141414] dark:text-[#FFFFFF] focus:outline-none focus:border-[#C65D3B] dark:focus:border-[#C65D3B]';

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 card-depth-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative group shrink-0">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.target.value = '';
                void handleAvatarUpload(file);
              }}
            />
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => avatarInputRef.current?.click()}
              title="Upload profile picture"
              aria-label="Upload profile picture"
              className="relative w-16 h-16 rounded-full bg-[#C65D3B] text-white flex items-center justify-center text-[18px] font-extrabold overflow-hidden ring-2 ring-[#E6E4DF] dark:ring-white/15 hover:ring-[#C65D3B] transition-all cursor-pointer"
            >
              <UserAvatar
                user={user}
                className="w-full h-full bg-[#C65D3B] text-white text-[18px] font-extrabold"
              />
              <span className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                {uploadingAvatar ? (
                  <Loader2 className="w-5 h-5 text-white animate-spin" />
                ) : (
                  <Camera className="w-5 h-5 text-white" />
                )}
              </span>
            </button>
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#C65D3B]">
              {portalLabel} Account
            </div>
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] truncate">{user.name}</h2>
            <div className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA] truncate">{user.email}</div>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#C65D3B] hover:underline cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3 h-3" />
                {uploadingAvatar ? 'Uploading…' : user.avatarUrl ? 'Change photo' : 'Upload photo'}
              </button>
              {user.avatarUrl && (
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => void handleRemoveAvatar()}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {user.roles.map((r) => (
                <span
                  key={r}
                  className="px-2 py-0.5 rounded-md bg-[#F2F3F7] dark:bg-[#222226] text-[11px] font-semibold capitalize text-[#3F434D] dark:text-[#D4D4D8]"
                >
                  {r.replace('_', ' ')}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdmin && portalLabel !== 'Admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-3.5 py-2 rounded-xl border border-[#E2E2E6] dark:border-[#2A2A2E] text-[12px] font-semibold hover:bg-[#F6F6F8] dark:hover:bg-[#1E1E22] cursor-pointer"
            >
              Admin Console
            </button>
          )}
          {isWriter && portalLabel !== 'Writer' && (
            <button
              type="button"
              onClick={() => navigate('/writer')}
              className="px-3.5 py-2 rounded-xl border border-[#E2E2E6] dark:border-[#2A2A2E] text-[12px] font-semibold hover:bg-[#F6F6F8] dark:hover:bg-[#1E1E22] cursor-pointer"
            >
              Writer Studio
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#F5C2C0] dark:border-[#5E2326] text-[#B42318] dark:text-[#FCA5A5] text-[12px] font-semibold hover:bg-[#FEF3F2] dark:hover:bg-[#2B1416] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E6E8EF] dark:border-[#262629] pb-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#141414] text-white dark:bg-[#C65D3B] dark:text-white'
                  : 'text-[#5C5C63] dark:text-[#A1A1AA] hover:bg-[#F2F3F7] dark:hover:bg-[#1C1C20]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'profile' && (
        <form
          onSubmit={saveProfile}
          className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 md:p-8 space-y-5 card-depth-shadow max-w-3xl"
        >
          <div>
            <h3 className="text-[17px] font-bold">Profile Details</h3>
            <p className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">
              Manage how your identity appears across the web app, mobile reader, and writer tools.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Account Email</label>
              <input type="email" value={user.email} disabled className={`${inputClass} opacity-70`} />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Display Currency</label>
              <AqiliSelect
                value={preferredCurrency}
                onChange={(v) => setPreferredCurrency(v === 'KES' ? 'KES' : 'USD')}
                options={[
                  { value: 'USD', label: 'USD ($)' },
                  { value: 'KES', label: 'KES (KSh)' },
                ]}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Preferred Language</label>
              <AqiliSelect
                value={preferredLanguage}
                onChange={setPreferredLanguage}
                options={LANGUAGES.map((l) => ({ value: l, label: l }))}
              />
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Bio</label>
            <textarea
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell readers or colleagues a little about yourself..."
              className="w-full p-3.5 rounded-xl bg-[#F6F6F8] dark:bg-[#111113] border border-[#E2E2E6] dark:border-[#2A2A2E] text-[13.5px] focus:outline-none focus:border-[#C65D3B] dark:focus:border-[#C65D3B]"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA]">
              Member since {new Date(user.createdAt).toLocaleDateString()}
            </span>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-[#141414] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      )}

      {tab === 'preferences' && (
        <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 md:p-8 space-y-6 card-depth-shadow max-w-3xl">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#ECEEF3] dark:border-[#262629]">
            <div>
              <h3 className="text-[16px] font-bold">Appearance</h3>
              <p className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">
                Light mode is the AQILI default. Switch anytime for comfortable night reading.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-4 py-2 rounded-xl border border-[#E2E2E6] dark:border-[#2A2A2E] text-[13px] font-semibold hover:bg-[#F6F6F8] dark:hover:bg-[#1E1E22] cursor-pointer"
            >
              {theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}
            </button>
          </div>

          <div className="space-y-4">
            <h3 className="text-[16px] font-bold">Notification Preferences</h3>
            {(
              [
                ['emailUpdates', 'Account & security emails', 'Important login, receipt, and account alerts.'],
                ['salesAlerts', 'Sales & payout alerts', 'Instant updates on book purchases, royalties, and payouts.'],
                ['releaseAlerts', 'New releases & awards', 'Updates from authors you follow and AQILI Award voting.'],
                ['marketing', 'Editorial highlights & offers', 'Curated weekly dispatches and special discounts.'],
              ] as const
            ).map(([key, title, desc]) => (
              <label
                key={key}
                className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-[#F8F9FB] dark:bg-[#1B1B1F] border border-[#ECEEF3] dark:border-[#262629] cursor-pointer"
              >
                <div>
                  <div className="text-[13.5px] font-semibold">{title}</div>
                  <div className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA]">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={notifPrefs[key]}
                  onChange={(e) => setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="h-4 w-4 accent-[#C65D3B] dark:accent-[#C65D3B]"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={savePreferences}
              disabled={savingPrefs}
              className="px-5 py-2.5 rounded-xl bg-[#141414] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <form
          onSubmit={handleChangePassword}
          className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 md:p-8 space-y-5 card-depth-shadow max-w-2xl"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FCEEEB] dark:bg-[#35221C] text-[#C65D3B] dark:text-[#C65D3B] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-[17px] font-bold">Change Password</h3>
              <p className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">
                Passwords are stored with salted scrypt hashing on the server. Use at least 8 characters.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Current Password</label>
            <PasswordInput
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">New Password</label>
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold mb-1.5">Confirm New Password</label>
            <PasswordInput
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="px-5 py-2.5 rounded-xl bg-[#141414] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      )}

      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-5 card-depth-shadow">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#6E6E74] dark:text-[#A1A1AA]">
                <span>Reader Premium</span>
                <CheckCircle2 className="w-4 h-4 text-[#1D6B4F] dark:text-[#8ED9B6]" />
              </div>
              <div className="mt-2 text-[20px] font-extrabold capitalize">
                {billing?.readerPremium?.status || 'Free Reader'}
              </div>
              <div className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA] mt-1">
                {billing?.readerPremium
                  ? `Renews ${new Date(billing.readerPremium.currentPeriodEnd).toLocaleDateString()}`
                  : 'Ad-supported reading. Upgrade anytime via Pricing.'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-5 card-depth-shadow">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#6E6E74] dark:text-[#A1A1AA]">
                <span>Writer Studio Plan</span>
                <Wallet className="w-4 h-4 text-[#C65D3B] dark:text-[#C65D3B]" />
              </div>
              <div className="mt-2 text-[20px] font-extrabold">
                {billing?.writerSubscription?.packageName || (isWriter ? 'Basic Trial' : 'Not Activated')}
              </div>
              <div className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA] mt-1">
                {billing?.writerSubscription
                  ? `${billing.writerSubscription.status.toUpperCase()} · Ends ${new Date(billing.writerSubscription.currentPeriodEnd).toLocaleDateString()}`
                  : 'Publish ebooks and audiobooks with a 14-day free trial.'}
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-5 card-depth-shadow">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[#6E6E74] dark:text-[#A1A1AA]">
                <span>Total Recorded Spend</span>
                <Receipt className="w-4 h-4 text-[#141414] dark:text-[#FFFFFF]" />
              </div>
              <div className="mt-2 text-[20px] font-extrabold">
                {currency === 'KES'
                  ? formatMoney(billing?.totals.spentKesCents || 0, 'KES')
                  : formatMoney(billing?.totals.spentUsdCents || 0, 'USD')}
              </div>
              <div className="text-[12px] text-[#6E6E74] dark:text-[#A1A1AA] mt-1">
                {billing
                  ? `${billing.purchases.length} orders · ${billing.adCampaigns.length} ad bookings`
                  : loadingBilling
                  ? 'Loading billing records...'
                  : 'All receipts verified via Paystack'}
              </div>
            </div>
          </div>

          <form
            onSubmit={saveBillingContact}
            className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 md:p-8 space-y-5 card-depth-shadow"
          >
            <div>
              <h3 className="text-[17px] font-bold">Billing Account & Payout Details</h3>
              <p className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">
                Used for receipts, invoices, and advertising bookings. For your safety, never enter full card numbers or CVVs here — payments are processed securely through Paystack.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Billing / Company Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Optional business or publisher name"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Billing Email for Receipts</label>
                <input
                  type="email"
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="billing@domain.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Country / Region</label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="Kenya"
                  className={inputClass}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[12px] font-semibold mb-2">Preferred Payout / Billing Channel</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                  {(
                    [
                      { id: 'mpesa', label: 'M-Pesa', hint: 'Mobile Money', icon: Smartphone },
                      { id: 'airtel_money', label: 'Airtel Money', hint: 'Mobile Money', icon: Smartphone },
                      { id: 'buy_goods', label: 'Buy Goods', hint: 'Till Number', icon: Store },
                      { id: 'bank', label: 'Bank', hint: 'Bank Transfer', icon: Building2 },
                      { id: 'card', label: 'Card', hint: 'Hosted Checkout', icon: CreditCard },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = payoutPreference === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPayoutPreference(opt.id)}
                        className={`rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-[#C65D3B] dark:border-[#C65D3B] bg-[#FDF1ED] dark:bg-[#261C19]'
                            : 'border-[#E2E2E6] dark:border-[#2A2A2E] bg-[#F8F9FB] dark:bg-[#111113] hover:border-[#C7CAD3] dark:hover:border-[#3D3D46]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 mb-1.5 ${
                            active ? 'text-[#C65D3B] dark:text-[#C65D3B]' : 'text-[#6E6E74] dark:text-[#A1A1AA]'
                          }`}
                        />
                        <div className="text-[12.5px] font-bold leading-tight">{opt.label}</div>
                        <div className="text-[10.5px] text-[#6E6E74] dark:text-[#A1A1AA] mt-0.5">{opt.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
              {(payoutPreference === 'bank' ||
                payoutPreference === 'buy_goods' ||
                payoutPreference === 'mpesa' ||
                payoutPreference === 'airtel_money') && (
                <div>
                  <label className="block text-[12px] font-semibold mb-1.5">
                    {payoutPreference === 'bank'
                      ? 'Bank Name'
                      : payoutPreference === 'buy_goods'
                      ? 'Business / Till Name'
                      : 'Registered Account Name'}
                  </label>
                  <input
                    type="text"
                    value={payoutProvider}
                    onChange={(e) => setPayoutProvider(e.target.value)}
                    placeholder={
                      payoutPreference === 'bank'
                        ? 'e.g. Equity Bank, KCB, Co-op Bank'
                        : payoutPreference === 'buy_goods'
                        ? 'e.g. Nairobi Book House'
                        : payoutPreference === 'airtel_money'
                        ? 'Name on Airtel Money line'
                        : 'Name on M-Pesa line'
                    }
                    className={inputClass}
                  />
                </div>
              )}
              <div className={payoutPreference === 'card' ? 'md:col-span-2' : ''}>
                <label className="block text-[12px] font-semibold mb-1.5">
                  {payoutPreference === 'buy_goods'
                    ? 'Till Number (masked to last 4 digits on save)'
                    : payoutPreference === 'bank'
                    ? 'Account Number (masked to last 4 digits on save)'
                    : payoutPreference === 'card'
                    ? 'Card Label (last 4 digits only)'
                    : 'Phone Number (masked to last 4 digits on save)'}
                </label>
                <input
                  type="text"
                  value={payoutMask}
                  onChange={(e) => setPayoutMask(e.target.value)}
                  placeholder={
                    payoutPreference === 'bank'
                      ? 'e.g. •••• 4321'
                      : payoutPreference === 'buy_goods'
                      ? 'e.g. Till •••• 5678'
                      : payoutPreference === 'airtel_money'
                      ? 'e.g. Airtel •••• 7890'
                      : payoutPreference === 'card'
                      ? 'e.g. Visa •••• 4242'
                      : 'e.g. M-Pesa •••• 7890'
                  }
                  className={inputClass}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setInfoModal('plans')}
                  className="px-3.5 py-2 rounded-xl border border-[#E2E2E6] dark:border-[#2A2A2E] text-[12.5px] font-semibold hover:bg-[#F6F6F8] dark:hover:bg-[#1E1E22] cursor-pointer"
                >
                  View Plans
                </button>
                <button
                  type="button"
                  onClick={() => setInfoModal('ads')}
                  className="px-3.5 py-2 rounded-xl border border-[#E2E2E6] dark:border-[#2A2A2E] text-[12.5px] font-semibold hover:bg-[#F6F6F8] dark:hover:bg-[#1E1E22] cursor-pointer"
                >
                  Advertise from $21/mo
                </button>
              </div>
              <button
                type="submit"
                disabled={savingBilling}
                className="px-5 py-2.5 rounded-xl bg-[#141414] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[13px] font-bold transition-colors disabled:opacity-60 cursor-pointer"
              >
                {savingBilling ? 'Saving...' : 'Save Billing Account'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 card-depth-shadow">
              <h3 className="text-[16px] font-bold mb-3">Recent Purchases & Receipts</h3>
              {loadingBilling ? (
                <div className="text-[13px] text-[#6E6E74]">Loading receipts...</div>
              ) : !billing?.purchases.length ? (
                <div className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">No completed purchases yet.</div>
              ) : (
                <div className="space-y-2.5">
                  {billing.purchases.slice(0, 8).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FB] dark:bg-[#1B1B1F] text-[13px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{p.publicationTitle}</div>
                        <div className="text-[11.5px] text-[#6E6E74] dark:text-[#A1A1AA] font-mono">
                          {p.reference} · {new Date(p.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="font-bold shrink-0">{formatMoney(p.netPaidCents, p.currency)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-3xl bg-[#FFFFFF] dark:bg-[#141416] border border-[#E6E8EF] dark:border-[#262629] p-6 card-depth-shadow">
              <h3 className="text-[16px] font-bold mb-3">Ad Bookings & Payouts</h3>
              {loadingBilling ? (
                <div className="text-[13px] text-[#6E6E74]">Loading records...</div>
              ) : !billing?.adCampaigns.length && !billing?.payouts.length ? (
                <div className="text-[13px] text-[#6E6E74] dark:text-[#A1A1AA]">
                  No ad campaigns or payout requests yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {billing?.adCampaigns.slice(0, 5).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FB] dark:bg-[#1B1B1F] text-[13px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">Ad: {c.headline}</div>
                        <div className="text-[11.5px] text-[#6E6E74] dark:text-[#A1A1AA] capitalize">
                          {c.planName} · {c.status.replace('_', ' ')}
                        </div>
                      </div>
                      <div className="font-bold shrink-0">
                        {formatMoney(c.currency === 'KES' ? c.amountKesCents : c.amountUsdCents, c.currency)}
                      </div>
                    </div>
                  ))}
                  {billing?.payouts.slice(0, 5).map((py) => (
                    <div
                      key={py.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FB] dark:bg-[#1B1B1F] text-[13px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">Payout: {py.destination}</div>
                        <div className="text-[11.5px] text-[#6E6E74] dark:text-[#A1A1AA] capitalize">
                          {py.status} · {new Date(py.requestedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="font-bold shrink-0">
                        {formatMoney(py.currency === 'KES' ? py.amountKesCents : py.amountUsdCents, py.currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConsoleModal
        open={infoModal !== null}
        onClose={() => setInfoModal(null)}
        eyebrow={infoModal === 'ads' ? 'AQILI Advertising' : 'AQILI Plans'}
        title={infoModal === 'ads' ? 'Advertise from $21/month' : 'Plans & Creator Tiers'}
        description={
          infoModal === 'ads'
            ? 'Reach readers and listeners across AQILI web and mobile. Advertising requires a verified AQILI account.'
            : 'Keep reading for free, upgrade to Reader Premium, or activate Writer Studio with a free trial.'
        }
      >
        {infoModal === 'ads' ? (
          <div className="space-y-3 text-[13px]">
            <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
              <div className="font-bold">Starter Monthly Spotlight · $21/mo</div>
              <p className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA] mt-0.5">Web Discover & Mobile App editorial card placement for 30 days.</p>
            </div>
            <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
              <div className="font-bold">Newsletter, Audio Pre-Roll & Homepage</div>
              <p className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA] mt-0.5">Expand into weekly digests, audiobook player slots, and annual partner passes.</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInfoModal(null)} className="h-9 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[12.5px] font-semibold cursor-pointer">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setInfoModal(null);
                  navigate('/advertise');
                }}
                className="h-9 px-4 rounded-xl bg-[#18191D] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-[13px]">
            <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
              <div className="font-bold">Reader Account · Free</div>
              <p className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA] mt-0.5">Browse catalog, save wishlists, claim free editions, and buy books anytime.</p>
            </div>
            <div className="rounded-xl border border-[#E6E8EF] dark:border-[#26262F] p-3.5">
              <div className="font-bold">Writer Studio · Free Trial</div>
              <p className="text-[12px] text-[#6C707A] dark:text-[#A4A1AA] mt-0.5">Publish ebooks & audiobooks, run discount offers, and withdraw via Paystack.</p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInfoModal(null)} className="h-9 px-4 rounded-xl border border-[#DCDFE8] dark:border-[#32323E] text-[12.5px] font-semibold cursor-pointer">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setInfoModal(null);
                  navigate('/pricing');
                }}
                className="h-9 px-4 rounded-xl bg-[#18191D] hover:bg-[#C65D3B] dark:bg-[#C65D3B] dark:text-white text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Visit Public Page
              </button>
            </div>
          </div>
        )}
      </ConsoleModal>
    </div>
  );
}
