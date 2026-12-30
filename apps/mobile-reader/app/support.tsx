import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';
import { ErrorBanner } from '../components/ErrorBanner';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

const TOPICS = ['General Support', 'Reading & Audio', 'Billing & Purchases', 'Copyright Report'] as const;

const inputStyle = {
  minHeight: 46,
  backgroundColor: colors.surface,
  color: colors.text,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 6,
  marginBottom: 12,
};

export default function SupportScreen() {
  const router = useRouter();
  const { user } = useReaderAuth();
  const [userName, setUserName] = useState(user?.name || '');
  const [userEmail, setUserEmail] = useState(user?.email || '');
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submitTicket() {
    if (!userEmail.trim() || !subject.trim() || !message.trim()) {
      setError('Complete your email, subject, and message.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/support', {
        method: 'POST',
        body: JSON.stringify({
          userName: userName.trim() || 'Reader',
          userEmail: userEmail.trim(),
          topic,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setNotice('Support request sent! Our team will respond via email.');
      setSubject('');
      setMessage('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to send support request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-back" size={18} color={colors.text} />
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Support &amp; Help</Text>
        </View>
        <Text style={{ color: colors.textMuted, marginBottom: 18 }}>
          Need help with your library, audio playback, purchases, or reporting content? Send us a note.
        </Text>

        {error ? <ErrorBanner message={error} /> : null}
        {notice ? (
          <View style={{ padding: 12, borderRadius: 10, backgroundColor: colors.successSoft, borderWidth: 1, borderColor: colors.success, marginBottom: 14 }}>
            <Text style={{ color: colors.success, fontWeight: '600', fontSize: 13 }}>{notice}</Text>
          </View>
        ) : null}

        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, marginBottom: 8 }}>Topic</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {TOPICS.map((item) => {
            const active = topic === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setTopic(item)}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  backgroundColor: active ? colors.accent : colors.surface,
                  borderWidth: 1,
                  borderColor: active ? colors.accent : colors.border,
                }}
              >
                <Text style={{ color: active ? colors.accentInk : colors.text, fontSize: 12, fontWeight: '700' }}>{item}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Your name</Text>
        <TextInput value={userName} onChangeText={setUserName} placeholder="Full name" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Email address</Text>
        <TextInput value={userEmail} onChangeText={setUserEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Subject</Text>
        <TextInput value={subject} onChangeText={setSubject} placeholder="Brief summary" placeholderTextColor={colors.iconMuted} style={inputStyle} />
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>Message</Text>
        <TextInput value={message} onChangeText={setMessage} multiline textAlignVertical="top" placeholder="How can we help?" placeholderTextColor={colors.iconMuted} style={{ ...inputStyle, minHeight: 112 }} />

        <Pressable
          accessibilityRole="button"
          disabled={submitting}
          onPress={() => void submitTicket()}
          style={{
            minHeight: 48,
            borderRadius: 10,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 6,
            opacity: submitting ? 0.6 : 1,
          }}
        >
          {submitting ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Send Support Request</Text>}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
