import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { useWriterAuth } from '../context/AuthContext';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type AuthorProfile = {
  name: string;
  headline: string;
  bio: string;
  location: string;
  website?: string;
};

type BillingSummary = {
  writerSubscription: { packageName: string; status: string; currentPeriodEnd: string } | null;
  adCampaigns: Array<{ id: string; headline: string; status: string }>;
  totals: { payoutsPaidUsdCents: number; payoutsPendingUsdCents: number };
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

export default function WriterProfile() {
  const { user, updateUser, logout } = useWriterAuth();
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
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
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [result, billingRes] = await Promise.all([
        apiRequest<{
          user?: {
            email: string;
            notificationPrefs?: NotifPrefs;
            billingContact?: { billingEmail?: string; payoutMask?: string };
          };
          author?: AuthorProfile;
        }>('/auth/me'),
        apiRequest<BillingSummary>('/account/billing').catch(() => null),
      ]);
      if (!result.author) throw new Error('Writer profile is not active for this account.');
      setProfile(result.author);
      if (result.user?.notificationPrefs) setNotifPrefs(result.user.notificationPrefs);
      setBillingEmail(result.user?.billingContact?.billingEmail || result.user?.email || '');
      setPayoutMask(result.user?.billingContact?.payoutMask || '');
      setBilling(billingRes);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile]),
  );

  async function saveProfile() {
    if (!profile || profile.name.trim().length < 2) {
      setError('Enter an author name with at least two characters.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const [authorResult, accountResult] = await Promise.all([
        apiRequest<{ author: AuthorProfile }>('/writer/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            name: profile.name.trim(),
            headline: profile.headline,
            bio: profile.bio,
            location: profile.location,
            website: profile.website,
          }),
        }),
        apiRequest<{ user?: { billingContact?: { payoutMask?: string } } }>('/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify({
            notificationPrefs: notifPrefs,
            billingContact: { billingEmail: billingEmail.trim(), payoutMask: payoutMask.trim() },
          }),
        }),
      ]);
      setProfile(authorResult.author);
      if (accountResult?.user?.billingContact?.payoutMask !== undefined) {
        setPayoutMask(accountResult.user.billingContact.payoutMask || '');
      }
      if (user && authorResult.author.name && authorResult.author.name !== user.name) {
        updateUser({ ...user, name: authorResult.author.name });
      }
      setNotice('Author profile, settings, and billing account saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save your profile.');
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
        <Text style={{ color: colors.textMuted, marginBottom: 22 }}>{user?.email}</Text>
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 16 }}>
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadProfile()} style={{ paddingTop: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {notice ? <Text style={{ color: colors.success, marginBottom: 12, fontWeight: '600' }}>{notice}</Text> : null}
        {profile ? (
          <>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Author name</Text>
            <TextInput value={profile.name} onChangeText={(name) => setProfile((current) => current ? { ...current, name } : current)} maxLength={80} style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Headline</Text>
            <TextInput value={profile.headline} onChangeText={(headline) => setProfile((current) => current ? { ...current, headline } : current)} maxLength={120} style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Biography</Text>
            <TextInput value={profile.bio} onChangeText={(bio) => setProfile((current) => current ? { ...current, bio } : current)} multiline textAlignVertical="top" maxLength={800} style={{ ...inputStyle, minHeight: 110 }} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Location</Text>
            <TextInput value={profile.location} onChangeText={(location) => setProfile((current) => current ? { ...current, location } : current)} maxLength={80} style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Website</Text>
            <TextInput value={profile.website || ''} onChangeText={(website) => setProfile((current) => current ? { ...current, website } : current)} autoCapitalize="none" keyboardType="url" maxLength={180} style={inputStyle} />

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 8 }}>Billing &amp; Accounts</Text>
            <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 14, gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                Studio Plan: {billing?.writerSubscription?.packageName || 'Basic Trial'} ({billing?.writerSubscription?.status || 'active'})
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                Paid out: ${((billing?.totals.payoutsPaidUsdCents || 0) / 100).toFixed(2)} · Pending: ${((billing?.totals.payoutsPendingUsdCents || 0) / 100).toFixed(2)}
              </Text>
            </View>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Billing email for receipts</Text>
            <TextInput value={billingEmail} onChangeText={setBillingEmail} autoCapitalize="none" keyboardType="email-address" style={inputStyle} />
            <Text style={{ color: colors.text, fontWeight: '700' }}>Masked payout label (last 4 digits only)</Text>
            <TextInput value={payoutMask} onChangeText={setPayoutMask} placeholder="e.g. M-Pesa •••• 7890" placeholderTextColor={colors.iconMuted} style={inputStyle} />

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8, marginBottom: 8 }}>Notifications</Text>
            {([
              ['salesAlerts', 'Sales & payout alerts'],
              ['emailUpdates', 'Account & security emails'],
              ['releaseAlerts', 'Awards & platform updates'],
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

            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProfile()} style={{ height: 50, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 18, opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Save Profile &amp; Settings</Text>}
            </Pressable>

            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 8 }}>Security &amp; Password</Text>
            <View style={{ height: 48, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
              <TextInput value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry={!showCurrentPw} placeholder="Current password" placeholderTextColor={colors.iconMuted} style={{ flex: 1, color: colors.text, paddingHorizontal: 12 }} />
              <Pressable accessibilityRole="button" accessibilityLabel={showCurrentPw ? 'Hide password' : 'Show password'} onPress={() => setShowCurrentPw((p) => !p)} style={{ paddingHorizontal: 12 }}>
                <Ionicons name={showCurrentPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <View style={{ height: 48, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <TextInput value={newPassword} onChangeText={setNewPassword} secureTextEntry={!showNewPw} placeholder="New password (min 8 chars)" placeholderTextColor={colors.iconMuted} style={{ flex: 1, color: colors.text, paddingHorizontal: 12 }} />
              <Pressable accessibilityRole="button" accessibilityLabel={showNewPw ? 'Hide password' : 'Show password'} onPress={() => setShowNewPw((p) => !p)} style={{ paddingHorizontal: 12 }}>
                <Ionicons name={showNewPw ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <Pressable accessibilityRole="button" disabled={savingPw} onPress={() => void updatePassword()} style={{ minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: savingPw ? 0.6 : 1 }}>
              {savingPw ? <ActivityIndicator color={colors.accent} /> : <Text style={{ color: colors.accent, fontWeight: '800' }}>Update Password</Text>}
            </Pressable>
          </>
        ) : null}
        <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={{ minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center', marginTop: 24, opacity: signingOut ? 0.6 : 1 }}>
          {signingOut ? <ActivityIndicator color={colors.danger} /> : <Text style={{ color: colors.danger, fontWeight: '800' }}>Sign out</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
