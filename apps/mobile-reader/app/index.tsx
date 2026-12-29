import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { apiRequest, resolveAssetUrl } from "../lib/api";

type Publication = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  format: "ebook" | "audiobook" | "bundle";
  coverUrl?: string;
  isFree?: boolean;
};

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
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadPublications(true)} tintColor="#F4B49C" />}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <View>
            <Text style={{ color: "#A19D97", fontSize: 13 }}>Good evening</Text>
            <Text style={{ color: "white", fontSize: 26, fontWeight: "800" }}>Illuminate your mind</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open account" onPress={() => router.push('/profile')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="person-outline" size={20} color="#111113" />
          </Pressable>
        </View>

        {featured ? (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: featured.id } })} style={{ borderRadius: 16, padding: 18, minHeight: 180, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#2C2C32", marginBottom: 20 }}>
            <View style={{ flexDirection: "row", flex: 1, gap: 14, alignItems: "center" }}>
              {featuredCover ? (
                <Image source={{ uri: featuredCover }} style={{ width: 92, height: 132, borderRadius: 10, backgroundColor: "#242428" }} />
              ) : null}
              <View style={{ flex: 1, justifyContent: "space-between", alignSelf: "stretch" }}>
                <View>
                  <Text style={{ color: "#F4B49C", fontSize: 11, fontWeight: "700" }}>FEATURED TITLE</Text>
                  <Text numberOfLines={2} style={{ color: "white", fontSize: 21, fontWeight: "800", marginTop: 6 }}>{featured.title}</Text>
                  <Text numberOfLines={1} style={{ color: "#B5B5B5", marginTop: 4 }}>{featured.authorName}</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 }}>
                  <Text style={{ color: "#A19D97", fontSize: 12, fontWeight: "600" }}>{featured.format === "ebook" ? "Ebook" : featured.format === "audiobook" ? "Audiobook" : "Bundle"}{featured.isFree ? " · Free" : ""}</Text>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center" }}>
                    <Ionicons name="arrow-forward" size={19} color="#111113" />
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
              style={{ flex: 1, minHeight: 40, borderRadius: 10, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#2C2C32", alignItems: "center", justifyContent: "center" }}
            >
              <Text style={{ color: "white", fontSize: 12, fontWeight: "700" }}>{item.label}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={{ color: "white", fontSize: 18, fontWeight: "800", marginBottom: 12 }}>For you</Text>
        {loadError ? (
          <View style={{ marginBottom: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <Text accessibilityRole="alert" style={{ color: "#F4B49C", flex: 1 }}>{loadError}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadPublications()} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: "#F4B49C" }}>
              <Text style={{ color: "#F4B49C", fontWeight: "700", fontSize: 12 }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {loading ? <Text style={{ color: "#A19D97", marginBottom: 12 }}>Loading publications...</Text> : null}
        {!loading && !loadError && publications.length === 0 ? <Text style={{ color: "#A19D97", marginBottom: 12 }}>No published works are available yet.</Text> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {publications.slice(0, 8).map((pub) => (
            <Pressable key={pub.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: pub.id } })} style={{ width: "48%", marginBottom: 8 }}>
              <View style={{ aspectRatio: 1, borderRadius: 18, backgroundColor: "#242428", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                {resolveAssetUrl(pub.coverUrl) ? <Image source={{ uri: resolveAssetUrl(pub.coverUrl) }} style={{ width: "100%", height: "100%", borderRadius: 18 }} /> : <Ionicons name={pub.format === "ebook" ? "book" : "headset"} size={42} color="#F4B49C" />}
              </View>
              <Text numberOfLines={1} style={{ color: "white", fontWeight: "700" }}>{pub.title}</Text>
              <Text numberOfLines={1} style={{ color: "#A19D97", fontSize: 12, marginTop: 2 }}>{pub.authorName}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
