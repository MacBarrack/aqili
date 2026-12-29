import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { useReaderAuth } from '../context/AuthContext';

type Publication = {
  id: string;
  slug: string;
  title: string;
  authorName: string;
  category: string;
  format: 'ebook' | 'audiobook' | 'bundle';
  coverUrl?: string;
  isFree: boolean;
};

type Chapter = {
  id: string;
  title: string;
  content: string;
  locked?: boolean;
};

type PublicationContent = {
  publicationId: string;
  hasFullAccess: boolean;
  chapters: Chapter[];
};

export default function DiscoverScreen() {
  const { user } = useReaderAuth();
  const { publicationId: requestedPublicationId, format: requestedFormat, price: requestedPrice } = useLocalSearchParams<{
    publicationId?: string;
    format?: string;
    price?: string;
  }>();
  const [query, setQuery] = useState('');
  const [format, setFormat] = useState(requestedFormat || '');
  const [price, setPrice] = useState(requestedPrice || '');
  const [reloadTick, setReloadTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Publication | null>(null);
  const [content, setContent] = useState<PublicationContent | null>(null);
  const [inLibrary, setInLibrary] = useState(false);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [contentLoading, setContentLoading] = useState(false);
  const [contentError, setContentError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [showNoteComposer, setShowNoteComposer] = useState(false);

  useEffect(() => {
    if (requestedFormat !== undefined) setFormat(requestedFormat || '');
  }, [requestedFormat]);

  useEffect(() => {
    if (requestedPrice !== undefined) setPrice(requestedPrice || '');
  }, [requestedPrice]);

  useEffect(() => {
    if (!user) {
      setWishlistIds([]);
      return;
    }
    let cancelled = false;
    apiRequest<{ wishlistIds: string[] }>('/library')
      .then((res) => {
        if (!cancelled) setWishlistIds(res.wishlistIds || []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id, reloadTick]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (format) params.set('format', format);
        if (price) params.set('price', price);
        const queryString = params.toString();
        const result = await apiRequest<{ publications: Publication[] }>(`/publications${queryString ? `?${queryString}` : ''}`);
        if (!cancelled) setPublications(result.publications);
      } catch (reason) {
        if (!cancelled) setLoadError(reason instanceof Error ? reason.message : 'Unable to load publications.');
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, format, price, reloadTick]);

  async function openPublication(publication: Publication) {
    setSelected(publication);
    setContent(null);
    setInLibrary(false);
    setChapterIndex(0);
    setContentError(null);
    setNotice(null);
    setNoteText('');
    setShowNoteComposer(false);
    setContentLoading(true);
    try {
      const [result, libraryResult] = await Promise.all([
        apiRequest<PublicationContent>(`/publications/${encodeURIComponent(publication.slug)}/content`),
        user
          ? apiRequest<{ entitlements: Array<{ publicationId: string; lastChapterIndex?: number }>; wishlistIds: string[] }>('/library')
          : Promise.resolve(null),
      ]);
      setContent(result);
      if (libraryResult) {
        setWishlistIds(libraryResult.wishlistIds || []);
        const entitlement = libraryResult.entitlements.find((item) => item.publicationId === publication.id);
        setInLibrary(Boolean(entitlement));
        if (entitlement && typeof entitlement.lastChapterIndex === 'number' && result.chapters.length > 0) {
          setChapterIndex(Math.min(Math.max(0, entitlement.lastChapterIndex), result.chapters.length - 1));
        }
      }
    } catch (reason) {
      setContentError(reason instanceof Error ? reason.message : 'Unable to open this publication.');
    } finally {
      setContentLoading(false);
    }
  }

  useEffect(() => {
    if (!requestedPublicationId || selected?.id === requestedPublicationId) return;
    const match = publications.find((item) => item.id === requestedPublicationId);
    if (match) {
      void openPublication(match);
      return;
    }
    let cancelled = false;
    apiRequest<{ publications: Publication[] }>('/publications')
      .then((res) => {
        if (cancelled) return;
        const found = res.publications.find((item) => item.id === requestedPublicationId);
        if (found) void openPublication(found);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [requestedPublicationId, publications, selected?.id]);

  async function addFreePublication() {
    if (!selected || !user) {
      setNotice('Sign in from Profile to add this work to your library.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/purchases', {
        method: 'POST',
        body: JSON.stringify({ publicationId: selected.id, currency: 'USD' }),
      });
      const result = await apiRequest<PublicationContent>(`/publications/${encodeURIComponent(selected.slug)}/content`);
      setContent(result);
      setInLibrary(true);
      setNotice('Added to your library.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Unable to add this work.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleWishlist(publication: Publication) {
    if (!user) {
      setLoadError('Sign in from Profile to save publications.');
      return;
    }
    try {
      const result = await apiRequest<{ saved: boolean }>(`/wishlist/${encodeURIComponent(publication.id)}`, { method: 'POST' });
      setWishlistIds((current) =>
        result.saved ? Array.from(new Set([...current, publication.id])) : current.filter((id) => id !== publication.id),
      );
      setNotice(result.saved ? 'Saved to your wishlist.' : 'Removed from your wishlist.');
    } catch (reason) {
      setLoadError(reason instanceof Error ? reason.message : 'Unable to update your wishlist.');
    }
  }

  async function saveBookmark() {
    if (!selected || !content || !user) {
      setNotice('Sign in from Profile to save bookmarks.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const chapter = content.chapters[chapterIndex];
      await apiRequest('/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: selected.id,
          chapterIndex,
          positionLabel: chapter ? `Ch. ${chapterIndex + 1} · ${chapter.title}`.slice(0, 60) : `Chapter ${chapterIndex + 1}`,
          type: selected.format === 'audiobook' ? 'audio' : 'ebook',
        }),
      });
      setNotice('Bookmark saved to your library.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Unable to save bookmark.');
    } finally {
      setSaving(false);
    }
  }

  async function saveNote() {
    if (!selected || !content || !user) {
      setNotice('Sign in from Profile to save notes.');
      return;
    }
    if (!noteText.trim()) {
      setNotice('Write a note before saving.');
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const chapter = content.chapters[chapterIndex];
      await apiRequest('/notes', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: selected.id,
          chapterIndex,
          excerpt: chapter ? chapter.title : undefined,
          note: noteText.trim(),
          color: 'peach',
        }),
      });
      setNoteText('');
      setShowNoteComposer(false);
      setNotice('Reading note saved to your library.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Unable to save reading note.');
    } finally {
      setSaving(false);
    }
  }

  async function saveProgress() {
    if (!content || !content.hasFullAccess || !inLibrary || content.chapters.length === 0) return;
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/reading/progress', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: content.publicationId,
          chapterIndex,
          progress: Math.round(((chapterIndex + 1) / content.chapters.length) * 100),
        }),
      });
      setNotice('Reading progress saved to your library.');
    } catch (reason) {
      setNotice(reason instanceof Error ? reason.message : 'Unable to save reading progress.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadTick((t) => t + 1);
            }}
            tintColor="#F4B49C"
          />
        }
      >
        <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', marginBottom: 16 }}>Discover</Text>
        <View style={{ minHeight: 50, borderRadius: 12, backgroundColor: '#1C1C20', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 18 }}>
          <Ionicons name="search" size={20} color="#A19D97" />
          <TextInput value={query} onChangeText={setQuery} returnKeyType="search" placeholder="Books, audiobooks, authors" placeholderTextColor="#777780" style={{ flex: 1, color: 'white', marginLeft: 10, paddingVertical: 12 }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
          {[
            { group: 'format', value: '', label: 'All formats' },
            { group: 'format', value: 'ebook', label: 'Ebooks' },
            { group: 'format', value: 'audiobook', label: 'Audiobooks' },
            { group: 'format', value: 'bundle', label: 'Bundles' },
            { group: 'price', value: '', label: 'Any price' },
            { group: 'price', value: 'free', label: 'Free' },
            { group: 'price', value: 'paid', label: 'Paid' },
            { group: 'price', value: 'offers', label: 'Offers' },
          ].map((option) => {
            const selectedFilter = option.group === 'format' ? format === option.value : price === option.value;
            return (
              <Pressable
                key={`${option.group}-${option.value}`}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedFilter }}
                onPress={() => option.group === 'format' ? setFormat(option.value) : setPrice(option.value)}
                style={{ minHeight: 38, paddingHorizontal: 12, borderRadius: 8, backgroundColor: selectedFilter ? '#F4B49C' : '#29292F', alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: selectedFilter ? '#111113' : 'white', fontSize: 12, fontWeight: '700' }}>{option.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 20 }} /> : null}
        {loadError ? (
          <View style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text accessibilityRole="alert" style={{ color: '#F4B49C', flex: 1 }}>{loadError}</Text>
            <Pressable accessibilityRole="button" onPress={() => { setLoadError(null); setReloadTick((t) => t + 1); }} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: '#F4B49C' }}>
              <Text style={{ color: '#F4B49C', fontWeight: '700', fontSize: 12 }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !loadError && publications.length === 0 ? (
          <View style={{ paddingVertical: 16, gap: 10 }}>
            <Text style={{ color: '#A19D97' }}>No publications match this search.</Text>
            {(query || format || price) ? (
              <Pressable accessibilityRole="button" onPress={() => { setQuery(''); setFormat(''); setPrice(''); }} style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#29292F' }}>
                <Text style={{ color: 'white', fontWeight: '700', fontSize: 12 }}>Clear filters</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {publications.map((publication) => {
          const isSaved = wishlistIds.includes(publication.id);
          return (
            <View key={publication.id} style={{ minHeight: 98, borderBottomWidth: 1, borderBottomColor: '#29292F', flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
              <Pressable accessibilityRole="button" onPress={() => void openPublication(publication)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                {resolveAssetUrl(publication.coverUrl) ? (
                  <Image source={{ uri: resolveAssetUrl(publication.coverUrl) }} style={{ width: 56, height: 72, borderRadius: 6, backgroundColor: '#29292F' }} />
                ) : (
                  <View style={{ width: 56, height: 72, borderRadius: 6, backgroundColor: '#29292F', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={publication.format === 'ebook' ? 'book-outline' : 'headset-outline'} size={24} color="#F4B49C" />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12, paddingRight: 8 }}>
                  <Text numberOfLines={2} style={{ color: 'white', fontWeight: '800' }}>{publication.title}</Text>
                  <Text numberOfLines={1} style={{ color: '#A19D97', marginTop: 4 }}>{publication.authorName}</Text>
                  <Text style={{ color: '#A19D97', fontSize: 12, marginTop: 4 }}>{publication.category} · {publication.format}{publication.isFree ? ' · Free' : ''}</Text>
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${publication.title} ${isSaved ? 'from' : 'to'} wishlist`} onPress={() => void toggleWishlist(publication)} style={{ padding: 10 }}>
                <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color="#F4B49C" />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={Boolean(selected)} animationType="slide" onRequestClose={() => setSelected(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
          <View style={{ flex: 1, padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <Text numberOfLines={2} style={{ color: 'white', fontSize: 21, fontWeight: '800', flex: 1 }}>{selected?.title}</Text>
              {selected ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Toggle wishlist" onPress={() => void toggleWishlist(selected)} style={{ padding: 8 }}>
                  <Ionicons name={wishlistIds.includes(selected.id) ? 'heart' : 'heart-outline'} size={22} color="#F4B49C" />
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Close publication" onPress={() => setSelected(null)} style={{ padding: 8 }}>
                <Ionicons name="close" size={24} color="white" />
              </Pressable>
            </View>
            <Text style={{ color: '#A19D97', marginBottom: 16 }}>{selected?.authorName} · {selected?.category}</Text>
            {contentLoading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 24 }} /> : null}
            {contentError ? <Text accessibilityRole="alert" style={{ color: '#F4B49C' }}>{contentError}</Text> : null}
            {content ? (
              <ScrollView style={{ flex: 1 }}>
                {content.chapters[chapterIndex] ? (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ color: '#A19D97', fontSize: 12, marginBottom: 8 }}>Chapter {chapterIndex + 1} of {content.chapters.length}</Text>
                    <Text style={{ color: '#F4B49C', fontWeight: '800', fontSize: 18, marginBottom: 12 }}>{content.chapters[chapterIndex].title}</Text>
                    <Text style={{ color: content.chapters[chapterIndex].locked ? '#A19D97' : 'white', lineHeight: 24 }}>{content.chapters[chapterIndex].content}</Text>
                    {content.chapters[chapterIndex].locked ? <Text style={{ color: '#A19D97', marginTop: 12 }}>Add this work to your library for full access.</Text> : null}
                  </View>
                ) : null}
              </ScrollView>
            ) : null}
            {content && content.chapters.length > 1 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <Pressable accessibilityRole="button" disabled={chapterIndex === 0} onPress={() => setChapterIndex((current) => Math.max(0, current - 1))} style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', opacity: chapterIndex === 0 ? 0.4 : 1 }}>
                  <Text style={{ color: 'white', fontWeight: '700' }}>Previous</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={chapterIndex >= content.chapters.length - 1} onPress={() => setChapterIndex((current) => Math.min(content.chapters.length - 1, current + 1))} style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', opacity: chapterIndex >= content.chapters.length - 1 ? 0.4 : 1 }}>
                  <Text style={{ color: 'white', fontWeight: '700' }}>Next</Text>
                </Pressable>
              </View>
            ) : null}
            {content && user ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveBookmark()} style={{ flex: 1, minHeight: 40, borderRadius: 8, backgroundColor: '#1C1C20', borderWidth: 1, borderColor: '#2C2C32', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="bookmark-outline" size={16} color="#F4B49C" />
                  <Text style={{ color: 'white', fontWeight: '700', fontSize: 12 }}>Bookmark</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => setShowNoteComposer((open) => !open)} style={{ flex: 1, minHeight: 40, borderRadius: 8, backgroundColor: '#1C1C20', borderWidth: 1, borderColor: '#2C2C32', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="create-outline" size={16} color="#F4B49C" />
                  <Text style={{ color: 'white', fontWeight: '700', fontSize: 12 }}>{showNoteComposer ? 'Hide note' : 'Add note'}</Text>
                </Pressable>
              </View>
            ) : null}
            {showNoteComposer ? (
              <View style={{ marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: '#1C1C20', borderWidth: 1, borderColor: '#2C2C32' }}>
                <TextInput
                  value={noteText}
                  onChangeText={setNoteText}
                  multiline
                  maxLength={500}
                  placeholder="Write a thought about this chapter..."
                  placeholderTextColor="#777780"
                  style={{ minHeight: 68, color: 'white', textAlignVertical: 'top', marginBottom: 8 }}
                />
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveNote()} style={{ minHeight: 40, borderRadius: 8, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
                  <Text style={{ color: '#111113', fontWeight: '800', fontSize: 13 }}>Save note</Text>
                </Pressable>
              </View>
            ) : null}
            {notice ? <Text style={{ color: '#8ED9B6', marginVertical: 10 }}>{notice}</Text> : null}
            {content?.hasFullAccess && inLibrary ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProgress()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
                {saving ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>Save reading progress</Text>}
              </Pressable>
            ) : selected?.isFree ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void addFreePublication()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: '#F4B49C', alignItems: 'center', justifyContent: 'center', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
                {saving ? <ActivityIndicator color="#111113" /> : <Text style={{ color: '#111113', fontWeight: '800' }}>Add free work to library</Text>}
              </Pressable>
            ) : (
              <Text style={{ color: '#A19D97', marginTop: 12 }}>Paid checkout is completed on the AQILI web marketplace.</Text>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
