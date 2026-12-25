import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getDestinationPosts, toggleDestinationPostLike } from '@/api/data';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { PostCard } from '@/components/PostCard';
import { PostComposer } from '@/components/PostComposer';
import { StoriesSkeleton } from '@/components/Shimmer';
import { useDialog } from '@/components/dialog';
import { AppHeader, EmptyState, ErrorState, OfflineBanner, Screen } from '@/components/ui';
import { friendlyError } from '@/lib/errorMapper';
import { isProfileComplete } from '@/lib/formatters';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { useNetworkStatus } from '@/lib/network';
import { useSession, useTheme } from '@/store/session';
import type { DestinationPost } from '@/types/db';

export default function DestinationPosts() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <DestinationPostsScreen />;
}

function DestinationPostsScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const destinationId = Number(id);
  const destinationName = name ?? 'this city';
  const router = useRouter();
  const { showAlert } = useDialog();
  const { user } = useSession();
  const { colors } = useTheme();
  const online = useNetworkStatus();
  const client = useQueryClient();
  const [busyLike, setBusyLike] = useState<number | null>(null);

  const access = useQuery({
    queryKey: ['destination-access', user?.id, destinationId],
    queryFn: async () => {
      if (!hasSupabaseConfig || !user) return false;
      const { data, error } = await supabase
        .from('unlocks')
        .select('destination_id')
        .eq('user_id', user.id)
        .eq('destination_id', destinationId)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
    enabled: Boolean(user && Number.isFinite(destinationId)),
    staleTime: 5 * 60 * 1000,
  });

  const posts = useQuery({
    queryKey: ['destination-posts', destinationId],
    queryFn: async () => {
      const rows = await getDestinationPosts(destinationId);
      return Promise.all(
        rows.map(async (post) => {
          if (!post.image_path) return post;
          const { data } = await supabase.storage.from('post-images').createSignedUrl(post.image_path, 60 * 60);
          return { ...post, image_url: data?.signedUrl ?? null };
        }),
      );
    },
    enabled: Boolean(user && access.data),
    staleTime: 2 * 60 * 1000,
  });

  const toggleLike = async (post: DestinationPost) => {
    if (busyLike !== null) return;
    setBusyLike(post.id);
    try {
      await toggleDestinationPostLike(post.id, !post.liked_by_me);
      client.setQueryData<DestinationPost[]>(['destination-posts', destinationId], (current) =>
        current?.map((item) =>
          item.id === post.id
            ? { ...item, liked_by_me: !post.liked_by_me, like_count: Math.max(0, item.like_count + (post.liked_by_me ? -1 : 1)) }
            : item,
        ),
      );
    } catch (cause) {
      showAlert('Could not update like', friendlyError(cause));
    } finally {
      setBusyLike(null);
    }
  };

  const onPublished = useCallback(
    (post: DestinationPost) => {
      client.setQueryData<DestinationPost[]>(['destination-posts', destinationId], (current) => [post, ...(current ?? [])]);
    },
    [client, destinationId],
  );
  const refresh = () => {
    void posts.refetch();
    void access.refetch();
  };
  const title = useMemo(() => `Stories from ${destinationName}`, [destinationName]);

  if (access.isLoading && !access.data) {
    return (
      <Screen>
        <AppHeader title="City stories" onBack={() => router.back()} />
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <StoriesSkeleton includePills={false} />
        </View>
      </Screen>
    );
  }

  if (!access.data) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader title="City stories" onBack={() => router.back()} />
        <View style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
          <EmptyState title="Unlock this city first" message="City stories are shared by people who have opened this destination." />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {!online ? <OfflineBanner /> : null}
      <AppHeader title="City stories" onBack={() => router.back()} />
      <FlatList
        data={posts.data ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: 20, paddingBottom: 30 }}
        ListHeaderComponent={
          <View>
            <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 28 }}>{title}</Text>
            <Text style={{ color: colors.muted, marginTop: 5, marginBottom: 18 }}>Notes, photos and local perspective from the Safarnama circle.</Text>
            {user ? (
              <PostComposer destinationId={destinationId} destinationName={destinationName} userId={user.id} onPublished={onPublished} />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard post={item} onToggleLike={() => void toggleLike(item)} likeBusy={busyLike === item.id} />
        )}
        ListEmptyComponent={
          posts.isError ? (
            <ErrorState message={friendlyError(posts.error)} onRetry={() => void posts.refetch()} />
          ) : posts.isLoading ? (
            <StoriesSkeleton includePills={false} />
          ) : (
            <EmptyState title="No stories yet" message="Be the first traveller to leave a note about this city." />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={posts.isFetching && Boolean(posts.data)}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary, colors.accent]}
          />
        }
      />
    </Screen>
  );
}
