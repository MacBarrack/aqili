import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type CalendarDay = { date: string; count: number; active: boolean; isToday: boolean };
type Badge = {
  id: string;
  track: 'reader' | 'writer';
  title: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  symbol: string;
  unlocked: boolean;
  progress: number;
  target: number;
};
type Mission = {
  id: string;
  track: 'reader' | 'writer';
  cadence: 'daily' | 'weekly' | 'milestone';
  title: string;
  description: string;
  progress: number;
  target: number;
  xpReward: number;
  completed: boolean;
  claimed: boolean;
};
type GamificationProfile = {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  checkedInToday: boolean;
  level: number;
  xp: number;
  nextLevelXp: number;
  levelTitle: string;
  calendarDays: CalendarDay[];
  readerBadges: Badge[];
  writerBadges: Badge[];
  missions: Mission[];
};

const SYMBOL_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  book: 'book-outline',
  flame: 'flame-outline',
  crown: 'ribbon-outline',
  headphones: 'headset-outline',
  quill: 'create-outline',
  star: 'star-outline',
  library: 'library-outline',
  mic: 'mic-outline',
  spark: 'sparkles-outline',
  trophy: 'trophy-outline',
  compass: 'compass-outline',
  heart: 'heart-outline',
};

export default function ReaderStreaksScreen() {
  const router = useRouter();
  const { user } = useReaderAuth();
  const [data, setData] = useState<GamificationProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (!user) {
      setLoading(false);
      return;
    }
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<GamificationProfile>('/gamification/me');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load streaks and badges.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function handleCheckIn() {
    setCheckingIn(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<GamificationProfile>('/gamification/checkin', { method: 'POST', body: JSON.stringify({}) });
      setData(res);
      setNotice('Checked in! Streak updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check in.');
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleClaim(missionId: string) {
    setClaimingId(missionId);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<GamificationProfile>(`/gamification/missions/${encodeURIComponent(missionId)}/claim`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setData(res);
      setNotice('Mission reward claimed!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not claim mission.');
    } finally {
      setClaimingId(null);
    }
  }

  const recentDays = data ? data.calendarDays.slice(-42) : [];
  const missions = data ? data.missions.filter((m) => m.track === 'reader') : [];
  const badges = data ? data.readerBadges : [];
  const xpPct = data ? Math.min(100, Math.round((data.xp / Math.max(1, data.nextLevelXp)) * 100)) : 0;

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
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Streaks &amp; Badges</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 16 }}>Keep your reading streak alive, claim missions, and unlock custom medallions.</Text>

        {!user ? (
          <View style={{ padding: 18, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>Sign in from Profile to track streaks and badges.</Text>
          </View>
        ) : null}

        {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
        {notice ? <Text style={{ color: colors.success, fontWeight: '700', marginBottom: 12 }}>{notice}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} /> : null}

        {data ? (
          <>
            <View style={{ padding: 18, borderRadius: 20, backgroundColor: colors.text, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Text style={{ color: colors.accentSoftFill, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>
                    LEVEL {data.level} · {data.levelTitle.toUpperCase()}
                  </Text>
                  <Text style={{ color: '#FFFFFF', fontSize: 34, fontWeight: '900', marginTop: 4 }}>
                    {data.currentStreak} day{data.currentStreak === 1 ? '' : 's'}
                  </Text>
                  <Text style={{ color: '#D4D4D4', fontSize: 12, marginTop: 2 }}>
                    Longest: {data.longestStreak}d · Total active: {data.totalActiveDays}d
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={checkingIn || data.checkedInToday}
                  onPress={() => void handleCheckIn()}
                  style={{
                    paddingHorizontal: 14,
                    minHeight: 38,
                    borderRadius: 19,
                    backgroundColor: data.checkedInToday ? colors.success : colors.accentSoftFill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: checkingIn ? 0.65 : 1,
                  }}
                >
                  {checkingIn ? (
                    <ActivityIndicator size="small" color={colors.text} />
                  ) : (
                    <Text style={{ color: data.checkedInToday ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
                      {data.checkedInToday ? 'Checked In' : 'Check In'}
                    </Text>
                  )}
                </Pressable>
              </View>
              <View style={{ height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 14, overflow: 'hidden' }}>
                <View style={{ width: `${xpPct}%`, height: '100%', backgroundColor: colors.accentSoftFill }} />
              </View>
              <Text style={{ color: '#D4D4D4', fontSize: 11, marginTop: 6 }}>
                {data.xp} / {data.nextLevelXp} XP to next level
              </Text>
            </View>

            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>6-Week Streak Calendar</Text>
            <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 18 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {recentDays.map((day) => (
                  <View
                    key={day.date}
                    accessibilityLabel={`${day.date}${day.active ? ' active' : ''}`}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      backgroundColor: day.active ? colors.accentSoftFill : '#FFFFFF',
                      borderWidth: day.isToday ? 2 : 1,
                      borderColor: day.isToday ? colors.text : day.active ? colors.accent : colors.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 9.5, fontWeight: day.isToday ? '800' : '600', color: day.active ? colors.text : colors.textMuted }}>
                      {Number(day.date.slice(-2))}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>Reader Missions</Text>
            <View style={{ gap: 10, marginBottom: 20 }}>
              {missions.map((m) => {
                const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                return (
                  <View key={m.id} style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{m.title}</Text>
                      <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 11 }}>+{m.xpReward} XP</Text>
                    </View>
                    <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 3 }}>{m.description}</Text>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border, marginTop: 10, overflow: 'hidden' }}>
                      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: m.claimed ? colors.success : colors.accentSoftFill }} />
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                      <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{m.progress} / {m.target}</Text>
                      {m.claimed ? (
                        <Text style={{ color: colors.success, fontWeight: '800', fontSize: 11.5 }}>Claimed</Text>
                      ) : m.completed ? (
                        <Pressable
                          accessibilityRole="button"
                          disabled={claimingId === m.id}
                          onPress={() => void handleClaim(m.id)}
                          style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: colors.success }}
                        >
                          <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 11.5 }}>
                            {claimingId === m.id ? 'Claiming...' : 'Claim'}
                          </Text>
                        </Pressable>
                      ) : (
                        <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: '600' }}>{m.cadence.toUpperCase()}</Text>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>

            <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>Badge Collection</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {badges.map((b) => (
                <View
                  key={b.id}
                  style={{
                    width: '48%',
                    padding: 14,
                    borderRadius: 16,
                    backgroundColor: b.unlocked ? '#FFFFFF' : colors.surface,
                    borderWidth: 1,
                    borderColor: b.unlocked ? colors.accent : colors.border,
                    opacity: b.unlocked ? 1 : 0.72,
                    alignItems: 'center',
                  }}
                >
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      backgroundColor: b.unlocked ? colors.accentSoftFill : colors.surfaceRaised,
                      borderWidth: 2,
                      borderColor: b.unlocked ? colors.text : colors.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <Ionicons name={SYMBOL_ICON[b.symbol] || 'ribbon-outline'} size={24} color={b.unlocked ? colors.text : colors.iconMuted} />
                  </View>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13, textAlign: 'center' }}>{b.title}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11, textAlign: 'center', marginTop: 3 }}>{b.description}</Text>
                  <Text style={{ color: b.unlocked ? colors.success : colors.textMuted, fontWeight: '800', fontSize: 10.5, marginTop: 6 }}>
                    {b.unlocked ? `UNLOCKED · ${b.tier.toUpperCase()}` : `${b.progress}/${b.target}`}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
