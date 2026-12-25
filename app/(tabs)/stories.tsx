import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getDestinationPosts,
  getDestinations,
  toggleDestinationPostLike,
} from '@/api/data';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { CoinSheet } from '@/components/CoinSheet';
import { PostCard } from '@/components/PostCard';
import { PostComposer } from '@/components/PostComposer';
import { useDialog } from '@/components/dialog';
import { StoriesSkeleton } from '@/components/Shimmer';
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  OfflineBanner,
  Screen,
  SelectablePill,
} from '@/components/ui';
import { friendlyError } from '@/lib/errorMapper';
import { isProfileComplete } from '@/lib/formatters';
import { useNetworkStatus } from '@/lib/network';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { useSession, useTheme } from '@/store/session';
import type { DestinationPost } from '@/types/db';

export default function Stories() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <StoriesScreen />;
}

function StoriesScreen() {
  const router = useRouter();
  const { user, profile } = useSession();
  const { colors } = useTheme();
  const { showAlert } = useDialog();
  const online = useNetworkStatus();
  const client = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busyLike, setBusyLike] = useState<number | null>(null);
  const [coinSheetOpen, setCoinSheetOpen] = useState(false);

  const destinations = useQuery({
    queryKey: ['destinations', user?.id],
    queryFn: () => (hasSupabaseConfig ? getDestinations(user?.id) : Promise.resolve([])),
    enabled: Boolean(user),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const unlocked = useMemo(
    () => (destinations.data ?? []).filter((item) => item.unlocked),
    [destinations.data],
  );

  useEffect(() => {
    if (selectedId === null && unlocked[0]) setSelectedId(unlocked[0].id);
    if (selectedId !== null && !unlocked.some((item) => item.id === selectedId)) {
      setSelectedId(unlocked[0]?.id ?? null);
    }
  }, [selectedId, unlocked]);

  const posts = useQuery({
    queryKey: ['destination-posts', selectedId],
    queryFn: async () => {
      const rows = await getDestinationPosts(selectedId as number);
      return Promise.all(
        rows.map(async (post) => {
          if (!post.image_path) return post;
          const { data } = await supabase.storage
            .from('post-images')
            .createSignedUrl(post.image_path, 60 * 60);
          return { ...post, image_url: data?.signedUrl ?? null };
        }),
      );
    },
    enabled: Boolean(selectedId && user),
    staleTime: 2 * 60 * 1000,
  });

  const selected = unlocked.find((item) => item.id === selectedId);

  const onPublished = useCallback(
    (post: DestinationPost) => {
      if (!selectedId) return;
      client.setQueryData<DestinationPost[]>(['destination-posts', selectedId], (current) => [
        post,
        ...(current ?? []),
      ]);
    },
    [client, selectedId],
  );

  const toggleLike = async (post: DestinationPost) => {
    if (busyLike !== null || !selectedId) return;
    const queryKey = ['destination-posts', selectedId];
    const previous = client.getQueryData<DestinationPost[]>(queryKey);
    setBusyLike(post.id);
    client.setQueryData<DestinationPost[]>(queryKey, (current) =>
      current?.map((item) =>
        item.id === post.id
          ? {
              ...item,
              liked_by_me: !post.liked_by_me,
              like_count: Math.max(0, item.like_count + (post.liked_by_me ? -1 : 1)),
            }
          : item,
      ),
    );
    try {
      await toggleDestinationPostLike(post.id, !post.liked_by_me);
    } catch (cause) {
      if (previous) client.setQueryData(queryKey, previous);
      showAlert('Could not update like', friendlyError(cause));
    } finally {
      setBusyLike(null);
    }
  };

  const refresh = useCallback(() => {
    void destinations.refetch();
    void posts.refetch();
  }, [destinations, posts]);

  const headerProps = {
    title: 'City journal',
    coins: profile?.coins,
    coinLoading: !profile,
    onCoinsPress: () => setCoinSheetOpen(true),
  };

  if (destinations.isLoading) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader {...headerProps} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16 }}>
          <StoriesSkeleton />
        </ScrollView>
        <CoinSheet
          visible={coinSheetOpen}
          onClose={() => setCoinSheetOpen(false)}
          coins={profile?.coins}
          unlockedCount={0}
        />
      </Screen>
    );
  }

  if (destinations.isError) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader {...headerProps} />
        <ErrorState message={friendlyError(destinations.error)} onRetry={() => void destinations.refetch()} />
        <CoinSheet
          visible={coinSheetOpen}
          onClose={() => setCoinSheetOpen(false)}
          coins={profile?.coins}
          unlockedCount={0}
        />
      </Screen>
    );
  }

  if (unlocked.length === 0) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader {...headerProps} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 120 }}>
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 29 }}>
            Your city stories
          </Text>
          <Text style={{ color: colors.muted, marginTop: 5, lineHeight: 20 }}>
            Share a local tip, a memory or a frame from the road.
          </Text>
          <EmptyState
            title="Unlock a city to start posting"
            message="Open a destination from Explore, then share what makes it special with the circle."
            action={
              <Button onPress={() => router.push('/(tabs)/explore')}>
                Explore destinations
              </Button>
            }
          />
        </ScrollView>
        <CoinSheet
          visible={coinSheetOpen}
          onClose={() => setCoinSheetOpen(false)}
          coins={profile?.coins}
          unlockedCount={0}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      {!online ? <OfflineBanner /> : null}
      <AppHeader {...headerProps} />
      <FlatList
        data={posts.isLoading ? [] : posts.data ?? []}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
        ListHeaderComponent={
          <View>
            <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 29 }}>
              Your city stories
            </Text>
            <Text style={{ color: colors.muted, marginTop: 5, lineHeight: 20 }}>
              Share a local tip, a memory or a frame from the road.
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: 16 }}
            >
              {unlocked.map((item) => (
                <SelectablePill
                  key={item.id}
                  label={item.name}
                  active={selectedId === item.id}
                  onPress={() => setSelectedId(item.id)}
                />
              ))}
            </ScrollView>

            {selected && user ? (
              <PostComposer
                destinationId={selected.id}
                destinationName={selected.name}
                userId={user.id}
                onPublished={onPublished}
              />
            ) : null}

            {posts.isError ? (
              <ErrorState
                compact
                message={friendlyError(posts.error)}
                onRetry={() => void posts.refetch()}
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            onToggleLike={() => void toggleLike(item)}
            likeBusy={busyLike === item.id}
          />
        )}
        ListEmptyComponent={
          posts.isLoading ? (
            <StoriesSkeleton includePills={false} />
          ) : posts.isError ? undefined : (
            <EmptyState
              title="No stories in this city"
              message="Be the first traveller to leave a note about this place."
            />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={(destinations.isFetching || posts.isFetching) && Boolean(posts.data)}
            onRefresh={refresh}
            tintColor={colors.primary}
            colors={[colors.primary, colors.accent]}
          />
        }
      />
      <CoinSheet
        visible={coinSheetOpen}
        onClose={() => setCoinSheetOpen(false)}
        coins={profile?.coins}
        unlockedCount={unlocked.length}
      />
    </Screen>
  );
}
