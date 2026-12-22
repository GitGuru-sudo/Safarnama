import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useSession } from '@/store/session';
export default function Index() { const { session, profile, loading } = useSession(); if (loading) return <View style={{ flex: 1, backgroundColor: '#0B1220', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#14B8A6" /></View>; if (!session) return <Redirect href="/auth" />; if (!profile?.name || !profile.age || !profile.terrain || !profile.meet_pref) return <Redirect href="/onboarding" />; return <Redirect href="/(tabs)/explore" />; }
