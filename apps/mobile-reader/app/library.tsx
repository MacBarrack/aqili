import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ReaderLogin } from '../components/ReaderLogin';
import { useReaderAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';

type Publication = {
  id: string;
  title: string;
  authorName: string;
  format: string;
};

type Entitlement = {
  publicationId: string;
  readingProgress: number;
  lastChapterIndex: number;
  lastActivityAt: string;
  completedReading: boolean;
};

type LibraryData = {
  entitlements: Entitlement[];
  wishlistIds: string[];
};

export default function LibraryScreen() {
  const { user, ready } = useReaderAuth();
  const router = useRouter();
  const [library, setLibrary] = useState<LibraryData | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [view, setView] = useState<'library' | 'wishlist'>('library');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadLibrary() {
    if (!user) return;
    setLoading(true);
    setError(null);
    setLibrary(null);
    setPublications([]);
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
    }
  }

  useEffect(() => {
    if (ready && user) void loadLibrary();
    else if (ready) {
      setLibrary(null);
      setPublications([]);
    }
  }, [ready, user?.id]);

  async function toggleWishlist(publicationId: string) {
    try {
      await apiRequest(`/wishlist/${encodeURIComponent(publicationId)}`, { method: 'POST' });
      await loadLibrary();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update your wishlist.');
    }
  }

  const entitlements = library?.entitlements || [];
  const wishlistIds = library?.wishlistIds || [];
  const visiblePublications = view === 'library'
    ? entitlements.map((entitlement) => ({
        publication: publications.find((item) => item.id === entitlement.publicationId),
        entitlement,
      })).filter((item): item is { publication: Publication; entitlement: Entitlement } => Boolean(item.publication))
    : wishlistIds.map((id) => ({ publication: publications.find((item) => item.id === id), entitlement: undefined }))
        .filter((item): item is { publication: Publication; entitlement: undefined } => Boolean(item.publication));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#111113' }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
        <Text style={{ color: 'white', fontSize: 28, fontWeight: '800', marginBottom: 16 }}>My library</Text>
        {!ready ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 20 }} /> : null}
        {ready && !user ? (
          <>
            <Text style={{ color: '#A19D97' }}>Sign in to sync your library, wishlist, and reading progress.</Text>
            <ReaderLogin />
          </>
        ) : null}
        {user ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
              {(['library', 'wishlist'] as const).map((option) => (
                <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: view === option }} onPress={() => setView(option)} style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 8, backgroundColor: view === option ? '#F4B49C' : '#29292F', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: view === option ? '#111113' : 'white', fontWeight: '800' }}>{option === 'library' ? 'My titles' : 'Wishlist'}</Text>
                </Pressable>
              ))}
              <View style={{ flex: 1 }} />
              <Pressable accessibilityRole="button" accessibilityLabel="Browse publications" onPress={() => router.push('/discover')} style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: '#29292F', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="search" size={19} color="#F4B49C" />
              </Pressable>
            </View>
            {loading ? <ActivityIndicator color="#F4B49C" style={{ marginVertical: 20 }} /> : null}
            {error ? <Text accessibilityRole="alert" style={{ color: '#F4B49C', marginBottom: 14 }}>{error}</Text> : null}
            {!loading && !error && visiblePublications.length === 0 ? (
              <Text style={{ color: '#A19D97', paddingVertical: 14 }}>{view === 'library' ? 'Your library is empty.' : 'Your wishlist is empty.'}</Text>
            ) : null}
            {visiblePublications.map(({ publication, entitlement }) => (
              <View key={publication.id} style={{ minHeight: 82, borderBottomWidth: 1, borderBottomColor: '#29292F', flexDirection: 'row', alignItems: 'center', paddingVertical: 12 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${publication.title}`}
                  onPress={() => router.push({ pathname: '/discover', params: { publicationId: publication.id } })}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                >
                  <View style={{ width: 48, height: 60, borderRadius: 6, backgroundColor: '#29292F', alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={publication.format === 'ebook' ? 'book-outline' : 'headset-outline'} size={22} color="#F4B49C" />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text numberOfLines={1} style={{ color: 'white', fontWeight: '800' }}>{publication.title}</Text>
                    <Text numberOfLines={1} style={{ color: '#A19D97', marginTop: 4 }}>{publication.authorName}</Text>
                    {entitlement ? (
                      <Text style={{ color: '#A19D97', fontSize: 12, marginTop: 4 }}>
                        {entitlement.completedReading ? 'Completed' : `${entitlement.readingProgress}% read`} · {new Date(entitlement.lastActivityAt).toLocaleDateString()}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                {view === 'wishlist' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${publication.title} from wishlist`} onPress={() => void toggleWishlist(publication.id)} style={{ padding: 10 }}>
                    <Ionicons name="bookmark" size={20} color="#F4B49C" />
                  </Pressable>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color="#777780" />
                )}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
