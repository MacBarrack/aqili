import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type AdPlan = {
  id: string;
  code: string;
  name: string;
  description: string;
  placement: string;
  durationDays: number;
  priceUsdCents: number;
  priceKesCents: number;
  features?: string[];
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

export default function AdvertiseScreen() {
  const router = useRouter();
  const { user } = useReaderAuth();
  const [plans, setPlans] = useState<AdPlan[]>([]);
  const [adsEnabled, setAdsEnabled] = useState(true);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [advertiserName, setAdvertiserName] = useState(user?.name || '');
  const [advertiserEmail, setAdvertiserEmail] = useState(user?.email || '');
  const [companyName, setCompanyName] = useState('');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [targetUrl, setTargetUrl] = useState('https://');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadPlans = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ adsEnabled: boolean; plans: AdPlan[] }>('/ads/plans');
      setAdsEnabled(data.adsEnabled !== false);
      const list = data.plans || [];
      setPlans(list);
      setSelectedPlanId((current) => {
        if (current && list.some((p) => p.id === current)) return current;
        const starter = list.find((p) => p.code === 'starter_monthly') || list[0];
        return starter?.id || '';
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load advertising packages.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  useEffect(() => {
    if (user) {
      setAdvertiserName((prev) => prev || user.name);
      setAdvertiserEmail((prev) => prev || user.email);
    }
  }, [user]);

  const currency = user?.preferredCurrency === 'KES' ? 'KES' : 'USD';
  const selectedPlan = plans.find((p) => p.id === selectedPlanId);

  async function submitBooking() {
    if (!selectedPlanId) {
      setError('Select an advertising package first.');
      return;
    }
    if (!advertiserName.trim() || !advertiserEmail.trim() || !companyName.trim() || !headline.trim()) {
      setError('Complete your name, email, brand name, and headline.');
      return;
    }
    if (!/^https?:\/\//i.test(targetUrl.trim())) {
      setError('Enter a valid destination URL starting with https:// or http://.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ campaign: { paymentReference: string; planName: string } }>('/ads/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlanId,
          advertiserName: advertiserName.trim(),
          advertiserEmail: advertiserEmail.trim(),
          companyName: companyName.trim(),
          headline: headline.trim(),
          summary: summary.trim(),
          targetUrl: targetUrl.trim(),
          currency,
          paymentMethod: currency === 'KES' ? 'paystack_mpesa' : 'paystack_card',
        }),
      });
      setNotice(`Campaign booked for "${res.campaign.planName}". Ref: ${res.campaign.paymentReference}. Our team will review and activate it shortly.`);
      setCompanyName('');
      setHeadline('');
      setSummary('');
      setTargetUrl('https://');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to submit campaign booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadPlans(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Advertise on AQILI</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>
          Promote books, podcasts, or brands to engaged readers &amp; listeners from $21/month.
        </Text>

        {error ? <ErrorBanner message={error} onRetry={() => void loadPlans()} /> : null}
        {notice ? (
          <View style={{ padding: 12, borderRadius: 10, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.success, marginBottom: 14 }}>
            <Text style={{ color: colors.success, fontWeight: '600', fontSize: 13 }}>{notice}</Text>
          </View>
        ) : null}
        {!adsEnabled ? (
          <Text style={{ color: colors.textMuted, marginBottom: 14 }}>Advertising bookings are temporarily paused.</Text>
        ) : null}
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}

        <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>1. Choose a package</Text>
        {plans.map((plan) => {
          const isSelected = plan.id === selectedPlanId;
          const isStarter = plan.code === 'starter_monthly';
          const priceLabel = currency === 'KES'
            ? `KES ${Math.round(plan.priceKesCents / 100).toLocaleString()}`
            : `$${(plan.priceUsdCents / 100).toFixed(0)}`;
          return (
            <Pressable
              key={plan.id}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedPlanId(plan.id)}
              style={{
                padding: 14,
                borderRadius: 14,
                backgroundColor: isSelected ? colors.accentSoft : colors.surface,
                borderWidth: isSelected ? 2 : 1,
                borderColor: isSelected ? colors.accent : colors.border,
                marginBottom: 10,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, flex: 1 }}>
                  {plan.name}
                </Text>
                <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 16 }}>
                  {priceLabel}
                </Text>
              </View>
              <Text style={{ color: colors.accent, fontSize: 11, fontWeight: '700', marginTop: 3 }}>
                {isStarter ? 'BEST ENTRY · ' : ''}{plan.durationDays} days · {plan.placement.replace(/_/g, ' ')}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 4, lineHeight: 18 }}>
                {plan.description}
              </Text>
            </Pressable>
          );
        })}

        {plans.length > 0 && adsEnabled ? (
          !user ? (
            <View
              style={{
                marginTop: 14,
                padding: 18,
                borderRadius: 14,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800', marginBottom: 6 }}>
                Sign in required to book an ad
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 14 }}>
                Advertising campaigns must be linked to an AQILI account so you can track editorial review and billing receipts.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/profile')}
                style={{
                  minHeight: 46,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: colors.accentInk, fontWeight: '800', fontSize: 14 }}>
                  Sign In or Create Account
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ marginTop: 14 }}>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800', marginBottom: 10 }}>2. Campaign details</Text>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Your name</Text>
              <TextInput value={advertiserName} onChangeText={setAdvertiserName} placeholder="Jane Doe" placeholderTextColor={colors.iconMuted} style={inputStyle} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Contact email</Text>
              <TextInput value={advertiserEmail} onChangeText={setAdvertiserEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@brand.com" placeholderTextColor={colors.iconMuted} style={inputStyle} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Brand or author name</Text>
              <TextInput value={companyName} onChangeText={setCompanyName} placeholder="Savannah Books" placeholderTextColor={colors.iconMuted} style={inputStyle} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Ad headline</Text>
              <TextInput value={headline} onChangeText={setHeadline} maxLength={120} placeholder="New audiobook out now" placeholderTextColor={colors.iconMuted} style={inputStyle} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Short copy (optional)</Text>
              <TextInput value={summary} onChangeText={setSummary} multiline maxLength={400} textAlignVertical="top" placeholder="Tell readers what makes it special..." placeholderTextColor={colors.iconMuted} style={{ ...inputStyle, minHeight: 78 }} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Destination URL</Text>
              <TextInput value={targetUrl} onChangeText={setTargetUrl} autoCapitalize="none" keyboardType="url" placeholder="https://example.com" placeholderTextColor={colors.iconMuted} style={inputStyle} />

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => void submitBooking()}
                style={{
                  minHeight: 50,
                  borderRadius: 12,
                  backgroundColor: colors.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 6,
                  opacity: submitting ? 0.6 : 1,
                }}
              >
                {submitting ? (
                  <ActivityIndicator color={colors.accentInk} />
                ) : (
                  <Text style={{ color: colors.accentInk, fontWeight: '800', fontSize: 15 }}>
                    Book {selectedPlan ? selectedPlan.name : 'Campaign'}
                  </Text>
                )}
              </Pressable>
            </View>
          )
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
