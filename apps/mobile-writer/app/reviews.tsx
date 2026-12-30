import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type ReviewItem = {
  id: string;
  userName: string;
  targetTitle?: string;
  rating: number;
  comment: string;
  authorReply?: string;
  createdAt: string;
};

export default function ReviewsScreen() {
  const router = useRouter();
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadReviews = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ reviews: ReviewItem[] }>('/writer/dashboard');
      setReviews(data.reviews || []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load reader reviews.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadReviews();
    }, [loadReviews]),
  );

  async function sendReply(reviewId: string) {
    const reply = (replyDrafts[reviewId] || '').trim();
    if (!reply) {
      setError('Write a reply before posting.');
      return;
    }
    setSendingId(reviewId);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/reviews/${encodeURIComponent(reviewId)}/reply`, {
        method: 'POST',
        body: JSON.stringify({ reply }),
      });
      setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
      setNotice('Reply posted.');
      await loadReviews();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to post reply.');
    } finally {
      setSendingId(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadReviews(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Reader Reviews</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>Respond to feedback on your publications and author profile.</Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadReviews()} /> : null}
        {notice ? <Text style={{ color: colors.success, fontWeight: '600', marginBottom: 12 }}>{notice}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        {!loading && reviews.length === 0 ? <Text style={{ color: colors.textMuted }}>No reader reviews yet.</Text> : null}

        {reviews.map((rev) => (
          <View key={rev.id} style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>{rev.userName}</Text>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{'★'.repeat(Math.max(1, Math.min(5, rev.rating)))}</Text>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
              {rev.targetTitle || 'Publication'} · {new Date(rev.createdAt).toLocaleDateString()}
            </Text>
            <Text style={{ color: colors.text, marginTop: 8, lineHeight: 20 }}>{rev.comment}</Text>

            {rev.authorReply ? (
              <View style={{ marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: colors.accentSoft, borderLeftWidth: 3, borderLeftColor: colors.accent }}>
                <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '800' }}>YOUR REPLY</Text>
                <Text style={{ color: colors.text, fontSize: 13, marginTop: 3 }}>{rev.authorReply}</Text>
              </View>
            ) : (
              <View style={{ marginTop: 10, gap: 8 }}>
                <TextInput
                  value={replyDrafts[rev.id] || ''}
                  onChangeText={(text) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: text }))}
                  placeholder="Write a reply..."
                  placeholderTextColor={colors.iconMuted}
                  multiline
                  maxLength={600}
                  style={{ minHeight: 54, backgroundColor: colors.background, color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={sendingId === rev.id}
                  onPress={() => void sendReply(rev.id)}
                  style={{ alignSelf: 'flex-start', paddingHorizontal: 14, minHeight: 36, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: sendingId === rev.id ? 0.6 : 1 }}
                >
                  {sendingId === rev.id ? <ActivityIndicator size="small" color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800', fontSize: 12 }}>Post reply</Text>}
                </Pressable>
              </View>
            )}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
