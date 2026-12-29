import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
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

  useEffect(() => {
    let cancelled = false;

    async function loadPublications() {
      try {
        const data = await apiRequest<{ publications: Publication[] }>('/publications');
        if (!cancelled) setPublications(data.publications);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Could not load publications.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPublications();
    return () => {
      cancelled = true;
    };
  }, []);

  const featured = publications.filter((item) => item.format !== "ebook")[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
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
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: featured.id } })} style={{ borderRadius: 16, padding: 18, minHeight: 180, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#2C2C32", marginBottom: 24 }}>
            <View style={{ flexDirection: "row", flex: 1 }}>
              <View style={{ flex: 1, justifyContent: "flex-end" }}>
                <Text style={{ color: "#F4B49C", fontSize: 11, fontWeight: "700" }}>FEATURED TITLE</Text>
                <Text style={{ color: "white", fontSize: 22, fontWeight: "800", marginTop: 6 }}>{featured.title}</Text>
                <Text style={{ color: "#B5B5B5", marginTop: 4 }}>{featured.authorName}</Text>
              </View>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#F4B49C", alignSelf: "flex-end", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="arrow-forward" size={21} color="#111113" />
              </View>
            </View>
          </Pressable>
        ) : null}

        <Text style={{ color: "white", fontSize: 18, fontWeight: "800", marginBottom: 12 }}>For you</Text>
        {loadError ? (
          <Text accessibilityRole="alert" style={{ color: "#F4B49C", marginBottom: 12 }}>
            {loadError}
          </Text>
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
