import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOutUp,
  interpolate,
  Layout,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import {
  Briefcase,
  Building2,
  CalendarDays,
  Camera,
  Check,
  Compass,
  Heart,
  LogOut,
  Moon,
  Mountain,
  Pencil,
  Plus,
  Sun,
  UserRound,
  UsersRound,
  Waves,
} from 'lucide-react-native';
import {
  getDestinations,
  getHostedMeetups,
  getHostedRequests,
  respondToRequest,
} from '@/api/data';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { CoinSheet } from '@/components/CoinSheet';
import { ProfileSkeleton } from '@/components/Shimmer';
import { useDialog } from '@/components/dialog';
import {
  AppHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Screen,
} from '@/components/ui';
import { friendlyError } from '@/lib/errorMapper';
import {
  formatTerrain,
  formatTerrainExplorer,
  getTravelStyleChips,
  isProfileComplete,
  type TravelStyleChip,
} from '@/lib/formatters';
import {
  hapticSelection,
  hapticSuccess,
  SPRING_BOUNCY,
  SPRING_SNAPPY,
} from '@/lib/motion';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { useSession, useTheme, type ThemeColors, type ThemeMode } from '@/store/session';
import type { Destination, MeetupRequestWithDetails } from '@/types/db';

type ActivityTab = 'requests' | 'hosted' | 'passport';
const TAB_ORDER: ActivityTab[] = ['requests', 'hosted', 'passport'];

export default function Profile() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <ProfileScreen />;
}

function ProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, signOut } = useSession();
  const { colors, theme, setTheme } = useTheme();
  const { showAlert } = useDialog();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();

  const [tab, setTab] = useState<ActivityTab>('requests');
  const [busy, setBusy] = useState<{ id: number; action: 'approved' | 'rejected' } | null>(null);
  const [coinSheetOpen, setCoinSheetOpen] = useState(false);
  const [segmentWidth, setSegmentWidth] = useState(0);

  const unlocks = useQuery({
    queryKey: ['destinations', user?.id],
    queryFn: () => (hasSupabaseConfig ? getDestinations(user?.id) : Promise.resolve([])),
    enabled: Boolean(user),
    staleTime: 30 * 1000,
  });

  const hosted = useQuery({
    queryKey: ['hosted-meetups', user?.id],
    queryFn: () => getHostedMeetups(user?.id ?? ''),
    enabled: Boolean(user && hasSupabaseConfig),
    staleTime: 30 * 1000,
  });

  const requests = useQuery({
    queryKey: ['hosted-requests', user?.id],
    queryFn: () => getHostedRequests(user?.id ?? ''),
    enabled: Boolean(user && hasSupabaseConfig),
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  });

  useEffect(() => {
    if (!user || !hasSupabaseConfig) return;
    const channel = supabase
      .channel(`meetup-requests-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'meetup_requests' },
        () => {
          void queryClient.invalidateQueries({ queryKey: ['hosted-requests', user.id] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, queryClient]);

  const unlocked = useMemo(
    () => (unlocks.data ?? []).filter((item) => item.unlocked),
    [unlocks.data],
  );
  const chips = useMemo(() => getTravelStyleChips(profile), [profile]);

  const tabIndex = TAB_ORDER.indexOf(tab);
  const tabAnim = useSharedValue(0);
  const indicatorWidth = segmentWidth > 0 ? (segmentWidth - 8) / 3 : 0;

  useEffect(() => {
    tabAnim.value = reduced ? tabIndex : withSpring(tabIndex, SPRING_SNAPPY);
  }, [reduced, tabAnim, tabIndex]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tabAnim.value * indicatorWidth }],
  }));

  const selectTab = useCallback(
    (next: ActivityTab) => {
      if (next === tab) return;
      void hapticSelection();
      setTab(next);
    },
    [tab],
  );

  const respond = async (requestId: number, status: 'approved' | 'rejected') => {
    if (busy) return;
    setBusy({ id: requestId, action: status });
    try {
      await respondToRequest(requestId, status);
      queryClient.setQueryData<MeetupRequestWithDetails[]>(
        ['hosted-requests', user?.id],
        (current) => current?.filter((item) => item.id !== requestId),
      );
      void hapticSuccess();
      void requests.refetch();
    } catch (error) {
      showAlert('Could not update request', friendlyError(error));
    } finally {
      setBusy(null);
    }
  };

  const startHosting = () => {
    if (unlocked.length === 0) {
      showAlert(
        'Unlock a destination first',
        'Open a city in Explore and unlock it to host a meetup there.',
        [
          { text: 'Explore destinations', onPress: () => router.push('/(tabs)/explore') },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
      return;
    }
    if (unlocked.length === 1) {
      const only = unlocked[0]!;
      router.push({ pathname: '/host', params: { destinationId: String(only.id) } });
      return;
    }
    showAlert('Host a meetup', 'Choose a destination', [
      ...unlocked.slice(0, 5).map((item) => ({
        text: item.name,
        onPress: () => router.push({ pathname: '/host', params: { destinationId: String(item.id) } }),
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const confirmSignOut = () => {
    showAlert('Sign out?', 'Your saved data will stay on this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  };

  const headerProps = {
    title: 'Your profile',
    coins: profile?.coins,
    coinLoading: !profile,
    onCoinsPress: () => setCoinSheetOpen(true),
  };

  const initialLoading = unlocks.isLoading || hosted.isLoading || requests.isLoading;

  if (initialLoading) {
    return (
      <Screen>
        <AppHeader {...headerProps} />
        <ScrollView showsVerticalScrollIndicator={false}>
          <ProfileSkeleton />
        </ScrollView>
        <CoinSheet
          visible={coinSheetOpen}
          onClose={() => setCoinSheetOpen(false)}
          coins={profile?.coins}
          unlockedCount={unlocked.length}
        />
      </Screen>
    );
  }

  const requestCount = requests.data?.length ?? 0;
  const hostedCount = hosted.data?.length ?? 0;
  const unlockedCount = unlocked.length;
  const initials =
    profile?.name
      ?.split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '';

  return (
    <Screen>
      <AppHeader {...headerProps} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 56 }}
        refreshControl={
          <RefreshControl
            refreshing={
              (unlocks.isFetching || hosted.isFetching || requests.isFetching) &&
              (Boolean(unlocks.data) || Boolean(hosted.data) || Boolean(requests.data))
            }
            onRefresh={() => {
              void unlocks.refetch();
              void hosted.refetch();
              void requests.refetch();
            }}
            tintColor={colors.primary}
            colors={[colors.primary, colors.accent]}
          />
        }
      >
        <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
          <View style={{ position: 'relative' }}>
            <View style={styles.avatarRing}>
              {initials ? (
                <Text style={styles.avatarText}>{initials}</Text>
              ) : (
                <UserRound size={28} color={colors.primary} />
              )}
            </View>
            <View style={styles.cameraBadge}>
              <Camera size={12} color={colors.onPrimary} />
            </View>
          </View>
          <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 23, marginTop: 12 }}>
            {profile?.name || 'Traveller'}
          </Text>
          <View style={styles.explorerBadge}>
            <Compass size={13} color={colors.primary} />
            <Text style={styles.explorerBadgeText}>{formatTerrainExplorer(profile?.terrain)}</Text>
          </View>
          <Pressable
            onPress={() => router.push('/onboarding')}
            accessibilityRole="button"
            accessibilityLabel="Edit travel style"
            style={({ pressed }) => [styles.editStyle, { opacity: pressed ? 0.75 : 1 }]}
          >
            <Pencil size={13} color={colors.primary} />
            <Text style={styles.editStyleText}>Edit travel style</Text>
          </Pressable>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}>
          <Stat label="Unlocked" value={String(unlockedCount)} colors={colors} />
          <Stat label="Hosted" value={String(hostedCount)} colors={colors} />
          <Stat label="Pending" value={String(requestCount)} colors={colors} />
        </View>

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17 }}>
              Your travel style
            </Text>
            <Pressable
              onPress={() => router.push('/onboarding')}
              accessibilityRole="button"
              accessibilityLabel="Edit travel style"
              hitSlop={8}
            >
              <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>Edit</Text>
            </Pressable>
          </View>
          <View style={styles.chipWrap}>
            {chips.map((chip) => (
              <TravelStyleChip key={chip.key} chip={chip} />
            ))}
          </View>
        </Card>

        <Card style={{ marginTop: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17 }}>
                Appearance
              </Text>
              <Text style={{ color: colors.muted, fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 3, lineHeight: 17 }}>
                {theme === 'dark' ? 'Ink · midnight with porcelain white accents.' : 'Porcelain · warm white with ink-black accents.'}
              </Text>
            </View>
          </View>
          <View style={styles.themeTrack} accessibilityRole="radiogroup" accessibilityLabel="Appearance">
            {(['dark', 'light'] as const satisfies readonly ThemeMode[]).map((mode) => {
              const active = theme === mode;
              const isDark = mode === 'dark';
              return (
                <Pressable
                  key={mode}
                  onPress={() => {
                    if (active) return;
                    void hapticSelection();
                    setTheme(mode);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`${isDark ? 'Dark' : 'Light'} appearance`}
                  style={({ pressed }) => [
                    styles.themeOption,
                    active && styles.themeOptionActive,
                    { opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  {isDark ? (
                    <Moon size={15} color={active ? colors.onPrimary : colors.muted} />
                  ) : (
                    <Sun size={15} color={active ? colors.onPrimary : colors.muted} />
                  )}
                  <Text style={[styles.themeOptionText, active && styles.themeOptionTextActive]}>
                    {isDark ? 'Dark' : 'Light'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 19, marginTop: 24 }}>
          Your circle
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 3 }}>
          Requests, hosted plans and your unlocked passport.
        </Text>

        <View
          style={styles.segmentTrack}
          onLayout={(event) => setSegmentWidth(event.nativeEvent.layout.width)}
          accessibilityRole="tablist"
        >
          <Animated.View
            style={[styles.segmentPill, { width: indicatorWidth }, indicatorStyle]}
          />
          {TAB_ORDER.map((item) => {
            const active = tab === item;
            const label =
              item === 'requests'
                ? `Requests (${requestCount})`
                : item === 'hosted'
                  ? `Hosted (${hostedCount})`
                  : `Passport (${unlockedCount})`;
            return (
              <Pressable
                key={item}
                onPress={() => selectTab(item)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                style={styles.segmentButton}
              >
                <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Animated.View key={tab} entering={FadeIn.duration(180)} style={{ marginTop: 14 }}>
          {tab === 'requests' ? (
            requests.isError ? (
              <ErrorState
                compact
                message={friendlyError(requests.error)}
                onRetry={() => void requests.refetch()}
              />
            ) : requestCount > 0 ? (
              requests.data?.map((request, index) => (
                <Animated.View
                  key={request.id}
                  entering={reduced ? undefined : FadeInDown.delay(Math.min(index, 5) * 45).duration(240)}
                  exiting={reduced ? undefined : FadeOutUp.duration(220)}
                  layout={reduced ? undefined : Layout.springify().damping(18)}
                >
                  <Card style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={styles.requesterAvatar}>
                        <Text style={styles.requesterInitial}>
                          {(request.requester?.name ?? 'T').slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
                          {request.requester?.name ?? 'A traveller'} wants to join
                        </Text>
                        <Text numberOfLines={1} style={{ color: colors.muted, marginTop: 3, fontSize: 12 }}>
                          {request.meetup?.destination?.name ?? 'Your meetup'} ·{' '}
                          {request.meetup?.travel_date
                            ? new Date(request.meetup.travel_date).toLocaleDateString(undefined, {
                                day: 'numeric',
                                month: 'short',
                              })
                            : 'date pending'}
                        </Text>
                      </View>
                      {request.requester?.terrain ? (
                        <View style={styles.terrainMini}>
                          <Text style={styles.terrainMiniText}>{formatTerrain(request.requester.terrain)}</Text>
                        </View>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                      <Button
                        loading={busy?.id === request.id && busy.action === 'approved'}
                        disabled={busy?.id === request.id}
                        onPress={() => void respond(request.id, 'approved')}
                        style={{ flex: 1 }}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="secondary"
                        loading={busy?.id === request.id && busy.action === 'rejected'}
                        disabled={busy?.id === request.id}
                        onPress={() => void respond(request.id, 'rejected')}
                        style={{ flex: 1 }}
                      >
                        Reject
                      </Button>
                    </View>
                  </Card>
                </Animated.View>
              ))
            ) : (
              <EmptyState
                title="No pending requests"
                message="When someone asks to join your meetup, they will appear here."
              />
            )
          ) : null}

          {tab === 'hosted' ? (
            hosted.isError ? (
              <ErrorState
                compact
                message={friendlyError(hosted.error)}
                onRetry={() => void hosted.refetch()}
              />
            ) : hostedCount > 0 ? (
              hosted.data?.map((meetup, index) => (
                <Animated.View
                  key={meetup.id}
                  entering={reduced ? undefined : FadeInDown.delay(Math.min(index, 5) * 45).duration(240)}
                >
                  <Card style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 16 }}>
                          {meetup.destination?.name ?? 'Destination'}
                        </Text>
                        <Text style={{ color: colors.muted, marginTop: 4, fontSize: 12 }}>
                          {new Date(meetup.travel_date).toLocaleDateString(undefined, {
                            weekday: 'short',
                            day: 'numeric',
                            month: 'short',
                          })}{' '}
                          · {meetup.seats} {meetup.seats === 1 ? 'seat' : 'seats'}
                        </Text>
                      </View>
                      <View style={styles.hostingBadge}>
                        <Text style={styles.hostingBadgeText}>Hosting</Text>
                      </View>
                    </View>
                  </Card>
                </Animated.View>
              ))
            ) : (
              <EmptyState
                title="No meetups hosted yet"
                message="Open an unlocked destination and host your first plan."
                action={
                  <Button variant="secondary" onPress={startHosting}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                      <Plus size={16} color={colors.primary} />
                      <Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>
                        Host new meetup
                      </Text>
                    </View>
                  </Button>
                }
              />
            )
          ) : null}

          {tab === 'passport' ? (
            unlocks.isError ? (
              <ErrorState
                compact
                message={friendlyError(unlocks.error)}
                onRetry={() => void unlocks.refetch()}
              />
            ) : unlockedCount > 0 ? (
              <View style={styles.passportGrid}>
                {unlocked.map((destination, index) => (
                  <PassportStamp
                    key={destination.id}
                    destination={destination}
                    index={index}
                    onPress={() =>
                      router.push({
                        pathname: '/destination/[id]',
                        params: { id: String(destination.id), name: destination.name },
                      })
                    }
                  />
                ))}
              </View>
            ) : (
              <EmptyState
                title="Your passport is waiting"
                message="Unlock a destination to collect its stamp and city stories."
                action={
                  <Button onPress={() => router.push('/(tabs)/explore')}>
                    Explore destinations
                  </Button>
                }
              />
            )
          ) : null}
        </Animated.View>

        <Pressable
          onPress={confirmSignOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out of Safarnama"
          style={({ pressed }) => [styles.signOut, { opacity: pressed ? 0.65 : 1 }]}
        >
          <LogOut size={14} color={colors.muted} />
          <Text style={{ color: colors.muted, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>
            Sign out of Safarnama
          </Text>
        </Pressable>
      </ScrollView>

      <CoinSheet
        visible={coinSheetOpen}
        onClose={() => setCoinSheetOpen(false)}
        coins={profile?.coins}
        unlockedCount={unlockedCount}
      />
    </Screen>
  );
}

function Stat({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: { text: string; muted: string; surface: string; border: string };
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 16,
        paddingVertical: 14,
        alignItems: 'center',
      }}
    >
      <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 20 }}>{value}</Text>
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>{label}</Text>
    </View>
  );
}

function TravelStyleChip({ chip }: { chip: TravelStyleChip }) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const icon =
    chip.key === 'profession' ? (
      <Briefcase size={14} color={colors.primary} />
    ) : chip.key === 'pace' ? (
      <Compass size={14} color={colors.primary} />
    ) : chip.key === 'company' ? (
      <UsersRound size={14} color={colors.primary} />
    ) : chip.key === 'frequency' ? (
      <CalendarDays size={14} color={colors.accent} />
    ) : (
      <Heart size={14} color={colors.accent} />
    );

  return (
    <View style={styles.styleChip}>
      {icon}
      <Text style={styles.styleChipText}>{chip.label}</Text>
    </View>
  );
}

function PassportStamp({
  destination,
  index,
  onPress,
}: {
  destination: Destination;
  index: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const reduced = useReducedMotion();
  const stamp = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    stamp.value = reduced ? 1 : withDelay(index * 65, withSpring(1, SPRING_BOUNCY));
  }, [index, reduced, stamp]);

  const stampStyle = useAnimatedStyle(() => ({
    opacity: stamp.value,
    transform: [
      { scale: interpolate(stamp.value, [0, 1], [0.86, 1]) },
      { rotate: `${interpolate(stamp.value, [0, 1], [-4, 0])}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.stampWrap, stampStyle]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${destination.name} unlocked. Open destination.`}
        style={styles.stamp}
      >
        {destination.cover_url ? (
          <Image
            source={{ uri: destination.cover_url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={260}
            cachePolicy="memory-disk"
            placeholder={{ blurhash: 'LKO2?U%2Tw=w]~RBVZRi};RPxuwH' }}
          />
        ) : null}
        <View style={styles.stampScrim} />
        <View style={styles.stampCheck}>
          <Check size={12} color={colors.onSuccess} />
        </View>
        <View style={styles.stampBottom}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            {destination.terrain === 'beach' ? (
              <Waves size={12} color={colors.onImageMuted} />
            ) : destination.terrain === 'city' ? (
              <Building2 size={12} color={colors.onImageMuted} />
            ) : (
              <Mountain size={12} color={colors.onImageMuted} />
            )}
            <Text style={styles.stampTerrain}>{formatTerrain(destination.terrain)}</Text>
          </View>
          <Text numberOfLines={1} style={styles.stampName}>
            {destination.name}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    avatarRing: {
      width: 78,
      height: 78,
      borderRadius: 99,
      backgroundColor: colors.primarySoft,
      borderWidth: 2,
      borderColor: colors.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: colors.primary,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 26,
    },
    cameraBadge: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 26,
      height: 26,
      borderRadius: 99,
      backgroundColor: colors.primary,
      borderWidth: 2,
      borderColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    explorerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: 99,
      paddingHorizontal: 11,
      paddingVertical: 5,
      marginTop: 8,
    },
    explorerBadgeText: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
    },
    editStyle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 14,
      borderRadius: 99,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 13,
      paddingVertical: 8,
    },
    editStyleText: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 14,
    },
    styleChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.overlay,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 99,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    styleChipText: {
      color: colors.text,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
    },
    themeTrack: {
      flexDirection: 'row',
      marginTop: 14,
      padding: 4,
      borderRadius: 99,
      backgroundColor: colors.overlay,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 4,
    },
    themeOption: {
      flex: 1,
      minHeight: 40,
      borderRadius: 99,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingHorizontal: 10,
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
    },
    themeOptionText: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 13,
    },
    themeOptionTextActive: {
      color: colors.onPrimary,
    },
    segmentTrack: {
      flexDirection: 'row',
      height: 46,
      borderRadius: 999,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 4,
      marginTop: 14,
      position: 'relative',
    },
    segmentPill: {
      position: 'absolute',
      top: 4,
      bottom: 4,
      left: 4,
      borderRadius: 999,
      backgroundColor: colors.primary,
    },
    segmentButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 1,
      paddingHorizontal: 2,
    },
    segmentLabel: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 11,
    },
    segmentLabelActive: {
      color: colors.onPrimary,
    },
    requesterAvatar: {
      width: 38,
      height: 38,
      borderRadius: 99,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    requesterInitial: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 14,
    },
    terrainMini: {
      backgroundColor: colors.overlay,
      borderRadius: 99,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    terrainMiniText: {
      color: colors.muted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
    },
    hostingBadge: {
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    hostingBadgeText: {
      color: colors.primary,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    passportGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    stampWrap: {
      width: '48%',
    },
    stamp: {
      height: 118,
      borderRadius: 20,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    stampScrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: colors.heroScrimTop,
    },
    stampCheck: {
      position: 'absolute',
      top: 9,
      right: 9,
      width: 24,
      height: 24,
      borderRadius: 99,
      backgroundColor: colors.success,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stampBottom: {
      position: 'absolute',
      left: 11,
      right: 11,
      bottom: 10,
    },
    stampTerrain: {
      color: colors.onImageMuted,
      fontFamily: 'Inter_600SemiBold',
      fontSize: 10,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    stampName: {
      color: colors.onImage,
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 16,
      marginTop: 2,
    },
    signOut: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      marginTop: 28,
      paddingVertical: 12,
      alignSelf: 'center',
    },
  });
}
