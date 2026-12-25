import 'react-native-gesture-handler';
import '../global.css';
import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts } from 'expo-font';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import LottieView from 'lottie-react-native';
import { SessionProvider, useSession, useTheme } from '@/store/session';
import { queryClient } from '@/lib/queryClient';
import { isProfileComplete } from '@/lib/formatters';
import { hapticSuccess } from '@/lib/motion';
import { AnimatedLaunchScreen } from '@/components/AnimatedLaunchScreen';
import { OutboxSyncOverlay } from '@/components/ui';
import { ErrorBoundary } from '@/components/error-boundary';
import { DialogProvider } from '@/components/dialog';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const persister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'safarnama:query-cache-v1',
  throttleTime: 1000,
});

const LAUNCH_MIN_HOLD_MS = 800;
const confettiSource = require('../assets/lottie/confetti.json');

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { session, profile, loading } = useSession();
  const { colors, theme } = useTheme();
  const [minHoldDone, setMinHoldDone] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const hadSessionRef = useRef(false);
  const primedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinHoldDone(true), LAUNCH_MIN_HOLD_MS);
    return () => clearTimeout(timer);
  }, []);

  // Celebrate a fresh sign-in with a single confetti burst over the app.
  useEffect(() => {
    if (loading) return;
    const had = hadSessionRef.current;
    const has = Boolean(session);
    hadSessionRef.current = has;
    if (!primedRef.current) {
      primedRef.current = true;
      return;
    }
    if (!had && has) {
      setCelebrate(true);
      void hapticSuccess();
      const timer = setTimeout(() => setCelebrate(false), 1300);
      return () => clearTimeout(timer);
    }
  }, [session, loading]);

  const profileComplete = isProfileComplete(profile);
  const showLaunch = !fontsLoaded || loading || !minHoldDone;

  // Never mount the tab navigator before the session and profile are known.
  if (showLaunch) return <AnimatedLaunchScreen />;

  return (
    <View style={[styles.stage, { backgroundColor: colors.background }]}>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected guard={!session} redirectTo={profileComplete ? '(tabs)' : 'onboarding'}>
          <Stack.Screen name="auth" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(session)} redirectTo="auth">
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected
          guard={Boolean(session) && profileComplete}
          redirectTo={session ? 'onboarding' : 'auth'}
        >
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="host" />
          <Stack.Screen name="destination/[id]" />
          <Stack.Screen name="destination/posts/[id]" />
        </Stack.Protected>
      </Stack>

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
        </View>
      ) : null}
      <OutboxSyncOverlay />
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Poppins_600SemiBold,
    Inter_400Regular,
    Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ErrorBoundary>
          <PersistQueryClientProvider
            client={queryClient}
            persistOptions={{ persister, maxAge: 24 * 60 * 60 * 1000, buster: 'safarnama-cache-v1' }}
          >
            <SessionProvider>
              <DialogProvider>
                <RootNavigator fontsLoaded={fontsLoaded} />
              </DialogProvider>
            </SessionProvider>
          </PersistQueryClientProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  stage: {
    flex: 1,
  },
  confetti: {
    width: '100%',
    height: '100%',
  },
});
