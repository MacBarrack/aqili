import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type MonetizationApp = {
  id: string;
  status: string;
  legalFullName: string;
  country: string;
  payoutChannel: 'mpesa' | 'bank';
  payoutAccountMasked: string;
  complianceScore: number;
  reviewNotes?: string;
  updatedAt: string;
};

const inputStyle = {
  minHeight: 46,
  backgroundColor: colors.surface,
  color: colors.text,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 6,
  marginBottom: 12,
};

export default function MonetizationScreen() {
  const router = useRouter();
  const [application, setApplication] = useState<MonetizationApp | null>(null);
  const [legalFullName, setLegalFullName] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [governmentIdType, setGovernmentIdType] = useState<'national_id' | 'passport' | 'drivers_license'>('national_id');
  const [governmentIdNumber, setGovernmentIdNumber] = useState('');
  const [taxIdNumber, setTaxIdNumber] = useState('');
  const [residencyAddress, setResidencyAddress] = useState('');
  const [payoutChannel, setPayoutChannel] = useState<'mpesa' | 'bank'>('mpesa');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [humanAuthoredDeclaration, setHumanAuthoredDeclaration] = useState(false);
  const [copyrightOwnershipDeclaration, setCopyrightOwnershipDeclaration] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ application: MonetizationApp | null }>('/writer/monetization');
      setApplication(res.application);
      if (res.application) {
        setLegalFullName((p) => p || res.application!.legalFullName);
        setCountry((p) => p || res.application!.country);
        setPayoutChannel(res.application.payoutChannel);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load monetization status.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadStatus();
    }, [loadStatus]),
  );

  async function submitApplication() {
    if (!legalFullName.trim() || !country.trim() || !governmentIdNumber.trim() || !taxIdNumber.trim() || !residencyAddress.trim() || !payoutAccount.trim()) {
      setError('Complete all legal identity, tax, residency, and payout verification fields.');
      return;
    }
    if (!humanAuthoredDeclaration || !copyrightOwnershipDeclaration) {
      setError('Confirm both 100% human authorship and copyright ownership declarations.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ application: MonetizationApp }>('/writer/monetization', {
        method: 'POST',
        body: JSON.stringify({
          legalFullName: legalFullName.trim(),
          country: country.trim(),
          governmentIdType,
          governmentIdNumber: governmentIdNumber.trim(),
          taxIdNumber: taxIdNumber.trim(),
          residencyAddress: residencyAddress.trim(),
          payoutChannel,
          payoutAccount: payoutAccount.trim(),
          humanAuthoredDeclaration,
          copyrightOwnershipDeclaration,
        }),
      });
      setApplication(res.application);
      setGovernmentIdNumber('');
      setTaxIdNumber('');
      setPayoutAccount('');
      setNotice('Verification dossier submitted. Only masked last-4 digits are stored.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to submit verification.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadStatus(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', flex: 1 }}>Monetization &amp; Verification</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>
          Verify your identity, payout account, and 100% human authorship to unlock full writer payouts.
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadStatus()} /> : null}
        {notice ? <Text style={{ color: colors.success, fontWeight: '600', marginBottom: 12 }}>{notice}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 16 }} /> : null}

        {application ? (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border, marginBottom: 18 }}>
            <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>
              STATUS: {application.status.replace(/_/g, ' ').toUpperCase()}
            </Text>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, marginTop: 4 }}>{application.legalFullName}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 3 }}>
              {application.payoutChannel.toUpperCase()} {application.payoutAccountMasked} · Compliance {application.complianceScore}%
            </Text>
            {application.reviewNotes ? (
              <Text style={{ color: colors.text, fontSize: 12.5, marginTop: 6 }}>Reviewer note: {application.reviewNotes}</Text>
            ) : null}
          </View>
        ) : null}

        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Legal full name</Text>
        <TextInput value={legalFullName} onChangeText={setLegalFullName} placeholder="As shown on ID" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Country</Text>
        <TextInput value={country} onChangeText={setCountry} placeholder="Kenya" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, marginBottom: 6 }}>Government ID type</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
          {([
            ['national_id', 'National ID'],
            ['passport', 'Passport'],
            ['drivers_license', "Driver's"],
          ] as const).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => setGovernmentIdType(key)}
              style={{ flex: 1, minHeight: 38, borderRadius: 8, backgroundColor: governmentIdType === key ? colors.accent : colors.surface, borderWidth: 1, borderColor: governmentIdType === key ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: governmentIdType === key ? colors.accentInk : colors.text, fontSize: 12, fontWeight: '700' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>ID number (only last 4 stored)</Text>
        <TextInput value={governmentIdNumber} onChangeText={setGovernmentIdNumber} placeholder="Enter ID number" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Tax / KRA PIN (only last 4 stored)</Text>
        <TextInput value={taxIdNumber} onChangeText={setTaxIdNumber} placeholder="Enter tax ID" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Residency address</Text>
        <TextInput value={residencyAddress} onChangeText={setResidencyAddress} placeholder="City, street, postal code" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, marginBottom: 6 }}>Payout channel</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          {(['mpesa', 'bank'] as const).map((channel) => (
            <Pressable
              key={channel}
              accessibilityRole="button"
              onPress={() => setPayoutChannel(channel)}
              style={{ flex: 1, minHeight: 40, borderRadius: 8, backgroundColor: payoutChannel === channel ? colors.accent : colors.surface, borderWidth: 1, borderColor: payoutChannel === channel ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: payoutChannel === channel ? colors.accentInk : colors.text, fontWeight: '800' }}>{channel === 'mpesa' ? 'M-Pesa' : 'Bank'}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Payout phone or account number (masked on server)</Text>
        <TextInput value={payoutAccount} onChangeText={setPayoutAccount} placeholder={payoutChannel === 'mpesa' ? '+2547...' : 'Account number'} placeholderTextColor={colors.iconMuted} style={inputStyle} />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 }}>
          <Text style={{ color: colors.text, flex: 1, fontSize: 12.5 }}>I declare all submitted works are 100% human-authored.</Text>
          <Switch value={humanAuthoredDeclaration} onValueChange={setHumanAuthoredDeclaration} trackColor={{ true: colors.accent, false: colors.border }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 16, gap: 10 }}>
          <Text style={{ color: colors.text, flex: 1, fontSize: 12.5 }}>I hold full copyright ownership of my published works.</Text>
          <Switch value={copyrightOwnershipDeclaration} onValueChange={setCopyrightOwnershipDeclaration} trackColor={{ true: colors.accent, false: colors.border }} />
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => void submitApplication()}
          style={{ minHeight: 50, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: submitting ? 0.6 : 1 }}
        >
          {submitting ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>{application ? 'Resubmit Verification' : 'Submit Verification'}</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
