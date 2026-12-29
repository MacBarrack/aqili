import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../lib/api';

type DraftChapter = {
  id?: string;
  title: string;
  content: string;
  durationSec: number;
};

type WriterPublication = {
  id: string;
  title: string;
  status: string;
  format: 'ebook' | 'audiobook' | 'bundle';
  chapters: DraftChapter[];
};

const inputStyle = {
  minHeight: 48,
  color: 'white',
  borderColor: '#35353B',
  borderWidth: 1,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  marginTop: 10,
};

export default function PublicationsScreen() {
  const [publications, setPublications] = useState<WriterPublication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [chapters, setChapters] = useState<DraftChapter[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function loadPublications() {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ publications: WriterPublication[] }>('/writer/dashboard');
      setPublications(result.publications);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load publications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPublications();
  }, []);

  function startNewDraft() {
    setEditingId(null);
    setTitle('');
    setChapters([{ title: 'Chapter 1', content: '', durationSec: 0 }]);
    setSaveError(null);
    setEditorOpen(true);
  }

  function startEdit(publication: WriterPublication) {
    setEditingId(publication.id);
    setTitle(publication.title);
    setChapters(publication.chapters.map((chapter) => ({ ...chapter })));
    setSaveError(null);
    setEditorOpen(true);
  }

  function updateChapter(index: number, patch: Partial<DraftChapter>) {
    setChapters((current) => current.map((chapter, chapterIndex) =>
      chapterIndex === index ? { ...chapter, ...patch } : chapter
    ));
  }

  async function saveDraft() {
    if (title.trim().length < 2) {
      setSaveError('Enter a title with at least two characters.');
      return;
    }
    if (chapters.length === 0 || chapters.some((chapter) => !chapter.title.trim() || !chapter.content.trim())) {
      setSaveError('Add a title and content for every chapter before saving.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      if (editingId) {
        await apiRequest(`/publications/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            title: title.trim(),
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
            format: 'ebook',
            status: 'draft',
            category: 'Literary Fiction',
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
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
          <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', flex: 1 }}>Publications</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create draft"
            onPress={startNewDraft}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="add" size={22} color="#111113" />
          </Pressable>
        </View>
        {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 28 }} /> : null}
        {error ? (
          <View style={{ padding: 14, borderRadius: 12, backgroundColor: '#1C1C20' }}>
            <Text accessibilityRole="alert" style={{ color: '#F4B49C' }}>{error}</Text>
            <Pressable accessibilityRole="button" onPress={() => void loadPublications()} style={{ paddingTop: 12 }}>
              <Text style={{ color: 'white', fontWeight: '700' }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error && publications.length === 0 ? (
          <Text style={{ color: '#A19D97', paddingVertical: 18 }}>No publications yet. Create a draft to get started.</Text>
        ) : null}
        {publications.map((publication) => {
          const canEdit = publication.status === 'draft';
          return (
            <View key={publication.id} style={{ minHeight: 88, borderRadius: 12, backgroundColor: '#1C1C20', borderWidth: 1, borderColor: '#29292F', marginBottom: 10, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 46, height: 54, borderRadius: 8, backgroundColor: '#29292F', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={publication.format === 'audiobook' ? 'headset' : 'book'} size={22} color="#F4B49C" />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text numberOfLines={2} style={{ color: 'white', fontWeight: '800', fontSize: 15 }}>{publication.title}</Text>
                <Text style={{ color: '#A19D97', marginTop: 5 }}>{publication.format} · {publication.status.replace('_', ' ')}</Text>
              </View>
              {canEdit ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${publication.title}`} onPress={() => startEdit(publication)} style={{ padding: 10 }}>
                  <Ionicons name="create-outline" size={21} color="#F4B49C" />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={editorOpen} animationType="slide" onRequestClose={() => setEditorOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
                <Text style={{ color: 'white', fontSize: 22, fontWeight: '800', flex: 1 }}>{editingId ? 'Edit draft' : 'New draft'}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Close editor" onPress={() => setEditorOpen(false)} style={{ padding: 8 }}>
                  <Ionicons name="close" size={24} color="white" />
                </Pressable>
              </View>
              <Text style={{ color: '#A19D97' }}>Title</Text>
              <TextInput value={title} onChangeText={setTitle} maxLength={160} placeholder="Publication title" placeholderTextColor="#777780" style={inputStyle} />
              {chapters.map((chapter, index) => (
                <View key={chapter.id || `new-${index}`} style={{ marginTop: 22 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ color: 'white', fontWeight: '800', flex: 1 }}>Chapter {index + 1}</Text>
                    {chapters.length > 1 ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove chapter ${index + 1}`} onPress={() => setChapters((current) => current.filter((_, currentIndex) => currentIndex !== index))}>
                        <Ionicons name="trash-outline" size={19} color="#F4B49C" />
                      </Pressable>
                    ) : null}
                  </View>
                  <TextInput value={chapter.title} onChangeText={(value) => updateChapter(index, { title: value })} maxLength={160} placeholder="Chapter title" placeholderTextColor="#777780" style={inputStyle} />
                  <TextInput
                    value={chapter.content}
                    onChangeText={(value) => updateChapter(index, { content: value })}
                    multiline
                    textAlignVertical="top"
                    placeholder="Write chapter content"
                    placeholderTextColor="#777780"
                    style={{ ...inputStyle, minHeight: 220, paddingTop: 12 }}
                  />
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => setChapters((current) => [...current, { title: `Chapter ${current.length + 1}`, content: '', durationSec: 0 }])}
                style={{ paddingVertical: 16, flexDirection: 'row', alignItems: 'center' }}
              >
                <Ionicons name="add-circle-outline" size={19} color="#F4B49C" />
                <Text style={{ color: '#F4B49C', fontWeight: '700', marginLeft: 8 }}>Add chapter</Text>
              </Pressable>
              {saveError ? <Text accessibilityRole="alert" style={{ color: '#F4B49C', marginBottom: 12 }}>{saveError}</Text> : null}
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void saveDraft()}
                style={{ height: 50, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}
              >
                {saving ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>Save draft</Text>}
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
