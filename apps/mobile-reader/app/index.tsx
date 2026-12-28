import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Audio } from "expo-av";

type Publication = {
  id: string;
  title: string;
  authorName: string;
  format: "ebook" | "audiobook" | "bundle";
  coverImage?: string;
  coverStorageKey?: string;
  isFree?: boolean;
};

const API_URL = process.env.EXPO_PUBLIC_AQILI_API_URL?.replace(/\/+$/, "");

export default function ReaderHome() {
  const [publications, setPublications] = useState<Publication[]>([]);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadPublications() {
      if (!API_URL) {
        setLoadError("Set EXPO_PUBLIC_AQILI_API_URL to connect to AQILI.");
        return;
      }

      try {
        const response = await fetch(`${API_URL}/api/v1/publications`);
        if (!response.ok) throw new Error(`AQILI API returned ${response.status}.`);
        const data: unknown = await response.json();
        if (
          typeof data !== "object" ||
          data === null ||
          !("publications" in data) ||
          !Array.isArray(data.publications)
        ) {
          throw new Error("AQILI API returned an invalid publications response.");
        }
        if (!cancelled) setPublications(data.publications);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : "Could not load publications.");
        }
      }
    }

    void loadPublications();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => () => { if (sound) void sound.unloadAsync(); }, [sound]);

  async function togglePreview(pub: Publication) {
    if (playing && sound) {
      await sound.pauseAsync();
      setPlaying(false);
      return;
    }
    if (sound) await sound.unloadAsync();
    const uri = pub.coverStorageKey ? `${API_URL}/uploads/${pub.coverStorageKey}` : undefined;
    if (!uri) return;
    const nextSound = new Audio.Sound();
    await nextSound.loadAsync({ uri }, { shouldPlay: true });
    setSound(nextSound);
    setPlaying(true);
  }

  const featured = publications.filter((item) => item.format !== "ebook")[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <View>
            <Text style={{ color: "#A19D97", fontSize: 13 }}>Good evening</Text>
            <Text style={{ color: "white", fontSize: 26, fontWeight: "800" }}>Illuminate your mind</Text>
          </View>
          <Pressable style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="notifications-outline" size={20} color="#111113" />
          </Pressable>
        </View>

        {featured ? (
          <Pressable onPress={() => void togglePreview(featured)} style={{ borderRadius: 24, padding: 18, minHeight: 220, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#2C2C32", marginBottom: 24 }}>
            <View style={{ flexDirection: "row", flex: 1 }}>
              <View style={{ flex: 1, justifyContent: "flex-end" }}>
                <Text style={{ color: "#F4B49C", fontSize: 11, fontWeight: "700" }}>FEATURED AUDIO</Text>
                <Text style={{ color: "white", fontSize: 22, fontWeight: "800", marginTop: 6 }}>{featured.title}</Text>
                <Text style={{ color: "#B5B5B5", marginTop: 4 }}>{featured.authorName}</Text>
              </View>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "#F4B49C", alignSelf: "flex-end", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name={playing ? "pause" : "play"} size={24} color="#111113" />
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
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {publications.slice(0, 8).map((pub) => (
            <Pressable key={pub.id} style={{ width: "48%", marginBottom: 8 }}>
              <View style={{ aspectRatio: 1, borderRadius: 18, backgroundColor: "#242428", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                {pub.coverImage ? <Image source={{ uri: pub.coverImage }} style={{ width: "100%", height: "100%", borderRadius: 18 }} /> : <Ionicons name={pub.format === "ebook" ? "book" : "headset"} size={42} color="#F4B49C" />}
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
