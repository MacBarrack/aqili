import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { isApiConfigured } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

export function ReaderLogin() {
  const { login, register } = useReaderAuth();
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (
      (creatingAccount && (name.trim().length < 2 || password.length < 8)) ||
      !email.trim() ||
      (!creatingAccount && !password)
    ) {
      setError(creatingAccount ? 'Enter your name, a valid email, and a password of at least 8 characters.' : 'Enter your email and password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      if (creatingAccount) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={{ padding: 18, borderRadius: aqiliNativeTheme.radius.card, backgroundColor: aqiliNativeTheme.colors.surface, marginTop: 16 }}>
      <Text style={{ color: 'white', fontSize: 18, fontWeight: '800' }}>{creatingAccount ? 'Create your Reader account' : 'Sign in to your AQILI account'}</Text>
      {!isApiConfigured() ? <Text style={{ color: aqiliNativeTheme.colors.accent, marginTop: 10 }}>Set EXPO_PUBLIC_AQILI_API_URL to the API HTTPS origin.</Text> : null}
      {creatingAccount ? <TextInput value={name} onChangeText={setName} autoComplete="name" placeholder="Full name" placeholderTextColor="#777780" style={{ height: 48, color: 'white', borderColor: '#35353B', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginTop: 14 }} /> : null}
      <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="Email address" placeholderTextColor="#777780" style={{ height: 48, color: 'white', borderColor: '#35353B', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginTop: 14 }} />
      <TextInput value={password} onChangeText={setPassword} autoComplete={creatingAccount ? 'new-password' : 'password'} secureTextEntry placeholder="Password" placeholderTextColor="#777780" style={{ height: 48, color: 'white', borderColor: '#35353B', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginTop: 10 }} />
      {error ? <Text accessibilityRole="alert" style={{ color: '#F4B49C', marginTop: 12 }}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={submitting || !isApiConfigured()} onPress={() => void submit()} style={{ height: 48, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', marginTop: 14, opacity: submitting || !isApiConfigured() ? 0.6 : 1 }}>
        {submitting ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>{creatingAccount ? 'Create account' : 'Sign in'}</Text>}
      </Pressable>
      <Pressable accessibilityRole="button" disabled={submitting} onPress={() => { setCreatingAccount((current) => !current); setError(null); }} style={{ minHeight: 42, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}>
        <Text style={{ color: 'white', fontWeight: '700' }}>{creatingAccount ? 'Already have an account? Sign in' : 'New to AQILI? Create an account'}</Text>
      </Pressable>
    </View>
  );
}