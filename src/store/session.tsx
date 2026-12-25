import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useRouter } from 'expo-router';
import { Platform } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { clearAppStorage, THEME_STORAGE_KEY } from '@/lib/storage';
import { queryClient } from '@/lib/queryClient';
import { flushOutbox } from '@/store/outbox';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile } from '@/types/db';

export type ThemeMode = 'dark' | 'light';

type CategoryPalette = {
  fg: string;
  bg: string;
};

export type ThemeColors = {
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceAlt: string;
  sheet: string;
  border: string;
  borderStrong: string;
  text: string;
  muted: string;
  placeholder: string;
  primary: string;
  onPrimary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryGlow: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  accentBorder: string;
  gold: string;
  goldSoft: string;
  goldBorder: string;
  success: string;
  onSuccess: string;
  successSoft: string;
  successBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
  paper: string;
  paperAlt: string;
  paperBorder: string;
  ink: string;
  inkMuted: string;
  saffron: string;
  saffronSoft: string;
  tealDeep: string;
  input: string;
  inputBorder: string;
  handle: string;
  scrim: string;
  photoBackdrop: string;
  blurTint: 'light' | 'dark' | 'default';
  overlay: string;
  overlayStrong: string;
  tabBar: string;
  tabBarTint: string;
  shadow: string;
  imageScrimStart: string;
  imageScrimMid: string;
  imageScrimEnd: string;
  heroScrimTop: string;
  heroScrimMid: string;
  heroScrimBottom: string;
  heroPillBg: string;
  heroPillBorder: string;
  glass: string;
  glassBorder: string;
  glassText: string;
  onImage: string;
  onImageMuted: string;
  imageControl: string;
  authGradientStart: string;
  authGradientEnd: string;
  skeleton: string;
  skeletonHighlight: string;
  categories: {
    historical: CategoryPalette;
    photo: CategoryPalette;
    food: CategoryPalette;
    shopping: CategoryPalette;
  };
};

type SessionContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  theme: ThemeMode;
  colors: ThemeColors;
  setTheme: (theme: ThemeMode) => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
  setProfile: (profile: Profile | null) => void;
};

/**
 * "Porcelain & Ink" dark palette: midnight canvas with pure-white primary
 * actions and warm persimmon / gold accents.
 */
export const dark: ThemeColors = {
  background: '#111116',
  backgroundAlt: '#0A0A0F',
  surface: '#1A1A22',
  surfaceAlt: '#23232D',
  sheet: '#1E1E27',
  border: 'rgba(255,255,255,0.10)',
  borderStrong: 'rgba(255,255,255,0.20)',
  text: '#FFFFFF',
  muted: '#B0B0C0',
  placeholder: '#8B8B9C',
  primary: '#FFFFFF',
  onPrimary: '#14141A',
  primarySoft: 'rgba(255,255,255,0.10)',
  primaryBorder: 'rgba(255,255,255,0.26)',
  primaryGlow: '#FFFFFF',
  accent: '#FF8A5B',
  onAccent: '#1E0D05',
  accentSoft: 'rgba(255,138,91,0.16)',
  accentBorder: 'rgba(255,138,91,0.42)',
  gold: '#FFC266',
  goldSoft: 'rgba(255,194,102,0.14)',
  goldBorder: 'rgba(255,194,102,0.36)',
  success: '#6EE7A8',
  onSuccess: '#062214',
  successSoft: 'rgba(110,231,168,0.14)',
  successBorder: 'rgba(110,231,168,0.36)',
  danger: '#FF8585',
  dangerSoft: 'rgba(255,133,133,0.13)',
  dangerBorder: 'rgba(255,133,133,0.36)',
  paper: '#1A1A22',
  paperAlt: '#14141B',
  paperBorder: 'rgba(255,255,255,0.14)',
  ink: '#FFFFFF',
  inkMuted: '#B0B0C0',
  saffron: '#FFC266',
  saffronSoft: 'rgba(255,194,102,0.16)',
  tealDeep: '#8FE3D1',
  input: '#14141B',
  inputBorder: 'rgba(255,255,255,0.14)',
  handle: 'rgba(255,255,255,0.22)',
  scrim: 'rgba(8,8,12,0.62)',
  photoBackdrop: 'rgba(8,8,12,0.95)',
  blurTint: 'dark',
  overlay: 'rgba(255,255,255,0.05)',
  overlayStrong: 'rgba(255,255,255,0.09)',
  tabBar: 'rgba(22,22,30,0.82)',
  tabBarTint: 'rgba(22,22,30,0.55)',
  shadow: '#000000',
  imageScrimStart: 'rgba(8,8,12,0.10)',
  imageScrimMid: 'rgba(8,8,12,0.42)',
  imageScrimEnd: 'rgba(8,8,12,0.95)',
  heroScrimTop: 'rgba(8,8,12,0.62)',
  heroScrimMid: 'rgba(8,8,12,0.12)',
  heroScrimBottom: 'rgba(8,8,12,0.94)',
  heroPillBg: 'rgba(12,12,17,0.50)',
  heroPillBorder: 'rgba(255,255,255,0.28)',
  glass: 'rgba(18,18,25,0.74)',
  glassBorder: 'rgba(255,255,255,0.18)',
  glassText: '#FFFFFF',
  onImage: '#FFFFFF',
  onImageMuted: '#EFE9DF',
  imageControl: 'rgba(8,8,12,0.68)',
  authGradientStart: 'rgba(10,10,15,0.84)',
  authGradientEnd: '#0A0A0F',
  skeleton: '#22222C',
  skeletonHighlight: 'rgba(255,255,255,0.13)',
  categories: {
    historical: { fg: '#FFD08A', bg: 'rgba(255,194,102,0.16)' },
    photo: { fg: '#8FE3D1', bg: 'rgba(143,227,209,0.16)' },
    food: { fg: '#FFA27C', bg: 'rgba(255,138,91,0.16)' },
    shopping: { fg: '#D7BCFF', bg: 'rgba(192,155,255,0.16)' },
  },
};

/**
 * "Porcelain & Ink" light palette: warm porcelain canvas, pure-white cards,
 * ink-black primary actions with white labels, and burnt persimmon accents.
 */
export const light: ThemeColors = {
  background: '#F6F4F0',
  backgroundAlt: '#ECE8E1',
  surface: '#FFFFFF',
  surfaceAlt: '#FFFFFF',
  sheet: '#FFFFFF',
  border: 'rgba(23,22,31,0.10)',
  borderStrong: 'rgba(23,22,31,0.20)',
  text: '#17161F',
  muted: '#5E5B6B',
  placeholder: '#777382',
  primary: '#17161F',
  onPrimary: '#FFFFFF',
  primarySoft: '#ECE9E3',
  primaryBorder: '#C9C3B8',
  primaryGlow: '#17161F',
  accent: '#B93A12',
  onAccent: '#FFFFFF',
  accentSoft: '#FDF0EB',
  accentBorder: '#EBC3B4',
  gold: '#7A5100',
  goldSoft: '#FFF4E0',
  goldBorder: '#E6CD9B',
  success: '#116B42',
  onSuccess: '#FFFFFF',
  successSoft: '#E4F4EA',
  successBorder: '#A8D9BC',
  danger: '#B02A1E',
  dangerSoft: '#FCECEA',
  dangerBorder: '#EFB5AE',
  paper: '#FFFFFF',
  paperAlt: '#F7F5F1',
  paperBorder: '#DDD7CD',
  ink: '#17161F',
  inkMuted: '#5E5B6B',
  saffron: '#7A5100',
  saffronSoft: '#FFF4E0',
  tealDeep: '#0B6358',
  input: '#FFFFFF',
  inputBorder: 'rgba(23,22,31,0.16)',
  handle: '#CFC9BF',
  scrim: 'rgba(23,22,31,0.42)',
  photoBackdrop: 'rgba(8,8,12,0.95)',
  blurTint: 'light',
  overlay: '#F1EEE8',
  overlayStrong: '#E9E4DC',
  tabBar: 'rgba(255,255,255,0.90)',
  tabBarTint: 'rgba(255,255,255,0.55)',
  shadow: '#000000',
  imageScrimStart: 'rgba(8,8,12,0.10)',
  imageScrimMid: 'rgba(8,8,12,0.42)',
  imageScrimEnd: 'rgba(8,8,12,0.95)',
  heroScrimTop: 'rgba(8,8,12,0.62)',
  heroScrimMid: 'rgba(8,8,12,0.12)',
  heroScrimBottom: 'rgba(8,8,12,0.94)',
  heroPillBg: 'rgba(12,12,17,0.50)',
  heroPillBorder: 'rgba(255,255,255,0.28)',
  glass: 'rgba(255,255,255,0.90)',
  glassBorder: 'rgba(23,22,31,0.14)',
  glassText: '#17161F',
  onImage: '#FFFFFF',
  onImageMuted: '#F4EEE6',
  imageControl: 'rgba(8,8,12,0.68)',
  authGradientStart: 'rgba(246,244,240,0.86)',
  authGradientEnd: '#F6F4F0',
  skeleton: '#E8E3DB',
  skeletonHighlight: 'rgba(255,255,255,0.90)',
  categories: {
    historical: { fg: '#7A5100', bg: '#FFF4E0' },
    photo: { fg: '#0B6358', bg: '#E2F5F0' },
    food: { fg: '#9E3610', bg: '#FDECE4' },
    shopping: { fg: '#5A3590', bg: '#F1E8FF' },
  },
};

const PROFILE_COLUMNS = 'id,name,age,terrain,meet_pref,profession,travel_pace,travel_company,travel_frequency,coins';

const SessionContext = createContext<SessionContextValue | null>(null);

function profileStorageKey(userId: string) {
  return `safarnama:profile:${userId}`;
}

function readSyncTheme(): ThemeMode | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const syncTheme = useMemo(() => readSyncTheme(), []);
  const [theme, setThemeState] = useState<ThemeMode>(syncTheme ?? 'dark');
  const [themeReady, setThemeReady] = useState(Boolean(syncTheme));

  const currentUserIdRef = useRef<string | null>(null);
  const knownUserIdRef = useRef<string | null>(null);

  // Hydrate the saved appearance as early as possible so the launch screen
  // already paints in the traveller's chosen palette.
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (saved === 'light' || saved === 'dark') setThemeState(saved);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setThemeReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const setProfile = useCallback((next: Profile | null) => {
    setProfileState(next);
  }, []);

  const refreshProfile = useCallback(async () => {
    const userId = currentUserIdRef.current;
    if (!userId) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        const next = data as Profile;
        setProfileState(next);
        await AsyncStorage.setItem(profileStorageKey(userId), JSON.stringify(next)).catch(() => undefined);
      }
    } catch {
      const saved = await AsyncStorage.getItem(profileStorageKey(userId)).catch(() => null);
      if (saved) {
        try {
          setProfileState(JSON.parse(saved) as Profile);
        } catch {
          // Ignore a corrupted cache entry.
        }
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const next = data.session;
        currentUserIdRef.current = next?.user.id ?? null;
        knownUserIdRef.current = next?.user.id ?? null;
        setSession(next);
        if (!next) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!active) return;
      const nextId = next?.user.id ?? null;
      const previousId = knownUserIdRef.current;
      if (next && nextId && previousId !== nextId) {
        // A fresh sign-in: hydrate the profile before guarded routes unlock.
        setLoading(true);
        setProfileState(null);
        knownUserIdRef.current = nextId;
        currentUserIdRef.current = nextId;
      }
      if (!next) {
        knownUserIdRef.current = null;
        currentUserIdRef.current = null;
        setProfileState(null);
        setLoading(false);
      }
      setSession(next);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    const userId = session.user.id;
    currentUserIdRef.current = userId;
    knownUserIdRef.current = userId;
    let cancelled = false;

    void (async () => {
      try {
        const saved = await AsyncStorage.getItem(profileStorageKey(userId)).catch(() => null);
        if (!cancelled && saved) {
          try {
            setProfileState(JSON.parse(saved) as Profile);
          } catch {
            // Ignore corrupted cached profile.
          }
        }
        if (!cancelled) await refreshProfile();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) void flushOutbox(userId);
    });
    void NetInfo.fetch().then((state) => {
      if (state.isConnected) void flushOutbox(userId);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [session, refreshProfile]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Even if the server call fails we still tear down every local trace.
    }
    queryClient.clear();
    await clearAppStorage().catch(() => undefined);
    currentUserIdRef.current = null;
    knownUserIdRef.current = null;
    setSession(null);
    setProfileState(null);
    setLoading(false);
    router.replace('/auth');
  }, [router]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading: loading || !themeReady,
      theme,
      colors: theme === 'dark' ? dark : light,
      setTheme,
      refreshProfile,
      signOut,
      setProfile,
    }),
    [session, profile, loading, themeReady, theme, setTheme, refreshProfile, signOut, setProfile],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider missing');
  return value;
}

export function useTheme() {
  return useSession();
}
