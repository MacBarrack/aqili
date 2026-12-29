import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { ReaderLogin } from '../components/ReaderLogin';
import { useReaderAuth } from '../context/AuthContext';
import { apiRequest, type ReaderUser } from '../lib/api';

type Purchase = {
  id: string;
  publicationTitle: string;
  currency: 'USD' | 'KES';
  netPaidCents: number;
  status: string;
  createdAt: string;
};

const inputStyle = {
  minHeight: 48,
  color: 'white',
  borderColor: '#35353B',
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 8,
  marginBottom: 14,
};

export default function ProfileScreen() {
  const { user, ready, updateUser, logout } = useReaderAuth();
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [preferredCurrency, setPreferredCurrency] = useState<'USD' | 'KES'>('USD');
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [profileResult, libraryResult] = await Promise.all([
        apiRequest<{ user: ReaderUser }>('/auth/me'),
        apiRequest<{ purchases: Purchase[] }>('/library'),
      ]);
      setName(profileResult.user.name);
      setBio(profileResult.user.bio || '');
      setPreferredCurrency(profileResult.user.preferredCurrency === 'KES' ? 'KES' : 'USD');
      setPurchases(libraryResult.purchases);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load account details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setPurchases([]);
      setName('');
      setBio('');
      setPreferredCurrency('USD');
    } else {
      setName(user.name);
      setPreferredCurrency(user.preferredCurrency === 'KES' ? 'KES' : 'USD');
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (ready && user) void loadProfile();
    }, [ready, user, loadProfile]),
  );

  async function saveProfile() {
    if (name.trim().length < 2) {
      setError('Enter a name with at least two characters.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ user: ReaderUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), bio, preferredCurrency }),
      });
      if (result.user) updateUser({ ...result.user, roles: result.user.roles || [] });
      setNotice('Account profile saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadProfile(true)} tintColor="#F4B49C" />}
      >
        <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', marginBottom: 6 }}>Profile</Text>
        {!ready ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 20 }} /> : null}
        {ready && !user ? (
          <>
            <Text style={{ color: '#A19D97' }}>Sign in to sync your account, library, and reading progress across devices.</Text>
            <ReaderLogin />
          </>
        ) : null}
        {user ? (
          <>
            <Text style={{ color: '#A19D97', marginBottom: 18 }}>{user.email}</Text>
            {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 16 }} /> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: '#F4B49C', marginBottom: 14 }}>{error}</Text> : null}
            <Text style={{ color: 'white', fontWeight: '700' }}>Name</Text>
            <TextInput value={name} onChangeText={setName} maxLength={80} style={inputStyle} />
            <Text style={{ color: 'white', fontWeight: '700' }}>About you</Text>
            <TextInput value={bio} onChangeText={setBio} multiline textAlignVertical="top" maxLength={500} style={{ ...inputStyle, minHeight: 120 }} />
            <Text style={{ color: 'white', fontWeight: '700', marginBottom: 8 }}>Preferred currency</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
              {(['USD', 'KES'] as const).map((code) => (
                <Pressable
                  key={code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: preferredCurrency === code }}
                  onPress={() => setPreferredCurrency(code)}
                  style={{ flex: 1, minHeight: 42, borderRadius: 10, backgroundColor: preferredCurrency === code ? '#F4B49C' : '#1C1C20', borderWidth: 1, borderColor: preferredCurrency === code ? '#F4B49C' : '#35353B', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: preferredCurrency === code ? '#111113' : 'white', fontWeight: '800' }}>{code}</Text>
                </Pressable>
              ))}
            </View>
            {notice ? <Text style={{ color: '#8ED9B6', marginBottom: 12 }}>{notice}</Text> : null}
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProfile()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>Save profile</Text>}
            </Pressable>
            <Text style={{ color: 'white', fontSize: 18, fontWeight: '800', marginTop: 26, marginBottom: 8 }}>Purchases</Text>
            {purchases.slice(0, 10).map((purchase) => (
              <View key={purchase.id} style={{ minHeight: 58, borderBottomWidth: 1, borderBottomColor: '#29292F', flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text numberOfLines={1} style={{ color: 'white', fontWeight: '700' }}>{purchase.publicationTitle}</Text>
                  <Text style={{ color: '#A19D97', fontSize: 12, marginTop: 3 }}>{new Date(purchase.createdAt).toLocaleDateString()} · {purchase.status}</Text>
                </View>
                <Text style={{ color: '#F4B49C', fontWeight: '800' }}>{purchase.currency} {(purchase.netPaidCents / 100).toFixed(2)}</Text>
              </View>
            ))}
            {!loading && purchases.length === 0 ? <Text style={{ color: '#A19D97', paddingVertical: 10 }}>No purchases recorded.</Text> : null}
            <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={{ minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#5E3A30', alignItems: 'center', justifyContent: 'center', marginTop: 24, opacity: signingOut ? 0.6 : 1 }}>
              {signingOut ? <ActivityIndicator color="#F4B49C" /> : <Text style={{ color: '#F4B49C', fontWeight: '800' }}>Sign out</Text>}
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
