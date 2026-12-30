import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { isApiConfigured } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';
import { PasswordField } from './PasswordField';
import { ErrorBanner } from './ErrorBanner';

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
      setError(
        creatingAccount
          ? 'Enter your name, a valid email, and a password of at least 8 characters.'
          : 'Enter your email and password.'
      );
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
    <View
      style={{
        padding: 18,
        borderRadius: aqiliNativeTheme.radius.card,
        backgroundColor: aqiliNativeTheme.colors.surface,
        borderColor: aqiliNativeTheme.colors.border,
        borderWidth: 1,
        marginTop: 16,
      }}
    >
      <Text style={{ color: aqiliNativeTheme.colors.text, fontSize: 18, fontWeight: '800' }}>
        {creatingAccount ? 'Create your Reader account' : 'Sign in to your AQILI account'}
      </Text>
      {!isApiConfigured() ? (
        <Text style={{ color: aqiliNativeTheme.colors.accent, marginTop: 10 }}>
          Set EXPO_PUBLIC_AQILI_API_URL to the API HTTPS origin.
        </Text>
      ) : null}
      {creatingAccount ? (
        <TextInput
          value={name}
          onChangeText={setName}
          autoComplete="name"
          placeholder="Full name"
          placeholderTextColor={aqiliNativeTheme.colors.iconMuted}
          style={{
            height: 48,
            backgroundColor: aqiliNativeTheme.colors.background,
            color: aqiliNativeTheme.colors.text,
            borderColor: aqiliNativeTheme.colors.border,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 12,
            marginTop: 14,
          }}
        />
      ) : null}
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        placeholder="Email address"
        placeholderTextColor={aqiliNativeTheme.colors.iconMuted}
        style={{
          height: 48,
          backgroundColor: aqiliNativeTheme.colors.background,
          color: aqiliNativeTheme.colors.text,
          borderColor: aqiliNativeTheme.colors.border,
          borderWidth: 1,
          borderRadius: 10,
          paddingHorizontal: 12,
          marginTop: 14,
        }}
      />
      <PasswordField
        value={password}
        onChangeText={setPassword}
        autoComplete={creatingAccount ? 'new-password' : 'password'}
        placeholder="Password"
        backgroundColor={aqiliNativeTheme.colors.background}
        containerStyle={{ marginTop: 10, marginBottom: error ? 12 : 0 }}
      />
      {error ? <ErrorBanner message={error} /> : null}
      <Pressable
        accessibilityRole="button"
        disabled={submitting || !isApiConfigured()}
        onPress={() => void submit()}
        style={{
          height: 48,
          borderRadius: 10,
          backgroundColor: aqiliNativeTheme.colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: 14,
          opacity: submitting || !isApiConfigured() ? 0.6 : 1,
        }}
      >
        {submitting ? (
          <ActivityIndicator color={aqiliNativeTheme.colors.accentInk} />
        ) : (
          <Text style={{ color: aqiliNativeTheme.colors.accentInk, fontWeight: '800' }}>
            {creatingAccount ? 'Create account' : 'Sign in'}
          </Text>
        )}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        disabled={submitting}
        onPress={() => {
          setCreatingAccount((current) => !current);
          setError(null);
        }}
        style={{ minHeight: 42, alignItems: 'center', justifyContent: 'center', marginTop: 6 }}
      >
        <Text style={{ color: aqiliNativeTheme.colors.text, fontWeight: '700' }}>
          {creatingAccount ? 'Already have an account? Sign in' : 'New to AQILI? Create an account'}
        </Text>
      </Pressable>
    </View>
  );
}