import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { apiRequest } from "../lib/api";
import { useWriterAuth } from "../context/AuthContext";
import { ErrorBanner } from "../components/ErrorBanner";
import { aqiliNativeTheme } from "../../../packages/shared/aqiliNativeTheme";

const { colors } = aqiliNativeTheme;

type WriterDashboard = {
  author?: { name?: string };
  metrics: {
    totalPublications: number;
    publishedCount: number;
    totalViews: number;
    totalAcquisitions: number;
    totalPurchases: number;
    totalListeningHours: number;
    availableUsdCents: number;
  };
  purchases: Array<{ id: string; publicationTitle: string; createdAt: string }>;
};

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
}

export default function WriterDashboard() {
  const { user } = useWriterAuth();
  const router = useRouter();
  const [dashboard, setDashboard] = useState<WriterDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<WriterDashboard>('/writer/dashboard');
      setDashboard(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load your dashboard.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard]),
  );

  const metrics = dashboard
    ? [
        ['Published', String(dashboard.metrics.publishedCount)],
        ['Views', String(dashboard.metrics.totalViews)],
        ['Purchases', String(dashboard.metrics.totalPurchases)],
        ['Available', formatCurrency(dashboard.metrics.availableUsdCents)],
      ]
    : [];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadDashboard(true)} tintColor={colors.accent} />}
      >
        <Text style={{ color: colors.accent, fontSize: 12, fontWeight: "700" }}>WRITER STUDIO</Text>
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: "800", marginBottom: 18 }}>Welcome, {dashboard?.author?.name || user?.name || 'Writer'}</Text>
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} /> : null}
        {error ? <ErrorBanner message={error} onRetry={() => void loadDashboard()} /> : null}
        {dashboard ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
              {metrics.map(([label, value]) => (
                <View key={label} style={{ width: "48%", minHeight: 105, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 14 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
                  <Text style={{ color: colors.text, fontSize: 24, fontWeight: "800", marginTop: 12 }}>{value}</Text>
                </View>
              ))}
            </View>
            <Text style={{ color: colors.textMuted, marginBottom: 18 }}>{dashboard.metrics.totalPublications} total works · {dashboard.metrics.totalAcquisitions} acquisitions · {dashboard.metrics.totalListeningHours} listening hours</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 22 }}>
              {([
                { label: "Streaks & Badges", route: "/streaks", icon: "flame-outline" },
                { label: "Audience", route: "/audience", icon: "people-outline" },
                { label: "Publications", route: "/publications", icon: "book-outline" },
                { label: "Analytics", route: "/analytics", icon: "bar-chart-outline" },
                { label: "Earnings", route: "/earnings", icon: "wallet-outline" },
                { label: "Offers", route: "/offers", icon: "pricetag-outline" },
                { label: "Reviews", route: "/reviews", icon: "chatbubbles-outline" },
                { label: "Monetization", route: "/monetization", icon: "shield-checkmark-outline" },
                { label: "Subscription", route: "/subscription", icon: "card-outline" },
                { label: "Profile", route: "/profile", icon: "person-outline" },
              ] as const).map((item) => (
                <Pressable
                  key={item.route}
                  accessibilityRole="button"
                  onPress={() => router.push(item.route)}
                  style={{ width: "48%", minHeight: 48, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }}
                >
                  <Ionicons name={item.icon} size={17} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13 }}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700", marginBottom: 10 }}>Recent activity</Text>
            {dashboard.purchases.length ? dashboard.purchases.slice(0, 5).map((purchase) => (
              <View key={purchase.id} style={{ minHeight: 58, borderBottomWidth: 1, borderBottomColor: colors.border, justifyContent: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "600" }}>{purchase.publicationTitle} was purchased</Text>
                <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>{new Date(purchase.createdAt).toLocaleDateString()}</Text>
              </View>
            )) : <Text style={{ color: colors.textMuted, paddingVertical: 16 }}>No purchases yet</Text>}
          </>
        ) : null}
        {!loading && !error && !dashboard ? <Text style={{ color: colors.textMuted }}>Dashboard data is not available.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
