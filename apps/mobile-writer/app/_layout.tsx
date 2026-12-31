import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useWriterAuth } from '../context/AuthContext';
import { WriterLogin } from '../components/WriterLogin';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

export default function Layout() {
  return (
    <AuthProvider>
      <WriterNavigator />
    </AuthProvider>
  );
}

function WriterNavigator() {
  const { user, ready } = useWriterAuth();
  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (!user) return <WriterLogin />;
  if (!user.authorId) return <WriterActivationScreen />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: 'absolute',
          marginHorizontal: 12,
          marginBottom: 14,
          borderRadius: aqiliNativeTheme.radius.tabBar,
          height: aqiliNativeTheme.layout.tabBarHeight,
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderColor: colors.border,
          borderWidth: 1,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard', tabBarIcon: ({ color, size }) => <Ionicons name="grid" size={size} color={color} /> }} />
      <Tabs.Screen name="publications" options={{ title: 'Works', tabBarIcon: ({ color, size }) => <Ionicons name="book" size={size} color={color} /> }} />
      <Tabs.Screen name="analytics" options={{ title: 'Analytics', tabBarIcon: ({ color, size }) => <Ionicons name="bar-chart" size={size} color={color} /> }} />
      <Tabs.Screen name="earnings" options={{ title: 'Earnings', tabBarIcon: ({ color, size }) => <Ionicons name="cash" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} /> }} />
      <Tabs.Screen name="offers" options={{ href: null }} />
      <Tabs.Screen name="reviews" options={{ href: null }} />
      <Tabs.Screen name="monetization" options={{ href: null }} />
      <Tabs.Screen name="subscription" options={{ href: null }} />
      <Tabs.Screen name="streaks" options={{ href: null }} />
      <Tabs.Screen name="audience" options={{ href: null }} />
    </Tabs>
  );
}

function WriterActivationScreen() {
  const { activateWriter, logout } = useWriterAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activate() {
    setBusy(true);
    setError(null);
    try {
      await activateWriter();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to activate Writer Studio.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: 24 }}>
      <Text style={{ color: colors.accent, fontSize: 12, fontWeight: '800' }}>AQILI WRITER</Text>
      <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 8 }}>Activate Writer Studio</Text>
      <Text style={{ color: colors.textMuted, marginTop: 8 }}>
        Enable your author profile on this same account. Your existing reader and admin roles will stay intact.
      </Text>
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginTop: 14 }}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void activate()} style={{ height: 50, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 22, opacity: busy ? 0.6 : 1 }}>
        {busy ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Activate studio</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={() => void logout()} style={{ height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>Sign out</Text>
      </Pressable>
    </View>
  );
}
