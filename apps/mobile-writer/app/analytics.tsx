import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { apiRequest } from '../lib/api';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type AnalyticsData = {
  metrics: {
    totalViews: number;
    uniqueVisitors: number;
    totalAcquisitions: number;
    totalPurchases: number;
    totalListeningHours: number;
    avgRating: number;
    ratingCount: number;
  };
  publications?: Array<{
    id: string;
    title: string;
    status: string;
    viewsCount?: number;
    purchasesCount?: number;
    acquisitionsCount?: number;
    ratingAvg?: number;
  }>;
};

const metricLabels: Array<[keyof AnalyticsData['metrics'], string, string]> = [
  ['totalViews', 'Views', ''],
  ['uniqueVisitors', 'Unique visitors', ''],
  ['totalAcquisitions', 'Acquisitions', ''],
  ['totalPurchases', 'Purchases', ''],
  ['totalListeningHours', 'Listening hours', 'h'],
  ['avgRating', 'Average rating', ''],
];

export default function AnalyticsScreen() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<AnalyticsData>('/writer/dashboard'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadAnalytics();
    }, [loadAnalytics]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadAnalytics(true)} tintColor={colors.accent} />}
      >
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 18 }}>Analytics</Text>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>Lifetime totals across your publications</Text>
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadAnalytics()} style={{ paddingTop: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {data ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {metricLabels.map(([key, label, suffix]) => (
                <View key={key} style={{ width: '48%', minHeight: 100, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
                  <Text style={{ color: colors.text, fontSize: 23, fontWeight: '800', marginTop: 10 }}>
                    {key === 'avgRating' ? data.metrics[key].toFixed(1) : data.metrics[key]}{suffix}
                  </Text>
                  {key === 'avgRating' ? <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>{data.metrics.ratingCount} reviews</Text> : null}
                </View>
              ))}
            </View>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 10 }}>By publication</Text>
            {(data.publications && data.publications.length > 0) ? data.publications.map((pub) => (
              <View key={pub.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12 }}>
                <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700' }}>{pub.title}</Text>
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                  {pub.status.replace('_', ' ')} · {pub.viewsCount ?? 0} views · {pub.purchasesCount ?? 0} sales · {pub.acquisitionsCount ?? 0} readers · ★ {Number(pub.ratingAvg ?? 0).toFixed(1)}
                </Text>
              </View>
            )) : <Text style={{ color: colors.textMuted, paddingVertical: 10 }}>No publications yet.</Text>}
          </>
        ) : null}
        {!loading && !error && !data ? <Text style={{ color: colors.textMuted }}>Analytics are not available.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
