import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type Nominee = {
  id: string;
  name: string;
  headline?: string;
  initials?: string;
  avatarUrl?: string;
  avatarBg?: string;
  votes: number;
  amountRaisedUsdCents?: number;
  amountRaisedKesCents?: number;
};

type AwardItem = {
  id: string;
  title: string;
  category?: string;
  season?: string;
  description?: string;
  status: string;
  votePriceUsdCents: number;
  votePriceKesCents: number;
  totalVotes: number;
  userVotedAuthorId?: string;
  userVotesCount?: number;
  nominees: Nominee[];
};

export default function AwardsScreen() {
  const router = useRouter();
  const { user } = useReaderAuth();
  const [awards, setAwards] = useState<AwardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [votingKey, setVotingKey] = useState<string | null>(null);

  const loadAwards = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ awards: AwardItem[] }>('/awards');
      setAwards(data.awards || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load AQILI Awards.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAwards();
  }, [loadAwards]);

  async function castVote(award: AwardItem, authorId: string, authorName: string) {
    if (!user) {
      setNotice('Sign in from Profile to vote for your favorite author.');
      return;
    }
    const key = `${award.id}:${authorId}`;
    setVotingKey(key);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/awards/${encodeURIComponent(award.id)}/vote`, {
        method: 'POST',
        body: JSON.stringify({
          authorId,
          votesCount: 1,
          currency: user.preferredCurrency === 'KES' ? 'KES' : 'USD',
          paymentMethod: user.preferredCurrency === 'KES' ? 'paystack_mpesa' : 'paystack_card',
        }),
      });
      setNotice(`Vote recorded for ${authorName} in ${award.title}.`);
      await loadAwards();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vote checkout is completed on the AQILI web portal.');
    } finally {
      setVotingKey(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadAwards(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>AQILI Awards</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>
          Celebrate standout African authors and see live community standings.
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadAwards()} /> : null}
        {notice ? (
          <View style={{ padding: 12, borderRadius: 10, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.success, marginBottom: 14 }}>
            <Text style={{ color: colors.success, fontWeight: '600', fontSize: 13 }}>{notice}</Text>
          </View>
        ) : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} /> : null}

        {!loading && awards.length === 0 && !error ? (
          <Text style={{ color: colors.textMuted }}>No active award categories yet.</Text>
        ) : null}

        {awards.map((award) => {
          const sortedNominees = [...(award.nominees || [])].sort((a, b) => b.votes - a.votes);
          const priceLabel = user?.preferredCurrency === 'KES'
            ? `KES ${Math.round((award.votePriceKesCents || 2000) / 100)}`
            : `$${((award.votePriceUsdCents || 200) / 100).toFixed(2)}`;
          return (
            <View
              key={award.id}
              style={{
                padding: 16,
                borderRadius: 16,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                marginBottom: 16,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>
                  {(award.category || 'LITERARY AWARD').toUpperCase()} · {award.status.toUpperCase()}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }}>
                  {award.totalVotes} vote{award.totalVotes === 1 ? '' : 's'}
                </Text>
              </View>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{award.title}</Text>
              {award.description ? (
                <Text style={{ color: colors.textMuted, fontSize: 13, marginTop: 4, lineHeight: 19 }}>{award.description}</Text>
              ) : null}
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6, marginBottom: 12 }}>
                {priceLabel} per vote{award.userVotesCount ? ` · You cast ${award.userVotesCount}` : ''}
              </Text>

              {sortedNominees.map((nominee, idx) => {
                const avatarUri = resolveAssetUrl(nominee.avatarUrl);
                const share = award.totalVotes > 0 ? Math.round((nominee.votes / award.totalVotes) * 100) : 0;
                const isVoting = votingKey === `${award.id}:${nominee.id}`;
                return (
                  <View
                    key={nominee.id}
                    style={{
                      paddingVertical: 10,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <Text style={{ color: idx === 0 ? colors.accent : colors.textMuted, fontWeight: '800', width: 20 }}>
                      #{idx + 1}
                    </Text>
                    {avatarUri ? (
                      <Image source={{ uri: avatarUri }} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surfaceRaised }} />
                    ) : (
                      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: nominee.avatarBg || colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 13 }}>{nominee.initials || 'AQ'}</Text>
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700' }}>{nominee.name}</Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>{nominee.votes} votes ({share}%)</Text>
                      <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.surfaceRaised, marginTop: 5, overflow: 'hidden' }}>
                        <View style={{ height: '100%', width: `${Math.max(share, 2)}%`, backgroundColor: idx === 0 ? colors.accent : colors.border }} />
                      </View>
                    </View>
                    {award.status === 'open' ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={Boolean(votingKey)}
                        onPress={() => void castVote(award, nominee.id, nominee.name)}
                        style={{
                          paddingHorizontal: 12,
                          minHeight: 34,
                          borderRadius: 8,
                          backgroundColor: colors.accentSoft,
                          borderWidth: 1,
                          borderColor: colors.accent,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isVoting ? (
                          <ActivityIndicator size="small" color={colors.accent} />
                        ) : (
                          <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 12 }}>Vote</Text>
                        )}
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
