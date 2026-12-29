import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiRequest } from '../lib/api';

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
  const [error, setError] = useState<string | null>(null);

  async function loadAnalytics() {
    setLoading(true);
    setError(null);
    try {
      setData(await apiRequest<AnalyticsData>('/writer/dashboard'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', marginBottom: 18 }}>Analytics</Text>
        <Text style={{ color: '#A19D97', marginBottom: 18 }}>Lifetime totals across your publications</Text>
        {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: '#1C1C20' }}>
            <Text accessibilityRole="alert" style={{ color: '#F4B49C' }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadAnalytics()} style={{ paddingTop: 12 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {data ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {metricLabels.map(([key, label, suffix]) => (
              <View key={key} style={{ width: '48%', minHeight: 100, borderRadius: 12, backgroundColor: '#1C1C20', borderWidth: 1, borderColor: '#29292F', padding: 14 }}>
                <Text style={{ color: '#A19D97', fontSize: 12 }}>{label}</Text>
                <Text style={{ color: 'white', fontSize: 23, fontWeight: '800', marginTop: 10 }}>
                  {key === 'avgRating' ? data.metrics[key].toFixed(1) : data.metrics[key]}{suffix}
                </Text>
                {key === 'avgRating' ? <Text style={{ color: '#A19D97', fontSize: 11, marginTop: 4 }}>{data.metrics.ratingCount} reviews</Text> : null}
              </View>
            ))}
          </View>
        ) : null}
        {!loading && !error && !data ? <Text style={{ color: '#A19D97' }}>Analytics are not available.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
