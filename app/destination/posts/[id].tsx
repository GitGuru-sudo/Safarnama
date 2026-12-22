import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDestinationPosts, toggleDestinationPostLike } from '@/api/data';
import { PostCard } from '@/components/PostCard';
import { PostComposer } from '@/components/PostComposer';
import { AppHeader, EmptyState, ErrorState, OfflineBanner, Screen, Skeleton } from '@/components/ui';
import { friendlyError } from '@/lib/errorMapper';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { useNetworkStatus } from '@/lib/network';
import { useSession, useTheme } from '@/store/session';
import type { DestinationPost } from '@/types/db';

export default function DestinationPosts() {
  const { id, name, unlocked } = useLocalSearchParams<{ id: string; name?: string; unlocked?: string }>();
  const destinationId = Number(id); const destinationName = name ?? 'this city'; const router = useRouter(); const { user } = useSession(); const { colors } = useTheme(); const online = useNetworkStatus(); const client = useQueryClient(); const [busyLike, setBusyLike] = useState<number | null>(null);
  const access = useQuery({ queryKey: ['destination-access', user?.id, destinationId], queryFn: async () => { if (!hasSupabaseConfig || !user) return unlocked === '1'; const { data, error } = await supabase.from('unlocks').select('destination_id').eq('user_id', user.id).eq('destination_id', destinationId).maybeSingle(); if (error) throw error; return Boolean(data); }, enabled: Boolean(user), initialData: (!hasSupabaseConfig || !online) ? unlocked === '1' : undefined });
  const posts = useQuery({ queryKey: ['destination-posts', destinationId], queryFn: async () => { const rows = await getDestinationPosts(destinationId); return Promise.all(rows.map(async (post) => { if (!post.image_path) return post; const { data } = await supabase.storage.from('post-images').createSignedUrl(post.image_path, 60 * 60); return { ...post, image_url: data?.signedUrl ?? null }; })); }, enabled: Boolean(user && access.data), staleTime: 2 * 60 * 1000 });
  const toggleLike = async (post: DestinationPost) => { if (busyLike !== null) return; setBusyLike(post.id); try { await toggleDestinationPostLike(post.id, !post.liked_by_me); client.setQueryData<DestinationPost[]>(['destination-posts', destinationId], (current) => current?.map((item) => item.id === post.id ? { ...item, liked_by_me: !post.liked_by_me, like_count: Math.max(0, item.like_count + (post.liked_by_me ? -1 : 1)) } : item)); } catch (cause) { Alert.alert('Could not update like', friendlyError(cause)); } finally { setBusyLike(null); } };
  const onPublished = useCallback((post: DestinationPost) => { client.setQueryData<DestinationPost[]>(['destination-posts', destinationId], (current) => [post, ...(current ?? [])]); }, [client, destinationId]);
  const refresh = () => { void posts.refetch(); void access.refetch(); };
  const title = useMemo(() => `Stories from ${destinationName}`, [destinationName]);
  if (access.isLoading && !access.data) return <Screen><AppHeader title="City stories" onBack={() => router.back()} /><Skeleton /></Screen>;
  if (!access.data) return <Screen>{!online ? <OfflineBanner /> : null}<AppHeader title="City stories" onBack={() => router.back()} /><View style={{ flex: 1, padding: 24, justifyContent: 'center' }}><EmptyState title="Unlock this city first" message="City stories are shared by people who have opened this destination." /></View></Screen>;
  return <Screen>{!online ? <OfflineBanner /> : null}<AppHeader title="City stories" onBack={() => router.back()} /><FlatList data={posts.data ?? []} keyExtractor={(item) => String(item.id)} contentContainerStyle={{ padding: 20, paddingBottom: 30 }} ListHeaderComponent={<View><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 28 }}>{title}</Text><Text style={{ color: colors.muted, marginTop: 5, marginBottom: 18 }}>Notes, photos and local perspective from the Safarnama circle.</Text>{user ? <PostComposer destinationId={destinationId} userId={user.id} onPublished={onPublished} /> : null}</View>} renderItem={({ item }) => <PostCard post={item} onToggleLike={() => void toggleLike(item)} likeBusy={busyLike === item.id} />} ListEmptyComponent={posts.isError ? <ErrorState message={friendlyError(posts.error)} onRetry={() => void posts.refetch()} /> : posts.isLoading ? <Skeleton /> : <EmptyState title="No stories yet" message="Be the first traveller to leave a note about this city." />} refreshControl={<RefreshControl refreshing={posts.isFetching && Boolean(posts.data)} onRefresh={refresh} tintColor={colors.primary} />} /></Screen>;
}


