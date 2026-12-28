import { ScrollView, Text, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function PublicationsScreen() {
  const works = [
    ["Crimson Horizon", "Published", "Ebook"],
    ["Nairobi Midnight", "In review", "Audiobook"],
    ["Olive Wisdom", "Draft", "Bundle"],
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 18 }}>
          <Text style={{ color: "white", fontSize: 28, fontWeight: "800", flex: 1 }}>Publications</Text>
          <Pressable style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="add" size={22} color="#111113" />
          </Pressable>
        </View>
        {works.map(([title, status, format]) => (
          <Pressable key={title} style={{ minHeight: 92, borderRadius: 18, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#29292F", marginBottom: 10, padding: 14, flexDirection: "row", alignItems: "center" }}>
            <View style={{ width: 58, height: 64, borderRadius: 10, backgroundColor: "#29292F", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={format === "Audiobook" ? "headset" : "book"} size={24} color="#F4B49C" />
            </View>
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={{ color: "white", fontWeight: "800", fontSize: 15 }}>{title}</Text>
              <Text style={{ color: "#A19D97", marginTop: 5 }}>{format} · {status}</Text>
            </View>
            <Ionicons name="ellipsis-horizontal" size={20} color="#777780" />
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
