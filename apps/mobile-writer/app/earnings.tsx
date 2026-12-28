import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function EarningsScreen() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: "white", fontSize: 28, fontWeight: "800", marginBottom: 18 }}>Earnings</Text>
        <View style={{ borderRadius: 22, backgroundColor: "#F4B49C", padding: 20, marginBottom: 16 }}>
          <Text style={{ color: "#5E3A30", fontWeight: "700" }}>Available balance</Text>
          <Text style={{ color: "#111113", fontSize: 38, fontWeight: "900", marginTop: 6 }}>$1,842.30</Text>
          <Pressable style={{ height: 46, borderRadius: 14, backgroundColor: "#111113", alignItems: "center", justifyContent: "center", marginTop: 18 }}>
            <Text style={{ color: "white", fontWeight: "800" }}>Request payout</Text>
          </Pressable>
        </View>
        {[
          ["Direct sales", "$1,490.20"],
          ["Advertising revenue", "$352.10"],
          ["Pending", "$214.40"],
        ].map(([label, value]) => (
          <View key={label} style={{ height: 64, borderBottomWidth: 1, borderBottomColor: "#29292F", flexDirection: "row", alignItems: "center" }}>
            <Text style={{ color: "white", flex: 1, fontWeight: "700" }}>{label}</Text>
            <Text style={{ color: "#F4B49C", fontWeight: "800" }}>{value}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
