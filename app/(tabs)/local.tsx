import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as Crypto from 'expo-crypto';
import LottieView from 'lottie-react-native';
import { Compass, MapPin, Plus, UsersRound } from 'lucide-react-native';
import {
  getDestinationCenter,
  getDestinations,
  getMeetupContact,
  getMeetups,
  getMyRequests,
} from '@/api/data';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { CoinSheet } from '@/components/CoinSheet';
import { useDialog } from '@/components/dialog';
import { LocalSkeleton } from '@/components/Shimmer';
import {
  AppHeader,
  Button,
  EmptyState,
  ErrorState,
  LivePulseDot,
  MeetupCard,
  OfflineBanner,
  Screen,
  SelectablePill,
} from '@/components/ui';
import { friendlyError } from '@/lib/errorMapper';
import { isProfileComplete } from '@/lib/formatters';
import { distanceKm, useLastKnownLocation } from '@/lib/location';
import { useNetworkStatus } from '@/lib/network';
import { withRetry } from '@/lib/request';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { enqueue } from '@/store/outbox';
import { useSession, useTheme, type ThemeColors } from '@/store/session';
import type { ContactType, Meetup } from '@/types/db';

const travelSource = require('../../assets/lottie/travel.json');

type Feed = 'near' | 'unlocked';

export default function Local() {
  const { session, profile, loading } = useSession();
  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <LocalScreen />;
}

function LocalScreen() {
  const router = useRouter();
  const { user, profile } = useSession();
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { showAlert } = useDialog();
  const online = useNetworkStatus();
  const { location, permissionDenied } = useLastKnownLocation();
  const [feed, setFeed] = useState<Feed>('near');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [coinSheetOpen, setCoinSheetOpen] = useState(false);

  const meetups = useQuery({
    queryKey: ['meetups'],
    queryFn: () => (hasSupabaseConfig ? getMeetups() : Promise.resolve([])),
    enabled: Boolean(user),
    staleTime: 2 * 60 * 1000,
  });

  const requests = useQuery({
    queryKey: ['my-requests', user?.id],
    queryFn: () => getMyRequests(user?.id ?? ''),
    enabled: Boolean(user && hasSupabaseConfig),
    staleTime: 30 * 1000,
  });

  const destinations = useQuery({
    queryKey: ['destinations', user?.id],
    queryFn: () => (hasSupabaseConfig ? getDestinations(user?.id) : Promise.resolve([])),
    enabled: Boolean(user),
    staleTime: 24 * 60 * 60 * 1000,
  });

  const unlockedDestinations = useMemo(
    () => (destinations.data ?? []).filter((item) => item.unlocked),
    [destinations.data],
  );

  const approvedIds = useMemo(
    () => (requests.data ?? []).filter((item) => item.status === 'approved').map((item) => item.meetup_id),
    [requests.data],
  );

  const contacts = useQuery({
    queryKey: ['meetup-contacts', user?.id, approvedIds],
    queryFn: async () => {
      const map: Record<number, { contact_type: ContactType; contact_value: string }> = {};
      const results = await Promise.all(
        approvedIds.map(async (id) => [id, await getMeetupContact(id).catch(() => null)] as const),
      );
      for (const [id, contact] of results) {
        if (contact) {
          map[id] = {
            contact_type: contact.contact_type as ContactType,
            contact_value: contact.contact_value,
          };
        }
      }
      return map;
    },
    enabled: approvedIds.length > 0 && online && hasSupabaseConfig,
    staleTime: 30 * 1000,
  });

  const visible = useMemo(() => {
    const statuses = new Map((requests.data ?? []).map((item) => [item.meetup_id, item.status]));
    const withStatus = (meetups.data ?? []).map(
      (item) =>
        ({
          ...item,
          request_status: statuses.get(item.id),
          ...(contacts.data?.[item.id] ?? {}),
        }) as Meetup,
    );
    if (feed === 'unlocked') {
      const unlockedIds = new Set(unlockedDestinations.map((item) => item.id));
      return withStatus.filter((item) => unlockedIds.has(item.destination_id));
    }
    if (!location) return withStatus;
    return withStatus.filter((meetup) => {
      const center = getDestinationCenter(meetup.destination_id);
      return center ? distanceKm(location, center) <= 250 : true;
    });
  }, [contacts.data, feed, location, meetups.data, requests.data, unlockedDestinations]);

  const refresh = useCallback(() => {
    void meetups.refetch();
    void requests.refetch();
    void destinations.refetch();
  }, [destinations, meetups, requests]);

  const request = async (meetupId: number) => {
    if (!user || busyId !== null) return;
    setBusyId(meetupId);
    try {
      if (!online) {
        await enqueue({
          id: Crypto.randomUUID(),
          kind: 'request',
          payload: { meetupId, userId: user.id },
        });
        showAlert('Saved for later', 'Your join request will sync when you reconnect.');
        return;
      }
      const { error } = await withRetry(
        () => supabase.rpc('request_join', { p_meetup: meetupId, p_idempotency_key: Crypto.randomUUID() }),
        { idempotent: false },
      );
      if (error) throw error;
      await refresh();
    } catch (error) {
      showAlert('Could not request a seat', friendlyError(error));
    } finally {
      setBusyId(null);
    }
  };

  const startHosting = () => {
    if (unlockedDestinations.length === 0) {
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
    if (unlockedDestinations.length === 1) {
      const only = unlockedDestinations[0]!;
      router.push({ pathname: '/host', params: { destinationId: String(only.id) } });
      return;
    }
    showAlert('Host a meetup', 'Choose a destination', [
      ...unlockedDestinations.slice(0, 5).map((item) => ({
        text: item.name,
        onPress: () => router.push({ pathname: '/host', params: { destinationId: String(item.id) } }),
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const loading = meetups.isLoading || (Boolean(user && hasSupabaseConfig) && requests.isLoading);
  const headerProps = {
    title: 'Local circle',
    coins: profile?.coins,
    coinLoading: !profile,
    onCoinsPress: () => setCoinSheetOpen(true),
  };

  return (
    <Screen>
      {!online ? <OfflineBanner /> : null}
      <AppHeader {...headerProps} />

      <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 26 }}>
          Find your people
        </Text>
        <Text style={{ color: colors.muted, marginTop: 4, fontFamily: 'Inter_400Regular', fontSize: 14 }}>
          Meet travellers heading somewhere beautiful.
        </Text>

        <View style={styles.radiusRow}>
          <View style={[styles.radiusPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {location ? (
              <LivePulseDot color={colors.success} size={8} />
            ) : (
              <MapPin size={13} color={colors.muted} />
            )}
            <Text style={[styles.radiusText, { color: colors.text }]}>
              {location
                ? 'Within 250 km of you'
                : permissionDenied
                  ? 'Location is off · showing all meetups'
                  : 'Finding your local radius...'}
            </Text>
          </View>
          {permissionDenied ? (
            <Pressable
              onPress={() => {
                void Linking.openSettings().catch(() => undefined);
              }}
              accessibilityRole="button"
              accessibilityLabel="Enable location"
              hitSlop={8}
              style={[styles.enableLocation, { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder }]}
            >
              <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>
                Enable location
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
          <SelectablePill
            label="Near me"
            active={feed === 'near'}
            onPress={() => setFeed('near')}
            icon={<MapPin size={13} color={feed === 'near' ? colors.onPrimary : colors.muted} />}
          />
          <SelectablePill
            label="My unlocked"
            active={feed === 'unlocked'}
            onPress={() => setFeed('unlocked')}
            icon={<Compass size={13} color={feed === 'unlocked' ? colors.onPrimary : colors.muted} />}
          />
        </View>
      </View>

      {meetups.isError ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
          <ErrorState message={friendlyError(meetups.error)} onRetry={refresh} />
        </ScrollView>
      ) : loading ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 16 }}>
          <LocalSkeleton />
        </ScrollView>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 130, flexGrow: 1 }}
          renderItem={({ item, index }) => (
            <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 55).duration(320)}>
              <MeetupCard item={item} onRequest={() => void request(item.id)} busy={busyId === item.id} />
            </Animated.View>
          )}
          ListEmptyComponent={
            <LocalEmptyState
              feed={feed}
              onExplore={() => router.push('/(tabs)/explore')}
              onHost={startHosting}
            />
          }
          refreshControl={
            <RefreshControl
              refreshing={(meetups.isFetching || requests.isFetching) && Boolean(meetups.data)}
              onRefresh={refresh}
              tintColor={colors.primary}
              colors={[colors.primary, colors.accent]}
            />
          }
        />
      )}

      <CoinSheet
        visible={coinSheetOpen}
        onClose={() => setCoinSheetOpen(false)}
        coins={profile?.coins}
        unlockedCount={unlockedDestinations.length}
        title="Coin wallet"
      />
    </Screen>
  );
}

function LocalEmptyState({
  feed,
  onExplore,
  onHost,
}: {
  feed: Feed;
  onExplore: () => void;
  onHost: () => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Animated.View entering={FadeInDown.duration(320)} style={styles.emptyWrap}>
      <View style={styles.emptyArt} pointerEvents="none">
        <LottieView
          source={travelSource}
          autoPlay
          loop
          style={styles.lottie}
          webStyle={{ width: 104, height: 104 }}
        />
      </View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>Your circle is quiet</Text>
      <Text style={[styles.emptyMessage, { color: colors.muted }]}>
        {feed === 'unlocked'
          ? 'Unlock a destination and host the first meetup for travellers heading there.'
          : 'Unlock a destination or host a meetup to bring local travellers together.'}
      </Text>
      <View style={styles.emptyActions}>
        <Button onPress={onExplore} style={{ minHeight: 48 }}>
          <View style={styles.buttonRow}>
            <Compass size={17} color={colors.onPrimary} />
            <Text style={[styles.primaryButtonText, { color: colors.onPrimary }]}>Explore destinations</Text>
          </View>
        </Button>
        <Button variant="secondary" onPress={onHost} style={{ minHeight: 48 }}>
          <View style={styles.buttonRow}>
            <Plus size={17} color={colors.primary} />
            <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Host a meetup</Text>
          </View>
        </Button>
      </View>
      <View style={styles.emptyHint}>
        <UsersRound size={13} color={colors.muted} />
        <Text style={[styles.emptyHintText, { color: colors.muted }]}>Approved travellers get one-tap contact details.</Text>
      </View>
    </Animated.View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    radiusRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
      marginTop: 14,
    },
    radiusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      borderWidth: 1,
      borderRadius: 99,
      paddingHorizontal: 12,
      paddingVertical: 8,
      flexShrink: 1,
    },
    radiusText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 12,
      flexShrink: 1,
    },
    enableLocation: {
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: 99,
      borderWidth: 1,
    },
    emptyWrap: {
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 26,
    },
    emptyArt: {
      width: 104,
      height: 104,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    lottie: {
      width: 104,
      height: 104,
    },
    emptyTitle: {
      fontFamily: 'Poppins_600SemiBold',
      fontSize: 21,
    },
    emptyMessage: {
      fontFamily: 'Inter_400Regular',
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
      marginTop: 7,
      maxWidth: 320,
    },
    emptyActions: {
      alignSelf: 'stretch',
      gap: 10,
      marginTop: 20,
      maxWidth: 360,
      width: '100%',
    },
    buttonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    primaryButtonText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 15,
    },
    secondaryButtonText: {
      fontFamily: 'Inter_600SemiBold',
      fontSize: 15,
    },
    emptyHint: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 16,
    },
    emptyHintText: {
      fontFamily: 'Inter_400Regular',
      fontSize: 11,
    },
  });
}
