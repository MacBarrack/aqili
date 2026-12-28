import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function AnalyticsScreen() {
  const bars = [36, 52, 44, 68, 75, 62, 88];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#111113" }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: "white", fontSize: 28, fontWeight: "800", marginBottom: 18 }}>Analytics</Text>
        <View style={{ height: 220, borderRadius: 20, backgroundColor: "#1C1C20", borderWidth: 1, borderColor: "#29292F", padding: 16, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-around" }}>
          {bars.map((height, index) => (
            <View key={index} style={{ width: 28, height, borderRadius: 8, backgroundColor: index === bars.length - 1 ? "#F4B49C" : "#5D5962" }} />
          ))}
        </View>
        <View style={{ marginTop: 14, borderRadius: 18, backgroundColor: "#1C1C20", padding: 16 }}>
          <Text style={{ color: "#A19D97" }}>Acquisitions</Text>
          <Text style={{ color: "white", fontSize: 24, fontWeight: "800", marginTop: 6 }}>1,284</Text>
          <Text style={{ color: "#8ED9B6", marginTop: 6 }}>+18.2% this month</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
