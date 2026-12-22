import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Moon, Sun, UserRound } from 'lucide-react-native';
import { getDestinations, getHostedMeetups, getHostedRequests, respondToRequest } from '@/api/data';
import { friendlyError } from '@/lib/errorMapper';
import { hasSupabaseConfig, supabase } from '@/lib/supabase';
import { AppHeader, Button, Card, CoinPill, EmptyState, ErrorState, Screen } from '@/components/ui';
import { useSession, useTheme } from '@/store/session';

export default function Profile() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, signOut } = useSession();
  const { colors, theme, setTheme } = useTheme();
  const [busyRequest, setBusyRequest] = useState<number | null>(null);
  const unlocks = useQuery({ queryKey: ['destinations', user?.id], queryFn: () => getDestinations(user?.id), enabled: Boolean(user && hasSupabaseConfig), staleTime: 30 * 1000 });
  const hosted = useQuery({ queryKey: ['hosted-meetups', user?.id], queryFn: () => getHostedMeetups(user?.id ?? ''), enabled: Boolean(user && hasSupabaseConfig), staleTime: 30 * 1000 });
  const requests = useQuery({ queryKey: ['hosted-requests', user?.id], queryFn: () => getHostedRequests(user?.id ?? ''), enabled: Boolean(user && hasSupabaseConfig), staleTime: 30 * 1000, refetchInterval: 30 * 1000 });
  useEffect(() => {
    if (!user || !hasSupabaseConfig) return;
    const channel = supabase.channel(`meetup-requests-${user.id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'meetup_requests' }, () => { void queryClient.invalidateQueries({ queryKey: ['hosted-requests', user.id] }); }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user, queryClient]);
  const respond = async (requestId: number, status: 'approved' | 'rejected') => { setBusyRequest(requestId); try { await respondToRequest(requestId, status); await requests.refetch(); } catch (error) { Alert.alert('Could not update request', friendlyError(error)); } finally { setBusyRequest(null); } };
  return <Screen><AppHeader title="Your profile" coins={profile?.coins ?? 1000} /><ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
    <Card style={{ alignItems: 'center', paddingVertical: 24 }}><View style={{ width: 72, height: 72, borderRadius: 99, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#061C1A', fontFamily: 'Poppins_600SemiBold', fontSize: 26 }}>{profile?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || <UserRound />}</Text></View><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 22, marginTop: 12 }}>{profile?.name || 'Traveller'}</Text><Text style={{ color: colors.muted, marginTop: 3 }}>{profile?.terrain ? `${profile.terrain} explorer` : 'Building a travel story'}</Text><View style={{ marginTop: 18 }}><CoinPill coins={profile?.coins ?? 1000} /></View></Card>
    <View style={{ flexDirection: 'row', gap: 10, marginVertical: 14 }}><Stat label="Unlocked" value={String(unlocks.data?.filter((item) => item.unlocked).length ?? 0)} colors={colors} /><Stat label="Hosted" value={String(hosted.data?.length ?? 0)} colors={colors} /><Stat label="Pending" value={String(requests.data?.length ?? 0)} colors={colors} /></View>
    <Card><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17 }}>Your travel style</Text><Text style={{ color: colors.muted, marginTop: 10 }}>{profile?.profession?.replace('_', ' ') ?? 'Traveller'} · {profile?.travel_pace ?? 'balanced'} pace · {profile?.travel_company ?? 'mixed'} company · {profile?.travel_frequency ?? 'sometimes'} trips</Text><Text style={{ color: colors.muted, marginTop: 5 }}>Meeting preference: {profile?.meet_pref ?? 'everyone'}</Text></Card>
    <Card><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17 }}>Appearance</Text><Pressable onPress={() => setTheme(theme === 'dark' ? 'light' : 'dark')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 16 }}><Text style={{ color: colors.muted }}>{theme === 'dark' ? 'Dark mode' : 'Light mode'}</Text>{theme === 'dark' ? <Moon color={colors.primary} /> : <Sun color={colors.accent} />}</Pressable></Card>
    <SectionTitle title="Pending requests" colors={colors} />
    {requests.isError ? <ErrorState message={friendlyError(requests.error)} onRetry={() => void requests.refetch()} /> : requests.data?.length ? requests.data.map((request) => <Card key={request.id} style={{ marginBottom: 10 }}><Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>{request.requester?.name ?? 'A traveller'} wants to join</Text><Text style={{ color: colors.muted, marginTop: 4 }}>{request.meetup?.destination?.name ?? 'your meetup'} · {request.meetup?.travel_date ? new Date(request.meetup.travel_date).toLocaleDateString() : 'date pending'}</Text><View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}><Button disabled={busyRequest === request.id} loading={busyRequest === request.id} onPress={() => void respond(request.id, 'approved')} style={{ flex: 1 }}>Approve</Button><Button disabled={busyRequest === request.id} variant="secondary" onPress={() => void respond(request.id, 'rejected')} style={{ flex: 1 }}>Reject</Button></View></Card>) : <EmptyState title="No pending requests" message="When someone asks to join your meetup, they will appear here." />}
    <SectionTitle title="My hosted meetups" colors={colors} />
    {hosted.data?.length ? hosted.data.map((meetup) => <Card key={meetup.id} style={{ marginBottom: 10 }}><Text style={{ color: colors.text, fontFamily: 'Inter_600SemiBold' }}>{meetup.destination?.name ?? 'Destination'}</Text><Text style={{ color: colors.muted, marginTop: 4 }}>{new Date(meetup.travel_date).toLocaleDateString()} ? {meetup.seats} seats</Text></Card>) : <EmptyState title="No meetups yet" message="Open an unlocked destination and host your first plan." />}
    <Button variant="secondary" onPress={() => Alert.alert('Sign out?', 'Your saved data will stay on this device.', [{ text: 'Cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void signOut(); router.replace('/auth'); } }])} style={{ marginTop: 18 }}>Sign out</Button>
  </ScrollView></Screen>;
}
function SectionTitle({ title, colors }: { title: string; colors: { text: string } }) { return <Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 18, marginTop: 24, marginBottom: 10 }}>{title}</Text>; }
function Stat({ label, value, colors }: { label: string; value: string; colors: { text: string; muted: string; surface: string; border: string } }) { return <View style={{ flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 14, alignItems: 'center' }}><Text style={{ color: colors.text, fontFamily: 'Poppins_600SemiBold', fontSize: 20 }}>{value}</Text><Text style={{ color: colors.muted, fontSize: 12, marginTop: 3 }}>{label}</Text></View>; }



