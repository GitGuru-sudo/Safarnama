import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { getMeetups, getMeetupContact, getMyRequests, getDestinationCenter } from '@/api/data';
import { friendlyError } from '@/lib/errorMapper';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { enqueue } from '@/store/outbox';
import * as Crypto from 'expo-crypto';
import { AppHeader, EmptyState, ErrorState, MeetupCard, OfflineBanner, Screen } from '@/components/ui';
import { useLastKnownLocation, distanceKm } from '@/lib/location';
import { useNetworkStatus } from '@/lib/network';
import { withRetry } from '@/lib/request';
import { useSession, useTheme } from '@/store/session';
import type { Meetup } from '@/types/db';

type Feed = 'near' | 'unlocked';
export default function Local() {
  const { user, profile } = useSession(); const { colors } = useTheme(); const online = useNetworkStatus(); const { location, permissionDenied } = useLastKnownLocation(); const [feed, setFeed] = useState<Feed>('near');
  const meetups = useQuery({ queryKey: ['meetups'], queryFn: () => hasSupabaseConfig ? getMeetups() : Promise.resolve([]), staleTime: 2 * 60 * 1000 });
  const requests = useQuery({ queryKey: ['my-requests', user?.id], queryFn: () => getMyRequests(user?.id ?? ''), enabled: Boolean(user && hasSupabaseConfig), staleTime: 30 * 1000 });
  const approvedIds = useMemo(() => (requests.data ?? []).filter((item) => item.status === 'approved').map((item) => item.meetup_id), [requests.data]);
  const contacts = useQuery({ queryKey: ['meetup-contacts', user?.id, approvedIds], queryFn: async () => { const values = await Promise.all(approvedIds.map(async (id) => [id, await getMeetupContact(id)] as const)); return Object.fromEntries(values); }, enabled: approvedIds.length > 0 && online, staleTime: 30 * 1000 });
  const refresh = useCallback(() => { void meetups.refetch(); void requests.refetch(); }, [meetups, requests]);
  const visible = useMemo(() => { const statuses = new Map((requests.data ?? []).map((item) => [item.meetup_id, item.status])); const withStatus = (meetups.data ?? []).map((item) => ({ ...item, request_status: statuses.get(item.id), ...(contacts.data?.[item.id] ?? {}) } as Meetup)); if (feed === 'unlocked' || !location) return withStatus; return withStatus.filter((meetup) => { const center = getDestinationCenter(meetup.destination_id); return center ? distanceKm(location, center) <= 250 : true; }); }, [feed, location, meetups.data, requests.data, contacts.data]);
  const request = async (meetupId: number) => { if (!user) return; try { if (!online) { await enqueue({ id: Crypto.randomUUID(), kind: 'request', payload: { meetupId, userId: user.id } }); Alert.alert('Saved for later', 'Your join request will sync when you reconnect.'); return; } const { error } = await withRetry(() => supabase.rpc('request_join', { p_meetup: meetupId, p_idempotency_key: Crypto.randomUUID() }), { idempotent: false }); if (error) throw error; await refresh(); } catch (error) { Alert.alert('Could not request a seat', friendlyError(error)); } };
  return <Screen>{!online ? <OfflineBanner /> : null}<AppHeader title="Local circle" coins={profile?.coins ?? 1000} /><View style={{ paddingHorizontal: 20, paddingBottom: 8 }}><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 26 }}>Find your people</Text><Text style={{ color: colors.muted, marginTop: 4 }}>{permissionDenied ? 'Location is off ? showing all meetups.' : 'Meet travellers heading somewhere beautiful.'}</Text><View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}><FeedChip label="Near me" active={feed === 'near'} onPress={() => setFeed('near')} colors={colors} /><FeedChip label="My unlocked" active={feed === 'unlocked'} onPress={() => setFeed('unlocked')} colors={colors} /></View></View>{meetups.isError ? <ErrorState message={friendlyError(meetups.error)} onRetry={refresh} /> : <FlatList data={visible} keyExtractor={(item) => String(item.id)} contentContainerStyle={{ padding: 20 }} renderItem={({ item }) => <MeetupCard item={item} onRequest={() => void request(item.id)} />} ListEmptyComponent={<EmptyState title="Your circle is quiet" message="Unlock a destination and host the first meetup." />} refreshControl={<RefreshControl refreshing={meetups.isFetching && Boolean(meetups.data)} onRefresh={refresh} tintColor={colors.primary} />} />}</Screen>;
}
function FeedChip({ label, active, onPress, colors }: { label: string; active: boolean; onPress: () => void; colors: { primary: string; surface: string; border: string } }) { return <Pressable onPress={onPress} style={{ backgroundColor: active ? colors.primary : colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 99, paddingVertical: 9, paddingHorizontal: 14 }}><Text style={{ color: active ? '#061C1A' : '#94A3B8', fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>{label}</Text></Pressable>; }

