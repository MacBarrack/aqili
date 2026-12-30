import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { apiRequest, resolveAssetUrl } from "../lib/api";
import { ErrorBanner } from "../components/ErrorBanner";
import { aqiliNativeTheme } from "../../../packages/shared/aqiliNativeTheme";

type Publication = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  format: "ebook" | "audiobook" | "bundle";
  coverUrl?: string;
  isFree?: boolean;
};

const { colors } = aqiliNativeTheme;

export default function ReaderHome() {
  const router = useRouter();
  const [publications, setPublications] = useState<Publication[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadPublications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadError(null);
    try {
      const data = await apiRequest<{ publications: Publication[] }>('/publications');
      setPublications(data.publications);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load publications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPublications();
  }, [loadPublications]);

  const featured = publications.find((item) => item.format !== "ebook") || publications[0];
  const featuredCover = resolveAssetUrl(featured?.coverUrl);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadPublications(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <View>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>Welcome to AQILI</Text>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: "800" }}>Illuminate your mind</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => router.push('/profile')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="person-outline" size={20} color={colors.accentInk} />
          </Pressable>
        </View>

        {featured ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: featured.id } })} style={{ borderRadius: 16, padding: 18, minHeight: 180, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 20 }}>
            <View style={{ flexDirection: "row", flex: 1, gap: 14, alignItems: "center" }}>
              {featuredCover ? (
                <Image source={{ uri: featuredCover }} style={{ width: 92, height: 132, borderRadius: 10, backgroundColor: colors.surfaceRaised }} />
              ) : null}
              <View style={{ flex: 1, justifyContent: "space-between", alignSelf: "stretch" }}>
                <View>
                  <Text style={{ color: colors.accent, fontSize: 11, fontWeight: "700" }}>FEATURED TITLE</Text>
                  <Text numberOfLines={2} style={{ color: colors.text, fontSize: 21, fontWeight: "800", marginTop: 6 }}>{featured.title}</Text>
                  <Text numberOfLines={1} style={{ color: colors.textMuted, marginTop: 4 }}>{featured.authorName}</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>{featured.format === "ebook" ? "Ebook" : featured.format === "audiobook" ? "Audiobook" : "Bundle"}{featured.isFree ? " · Free" : ""}</Text>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="arrow-forward" size={19} color={colors.accentInk} />
                  </View>
                </View>
              </View>
            </View>
          </Pressable>
        ) : null}

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 22 }}>
          {[
            { label: "Ebooks", params: { format: "ebook" } },
            { label: "Audiobooks", params: { format: "audiobook" } },
            { label: "Free", params: { price: "free" } },
          ].map((item) => (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/discover', params: item.params })}
              style={{ flex: 1, minHeight: 40, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: "row", gap: 8, marginBottom: 22 }}>
          {[
            { label: "Awards", icon: "trophy-outline" as const, route: "/awards" as const },
            { label: "Ads $21/mo", icon: "megaphone-outline" as const, route: "/advertise" as const },
            { label: "Support", icon: "help-buoy-outline" as const, route: "/support" as const },
          ].map((tile) => (
            <Pressable
              key={tile.label}
              accessibilityRole="button"
              onPress={() => router.push(tile.route)}
              style={{ flex: 1, minHeight: 54, borderRadius: 12, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 6, paddingHorizontal: 8 }}
            >
              <Ionicons name={tile.icon} size={15} color={colors.accent} />
              <Text numberOfLines={1} style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>{tile.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800", marginBottom: 12 }}>For you</Text>
        {loadError ? <ErrorBanner message={loadError} onRetry={() => void loadPublications()} /> : null}
        {loading ? <Text style={{ color: colors.textMuted, marginBottom: 12 }}>Loading publications...</Text> : null}
        {!loading && !loadError && publications.length === 0 ? <Text style={{ color: colors.textMuted, marginBottom: 12 }}>No published works are available yet.</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {publications.slice(0, 8).map((pub) => (
            <Pressable key={pub.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: pub.id } })} style={{ width: "48%", marginBottom: 8 }}>
              <View style={{ aspectRatio: 1, borderRadius: 18, backgroundColor: colors.surfaceRaised, alignItems: "center", justifyContent: "center", marginBottom: 8, borderWidth: 1, borderColor: colors.border }}>
                {resolveAssetUrl(pub.coverUrl) ? <Image source={{ uri: resolveAssetUrl(pub.coverUrl) }} style={{ width: "100%", height: "100%", borderRadius: 18 }} /> : <Ionicons name={pub.format === "ebook" ? "book" : "headset"} size={42} color={colors.accent} />}
              </View>
              <Text numberOfLines={1} style={{ color: colors.text, fontWeight: "700" }}>{pub.title}</Text>
              <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{pub.authorName}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
