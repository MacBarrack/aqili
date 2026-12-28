import { ScrollView, Text, View, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const sections = ["Purchased", "Free", "Saved", "Wishlists", "Collections", "Listening history"];

export default function LibraryScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: "white", fontSize: 28, fontWeight: "800", marginBottom: 18 }}>My library</Text>
        {sections.map((section, index) => (
          <Pressable key={section} style={{ height: 64, borderRadius: 18, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#29292F", marginBottom: 10, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" }}>
            <Ionicons name={index < 2 ? "book-outline" : "bookmark-outline"} size={22} color="#F4B49C" />
            <Text style={{ color: "white", flex: 1, marginLeft: 12, fontWeight: "700" }}>{section}</Text>
            <Ionicons name="chevron-forward" size={18} color="#777780" />
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
