import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const categories = ["Fiction", "Business", "Biography", "Poetry", "History", "Science"];

export default function DiscoverScreen() {
  const [query, setQuery] = useState("");
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: "white", fontSize: 28, fontWeight: "800", marginBottom: 16 }}>Discover</Text>
        <View style={{ height: 52, borderRadius: 16, backgroundColor: "#1C1C20", flexDirection: "row", alignItems: "center", paddingHorizontal: 14, marginBottom: 20 }}>
          <Ionicons name="search" size={20} color="#A19D97" />
          <TextInput value={query} onChangeText={setQuery} placeholder="Books, audiobooks, authors" placeholderTextColor="#777780" style={{ flex: 1, color: "white", marginLeft: 10 }} />
        </View>
        <Text style={{ color: "white", fontSize: 17, fontWeight: "700", marginBottom: 12 }}>Categories</Text>
        {categories.map((category, index) => (
          <Pressable key={category} style={{ height: 74, borderRadius: 18, backgroundColor: index % 2 ? "#251A18" : "#182027", marginBottom: 10, justifyContent: "center", paddingHorizontal: 18 }}>
            <Text style={{ color: "white", fontSize: 16, fontWeight: "700" }}>{category}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
