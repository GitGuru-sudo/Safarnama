import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import LottieView from 'lottie-react-native';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  ArrowLeft,
  Building2,
  Check,
  ChevronRight,
  Compass,
  LockKeyhole,
  Mountain,
  Navigation,
  Share2,
  Sparkles,
  UsersRound,
  Waves,
} from 'lucide-react-native';
import { getDestinationCenter, getDestinations, getSeedDestinations, getSeedSpots, getSpots } from '@/api/data';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errorMapper';
import { withRetry } from '@/lib/request';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { DestinationDetailSkeleton, ShimmerBox } from '@/components/Shimmer';
import { Button, EmptyState, ErrorState, OfflineBanner, SelectablePill, SpotCard } from '@/components/ui';
import { formatSpotCategory, formatTerrain, isProfileComplete } from '@/lib/formatters';
import { hapticSuccess, SPRING_BOUNCY } from '@/lib/motion';
import { useNetworkStatus } from '@/lib/network';
import { useSession, useTheme, type ThemeColors } from '@/store/session';
import type { Destination, SpotCategory, Terrain } from '@/types/db';

const confettiSource = require('../../assets/lottie/confetti.json');

const CATEGORIES: Array<SpotCategory | 'all'> = ['all', 'historical', 'photo', 'street food', 'shopping'];

function categoryLabel(category: SpotCategory | 'all') {
  return category === 'all' ? 'All spots' : formatSpotCategory(category);
}

function TerrainBadgeIcon({ terrain, color, size = 13 }: { terrain?: Terrain; color: string; size?: number }) {
  if (terrain === 'beach') return <Waves size={size} color={color} />;
  if (terrain === 'city') return <Building2 size={size} color={color} />;
  return <Mountain size={size} color={color} />;
}

/**
 * Coin balance that rolls smoothly from its previous value to the new one
 * (for example 998 -> 996 right after an unlock ceremony).
 */
function AnimatedCoinChip({ value }: { value?: number }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const animated = useSharedValue(value ?? 0);
  const primed = useRef(value !== undefined);
  const [shown, setShown] = useState(value ?? 0);

  useEffect(() => {
    if (value === undefined) return;
    if (!primed.current || reduced) {
      primed.current = true;
      animated.value = value;
      setShown(value);
      return;
    }
    animated.value = withTiming(value, { duration: 780, easing: Easing.out(Easing.cubic) });
  }, [animated, reduced, value]);

  useAnimatedReaction(
    () => Math.round(animated.value),
    (current, previous) => {
      if (current !== previous) runOnJS(setShown)(current);
    },
  );

  if (value === undefined) {
    return <ShimmerBox width={88} height={36} borderRadius={99} />;
  }

  return (
    <View style={styles.coinChip} accessibilityLabel={`${shown} coins`}>
      <Sparkles size={13} color={colors.accent} />
      <Text style={styles.coinChipValue}>{shown}</Text>
      <Text style={styles.coinChipUnit}>coins</Text>
    </View>
  );
}

function SpotsSkeleton() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View>
      {[0, 1].map((index) => (
        <View key={index} style={styles.spotSkeleton}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <ShimmerBox width={72} height={22} borderRadius={99} />
            <ShimmerBox width={82} height={22} borderRadius={99} />
          </View>
          <ShimmerBox width="62%" height={17} borderRadius={7} style={{ marginTop: 12 }} />
          <ShimmerBox width="96%" height={12} borderRadius={6} style={{ marginTop: 10 }} />
          <ShimmerBox width="74%" height={12} borderRadius={6} style={{ marginTop: 8 }} />
          <ShimmerBox width="100%" height={44} borderRadius={14} style={{ marginTop: 14 }} />
        </View>
      ))}
    </View>
  );
}

function StampBurst({ name }: { name: string }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    progress.value = reduced ? 1 : withSpring(1, SPRING_BOUNCY);
  }, [progress, reduced]);

  const stampStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.45, 1]) }, { rotate: '-7deg' }],
  }));

  return (
    <View pointerEvents="none" style={styles.stampOverlay}>
      <Animated.View style={[styles.stampCard, stampStyle]}>
        <View style={styles.stampIcon}>
          <Check size={20} color={colors.onPrimary} />
        </View>
        <Text style={styles.stampKicker}>PASSPORT STAMPED</Text>
        <Text numberOfLines={1} style={styles.stampName}>
          {name}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function DestinationDetail() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <DestinationDetailScreen />;
}

function DestinationDetailScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const destinationId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { user, profile, refreshProfile } = useSession();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const online = useNetworkStatus();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<SpotCategory | 'all'>('all');
  const [unlockError, setUnlockError] = useState('');
  const [celebrate, setCelebrate] = useState(false);

  const destination = useQuery({
    queryKey: ['destination', destinationId, user?.id],
    queryFn: async () => {
      const values = hasSupabaseConfig ? await getDestinations(user?.id) : getSeedDestinations();
      return values.find((item) => item.id === destinationId);
    },
    enabled: Boolean(user && Number.isFinite(destinationId)),
    staleTime: 24 * 60 * 60 * 1000,
  });

  /**
   * Access can only come from the authenticated user's own unlock row.
   * URL parameters like `?unlocked=1` are deliberately ignored.
   */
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

  const spots = useQuery({
    queryKey: ['spots', destinationId],
    queryFn: () => (hasSupabaseConfig ? getSpots(destinationId) : Promise.resolve(getSeedSpots(destinationId))),
    enabled: Boolean(access.data) && Number.isFinite(destinationId),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });

  const heroImageStyle = useAnimatedStyle(() => {
    if (reduced) return { transform: [{ scale: 1.03 }] };
    const translateY = interpolate(scrollY.value, [-140, 0, 300], [-80, 0, 150], Extrapolation.CLAMP);
    const scale = interpolate(scrollY.value, [-140, 0, 300], [1.28, 1.05, 1.05], Extrapolation.CLAMP);
    return { transform: [{ translateY }, { scale }] };
  });

  const topBarBackdropStyle = useAnimatedStyle(() => ({
    opacity: reduced ? 1 : interpolate(scrollY.value, [150, 235], [0, 1], Extrapolation.CLAMP),
  }));

  const topBarTitleStyle = useAnimatedStyle(() => ({
    opacity: reduced ? 1 : interpolate(scrollY.value, [165, 245], [0, 1], Extrapolation.CLAMP),
  }));

  useEffect(() => {
    if (!celebrate) return;
    const timer = setTimeout(() => setCelebrate(false), 1700);
    return () => clearTimeout(timer);
  }, [celebrate]);

  const visible = useMemo(
    () => (spots.data ?? []).filter((spot) => category === 'all' || spot.category === category),
    [spots.data, category],
  );
  const center = getDestinationCenter(destinationId);
  const displayName = destination.data?.name ?? name ?? 'Destination';
  const coins = profile?.coins;
  const unlockCost = destination.data?.unlock_cost ?? 2;
  const cover = destination.data?.cover_url ?? null;
  const terrain = destination.data?.terrain;
  const spotCount = destination.data?.spot_count ?? 0;
  const unlocked = Boolean(access.data);

  const unlock = async () => {
    if (!user || !online || busy) {
      if (!online) Alert.alert('You are offline', 'Unlocks need a live connection.');
      return;
    }
    setBusy(true);
    setUnlockError('');
    try {
      const { error } = await withRetry(() => supabase.rpc('unlock_destination', { p_dest: destinationId }), {
        idempotent: false,
      });
      if (error) throw error;
      await refreshProfile();
      client.setQueryData<Destination[]>(['destinations', user.id], (current) =>
        current?.map((item) => (item.id === destinationId ? { ...item, unlocked: true } : item)),
      );
      client.setQueryData(['destination-access', user.id, destinationId], true);
      void client.invalidateQueries({ queryKey: ['spots', destinationId] });
      setCelebrate(true);
      void hapticSuccess();
    } catch (cause) {
      const message = friendlyError(cause);
      setUnlockError(message);
      Alert.alert('Could not unlock', message);
    } finally {
      setBusy(false);
    }
  };

  const openDirections = useCallback(() => {
    if (center) {
      void Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&destination=${center.latitude},${center.longitude}`,
      );
    }
  }, [center]);

  const shareDestination = useCallback(async () => {
    const text = `${displayName} on Safarnama — curated spots, local meetups and city stories.`;
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const nav = navigator as Navigator & {
          share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
        };
        if (nav.share) {
          await nav.share({ title: `Safarnama · ${displayName}`, text, url: window.location.href });
        } else if (nav.clipboard?.writeText) {
          await nav.clipboard.writeText(`${text} ${window.location.href}`);
          Alert.alert('Link copied', `${displayName} is ready to share with your circle.`);
        }
        return;
      }
      await Share.share({ message: text, title: `Safarnama · ${displayName}` });
    } catch {
      // Sharing can be dismissed by the user.
    }
  }, [displayName]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/explore');
  };

  if (!Number.isFinite(destinationId)) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <EmptyState title="Destination not found" message="That trail does not exist. Head back to Explore to pick another." />
        <View style={{ paddingHorizontal: 20 }}>
          <Button variant="secondary" onPress={goBack}>
            Back to Explore
          </Button>
        </View>
      </View>
    );
  }

  if ((access.isLoading && !access.data) || (destination.isLoading && !destination.data)) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <DestinationDetailSkeleton />
      </View>
    );
  }

  if ((access.isError && !access.data) || (destination.isError && !destination.data)) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + 8 }]}>
        <View style={styles.fallbackHeader}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={10}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 }}
          >
            <ArrowLeft size={18} color={colors.primary} />
            <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>Back</Text>
          </Pressable>
        </View>
        <ErrorState
          message={friendlyError(access.error ?? destination.error)}
          onRetry={() => {
            void access.refetch();
            void destination.refetch();
          }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {!online ? <OfflineBanner /> : null}

      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        <View style={styles.hero}>
          <Animated.View style={[StyleSheet.absoluteFill, heroImageStyle]}>
            {cover ? (
              <Image
                source={{ uri: cover }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={320}
                cachePolicy="memory-disk"
                placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
              />
            ) : (
              <LinearGradient colors={[colors.surfaceAlt, colors.surface]} style={StyleSheet.absoluteFill} />
            )}
          </Animated.View>
          <LinearGradient
            colors={[colors.heroScrimTop, colors.heroScrimMid, colors.heroScrimBottom]}
            locations={[0, 0.42, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={styles.heroCaption}>
            <View style={styles.heroPill}>
              <TerrainBadgeIcon terrain={terrain} color={colors.onImage} size={13} />
              <Text style={styles.heroPillText}>{formatTerrain(terrain)} trail</Text>
            </View>
            <Text style={styles.heroTitle}>{displayName}</Text>
            <Text style={styles.heroSubtitle}>
              {spotCount > 0
                ? `${spotCount} curated ${spotCount === 1 ? 'spot' : 'spots'} · local circle · city stories`
                : 'Curated spots · local circle · city stories'}
            </Text>
          </View>
        </View>

        {unlocked ? (
          <View style={styles.body}>
            <View style={styles.unlockedRow}>
              <View style={styles.unlockedBadge}>
                <Check size={13} color={colors.success} />
                <Text style={styles.unlockedBadgeText}>Destination unlocked</Text>
              </View>
              <Text style={styles.bodyHint}>Passport stamped</Text>
            </View>

            <Text style={styles.heading}>Find the feeling of {displayName}</Text>
            <Text style={styles.bodyCopy}>
              Curated places, a local circle and stories from travellers who have been here.
            </Text>

            <View style={styles.actionRow}>
              <Button variant="secondary" onPress={openDirections} style={{ flex: 1 }}>
                <View style={styles.buttonRow}>
                  <Navigation size={16} color={colors.primary} />
                  <Text style={styles.secondaryBtnText}>Directions</Text>
                </View>
              </Button>
              <Button
                onPress={() =>
                  router.push({ pathname: '/host', params: { destinationId: String(destinationId) } })
                }
                style={{ flex: 1 }}
              >
                <View style={styles.buttonRow}>
                  <UsersRound size={16} color={colors.onPrimary} />
                  <Text style={styles.primaryBtnText}>Host meetup</Text>
                </View>
              </Button>
            </View>

            <Button
              variant="secondary"
              onPress={() =>
                router.push({
                  pathname: '/destination/posts/[id]',
                  params: { id: String(destinationId), name: displayName },
                })
              }
              style={{ marginTop: 10, justifyContent: 'flex-start', paddingVertical: 12 }}
            >
              <View style={styles.storiesRow}>
                <View style={styles.storiesIcon}>
                  <Compass size={17} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.storiesTitle}>City stories</Text>
                  <Text numberOfLines={1} style={styles.storiesSubtitle}>
                    Read notes and post moments from {displayName}
                  </Text>
                </View>
                <ChevronRight size={17} color={colors.muted} />
              </View>
            </Button>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Curated spots</Text>
              <Text style={styles.sectionCount}>
                {visible.length} {visible.length === 1 ? 'place' : 'places'}
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
            >
              {CATEGORIES.map((item) => (
                <SelectablePill
                  key={item}
                  label={categoryLabel(item)}
                  active={category === item}
                  onPress={() => setCategory(item)}
                />
              ))}
            </ScrollView>

            {spots.isError ? (
              <ErrorState
                compact
                message={friendlyError(spots.error)}
                onRetry={() => void spots.refetch()}
              />
            ) : spots.isLoading ? (
              <SpotsSkeleton />
            ) : visible.length === 0 ? (
              <EmptyState
                title="No spots in this category"
                message="Try another category to keep exploring."
              />
            ) : (
              visible.map((spot, index) => (
                <Animated.View
                  key={spot.id}
                  entering={
                    reduced
                      ? FadeIn.duration(180)
                      : FadeInDown.delay(Math.min(index, 6) * 65)
                          .duration(320)
                          .easing(Easing.out(Easing.cubic))
                  }
                >
                  <SpotCard
                    spot={spot}
                    onDirections={() =>
                      void Linking.openURL(
                        `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`,
                      )
                    }
                  />
                </Animated.View>
              ))
            )}
          </View>
        ) : (
          <View style={styles.body}>
            <Text style={styles.eyebrow}>New trail</Text>
            <Text style={styles.heading}>Open {displayName}</Text>
            <Text style={styles.bodyCopy}>
              Unlock the curated spots, local meetups and city stories waiting inside this destination.
            </Text>

            <View style={styles.previewStack}>
              {[0, 1, 2].map((index) => (
                <View
                  key={index}
                  style={[
                    styles.previewCard,
                    index > 0 && { marginTop: -14, transform: [{ scale: 1 - index * 0.035 }] },
                  ]}
                >
                  <View style={styles.previewThumb}>
                    {cover ? (
                      <Image
                        source={{ uri: cover }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        blurRadius={16}
                        transition={250}
                      />
                    ) : (
                      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.surfaceAlt }]} />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={[styles.redactedBar, { width: index === 1 ? '58%' : '72%' }]} />
                    <View style={[styles.redactedBar, { width: '92%', height: 8, opacity: 0.55 }]} />
                    <View style={[styles.redactedBar, { width: '66%', height: 8, opacity: 0.45 }]} />
                  </View>
                  <LockKeyhole size={16} color={colors.accent} />
                </View>
              ))}
              <BlurView intensity={26} tint={colors.blurTint} style={StyleSheet.absoluteFill} pointerEvents="none" />
            </View>

            <View style={styles.paywallCard}>
              <BlurView intensity={42} tint={colors.blurTint} style={StyleSheet.absoluteFill} pointerEvents="none" />
              <View style={styles.paywallInner}>
                <View style={styles.lockBadge}>
                  <LockKeyhole size={20} color={colors.onAccent} />
                </View>
                <Text style={styles.paywallTitle}>
                  Unlock {displayName} for {unlockCost} coins
                </Text>
                <Text style={styles.paywallSubtitle}>
                  {spotCount > 0
                    ? `${spotCount} curated local ${spotCount === 1 ? 'spot' : 'spots'} + active meetups + city stories waiting inside`
                    : 'Curated local spots + active meetups + city stories waiting inside'}
                </Text>

                {coins !== undefined ? (
                  <View style={styles.balanceRow}>
                    <Text style={styles.balanceLabel}>Balance</Text>
                    <View style={styles.balanceValueRow}>
                      <Text style={styles.balanceBefore}>{coins}</Text>
                      <ChevronRight size={13} color={colors.muted} />
                      <Text style={styles.balanceAfter}>{Math.max(0, coins - unlockCost)}</Text>
                      <Text style={styles.balanceUnit}>coins</Text>
                    </View>
                  </View>
                ) : null}

                {!online ? (
                  <Text style={styles.offlineNote}>Connect to the internet to unlock this destination.</Text>
                ) : null}
                {unlockError ? (
                  <Text accessibilityRole="alert" style={styles.errorText}>
                    {unlockError}
                  </Text>
                ) : null}

                <Button
                  loading={busy}
                  loadingLabel="Unlocking..."
                  disabled={!online || busy}
                  onPress={() => void unlock()}
                  style={{ marginTop: 16, minHeight: 50 }}
                >
                  {`Unlock for ${unlockCost} coins`}
                </Button>

                <View style={styles.perksRow}>
                  {['Curated spots', 'Local meetups', 'City stories'].map((perk) => (
                    <View key={perk} style={styles.perk}>
                      <Check size={12} color={colors.primary} />
                      <Text style={styles.perkText}>{perk}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>
        )}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Animated.View pointerEvents="none" style={[styles.topBarBackdrop, topBarBackdropStyle]} />
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          style={({ pressed }) => [styles.frostedPill, { opacity: pressed ? 0.72 : 1 }]}
        >
          <ArrowLeft size={17} color={colors.glassText} />
          <Text style={styles.frostedPillText}>Back</Text>
        </Pressable>

        <Animated.Text numberOfLines={1} style={[styles.topBarTitle, topBarTitleStyle]}>
          {displayName}
        </Animated.Text>

        <View style={styles.topBarRight}>
          <AnimatedCoinChip value={coins} />
          <Pressable
            onPress={() => void shareDestination()}
            accessibilityRole="button"
            accessibilityLabel={`Share ${displayName}`}
            hitSlop={8}
            style={({ pressed }) => [styles.frostedIcon, { opacity: pressed ? 0.72 : 1 }]}
          >
            <Share2 size={17} color={colors.glassText} />
          </Pressable>
        </View>
      </View>

      {celebrate ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <LottieView
            source={confettiSource}
            autoPlay
            loop={false}
            resizeMode="cover"
            style={styles.confetti}
            webStyle={{ width: '100%', height: '100%' }}
          />
          <StampBurst name={displayName} />
        </View>
      ) : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
    },
    hero: {
      height: 280,
      overflow: 'hidden',
      borderBottomLeftRadius: 28,
      borderBottomRightRadius: 28,
      backgroundColor: colors.surface,
    },
    heroCaption: {
      position: 'absolute',
      left: 20,
      right: 20,
      bottom: 22,
    },
    heroPill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.heroPillBg,
      borderWidth: 1,
      borderColor: colors.heroPillBorder,
      borderRadius: 99,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    heroPillText: {
      color: colors.onImage,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      letterSpacing: 0.3,
    },
    heroTitle: {
      color: colors.onImage,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 32,
      marginTop: 10,
    },
    heroSubtitle: {
      color: colors.onImageMuted,
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      marginTop: 4,
    },
    topBar: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 20,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingBottom: 10,
    },
    topBarBackdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.glass,
      borderBottomWidth: 1,
      borderBottomColor: colors.glassBorder,
    },
    topBarTitle: {
      flex: 1,
      color: colors.glassText,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 17,
      textAlign: 'center',
    },
    topBarRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    frostedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 36,
      paddingHorizontal: 12,
      borderRadius: 99,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    frostedPillText: {
      color: colors.glassText,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    frostedIcon: {
      width: 36,
      height: 36,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.glassBorder,
    },
    coinChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: 36,
      paddingHorizontal: 10,
      borderRadius: 99,
      backgroundColor: colors.glass,
      borderWidth: 1,
      borderColor: colors.goldBorder,
    },
    coinChipValue: {
      color: colors.glassText,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    coinChipUnit: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
    },
    body: {
      paddingHorizontal: 20,
      paddingTop: 22,
    },
    eyebrow: {
      color: colors.accent,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    heading: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 25,
      lineHeight: 32,
      marginTop: 6,
    },
    bodyCopy: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      lineHeight: 21,
      marginTop: 8,
    },
    unlockedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12,
    },
    unlockedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.successSoft,
      borderWidth: 1,
      borderColor: colors.successBorder,
      borderRadius: 99,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    unlockedBadgeText: {
      color: colors.success,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
    },
    bodyHint: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    actionRow: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 18,
    },
    buttonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    primaryBtnText: {
      color: colors.onPrimary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    secondaryBtnText: {
      color: colors.text,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    storiesRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      flex: 1,
    },
    storiesIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
    },
    storiesTitle: {
      color: colors.text,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    storiesSubtitle: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
      marginTop: 2,
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 24,
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 19,
    },
    sectionCount: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
    },
    spotSkeleton: {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 20,
      padding: 16,
      marginBottom: 12,
    },
    previewStack: {
      marginTop: 22,
      borderRadius: 24,
      overflow: 'hidden',
      paddingBottom: 58,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    previewCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginHorizontal: 12,
      marginTop: 12,
      padding: 12,
      borderRadius: 18,
      backgroundColor: colors.overlay,
      borderWidth: 1,
      borderColor: colors.border,
    },
    previewThumb: {
      width: 52,
      height: 52,
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: colors.surfaceAlt,
    },
    redactedBar: {
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.borderStrong,
    },
    paywallCard: {
      marginTop: -46,
      marginHorizontal: 2,
      borderRadius: 24,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.glass,
      zIndex: 3,
    },
    paywallInner: {
      padding: 20,
    },
    lockBadge: {
      width: 44,
      height: 44,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.accent,
    },
    paywallTitle: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 21,
      lineHeight: 28,
      marginTop: 14,
    },
    paywallSubtitle: {
      color: colors.muted,
      fontFamily: 'Inter_400Regular',
      fontSize: 13,
      lineHeight: 20,
      marginTop: 7,
    },
    balanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 16,
      paddingHorizontal: 13,
      paddingVertical: 10,
      borderRadius: 14,
      backgroundColor: colors.goldSoft,
      borderWidth: 1,
      borderColor: colors.goldBorder,
    },
    balanceLabel: {
      color: colors.gold,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
    },
    balanceValueRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    balanceBefore: {
      color: colors.text,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    balanceAfter: {
      color: colors.accent,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 15,
    },
    balanceUnit: {
      color: colors.gold,
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
    },
    offlineNote: {
      color: colors.gold,
      fontFamily: 'Inter_400Regular',
      fontSize: 12,
      marginTop: 12,
    },
    errorText: {
      color: colors.danger,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
      marginTop: 10,
    },
    perksRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 12,
      marginTop: 14,
    },
    perk: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    perkText: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
    },
    fallbackHeader: {
      paddingHorizontal: 20,
      paddingBottom: 8,
    },
    stampOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stampCard: {
      alignItems: 'center',
      paddingHorizontal: 26,
      paddingVertical: 18,
      borderRadius: 22,
      backgroundColor: colors.sheet,
      borderWidth: 2,
      borderColor: colors.primary,
    },
    stampIcon: {
      width: 38,
      height: 38,
      borderRadius: 99,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
    },
    stampKicker: {
      color: colors.primaryGlow,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      letterSpacing: 1.6,
      marginTop: 10,
    },
    stampName: {
      color: colors.text,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 21,
      marginTop: 2,
      maxWidth: 220,
    },
    confetti: {
      width: '100%',
      height: '100%',
    },
  });
}
