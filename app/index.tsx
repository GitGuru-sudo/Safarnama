import { Redirect } from 'expo-router';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { isProfileComplete } from '@/lib/formatters';
import { useSession } from '@/store/session';

export default function Index() {
  const { session, profile, loading } = useSession();

  if (loading) return <AnimatedLaunchScreen />;
  if (!session) return <Redirect href="/auth" />;
  if (!isProfileComplete(profile)) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)/explore" />;
}
