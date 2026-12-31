import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ReaderLogin } from '../components/ReaderLogin';
import { PasswordField } from '../components/PasswordField';
import { ErrorBanner } from '../components/ErrorBanner';
import { useReaderAuth } from '../context/AuthContext';
import { apiRequest, type ReaderUser } from '../lib/api';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type Purchase = {
  id: string;
  publicationTitle: string;
  currency: 'USD' | 'KES';
  netPaidCents: number;
  status: string;
  createdAt: string;
};

type BillingSummary = {
  readerPremium: { status: string; currentPeriodEnd: string } | null;
  adCampaigns: Array<{ id: string; headline: string; status: string }>;
  totals: { spentUsdCents: number; spentKesCents: number };
};

type NotifPrefs = {
  emailUpdates: boolean;
  salesAlerts: boolean;
  releaseAlerts: boolean;
  marketing: boolean;
};

const inputStyle = {
  minHeight: 48,
  backgroundColor: colors.surface,
  color: colors.text,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 8,
  marginBottom: 14,
};

export default function ProfileScreen() {
  const router = useRouter();
  const { user, ready, updateUser, logout } = useReaderAuth();
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState<'USD' | 'KES'>('USD');
  const [billingEmail, setBillingEmail] = useState('');
  const [payoutMask, setPayoutMask] = useState('');
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    emailUpdates: true,
    salesAlerts: true,
    releaseAlerts: true,
    marketing: false,
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [profileResult, libraryResult, billingResult] = await Promise.all([
        apiRequest<{ user: ReaderUser & { notificationPrefs?: NotifPrefs; billingContact?: { billingEmail?: string; payoutMask?: string } } }>('/auth/me'),
        apiRequest<{ purchases: Purchase[] }>('/library'),
        apiRequest<BillingSummary>('/account/billing').catch(() => null),
      ]);
      setName(profileResult.user.name);
      setBio(profileResult.user.bio || '');
      setPreferredCurrency(profileResult.user.preferredCurrency === 'KES' ? 'KES' : 'USD');
      if (profileResult.user.notificationPrefs) setNotifPrefs(profileResult.user.notificationPrefs);
      setBillingEmail(profileResult.user.billingContact?.billingEmail || profileResult.user.email || '');
      setPayoutMask(profileResult.user.billingContact?.payoutMask || '');
      setPurchases(libraryResult.purchases);
      setBilling(billingResult);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load account details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setPurchases([]);
      setBilling(null);
      setName('');
      setBio('');
      setPreferredCurrency('USD');
    } else {
      setName(user.name);
      setPreferredCurrency(user.preferredCurrency === 'KES' ? 'KES' : 'USD');
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (ready && user) void loadProfile();
    }, [ready, user, loadProfile]),
  );

  async function saveProfile() {
    if (name.trim().length < 2) {
      setError('Enter a name with at least two characters.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ user: ReaderUser & { billingContact?: { payoutMask?: string } } }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          bio,
          preferredCurrency,
          notificationPrefs: notifPrefs,
          billingContact: { billingEmail: billingEmail.trim(), payoutMask: payoutMask.trim() },
        }),
      });
      if (result.user) {
        updateUser({ ...result.user, roles: result.user.roles || [] });
        setPayoutMask(result.user.billingContact?.payoutMask || '');
      }
      setNotice('Profile, preferences, and billing contact saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function updatePassword() {
    if (!currentPassword || newPassword.length < 8) {
      setError('Enter your current password and a new password of at least 8 characters.');
      return;
    }
    setSavingPw(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password updated successfully.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update password.');
    } finally {
      setSavingPw(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadProfile(true)} tintColor={colors.accent} />}
      >
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 6 }}>Profile &amp; Settings</Text>
        {!ready ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        {ready && !user ? (
          <>
            <Text style={{ color: colors.textMuted }}>Sign in to sync your account, library, and reading progress across devices.</Text>
            <ReaderLogin />
          </>
        ) : null}
        {user ? (
          <>
            <Text style={{ color: colors.textMuted, marginBottom: 6 }}>{user.email}</Text>
            <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '700', marginBottom: 16 }}>
              Roles: {user.roles.map((r) => r.replace(/_/g, ' ')).join(' · ')}
            </Text>
            {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 16 }} /> : null}
            {error ? <ErrorBanner message={error} onRetry={() => void loadProfile()} /> : null}
            {notice ? <Text style={{ color: colors.success, marginBottom: 12, fontWeight: '600' }}>{notice}</Text> : null}

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 18 }}>
              {[
                { label: 'Streaks', icon: 'flame-outline' as const, route: '/streaks' as const },
                { label: 'Awards', icon: 'trophy-outline' as const, route: '/awards' as const },
                { label: 'Advertise', icon: 'megaphone-outline' as const, route: '/advertise' as const },
                { label: 'Support', icon: 'help-buoy-outline' as const, route: '/support' as const },
              ].map((item) => (
                <Pressable
                  key={item.label}
                  accessibilityRole="button"
                  onPress={() => router.push(item.route)}
                  style={{ flex: 1, minHeight: 46, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', gap: 3 }}
                >
                  <Ionicons name={item.icon} size={16} color={colors.accent} />
                  <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={{ color: colors.text, fontWeight: '700' }}>Name</Text>
            <TextInput value={name} onChangeText={setName} maxLength={80} style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>About you</Text>
            <TextInput value={bio} onChangeText={setBio} multiline textAlignVertical="top" maxLength={500} style={{ ...inputStyle, minHeight: 96 }} />
            <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 8 }}>Preferred currency</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              {(['USD', 'KES'] as const).map((code) => (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: preferredCurrency === code }}
                  onPress={() => setPreferredCurrency(code)}
                  style={{ flex: 1, minHeight: 42, borderRadius: 10, backgroundColor: preferredCurrency === code ? colors.accent : colors.surface, borderWidth: 1, borderColor: preferredCurrency === code ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: preferredCurrency === code ? colors.accentInk : colors.text, fontWeight: '800' }}>{code}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 8 }}>Billing &amp; Accounts</Text>
            <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 14, gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                Plan: {billing?.readerPremium?.status || 'Free Reader'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                Total spend: {preferredCurrency === 'KES'
                  ? `KES ${Math.round((billing?.totals.spentKesCents || 0) / 100)}`
                  : `$${((billing?.totals.spentUsdCents || 0) / 100).toFixed(2)}`}
                {billing?.adCampaigns.length ? ` · ${billing.adCampaigns.length} ad booking(s)` : ''}
              </Text>
            </View>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Billing receipt email</Text>
            <TextInput value={billingEmail} onChangeText={setBillingEmail} keyboardType="email-address" autoCapitalize="none" style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Masked payment label (last 4 digits only)</Text>
            <TextInput value={payoutMask} onChangeText={setPayoutMask} placeholder="e.g. M-Pesa •••• 7890" placeholderTextColor={colors.iconMuted} style={inputStyle} />

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 8 }}>Notifications</Text>
            {([
              ['emailUpdates', 'Account & security emails'],
              ['releaseAlerts', 'New releases & awards'],
              ['marketing', 'Editorial highlights'],
            ] as const).map(([key, label]) => (
              <View key={key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Text style={{ color: colors.text }}>{label}</Text>
                <Switch
                  value={notifPrefs[key]}
                  onValueChange={(val) => setNotifPrefs((prev) => ({ ...prev, [key]: val }))}
                  trackColor={{ true: colors.accent, false: colors.border }}
                />
              </View>
            ))}

            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProfile()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 18, opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Save Profile &amp; Settings</Text>}
            </Pressable>

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 8 }}>Security &amp; Password</Text>
            <PasswordField value={currentPassword} onChangeText={setCurrentPassword} placeholder="Current password" containerStyle={{ marginBottom: 10 }} />
            <PasswordField value={newPassword} onChangeText={setNewPassword} placeholder="New password (min 8 chars)" containerStyle={{ marginBottom: 12 }} />
            <Pressable accessibilityRole="button" disabled={savingPw} onPress={() => void updatePassword()} style={{ minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: savingPw ? 0.6 : 1 }}>
              {savingPw ? <ActivityIndicator color={colors.accent} /> : <Text style={{ color: colors.accent, fontWeight: '800' }}>Update Password</Text>}
            </Pressable>

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 8 }}>Recent Purchases</Text>
            {purchases.slice(0, 10).map((purchase) => (
              <View key={purchase.id} style={{ minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700' }}>{purchase.publicationTitle}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>{new Date(purchase.createdAt).toLocaleDateString()} · {purchase.status}</Text>
                </View>
                <Text style={{ color: colors.accent, fontWeight: '800' }}>{purchase.currency} {(purchase.netPaidCents / 100).toFixed(2)}</Text>
              </View>
            ))}
            {!loading && purchases.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 10 }}>No purchases recorded.</Text> : null}

            <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={{ minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center', marginTop: 24, opacity: signingOut ? 0.6 : 1 }}>
              {signingOut ? <ActivityIndicator color={colors.danger} /> : <Text style={{ color: colors.danger, fontWeight: '800' }}>Sign out</Text>}
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
