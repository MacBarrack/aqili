import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ReaderAuthProvider } from "../context/AuthContext";
import { aqiliNativeTheme } from "../../../packages/shared/aqiliNativeTheme";

export default function Layout() {
  return (
    <ReaderAuthProvider>
      <Tabs
        screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          marginHorizontal: 16,
          marginBottom: 16,
          borderRadius: 24,
          height: 68,
          backgroundColor: aqiliNativeTheme.colors.tabBar,
          borderTopWidth: 1,
          borderWidth: 1,
          borderColor: aqiliNativeTheme.colors.border,
        },
        tabBarActiveTintColor: aqiliNativeTheme.colors.accent,
        tabBarInactiveTintColor: aqiliNativeTheme.colors.textMuted,
        }}
      >
        <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} /> }} />
        <Tabs.Screen name="discover" options={{ title: "Discover", tabBarIcon: ({ color, size }) => <Ionicons name="compass" size={size} color={color} /> }} />
        <Tabs.Screen name="library" options={{ title: "Library", tabBarIcon: ({ color, size }) => <Ionicons name="library" size={size} color={color} /> }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} /> }} />
        <Tabs.Screen name="awards" options={{ href: null }} />
        <Tabs.Screen name="advertise" options={{ href: null }} />
        <Tabs.Screen name="support" options={{ href: null }} />
        <Tabs.Screen name="streaks" options={{ href: null }} />
      </Tabs>
    </ReaderAuthProvider>
  );
}
