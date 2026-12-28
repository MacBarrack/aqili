import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

const items = ["Account settings", "Premium", "Purchases", "Payment history", "Notifications", "Help and support"];

export default function ProfileScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <View style={{ alignItems: "center", marginBottom: 24 }}>
          <View style={{ width: 82, height: 82, borderRadius: 41, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#111113", fontSize: 24, fontWeight: "900" }}>AQ</Text>
          </View>
          <Text style={{ color: "white", fontSize: 20, fontWeight: "800", marginTop: 12 }}>Reader account</Text>
          <Text style={{ color: "#A19D97", marginTop: 3 }}>Sign in to sync your library</Text>
        </View>
        {items.map((item) => (
          <Pressable key={item} style={{ height: 58, borderBottomWidth: 1, borderBottomColor: "#29292F", flexDirection: "row", alignItems: "center" }}>
            <Text style={{ color: "white", flex: 1, fontWeight: "600" }}>{item}</Text>
            <Ionicons name="chevron-forward" size={18} color="#777780" />
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
