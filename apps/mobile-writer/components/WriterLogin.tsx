import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { isApiConfigured } from '../lib/api';
import { useWriterAuth } from '../context/AuthContext';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

export function WriterLogin() {
  const { login, register } = useWriterAuth();
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const emailTrimmed = email.trim();
    if (
      (creatingAccount && name.trim().length < 2) ||
      !emailTrimmed ||
      (creatingAccount ? password.length < 8 : !password)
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
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: aqiliNativeTheme.colors.background,
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <View style={{ width: '100%', maxWidth: 420, alignSelf: 'center' }}>
        <Text
          style={{
            color: aqiliNativeTheme.colors.accent,
            fontSize: 12,
            fontWeight: '800',
            letterSpacing: 1.2,
          }}
        >
          AQILI WRITER
        </Text>
        <Text style={{ color: aqiliNativeTheme.colors.text, fontSize: 28, fontWeight: '800', marginTop: 8 }}>
          {creatingAccount ? 'Create your writer account' : 'Sign in to your studio'}
        </Text>
        <Text style={{ color: aqiliNativeTheme.colors.textMuted, marginTop: 8, marginBottom: 24 }}>
          {creatingAccount
            ? 'Your account will work across AQILI Web and Mobile.'
            : 'Use the same writer account as AQILI Web.'}
        </Text>
        {!isApiConfigured() ? (
          <Text accessibilityRole="alert" style={{ color: aqiliNativeTheme.colors.accent, marginBottom: 16 }}>
            Set EXPO_PUBLIC_AQILI_API_URL to the reachable API HTTPS origin.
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
              height: 50,
              backgroundColor: aqiliNativeTheme.colors.surface,
              color: aqiliNativeTheme.colors.text,
              borderColor: aqiliNativeTheme.colors.border,
              borderWidth: 1,
              borderRadius: 10,
              paddingHorizontal: 14,
              marginBottom: 12,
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
            height: 50,
            backgroundColor: aqiliNativeTheme.colors.surface,
            color: aqiliNativeTheme.colors.text,
            borderColor: aqiliNativeTheme.colors.border,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 14,
            marginBottom: 12,
          }}
        />
        <View
          style={{
            height: 50,
            backgroundColor: aqiliNativeTheme.colors.surface,
            borderColor: aqiliNativeTheme.colors.border,
            borderWidth: 1,
            borderRadius: 10,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <TextInput
            value={password}
            onChangeText={setPassword}
            autoComplete={creatingAccount ? 'new-password' : 'password'}
            secureTextEntry={!showPassword}
            placeholder="Password"
            placeholderTextColor={aqiliNativeTheme.colors.iconMuted}
            style={{
              flex: 1,
              height: '100%',
              color: aqiliNativeTheme.colors.text,
              paddingHorizontal: 14,
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword((prev) => !prev)}
            hitSlop={10}
            style={{ paddingHorizontal: 12, height: '100%', justifyContent: 'center' }}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={aqiliNativeTheme.colors.textMuted}
            />
          </Pressable>
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={{ color: aqiliNativeTheme.colors.danger, marginTop: 12 }}>
            {error}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={submitting || !isApiConfigured()}
          onPress={() => void submit()}
          style={{
            height: 50,
            borderRadius: 10,
            backgroundColor: aqiliNativeTheme.colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 20,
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
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 8 }}
        >
          <Text style={{ color: aqiliNativeTheme.colors.text, fontWeight: '700' }}>
            {creatingAccount ? 'Already have an account? Sign in' : 'New to AQILI? Create an account'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}