import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { apiRequest } from '../lib/api';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type EarningsData = {
  metrics: {
    availableUsdCents: number;
    netEarnedUsdCents: number;
    paidOutUsdCents: number;
    pendingPayoutUsdCents: number;
  };
  purchases: Array<{
    id: string;
    publicationTitle: string;
    currency: 'USD' | 'KES';
    writerEarningsCents: number;
    status: string;
    createdAt: string;
  }>;
  payouts: Array<{
    id: string;
    amountUsdCents: number;
    amountKesCents?: number;
    currency: 'USD' | 'KES';
    destination?: string;
    status: string;
    requestedAt: string;
  }>;
};

function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export default function EarningsScreen() {
  const [data, setData] = useState<EarningsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [destination, setDestination] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'KES'>('USD');
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadEarnings = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<EarningsData>('/writer/dashboard'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load earnings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadEarnings();
    }, [loadEarnings]),
  );

  async function submitPayout() {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setRequestError('The minimum request is $1.00.');
      return;
    }
    if (parsedAmount * 100 > (data?.metrics.availableUsdCents ?? 0)) {
      setRequestError('The amount exceeds your available balance.');
      return;
    }
    if (destination.trim().length < 4) {
      setRequestError('Enter a valid M-Pesa or bank destination.');
      return;
    }

    setSubmitting(true);
    setRequestError(null);
    try {
      await apiRequest('/writer/payouts', {
        method: 'POST',
        body: JSON.stringify({ amountUsd: parsedAmount, destination: destination.trim(), currency }),
      });
      setRequestOpen(false);
      setAmount('');
      setDestination('');
      setNotice('Payout request submitted for review.');
      await loadEarnings();
    } catch (reason) {
      setRequestError(reason instanceof Error ? reason.message : 'Unable to submit payout request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadEarnings(true)} tintColor={colors.accent} />}
      >
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 18 }}>Earnings</Text>
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadEarnings()} style={{ paddingTop: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {data ? (
          <>
            <View style={{ borderRadius: 14, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border, padding: 18, marginBottom: 18 }}>
              <Text style={{ color: colors.accent, fontWeight: '700' }}>Available balance</Text>
              <Text style={{ color: colors.text, fontSize: 30, fontWeight: '900', marginTop: 6 }}>{formatUsd(data.metrics.availableUsdCents)}</Text>
              <Pressable
                accessibilityRole="button"
                disabled={data.metrics.availableUsdCents < 100 || loading}
                onPress={() => { setRequestError(null); setRequestOpen(true); }}
                style={{ height: 46, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 16, opacity: data.metrics.availableUsdCents < 100 || loading ? 0.5 : 1 }}
              >
                <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Request payout</Text>
              </Pressable>
            </View>
            {notice ? <Text style={{ color: colors.success, marginBottom: 14 }}>{notice}</Text> : null}
            {[
              ['Lifetime earnings', formatUsd(data.metrics.netEarnedUsdCents)],
              ['Paid out', formatUsd(data.metrics.paidOutUsdCents)],
              ['Pending payouts', formatUsd(data.metrics.pendingPayoutUsdCents)],
            ].map(([label, value]) => (
              <View key={label} style={{ minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ color: colors.text, flex: 1, fontWeight: '700' }}>{label}</Text>
                <Text style={{ color: colors.accent, fontWeight: '800' }}>{value}</Text>
              </View>
            ))}
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Recent sales</Text>
            {data.purchases.slice(0, 8).map((purchase) => (
              <View key={purchase.id} style={{ minHeight: 60, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700' }}>{purchase.publicationTitle}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>{new Date(purchase.createdAt).toLocaleDateString()} · {purchase.status}</Text>
                </View>
                <Text style={{ color: colors.accent, fontWeight: '800' }}>{purchase.currency} {(purchase.writerEarningsCents / 100).toFixed(2)}</Text>
              </View>
            ))}
            {data.purchases.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 12 }}>No completed sales yet.</Text> : null}
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 24, marginBottom: 8 }}>Payout requests</Text>
            {data.payouts.slice(0, 8).map((payout) => (
              <View key={payout.id} style={{ minHeight: 62, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{new Date(payout.requestedAt).toLocaleDateString()} · {payout.currency}</Text>
                  <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
                    {payout.destination ? `${payout.destination} · ` : ''}{payout.status}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: colors.accent, fontWeight: '700' }}>{formatUsd(payout.amountUsdCents)}</Text>
                  {payout.currency === 'KES' && payout.amountKesCents ? (
                    <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>KES {(payout.amountKesCents / 100).toFixed(0)}</Text>
                  ) : null}
                </View>
              </View>
            ))}
            {data.payouts.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 12 }}>No payout requests.</Text> : null}
          </>
        ) : null}
      </ScrollView>

      <Modal visible={requestOpen} animationType="slide" onRequestClose={() => setRequestOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
              <Text style={{ color: colors.text, fontSize: 23, fontWeight: '800', marginBottom: 8 }}>Payout request</Text>
              <Text style={{ color: colors.textMuted, marginBottom: 20 }}>Requests are reviewed before payment. Available: {formatUsd(data?.metrics.availableUsdCents ?? 0)}</Text>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Amount in USD</Text>
              <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={colors.iconMuted} style={{ minHeight: 48, backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginTop: 8 }} />
              <Text style={{ color: colors.text, fontWeight: '700', marginTop: 18 }}>Disbursement currency</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                {(['USD', 'KES'] as const).map((option) => (
                  <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: currency === option }} onPress={() => setCurrency(option)} style={{ minWidth: 80, padding: 12, borderRadius: 8, backgroundColor: currency === option ? colors.accent : colors.surfaceRaised, alignItems: 'center' }}>
                    <Text style={{ color: currency === option ? colors.accentInk : colors.text, fontWeight: '800' }}>{option}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ color: colors.text, fontWeight: '700', marginTop: 18 }}>M-Pesa or bank destination</Text>
              <TextInput value={destination} onChangeText={setDestination} autoCapitalize="none" placeholder="Account or mobile money destination" placeholderTextColor={colors.iconMuted} style={{ minHeight: 48, backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginTop: 8 }} />
              {requestError ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginTop: 14 }}>{requestError}</Text> : null}
              <Pressable accessibilityRole="button" disabled={submitting} onPress={() => void submitPayout()} style={{ height: 50, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 22, opacity: submitting ? 0.6 : 1 }}>
                {submitting ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Submit request</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" disabled={submitting} onPress={() => setRequestOpen(false)} style={{ height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancel</Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
