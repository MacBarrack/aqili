import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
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
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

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

type SponsorCard = {
  id: string;
  companyName: string;
  headline: string;
  summary: string;
  targetUrl: string;
};

function safeOpenUrl(raw: string | undefined) {
  if (!raw) return;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      void Linking.openURL(parsed.toString());
    }
  } catch {
    // Ignore malformed external URLs
  }
}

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
  const [sponsor, setSponsor] = useState<SponsorCard | null>(null);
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
    let cancelled = false;
    apiRequest<{ ads?: SponsorCard[]; campaigns?: SponsorCard[]; eligible?: boolean }>('/ads/eligible/discover')
      .then((res) => {
        if (cancelled) return;
        const list = res.ads || res.campaigns || [];
        setSponsor(list[0] || null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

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
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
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
            tintColor={colors.accent}
          />
        }
      >
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 16 }}>Discover</Text>
        <View style={{ minHeight: 50, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 18 }}>
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <TextInput value={query} onChangeText={setQuery} returnKeyType="search" placeholder="Books, audiobooks, authors" placeholderTextColor={colors.iconMuted} style={{ flex: 1, color: colors.text, marginLeft: 10, paddingVertical: 12 }} />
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
                style={{ minHeight: 38, paddingHorizontal: 12, borderRadius: 8, backgroundColor: selectedFilter ? colors.accent : colors.surface, borderWidth: 1, borderColor: selectedFilter ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}
              >
                <Text style={{ color: selectedFilter ? colors.accentInk : colors.text, fontSize: 12, fontWeight: '700' }}>{option.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Active Sponsor or Starter $21/mo Promo Card */}
        {sponsor ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => safeOpenUrl(sponsor.targetUrl)}
            style={{
              padding: 14,
              borderRadius: 14,
              backgroundColor: colors.accentSoft,
              borderWidth: 1,
              borderColor: colors.border,
              marginBottom: 16,
            }}
          >
            <Text style={{ color: colors.accent, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 }}>
              SPONSORED · {sponsor.companyName.toUpperCase()}
            </Text>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: '800', marginTop: 4 }}>{sponsor.headline}</Text>
            <Text numberOfLines={2} style={{ color: colors.textMuted, fontSize: 12.5, marginTop: 3, lineHeight: 18 }}>
              {sponsor.summary}
            </Text>
          </Pressable>
        ) : (
          <View
            style={{
              padding: 14,
              borderRadius: 14,
              backgroundColor: colors.accentSoft,
              borderWidth: 1,
              borderColor: colors.border,
              marginBottom: 16,
            }}
          >
            <Text style={{ color: colors.accent, fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 }}>
              PROMOTE HERE · FROM $21 / MONTH
            </Text>
            <Text style={{ color: colors.text, fontSize: 14.5, fontWeight: '800', marginTop: 3 }}>
              Reach AQILI readers &amp; listeners on web and mobile
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 3 }}>
              Book Starter Monthly Spotlight ($21/mo) and creative packages at aqili web /advertise.
            </Text>
          </View>
        )}

        {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        {loadError ? (
          <View style={{ marginBottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <Text accessibilityRole="alert" style={{ color: colors.danger, flex: 1 }}>{loadError}</Text>
            <Pressable accessibilityRole="button" onPress={() => { setLoadError(null); setReloadTick((t) => t + 1); }} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, borderColor: colors.accent }}>
              <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !loadError && publications.length === 0 ? (
          <View style={{ paddingVertical: 16, gap: 10 }}>
            <Text style={{ color: colors.textMuted }}>No publications match this search.</Text>
            {(query || format || price) ? (
              <Pressable accessibilityRole="button" onPress={() => { setQuery(''); setFormat(''); setPrice(''); }} style={{ alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: colors.surfaceRaised }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Clear filters</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        {publications.map((publication) => {
          const isSaved = wishlistIds.includes(publication.id);
          return (
            <View key={publication.id} style={{ minHeight: 98, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
              <Pressable accessibilityRole="button" onPress={() => void openPublication(publication)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                {resolveAssetUrl(publication.coverUrl) ? (
                  <Image source={{ uri: resolveAssetUrl(publication.coverUrl) }} style={{ width: 56, height: 72, borderRadius: 6, backgroundColor: colors.surfaceRaised }} />
                ) : (
                  <View style={{ width: 56, height: 72, borderRadius: 6, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={publication.format === 'ebook' ? 'book-outline' : 'headset-outline'} size={24} color={colors.accent} />
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12, paddingRight: 8 }}>
                  <Text numberOfLines={2} style={{ color: colors.text, fontWeight: '800' }}>{publication.title}</Text>
                  <Text numberOfLines={1} style={{ color: colors.textMuted, marginTop: 4 }}>{publication.authorName}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>{publication.category} · {publication.format}{publication.isFree ? ' · Free' : ''}</Text>
                </View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${isSaved ? 'Remove' : 'Save'} ${publication.title} ${isSaved ? 'from' : 'to'} wishlist`} onPress={() => void toggleWishlist(publication)} style={{ padding: 10 }}>
                <Ionicons name={isSaved ? 'bookmark' : 'bookmark-outline'} size={20} color={colors.accent} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      <Modal visible={Boolean(selected)} animationType="slide" onRequestClose={() => setSelected(null)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ flex: 1, padding: 20 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <Text numberOfLines={2} style={{ color: colors.text, fontSize: 21, fontWeight: '800', flex: 1 }}>{selected?.title}</Text>
              {selected ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Toggle wishlist" onPress={() => void toggleWishlist(selected)} style={{ padding: 8 }}>
                  <Ionicons name={wishlistIds.includes(selected.id) ? 'heart' : 'heart-outline'} size={22} color={colors.accent} />
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" accessibilityLabel="Close publication" onPress={() => setSelected(null)} style={{ padding: 8 }}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
            </View>
            <Text style={{ color: colors.textMuted, marginBottom: 16 }}>{selected?.authorName} · {selected?.category}</Text>
            {contentLoading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 24 }} /> : null}
            {contentError ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{contentError}</Text> : null}
            {content ? (
              <ScrollView style={{ flex: 1 }}>
                {content.chapters[chapterIndex] ? (
                  <View style={{ marginBottom: 20 }}>
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 8 }}>Chapter {chapterIndex + 1} of {content.chapters.length}</Text>
                    <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 18, marginBottom: 12 }}>{content.chapters[chapterIndex].title}</Text>
                    <Text style={{ color: content.chapters[chapterIndex].locked ? colors.textMuted : colors.text, lineHeight: 24 }}>{content.chapters[chapterIndex].content}</Text>
                    {content.chapters[chapterIndex].locked ? <Text style={{ color: colors.textMuted, marginTop: 12 }}>Add this work to your library for full access.</Text> : null}
                  </View>
                ) : null}
              </ScrollView>
            ) : null}
            {content && content.chapters.length > 1 ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
                <Pressable accessibilityRole="button" disabled={chapterIndex === 0} onPress={() => setChapterIndex((current) => Math.max(0, current - 1))} style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', opacity: chapterIndex === 0 ? 0.4 : 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Previous</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={chapterIndex >= content.chapters.length - 1} onPress={() => setChapterIndex((current) => Math.min(content.chapters.length - 1, current + 1))} style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: 'center', opacity: chapterIndex >= content.chapters.length - 1 ? 0.4 : 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Next</Text>
                </Pressable>
              </View>
            ) : null}
            {content && user ? (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveBookmark()} style={{ flex: 1, minHeight: 40, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="bookmark-outline" size={16} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Bookmark</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => setShowNoteComposer((open) => !open)} style={{ flex: 1, minHeight: 40, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Ionicons name="create-outline" size={16} color={colors.accent} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{showNoteComposer ? 'Hide note' : 'Add note'}</Text>
                </Pressable>
              </View>
            ) : null}
            {showNoteComposer ? (
              <View style={{ marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                <TextInput
                  value={noteText}
                  onChangeText={setNoteText}
                  multiline
                  maxLength={500}
                  placeholder="Write a thought about this chapter..."
                  placeholderTextColor={colors.iconMuted}
                  style={{ minHeight: 68, color: colors.text, textAlignVertical: 'top', marginBottom: 8 }}
                />
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveNote()} style={{ minHeight: 40, borderRadius: 8, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: saving ? 0.6 : 1 }}>
                  <Text style={{ color: colors.accentInk, fontWeight: '800', fontSize: 13 }}>Save note</Text>
                </Pressable>
              </View>
            ) : null}
            {notice ? <Text style={{ color: colors.success, marginVertical: 10 }}>{notice}</Text> : null}
            {content?.hasFullAccess && inLibrary ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void saveProgress()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
                {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Save reading progress</Text>}
              </Pressable>
            ) : selected?.isFree ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void addFreePublication()} style={{ minHeight: 48, borderRadius: 10, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', marginTop: 12, opacity: saving ? 0.6 : 1 }}>
                {saving ? <ActivityIndicator color={colors.accentInk} /> : <Text style={{ color: colors.accentInk, fontWeight: '800' }}>Add free work to library</Text>}
              </Pressable>
            ) : (
              <Text style={{ color: colors.textMuted, marginTop: 12 }}>Paid checkout is completed on the AQILI web marketplace.</Text>
            )}
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
