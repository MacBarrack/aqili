import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ReaderLogin } from '../components/ReaderLogin';
import { useReaderAuth } from '../context/AuthContext';
import { apiRequest, resolveAssetUrl } from '../lib/api';
import { aqiliNativeTheme } from '../../../packages/shared/aqiliNativeTheme';

const { colors } = aqiliNativeTheme;

type Publication = {
  id: string;
  title: string;
  authorName: string;
  format: string;
  coverUrl?: string;
};

type Entitlement = {
  publicationId: string;
  readingProgress: number;
  lastChapterIndex: number;
  lastActivityAt: string;
  completedReading: boolean;
};

type BookmarkItem = {
  id: string;
  publicationId: string;
  chapterIndex: number;
  positionLabel: string;
  type: 'ebook' | 'audio';
  createdAt: string;
};

type ReadingNoteItem = {
  id: string;
  publicationId: string;
  chapterIndex: number;
  excerpt?: string;
  note: string;
  createdAt: string;
};

type NotificationItem = {
  id: string;
  title: string;
  body?: string;
  message?: string;
  read: boolean;
  createdAt: string;
};

type LibraryData = {
  entitlements: Entitlement[];
  wishlistIds: string[];
  bookmarks?: BookmarkItem[];
  notes?: ReadingNoteItem[];
  notifications?: NotificationItem[];
};

export default function LibraryScreen() {
  const { user, ready } = useReaderAuth();
  const router = useRouter();
  const [library, setLibrary] = useState<LibraryData | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [view, setView] = useState<'library' | 'wishlist' | 'bookmarks' | 'notes' | 'alerts'>('library');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLibrary = useCallback(async (isRefresh = false) => {
    if (!user) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [libraryResult, catalogResult] = await Promise.all([
        apiRequest<LibraryData>('/library'),
        apiRequest<{ publications: Publication[] }>('/publications'),
      ]);
      setLibrary(libraryResult);
      setPublications(catalogResult.publications);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to load your library.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (ready && !user) {
      setLibrary(null);
      setPublications([]);
    }
  }, [ready, user]);

  useFocusEffect(
    useCallback(() => {
      if (ready && user) void loadLibrary();
    }, [ready, user, loadLibrary]),
  );

  async function toggleWishlist(publicationId: string) {
    try {
      await apiRequest(`/wishlist/${encodeURIComponent(publicationId)}`, { method: 'POST' });
      await loadLibrary();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update your wishlist.');
    }
  }

  async function deleteBookmark(id: string) {
    try {
      await apiRequest(`/bookmarks/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadLibrary();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete bookmark.');
    }
  }

  async function deleteNote(id: string) {
    try {
      await apiRequest(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE' });
      await loadLibrary();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to delete note.');
    }
  }

  async function markAllRead() {
    try {
      await apiRequest('/notifications/read-all', { method: 'POST' });
      await loadLibrary();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to mark alerts read.');
    }
  }

  const entitlements = library?.entitlements || [];
  const wishlistIds = library?.wishlistIds || [];
  const bookmarks = library?.bookmarks || [];
  const notes = library?.notes || [];
  const notifications = library?.notifications || [];
  const unreadCount = notifications.filter((item) => !item.read).length;

  const visiblePublications = view === 'library'
    ? entitlements.map((entitlement) => ({
        publication: publications.find((item) => item.id === entitlement.publicationId),
        entitlement,
      })).filter((item): item is { publication: Publication; entitlement: Entitlement } => Boolean(item.publication))
    : wishlistIds.map((id) => ({ publication: publications.find((item) => item.id === id), entitlement: undefined }))
        .filter((item): item is { publication: Publication; entitlement: undefined } => Boolean(item.publication));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void loadLibrary(true)} tintColor={colors.accent} />}
      >
        <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800', marginBottom: 16 }}>My library</Text>
        {!ready ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}
        {ready && !user ? (
          <>
            <Text style={{ color: colors.textMuted }}>Sign in to sync your library, wishlist, and reading progress.</Text>
            <ReaderLogin />
          </>
        ) : null}
        {user ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 16 }}>
              {([
                { key: 'library', label: 'My titles' },
                { key: 'wishlist', label: 'Wishlist' },
                { key: 'bookmarks', label: `Bookmarks (${bookmarks.length})` },
                { key: 'notes', label: `Notes (${notes.length})` },
                { key: 'alerts', label: unreadCount > 0 ? `Alerts (${unreadCount})` : 'Alerts' },
              ] as const).map((option) => (
                <Pressable key={option.key} accessibilityRole="button" accessibilityState={{ selected: view === option.key }} onPress={() => setView(option.key)} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 8, backgroundColor: view === option.key ? colors.accent : colors.surface, borderWidth: 1, borderColor: view === option.key ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: view === option.key ? colors.accentInk : colors.text, fontWeight: '800', fontSize: 13 }}>{option.label}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" accessibilityLabel="Browse publications" onPress={() => router.push('/discover')} style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="search" size={19} color={colors.accent} />
              </Pressable>
            </ScrollView>
            {loading ? <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} /> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: colors.danger, marginBottom: 14 }}>{error}</Text> : null}

            {(view === 'library' || view === 'wishlist') ? (
              <>
                {!loading && !error && visiblePublications.length === 0 ? (
                  <Text style={{ color: colors.textMuted, paddingVertical: 14 }}>{view === 'library' ? 'Your library is empty.' : 'Your wishlist is empty.'}</Text>
                ) : null}
                {visiblePublications.map(({ publication, entitlement }) => {
                  const coverUri = resolveAssetUrl(publication.coverUrl);
                  return (
                    <View key={publication.id} style={{ minHeight: 82, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${publication.title}`}
                        onPress={() => router.push({ pathname: '/discover', params: { publicationId: publication.id } })}
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                      >
                        {coverUri ? (
                          <Image source={{ uri: coverUri }} style={{ width: 48, height: 60, borderRadius: 6, backgroundColor: colors.surfaceRaised }} />
                        ) : (
                          <View style={{ width: 48, height: 60, borderRadius: 6, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' }}>
                            <Ionicons name={publication.format === 'ebook' ? 'book-outline' : 'headset-outline'} size={22} color={colors.accent} />
                          </View>
                        )}
                        <View style={{ flex: 1, marginLeft: 12 }}>
                          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '800' }}>{publication.title}</Text>
                          <Text numberOfLines={1} style={{ color: colors.textMuted, marginTop: 4 }}>{publication.authorName}</Text>
                          {entitlement ? (
                            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                              {entitlement.completedReading ? 'Completed' : `${entitlement.readingProgress}% read`} · {new Date(entitlement.lastActivityAt).toLocaleDateString()}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                      {view === 'wishlist' ? (
                        <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${publication.title} from wishlist`} onPress={() => void toggleWishlist(publication.id)} style={{ padding: 10 }}>
                          <Ionicons name="bookmark" size={20} color={colors.accent} />
                        </Pressable>
                      ) : (
                        <Ionicons name="chevron-forward" size={18} color={colors.iconMuted} />
                      )}
                    </View>
                  );
                })}
              </>
            ) : null}

            {view === 'bookmarks' ? (
              <>
                {!loading && bookmarks.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 14 }}>No saved bookmarks yet.</Text> : null}
                {bookmarks.map((bm) => {
                  const pub = publications.find((item) => item.id === bm.publicationId);
                  return (
                    <View key={bm.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/discover', params: { publicationId: bm.publicationId } })} style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '800' }}>{pub?.title || 'Publication'}</Text>
                        <Text style={{ color: colors.accent, fontSize: 12, marginTop: 3 }}>{bm.positionLabel}</Text>
                        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>{new Date(bm.createdAt).toLocaleDateString()}</Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel="Delete bookmark" onPress={() => void deleteBookmark(bm.id)} style={{ padding: 8 }}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}
              </>
            ) : null}

            {view === 'notes' ? (
              <>
                {!loading && notes.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 14 }}>No reading notes yet.</Text> : null}
                {notes.map((item) => {
                  const pub = publications.find((p) => p.id === item.publicationId);
                  return (
                    <View key={item.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '800' }}>{pub?.title || 'Publication'} · Ch. {item.chapterIndex + 1}</Text>
                        {item.excerpt ? <Text style={{ color: colors.accent, fontSize: 12, marginTop: 3 }}>{item.excerpt}</Text> : null}
                        <Text style={{ color: colors.text, marginTop: 6, lineHeight: 20 }}>{item.note}</Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>{new Date(item.createdAt).toLocaleDateString()}</Text>
                      </View>
                      <Pressable accessibilityRole="button" accessibilityLabel="Delete note" onPress={() => void deleteNote(item.id)} style={{ padding: 8 }}>
                        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  );
                })}
              </>
            ) : null}

            {view === 'alerts' ? (
              <>
                {unreadCount > 0 ? (
                  <Pressable accessibilityRole="button" onPress={() => void markAllRead()} style={{ alignSelf: 'flex-end', marginBottom: 10, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: colors.accentSoft }}>
                    <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 12 }}>Mark all read</Text>
                  </Pressable>
                ) : null}
                {!loading && notifications.length === 0 ? <Text style={{ color: colors.textMuted, paddingVertical: 14 }}>You are all caught up.</Text> : null}
                {notifications.map((alert) => (
                  <View key={alert.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 12 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <Text style={{ color: alert.read ? colors.textMuted : colors.text, fontWeight: '800', flex: 1 }}>{alert.title}</Text>
                      {!alert.read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent }} /> : null}
                    </View>
                    <Text style={{ color: colors.textMuted, marginTop: 4, lineHeight: 20 }}>{alert.body || alert.message || ''}</Text>
                    <Text style={{ color: colors.iconMuted, fontSize: 11, marginTop: 4 }}>{new Date(alert.createdAt).toLocaleDateString()}</Text>
                  </View>
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
