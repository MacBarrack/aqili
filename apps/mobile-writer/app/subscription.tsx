import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type PackagePlan = {
  id: string;
  code: string;
  name: string;
  tagline?: string;
  priceUsdCents: number;
  priceKesCents?: number;
  trialDays: number;
  features?: string[];
};

type SubscriptionInfo = {
  packageId: string;
  packageCode: string;
  packageName: string;
  status: string;
  currentPeriodEnd: string;
};

export default function SubscriptionScreen() {
  const router = useRouter();
  const [packages, setPackages] = useState<PackagePlan[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadSubscription = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [boot, dash] = await Promise.all([
        apiRequest<{ packages: PackagePlan[] }>('/bootstrap'),
        apiRequest<{ subscription?: SubscriptionInfo | null }>('/writer/dashboard'),
      ]);
      setPackages(boot.packages || []);
      setSubscription(dash.subscription || null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load studio subscription.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSubscription();
    }, [loadSubscription]),
  );

  async function startTrial(pkg: PackagePlan) {
    setStartingId(pkg.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/writer/subscription', {
        method: 'POST',
        body: JSON.stringify({ packageId: pkg.id, packageCode: pkg.code, startTrial: true }),
      });
      setNotice(`Started ${pkg.trialDays}-day free trial for ${pkg.name}.`);
      await loadSubscription();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Paid upgrades are completed via Paystack on AQILI Web.');
    } finally {
      setStartingId(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadSubscription(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', flex: 1 }}>Studio Subscription</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>
          Manage your AQILI Writer Studio plan and trial status.
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadSubscription()} /> : null}
        {notice ? <Text style={{ color: colors.success, fontWeight: '600', marginBottom: 12 }}>{notice}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}

        {subscription ? (
          <View style={{ padding: 16, borderRadius: 14, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, marginBottom: 18 }}>
            <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>ACTIVE PLAN · {subscription.status.toUpperCase()}</Text>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{subscription.packageName}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 4 }}>
              Current period ends {new Date(subscription.currentPeriodEnd).toLocaleDateString()}
            </Text>
          </View>
        ) : null}

        {packages.map((pkg) => {
          const isCurrent = subscription?.packageId === pkg.id;
          return (
            <View key={pkg.id} style={{ padding: 16, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: isCurrent ? colors.accent : colors.border, marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>{pkg.name}</Text>
                <Text style={{ color: colors.accent, fontSize: 17, fontWeight: '800' }}>
                  ${(pkg.priceUsdCents / 100).toFixed(2)}/mo
                </Text>
              </View>
              {pkg.tagline ? <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 4 }}>{pkg.tagline}</Text> : null}
              {(pkg.features || []).slice(0, 5).map((feat) => (
                <Text key={feat} style={{ color: colors.text, fontSize: 12.5, marginTop: 6 }}>• {feat}</Text>
              ))}
              {isCurrent ? (
                <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12, marginTop: 12 }}>Current plan</Text>
              ) : !subscription && pkg.trialDays > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  disabled={startingId === pkg.id}
                  onPress={() => void startTrial(pkg)}
                  style={{ minHeight: 42, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 12 }}
                >
                  {startingId === pkg.id ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Start {pkg.trialDays}-day free trial</Text>}
                </Pressable>
              ) : (
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 12 }}>
                  Complete paid plan upgrades via Paystack on AQILI Web.
                </Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
