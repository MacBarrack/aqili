import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type Publication = {
  id: string;
  title: string;
  isFree: boolean;
  priceUsdCents: number;
};

type OfferItem = {
  id: string;
  publicationId: string;
  publicationTitle: string;
  title: string;
  discountType: 'percent' | 'fixed_usd_cents';
  discountValue: number;
  status: 'active' | 'paused' | 'ended';
  endsAt: string;
  redemptionsCount: number;
  revenueUsdCents: number;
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

export default function OffersScreen() {
  const router = useRouter();
  const [publications, setPublications] = useState<Publication[]>([]);
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [selectedPubId, setSelectedPubId] = useState('');
  const [title, setTitle] = useState('Limited Reader Offer');
  const [percentOff, setPercentOff] = useState('20');
  const [durationDays, setDurationDays] = useState('14');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOffers = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ publications: Publication[]; offers: OfferItem[] }>('/writer/dashboard');
      const paidPubs = (data.publications || []).filter((p) => !p.isFree);
      setPublications(paidPubs);
      setOffers(data.offers || []);
      setSelectedPubId((prev) => (prev && paidPubs.some((p) => p.id === prev) ? prev : paidPubs[0]?.id || ''));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load offers.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOffers();
    }, [loadOffers]),
  );

  async function createOffer() {
    const pct = Number(percentOff);
    const days = Number(durationDays);
    if (!selectedPubId) {
      setError('Select one of your paid publications.');
      return;
    }
    if (!Number.isFinite(pct) || pct <= 0 || pct > 85) {
      setError('Discount percentage must be between 1% and 85%.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/offers', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: selectedPubId,
          title: title.trim() || 'Limited Reader Offer',
          discountType: 'percent',
          discountValue: Math.round(pct),
          durationDays: Number.isFinite(days) && days >= 1 ? Math.round(days) : 14,
        }),
      });
      setNotice('Promotional offer created and live.');
      await loadOffers();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to create offer.');
    } finally {
      setSaving(false);
    }
  }

  async function updateOfferStatus(offerId: string, status: 'active' | 'paused' | 'ended') {
    setError(null);
    try {
      await apiRequest(`/offers/${encodeURIComponent(offerId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setNotice(`Offer marked ${status}.`);
      await loadOffers();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update offer.');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadOffers(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Offers &amp; Discounts</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>Run time-limited discounts on your paid ebooks and audiobooks.</Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadOffers()} /> : null}
        {notice ? <Text style={{ color: colors.success, fontWeight: '600', marginBottom: 12 }}>{notice}</Text> : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 16 }} /> : null}

        {publications.length > 0 ? (
          <View style={{ padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 20 }}>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 10 }}>New Percentage Offer</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 12 }}>
              {publications.map((pub) => {
                const active = pub.id === selectedPubId;
                return (
                  <Pressable
                    key={pub.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelectedPubId(pub.id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: active ? colors.accent : colors.background,
                      borderWidth: 1,
                      borderColor: active ? colors.accent : colors.border,
                    }}
                  >
                    <Text numberOfLines={1} style={{ color: active ? colors.accentInk : colors.text, fontWeight: '700', fontSize: 12, maxWidth: 180 }}>
                      {pub.title}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Offer title</Text>
            <TextInput value={title} onChangeText={setTitle} maxLength={60} style={{ ...inputStyle, backgroundColor: colors.background }} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Discount (%)</Text>
                <TextInput value={percentOff} onChangeText={setPercentOff} keyboardType="number-pad" style={{ ...inputStyle, backgroundColor: colors.background }} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Duration (days)</Text>
                <TextInput value={durationDays} onChangeText={setDurationDays} keyboardType="number-pad" style={{ ...inputStyle, backgroundColor: colors.background }} />
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={saving}
              onPress={() => void createOffer()}
              style={{ minHeight: 46, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}
            >
              {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Launch Offer</Text>}
            </Pressable>
          </View>
        ) : !loading ? (
          <Text style={{ color: colors.textMuted, marginBottom: 18 }}>Publish a paid title first to create promotional offers.</Text>
        ) : null}

        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 10 }}>Your offers ({offers.length})</Text>
        {offers.map((offer) => (
          <View key={offer.id} style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{offer.title}</Text>
              <Text style={{ color: offer.status === 'active' ? colors.success : colors.textMuted, fontSize: 11.5, fontWeight: '800' }}>
                {offer.status.toUpperCase()}
              </Text>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 3 }}>
              {offer.publicationTitle} · {offer.discountType === 'percent' ? `${offer.discountValue}% off` : `$${(offer.discountValue / 100).toFixed(2)} off`}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
              {offer.redemptionsCount} redemptions · ${(offer.revenueUsdCents / 100).toFixed(2)} revenue · Ends {new Date(offer.endsAt).toLocaleDateString()}
            </Text>
            {offer.status !== 'ended' ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void updateOfferStatus(offer.id, offer.status === 'active' ? 'paused' : 'active')}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent }}
                >
                  <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>
                    {offer.status === 'active' ? 'Pause' : 'Resume'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void updateOfferStatus(offer.id, 'ended')}
                  style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}
                >
                  <Text style={{ color: colors.textMuted, fontWeight: '700', fontSize: 12 }}>End offer</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
        {!loading && offers.length === 0 ? <Text style={{ color: colors.textMuted }}>No offers created yet.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
