import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { apiRequest } from '../lib/api';
import { useWriterAuth } from '../context/AuthContext';

type AuthorProfile = {
  name: string;
  headline: string;
  bio: string;
  location: string;
  website?: string;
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

export default function WriterProfile() {
  const { user, updateUser, logout } = useWriterAuth();
  const [profile, setProfile] = useState<AuthorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ author?: AuthorProfile }>('/auth/me');
      if (!result.author) throw new Error('Writer profile is not active for this account.');
      setProfile(result.author);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load your profile.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile]),
  );

  async function saveProfile() {
    if (!profile || profile.name.trim().length < 2) {
      setError('Enter an author name with at least two characters.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ author: AuthorProfile }>('/writer/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: profile.name.trim(),
          headline: profile.headline,
          bio: profile.bio,
          location: profile.location,
          website: profile.website,
        }),
      });
      setProfile(result.author);
      if (user && result.author.name && result.author.name !== user.name) {
        updateUser({ ...user, name: result.author.name });
      }
      setNotice('Profile saved.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to save your profile.');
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
        <Text style={{ color: '#A19D97', marginBottom: 22 }}>{user?.email}</Text>
        {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: '#1C1C20', marginBottom: 16 }}>
            <Text accessibilityRole="alert" style={{ color: '#F4B49C' }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadProfile()} style={{ paddingTop: 12 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {profile ? (
          <>
            <Text style={{ color: 'white', fontWeight: '700' }}>Author name</Text>
            <TextInput value={profile.name} onChangeText={(name) => setProfile((current) => current ? { ...current, name } : current)} maxLength={80} style={inputStyle} />
            <Text style={{ color: 'white', fontWeight: '700' }}>Headline</Text>
            <TextInput value={profile.headline} onChangeText={(headline) => setProfile((current) => current ? { ...current, headline } : current)} maxLength={120} style={inputStyle} />
            <Text style={{ color: 'white', fontWeight: '700' }}>Biography</Text>
            <TextInput value={profile.bio} onChangeText={(bio) => setProfile((current) => current ? { ...current, bio } : current)} multiline textAlignVertical="top" maxLength={800} style={{ ...inputStyle, minHeight: 130 }} />
            <Text style={{ color: 'white', fontWeight: '700' }}>Location</Text>
            <TextInput value={profile.location} onChangeText={(location) => setProfile((current) => current ? { ...current, location } : current)} maxLength={80} style={inputStyle} />
            <Text style={{ color: 'white', fontWeight: '700' }}>Website</Text>
            <TextInput value={profile.website || ''} onChangeText={(website) => setProfile((current) => current ? { ...current, website } : current)} autoCapitalize="none" keyboardType="url" maxLength={180} style={inputStyle} />
            {notice ? <Text style={{ color: '#8ED9B6', marginBottom: 12 }}>{notice}</Text> : null}
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProfile()} style={{ height: 50, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
              {saving ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>Save profile</Text>}
            </Pressable>
          </>
        ) : null}
        <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => void signOut()} style={{ minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#5E3A30', alignItems: 'center', justifyContent: 'center', marginTop: 24, opacity: signingOut ? 0.6 : 1 }}>
          {signingOut ? <ActivityIndicator color="#F4B49C" /> : <Text style={{ color: '#F4B49C', fontWeight: '800' }}>Sign out</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
