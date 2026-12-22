import 'react-native-gesture-handler';
import '../global.css';
import { Stack } from 'expo-router';
import { QueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins';
import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { SessionProvider } from '@/store/session';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/error-boundary';
SplashScreen.preventAutoHideAsync().catch(() => undefined);
const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: 24 * 60 * 60 * 1000, retry: 1, refetchOnWindowFocus: false } } });
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: 'safarnama:query-cache-v1', throttleTime: 1000 });
export default function RootLayout() { const [fontsLoaded] = useFonts({ Poppins_600SemiBold, Inter_400Regular, Inter_600SemiBold }); useEffect(() => { if (fontsLoaded) SplashScreen.hideAsync().catch(() => undefined); }, [fontsLoaded]); if (!fontsLoaded) return null; return <ErrorBoundary><SafeAreaProvider><PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 24 * 60 * 60 * 1000, buster: 'safarnama-cache-v1' }}><SessionProvider><Stack screenOptions={{ headerShown: false, animation: 'fade' }} /></SessionProvider></PersistQueryClientProvider></SafeAreaProvider></ErrorBoundary>; }

