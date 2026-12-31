import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type Follower = {
  userId: string;
  name: string;
  initials: string;
  emailMasked: string;
  followedAt: string;
  booksOwned: number;
};

type TopReader = {
  userId: string;
  name: string;
  initials: string;
  emailMasked: string;
  purchasesCount: number;
  ownedCount: number;
  spentUsdCents: number;
  avgProgressPct: number;
  lastActivityAt: string;
};

export default function WriterAudienceScreen() {
  const router = useRouter();
  const [followers, setFollowers] = useState<Follower[]>([]);
  const [topReaders, setTopReaders] = useState<TopReader[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ followers?: Follower[]; topReaders?: TopReader[] }>('/writer/dashboard');
      setFollowers(res.followers || []);
      setTopReaders(res.topReaders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load followers and top readers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Audience</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 16 }}>Your followers and most engaged readers across all published works.</Text>

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} /> : null}

        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
          Top Readers ({topReaders.length})
        </Text>
        {!loading && topReaders.length === 0 ? (
          <Text style={{ color: colors.textMuted, marginBottom: 18 }}>No reader activity yet.</Text>
        ) : (
          <View style={{ gap: 10, marginBottom: 22 }}>
            {topReaders.map((r, idx) => (
              <View key={r.userId} style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: idx === 0 ? colors.accent : colors.border, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: idx === 0 ? colors.accentSoftFill : colors.text, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: idx === 0 ? colors.text : '#FFFFFF', fontWeight: '800', fontSize: 13 }}>{r.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '800' }}>{idx + 1}. {r.name}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{r.emailMasked}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 2 }}>
                    {r.ownedCount} owned · {r.purchasesCount} bought · {r.avgProgressPct}% read
                  </Text>
                </View>
                <Text style={{ color: colors.success, fontWeight: '800', fontSize: 12.5 }}>
                  ${(r.spentUsdCents / 100).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>
          Followers ({followers.length})
        </Text>
        {!loading && followers.length === 0 ? (
          <Text style={{ color: colors.textMuted }}>No followers yet.</Text>
        ) : (
          <View style={{ gap: 10 }}>
            {followers.map((f) => (
              <View key={f.userId} style={{ padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentSoftFill, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>{f.initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>{f.name}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{f.emailMasked}</Text>
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '600' }}>
                  {f.booksOwned} book{f.booksOwned === 1 ? '' : 's'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
