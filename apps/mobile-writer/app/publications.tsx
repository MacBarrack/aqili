import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BOOK_CATEGORIES } from '../../../packages/shared/types';
import { apiRequest } from '../lib/api';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type DraftChapter = {
  id?: string;
  title: string;
  content: string;
  durationSec: number;
};

type WriterPublication = {
  id: string;
  title: string;
  description?: string;
  category?: string;
  isFree?: boolean;
  priceUsdCents?: number;
  humanAuthoredAttestation?: boolean;
  status: string;
  format: 'ebook' | 'audiobook' | 'bundle';
  chapters: DraftChapter[];
};

const inputStyle = {
  minHeight: 48,
  backgroundColor: colors.surface,
  color: colors.text,
  borderColor: colors.border,
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 10,
};

export default function PublicationsScreen() {
  const [publications, setPublications] = useState<WriterPublication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<'ebook' | 'audiobook' | 'bundle'>('ebook');
  const [category, setCategory] = useState<string>(BOOK_CATEGORIES[0]);
  const [isFree, setIsFree] = useState(true);
  const [priceUsd, setPriceUsd] = useState('4.99');
  const [description, setDescription] = useState('');
  const [humanAttested, setHumanAttested] = useState(false);
  const [chapters, setChapters] = useState<DraftChapter[]>([]);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const loadPublications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ publications: WriterPublication[] }>('/writer/dashboard');
      setPublications(result.publications);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load publications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPublications();
    }, [loadPublications]),
  );

  function startNewDraft() {
    setEditingId(null);
    setTitle('');
    setFormat('ebook');
    setCategory(BOOK_CATEGORIES[0]);
    setIsFree(true);
    setPriceUsd('4.99');
    setDescription('');
    setHumanAttested(false);
    setChapters([{ title: 'Chapter 1', content: '', durationSec: 0 }]);
    setSaveError(null);
    setEditorOpen(true);
  }

  function startEdit(publication: WriterPublication) {
    setEditingId(publication.id);
    setTitle(publication.title);
    setFormat(publication.format);
    setCategory(publication.category || BOOK_CATEGORIES[0]);
    setIsFree(publication.isFree !== false);
    setPriceUsd(publication.priceUsdCents ? (publication.priceUsdCents / 100).toFixed(2) : '4.99');
    setDescription(publication.description || '');
    setHumanAttested(Boolean(publication.humanAuthoredAttestation));
    setChapters(publication.chapters.map((chapter) => ({ ...chapter })));
    setSaveError(null);
    setEditorOpen(true);
  }

  function updateChapter(index: number, patch: Partial<DraftChapter>) {
    setChapters((current) => current.map((chapter, chapterIndex) =>
      chapterIndex === index ? { ...chapter, ...patch } : chapter
    ));
  }

  async function updatePublicationStatus(publicationId: string, status: 'draft' | 'unpublished') {
    setUpdatingId(publicationId);
    setError(null);
    try {
      await apiRequest(`/publications/${encodeURIComponent(publicationId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadPublications();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update publication status.');
    } finally {
      setUpdatingId(null);
    }
  }

  async function saveDraft(targetStatus: 'draft' | 'pending_review' = 'draft') {
    if (title.trim().length < 2) {
      setSaveError('Enter a title with at least two characters.');
      return;
    }
    const parsedPrice = Number(priceUsd);
    if (!isFree && (!Number.isFinite(parsedPrice) || parsedPrice < 0.5)) {
      setSaveError('Enter a paid price of at least $0.50 USD or mark this work as free.');
      return;
    }
    if (chapters.length === 0 || chapters.some((chapter) => !chapter.title.trim() || !chapter.content.trim())) {
      setSaveError('Add a title and content for every chapter before saving.');
      return;
    }
    if (targetStatus === 'pending_review' && !humanAttested) {
      setSaveError('Confirm the human-authored attestation before submitting for editorial review.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const pricePayload = isFree ? { isFree: true, priceUsd: 0 } : { isFree: false, priceUsd: Number(parsedPrice.toFixed(2)) };
      if (editingId) {
        await apiRequest(`/publications/${encodeURIComponent(editingId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
            format,
            category,
            ...pricePayload,
            humanAuthoredAttestation: humanAttested,
            ...(description.trim() ? { description: description.trim() } : {}),
            ...(targetStatus === 'pending_review' ? { status: 'pending_review' } : {}),
            chapters: chapters.map((chapter) => ({
              id: chapter.id,
              title: chapter.title.trim(),
              content: chapter.content,
              durationSec: chapter.durationSec,
            })),
          }),
        });
      } else {
        await apiRequest('/publications', {
          method: 'POST',
          body: JSON.stringify({
            title: title.trim(),
            description: description.trim() || `${title.trim()} — independent ${format} on AQILI.`,
            format,
            category,
            ...pricePayload,
            status: targetStatus,
            humanAuthoredAttestation: humanAttested ? true : undefined,
            chapters: chapters.map((chapter) => ({
              title: chapter.title.trim(),
              content: chapter.content,
              durationSec: chapter.durationSec,
            })),
          }),
        });
      }
      setEditorOpen(false);
      await loadPublications();
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Unable to save this draft.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadPublications(true)} tintColor={colors.accent} />}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
          <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', flex: 1 }}>Publications</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create draft"
            onPress={startNewDraft}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="add" size={22} color={colors.accentInk} />
          </Pressable>
        </View>
        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadPublications()} style={{ paddingTop: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error && publications.length === 0 ? (
          <Text style={{ color: colors.textMuted, paddingVertical: 18 }}>No publications yet. Create a draft to get started.</Text>
        ) : null}
        {publications.map((publication) => {
          const canEdit = publication.status === 'draft' || publication.status === 'unpublished';
          const isPending = publication.status === 'pending_review';
          const isPublished = publication.status === 'published';
          const busy = updatingId === publication.id;
          return (
            <View key={publication.id} style={{ minHeight: 88, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: 10, padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 46, height: 54, borderRadius: 8, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={publication.format === 'audiobook' ? 'headset' : 'book'} size={22} color={colors.accent} />
                </View>
                <View style={{ marginLeft: 12, flex: 1 }}>
                  <Text numberOfLines={2} style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{publication.title}</Text>
                  <Text style={{ color: colors.textMuted, marginTop: 5, fontSize: 12 }}>
                    {publication.category || 'Uncategorized'} · {publication.format} · {publication.status.replace('_', ' ')}
                    {publication.isFree === false && publication.priceUsdCents ? ` · $${(publication.priceUsdCents / 100).toFixed(2)}` : ' · Free'}
                  </Text>
                </View>
                {canEdit ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${publication.title}`} onPress={() => startEdit(publication)} style={{ padding: 10 }}>
                    <Ionicons name="create-outline" size={21} color={colors.accent} />
                  </Pressable>
                ) : null}
              </View>
              {(isPending || isPublished) ? (
                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                  {isPending ? (
                    <Pressable accessibilityRole="button" disabled={busy} onPress={() => void updatePublicationStatus(publication.id, 'draft')} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.border, opacity: busy ? 0.5 : 1 }}>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>Withdraw to draft</Text>
                    </Pressable>
                  ) : null}
                  {isPublished ? (
                    <Pressable accessibilityRole="button" disabled={busy} onPress={() => void updatePublicationStatus(publication.id, 'unpublished')} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.danger, opacity: busy ? 0.5 : 1 }}>
                      <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>Unpublish</Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={editorOpen} animationType="slide" onRequestClose={() => setEditorOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
                <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', flex: 1 }}>{editingId ? 'Edit draft' : 'New draft'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close editor" onPress={() => setEditorOpen(false)} style={{ padding: 8 }}>
                  <Ionicons name="close" size={24} color={colors.text} />
                </Pressable>
              </View>
              <Text style={{ color: colors.textMuted }}>Title</Text>
              <TextInput value={title} onChangeText={setTitle} maxLength={160} placeholder="Publication title" placeholderTextColor={colors.iconMuted} style={inputStyle} />
              <Text style={{ color: colors.textMuted, marginTop: 16 }}>Format</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {(['ebook', 'audiobook', 'bundle'] as const).map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected: format === option }}
                    onPress={() => setFormat(option)}
                    style={{ paddingHorizontal: 14, minHeight: 38, borderRadius: 8, backgroundColor: format === option ? colors.accent : colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: format === option ? colors.accentInk : colors.text, fontWeight: '700', textTransform: 'capitalize' }}>{option}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ color: colors.textMuted, marginTop: 16 }}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 8 }}>
                {BOOK_CATEGORIES.map((item) => {
                  const selectedCat = category === item;
                  return (
                    <Pressable
                      key={item}
                      accessibilityRole="button"
                      accessibilityState={{ selected: selectedCat }}
                      onPress={() => setCategory(item)}
                      style={{ paddingHorizontal: 12, minHeight: 36, borderRadius: 8, backgroundColor: selectedCat ? colors.accent : colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Text style={{ color: selectedCat ? colors.accentInk : colors.text, fontSize: 12, fontWeight: '700' }}>{item}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Text style={{ color: colors.textMuted, marginTop: 16 }}>Pricing</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {([
                  { value: true, label: 'Free to read' },
                  { value: false, label: 'Paid (USD)' },
                ] as const).map((option) => (
                  <Pressable
                    key={option.label}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isFree === option.value }}
                    onPress={() => setIsFree(option.value)}
                    style={{ flex: 1, minHeight: 38, borderRadius: 8, backgroundColor: isFree === option.value ? colors.accent : colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text style={{ color: isFree === option.value ? colors.accentInk : colors.text, fontWeight: '700' }}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
              {!isFree ? (
                <TextInput
                  value={priceUsd}
                  onChangeText={setPriceUsd}
                  keyboardType="decimal-pad"
                  placeholder="4.99"
                  placeholderTextColor={colors.iconMuted}
                  style={inputStyle}
                />
              ) : null}
              <Text style={{ color: colors.textMuted, marginTop: 16 }}>Synopsis (optional)</Text>
              <TextInput value={description} onChangeText={setDescription} multiline textAlignVertical="top" maxLength={800} placeholder="Brief description for readers" placeholderTextColor={colors.iconMuted} style={{ ...inputStyle, minHeight: 84, paddingTop: 10 }} />
              {chapters.map((chapter, index) => (
                <View key={chapter.id || `new-${index}`} style={{ marginTop: 22 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>Chapter {index + 1}</Text>
                    {chapters.length > 1 ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove chapter ${index + 1}`} onPress={() => setChapters((current) => current.filter((_, currentIndex) => currentIndex !== index))}>
                        <Ionicons name="trash-outline" size={19} color={colors.accent} />
                      </Pressable>
                    ) : null}
                  </View>
                  <TextInput value={chapter.title} onChangeText={(value) => updateChapter(index, { title: value })} maxLength={160} placeholder="Chapter title" placeholderTextColor={colors.iconMuted} style={inputStyle} />
                  <TextInput
                    value={chapter.content}
                    onChangeText={(value) => updateChapter(index, { content: value })}
                    multiline
                    textAlignVertical="top"
                    placeholder="Write chapter content"
                    placeholderTextColor={colors.iconMuted}
                    style={{ ...inputStyle, minHeight: 220, paddingTop: 12 }}
                  />
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => setChapters((current) => [...current, { title: `Chapter ${current.length + 1}`, content: '', durationSec: 0 }])}
                style={{ paddingVertical: 16, flexDirection: 'row', alignItems: 'center' }}
              >
                <Ionicons name="add-circle-outline" size={19} color={colors.accent} />
                <Text style={{ color: colors.accent, fontWeight: '700', marginLeft: 8 }}>Add chapter</Text>
              </Pressable>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: humanAttested }}
                onPress={() => setHumanAttested((v) => !v)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, marginTop: 4 }}
              >
                <Ionicons name={humanAttested ? 'checkbox' : 'square-outline'} size={22} color={colors.accent} />
                <Text style={{ color: colors.text, fontSize: 13, flex: 1 }}>
                  I attest this work is 100% human-authored (no AI prose or synthetic narration).
                </Text>
              </Pressable>
              {saveError ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginBottom: 12 }}>{saveError}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveDraft('draft')}
                style={{ height: 50, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}
              >
                {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Save draft</Text>}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveDraft('pending_review')}
                style={{ height: 48, borderRadius: 10, borderWidth: 1, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 10, opacity: saving ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.accent, fontWeight: '800' }}>Submit for editorial review</Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
