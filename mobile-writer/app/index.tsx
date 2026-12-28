import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

export default function WriterDashboard() {
  const metrics = [
    ["Published", "8"],
    ["Readers", "12.4K"],
    ["Sales", "$1,842"],
    ["Listening", "620 hrs"],
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: "#F4B49C", fontSize: 12, fontWeight: "700" }}>WRITER STUDIO</Text>
        <Text style={{ color: "white", fontSize: 28, fontWeight: "800", marginBottom: 18 }}>Good work is growing</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
          {metrics.map(([label, value]) => (
            <View key={label} style={{ width: "48%", minHeight: 105, borderRadius: 18, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#29292F", padding: 14 }}>
              <Text style={{ color: "#A19D97", fontSize: 12 }}>{label}</Text>
              <Text style={{ color: "white", fontSize: 24, fontWeight: "800", marginTop: 12 }}>{value}</Text>
            </View>
          ))}
        </View>
        <Pressable style={{ height: 58, borderRadius: 18, backgroundColor: "#F4B49C", alignItems: "center", justifyContent: "center", flexDirection: "row", marginBottom: 18 }}>
          <Ionicons name="add" size={22} color="#111113" />
          <Text style={{ color: "#111113", fontWeight: "800", marginLeft: 8 }}>Create publication</Text>
        </Pressable>
        <Text style={{ color: "white", fontSize: 17, fontWeight: "700", marginBottom: 10 }}>Recent activity</Text>
        {["New ebook purchase", "Audiobook chapter completed", "Reader review received"].map((activity) => (
          <View key={activity} style={{ height: 58, borderBottomWidth: 1, borderBottomColor: "#29292F", justifyContent: "center" }}>
            <Text style={{ color: "white", fontWeight: "600" }}>{activity}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
