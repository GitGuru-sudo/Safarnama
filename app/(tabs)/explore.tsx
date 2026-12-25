import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Building2, LockKeyhole, Mountain, Search, Sparkles, Star, Waves, X } from 'lucide-react-native';
import { getDestinations, getSeedDestinations, getSpots } from '@/api/data';
import { friendlyError } from '@/lib/errorMapper';
import { formatTerrain } from '@/lib/formatters';
import { hasSupabaseConfig } from '@/lib/supabase';
import { useNetworkStatus } from '@/lib/network';
import {
  AppHeader,
  Button,
  DestinationCard,
  EmptyState,
  ErrorState,
  OfflineBanner,
  RefreshBanner,
  Screen,
  SelectablePill,
} from '@/components/ui';
import { ExploreSkeleton, ShimmerBox } from '@/components/Shimmer';
import { CoinSheet } from '@/components/CoinSheet';
import { useSession, useTheme, type ThemeColors } from '@/store/session';
import type { Destination, Terrain } from '@/types/db';

const TERRAIN_OPTIONS: Array<{ value: Terrain | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'mountains', label: 'Mountains' },
  { value: 'beach', label: 'Beach' },
  { value: 'city', label: 'City' },
];

function terrainIcon(value: Terrain | 'all', color: string) {
  if (value === 'mountains') return <Mountain size={13} color={color} />;
  if (value === 'beach') return <Waves size={13} color={color} />;
  if (value === 'city') return <Building2 size={13} color={color} />;
  return <Sparkles size={13} color={color} />;
}

export default function Explore() {
  const router = useRouter();
  const { user, profile } = useSession();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const online = useNetworkStatus();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();

  const [terrain, setTerrain] = useState<Terrain | 'all'>('all');
  const [search, setSearch] = useState('');
  const [coinSheetOpen, setCoinSheetOpen] = useState(false);

  const scrollY = useSharedValue(0);
  const heroScrollX = useSharedValue(0);

  const query = useQuery({
    queryKey: ['destinations', user?.id],
    queryFn: async () => {
      if (!hasSupabaseConfig) return getSeedDestinations();
      try {
        return await getDestinations(user?.id);
      } catch (error) {
        const cached = queryClient.getQueryData<Destination[]>(['destinations', user?.id]);
        if (cached) return cached;
        throw error;
      }
    },
    enabled: Boolean(user),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (query.data ?? [])
      .filter((item) => terrain === 'all' || item.terrain === terrain)
      .filter((item) => {
        if (!term) return true;
        return (
          item.name.toLowerCase().includes(term) ||
          formatTerrain(item.terrain).toLowerCase().includes(term) ||
          (term === 'beach' && item.terrain === 'beach')
        );
      })
      .sort(
        (a, b) =>
          Number(Boolean(b.terrain === profile?.terrain)) - Number(Boolean(a.terrain === profile?.terrain)),
      );
  }, [query.data, terrain, search, profile?.terrain]);

  const featured = useMemo(() => {
    return [...visible].sort((a, b) => Number(Boolean(b.unlocked)) - Number(Boolean(a.unlocked))).slice(0, 3);
  }, [visible]);

  const unlockedCount = useMemo(() => (query.data ?? []).filter((item) => item.unlocked).length, [query.data]);

  useEffect(() => {
    for (const destination of visible.filter((item) => item.unlocked).slice(0, 3)) {
      void queryClient.prefetchQuery({
        queryKey: ['spots', destination.id],
        queryFn: () => (hasSupabaseConfig ? getSpots(destination.id) : Promise.resolve([])),
        staleTime: 24 * 60 * 60 * 1000,
      });
    }
  }, [queryClient, visible]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const onHeroScroll = useAnimatedScrollHandler((event) => {
    heroScrollX.value = event.contentOffset.x;
  });

  const greetingStyle = useAnimatedStyle(() => {
    if (reduced) return { height: 78, opacity: 1 };
    return {
      height: interpolate(scrollY.value, [0, 90], [78, 0], Extrapolation.CLAMP),
      opacity: interpolate(scrollY.value, [0, 60], [1, 0], Extrapolation.CLAMP),
    };
  });

  const openDestination = useCallback(
    (item: Destination) => {
      router.push({ pathname: '/destination/[id]', params: { id: String(item.id), name: item.name } });
    },
    [router],
  );

  const refresh = useCallback(() => {
    void query.refetch();
  }, [query]);

  const headerProps = {
    title: 'Explore',
    showBrand: true,
    coins: profile?.coins,
    coinLoading: !profile,
    onCoinsPress: () => setCoinSheetOpen(true),
  };

  if (query.isLoading) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader {...headerProps} />
        <ScrollView showsVerticalScrollIndicator={false}>
          <ExploreSkeleton />
        </ScrollView>
      </Screen>
    );
  }

  if (query.isError) {
    return (
      <Screen>
        {!online ? <OfflineBanner /> : null}
        <AppHeader {...headerProps} />
        <ErrorState message={friendlyError(query.error)} onRetry={refresh} />
      </Screen>
    );
  }

  const heroWidth = Math.max(260, Math.min(width - 40, 560));
  const firstName = profile?.name?.split(' ')[0] ?? 'traveller';

  return (
    <Screen>
      {!online ? <OfflineBanner /> : null}
      <AppHeader {...headerProps} />
      {Platform.OS === 'web' ? <RefreshBanner visible={query.isFetching && Boolean(query.data)} /> : null}

      <Animated.View style={[{ overflow: 'hidden' }, greetingStyle]}>
        <View style={{ paddingHorizontal: 20, paddingBottom: 6 }}>
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 27 }}>
            Where next, {firstName}?
          </Text>
          <Text style={{ color: colors.muted, marginTop: 4, fontFamily: 'Inter_400Regular', fontSize: 14 }}>
            Unlock a place and find your people.
          </Text>
        </View>
      </Animated.View>

      <View style={{ paddingHorizontal: 20 }}>
        <View style={styles.searchBar}>
          <Search size={18} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search cities, mountains, beaches..."
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.searchInput}
            accessibilityLabel="Search destinations"
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              style={{ padding: 4 }}
            >
              <X size={16} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, marginBottom: 14, flexWrap: 'wrap' }}>
          {TERRAIN_OPTIONS.map((option) => (
            <SelectablePill
              key={option.value}
              label={option.label}
              active={terrain === option.value}
              onPress={() => setTerrain(option.value)}
              icon={terrainIcon(option.value, terrain === option.value ? colors.onPrimary : colors.muted)}
            />
          ))}
        </View>
      </View>

      <Animated.FlatList
        data={visible}
        keyExtractor={(item: Destination) => String(item.id)}
        numColumns={2}
        columnWrapperStyle={{ justifyContent: 'space-between' }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        ListHeaderComponent={
          <View>
            {featured.length > 0 ? (
              <View style={{ marginBottom: 6 }}>
                <Animated.ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  onScroll={onHeroScroll}
                  scrollEventThrottle={16}
                  snapToInterval={heroWidth + 12}
                  decelerationRate="fast"
                  contentContainerStyle={{ gap: 12 }}
                  style={{ overflow: 'visible' }}
                >
                  {featured.map((item, index) => (
                    <FeaturedCard
                      key={item.id}
                      item={item}
                      index={index}
                      width={heroWidth}
                      scrollX={heroScrollX}
                      onPress={() => openDestination(item)}
                    />
                  ))}
                </Animated.ScrollView>
              </View>
            ) : null}

            {visible.length > 0 ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 18,
                  marginBottom: 12,
                }}
              >
                <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 19 }}>
                  Popular Destinations
                </Text>
                <Text style={{ color: colors.muted, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>
                  {visible.length} {visible.length === 1 ? 'place' : 'places'}
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item, index }: { item: Destination; index: number }) => (
          <View style={{ width: '48%' }}>
            <DestinationCard item={item} index={index} onPress={() => openDestination(item)} />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            title="No places match"
            message="Try another city, terrain or clear your search."
            action={
              <Button
                variant="secondary"
                onPress={() => {
                  setSearch('');
                  setTerrain('all');
                }}
              >
                Clear filters
              </Button>
            }
          />
        }
        refreshControl={
          <RefreshControl
            refreshing={query.isFetching && Boolean(query.data)}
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
        unlockedCount={unlockedCount}
        title="Coin wallet"
      />
    </Screen>
  );
}

function FeaturedCard({
  item,
  index,
  width,
  scrollX,
  onPress,
}: {
  item: Destination;
  index: number;
  width: number;
  scrollX: SharedValue<number>;
  onPress: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  const reduced = useReducedMotion();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const imageStyle = useAnimatedStyle(() => {
    if (reduced) return { transform: [{ translateX: 0 }] };
    const translateX = interpolate(
      scrollX.value,
      [(index - 1) * (width + 12), index * (width + 12), (index + 1) * (width + 12)],
      [18, 0, -18],
      Extrapolation.CLAMP,
    );
    return { transform: [{ translateX }] };
  });

  const spotCount = item.spot_count ?? 0;
  return (
    <Animated.View entering={FadeInDown.delay(index * 80).duration(420)}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Featured destination ${item.name}`}
        style={{ width, height: 185, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.surface }}
      >
        {!loaded ? <ShimmerBox width="100%" height={185} borderRadius={22} style={StyleSheet.absoluteFill} /> : null}
        <Animated.View style={[StyleSheet.absoluteFill, { left: -18, right: -18, top: -18, bottom: -18 }, imageStyle]}>
          <Image
            source={item.cover_url ? { uri: item.cover_url } : undefined}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={300}
            cachePolicy="memory-disk"
            placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
          />
        </Animated.View>
        <LinearGradient
          colors={[colors.imageScrimStart, colors.imageScrimMid, colors.imageScrimEnd]}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.staffPick, { backgroundColor: colors.accent }]}>
          <Star size={12} color={colors.onAccent} fill={colors.onAccent} />
          <Text style={[styles.staffPickText, { color: colors.onAccent }]}>Staff Pick</Text>
        </View>
        <View style={[styles.featuredBadge, { backgroundColor: item.unlocked ? colors.success : colors.accent }]}>
          {item.unlocked ? (
            <Text style={{ color: colors.onSuccess, fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>Unlocked</Text>
          ) : (
            <>
              <LockKeyhole size={12} color={colors.onAccent} />
              <Text style={{ color: colors.onAccent, fontFamily: 'Inter_600SemiBold', fontSize: 11 }}>{item.unlock_cost} coins</Text>
            </>
          )}
        </View>
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 14 }}>
          <Text numberOfLines={1} style={{ color: colors.onImage, fontFamily: 'Poppins_600SemiBold', fontSize: 25 }}>
            {item.name}
          </Text>
          <Text numberOfLines={1} style={{ color: colors.onImageMuted, fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3 }}>
            {formatTerrain(item.terrain)} · {spotCount} curated {spotCount === 1 ? 'spot' : 'spots'} · {item.unlocked ? 'Ready to explore' : 'Tap to preview'}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    searchBar: {
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      paddingHorizontal: 13,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      paddingVertical: 0,
      outlineWidth: 0,
    },
    staffPick: {
      position: 'absolute',
      top: 12,
      left: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    staffPickText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
    },
    featuredBadge: {
      position: 'absolute',
      top: 12,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
  });
}
