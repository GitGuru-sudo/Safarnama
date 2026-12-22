import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { Appearance } from 'react-native';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { clearAppStorage } from '@/lib/storage';
import { flushOutbox } from '@/store/outbox';
import type { Session, User } from '@supabase/supabase-js';
import type { Profile } from '@/types/db';

type ThemeMode = 'dark' | 'light';

export type ThemeColors = {
  background: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  accent: string;
  paper: string;
  paperAlt: string;
  paperBorder: string;
  ink: string;
  inkMuted: string;
  saffron: string;
  saffronSoft: string;
  tealDeep: string;
  danger: string;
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

const dark: ThemeColors = {
  background: '#0B1220',
  surface: '#111A2E',
  border: '#1F2A44',
  text: '#F8FAFC',
  muted: '#94A3B8',
  primary: '#14B8A6',
  accent: '#F97316',
  paper: '#F4E9D8',
  paperAlt: '#FFFBF2',
  paperBorder: '#D9C7A8',
  ink: '#152238',
  inkMuted: '#5B6475',
  saffron: '#D98A1F',
  saffronSoft: '#F6DDB4',
  tealDeep: '#0B7F76',
  danger: '#B42318',
};

const light: ThemeColors = {
  background: '#F8FAFC',
  surface: '#FFFFFF',
  border: '#D8E1EC',
  text: '#102033',
  muted: '#64748B',
  primary: '#0F9F91',
  accent: '#EA580C',
  paper: '#FFFBF2',
  paperAlt: '#FFFFFF',
  paperBorder: '#E2D3B8',
  ink: '#152238',
  inkMuted: '#5B6475',
  saffron: '#B45309',
  saffronSoft: '#FDE8C3',
  tealDeep: '#0B7F76',
  danger: '#B42318',
};

const PROFILE_COLUMNS = 'id,name,age,terrain,meet_pref,profession,travel_pace,travel_company,travel_frequency,coins';

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(Appearance.getColorScheme() === 'light' ? 'light' : 'dark');

  const refreshProfile = async () => {
    if (!session?.user.id) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', session.user.id)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        const next = data as Profile;
        setProfile(next);
        await AsyncStorage.setItem(`safarnama:profile:${session.user.id}`, JSON.stringify(next));
      }
    } catch {
      const saved = await AsyncStorage.getItem(`safarnama:profile:${session.user.id}`).catch(() => null);
      if (saved) setProfile(JSON.parse(saved) as Profile);
    }
  };

  useEffect(() => {
    let active = true;
    void supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        setSession(data.session);
        if (!data.session) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setProfile(null);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    void (async () => {
      const saved = await AsyncStorage.getItem(`safarnama:profile:${session.user.id}`).catch(() => null);
      if (saved) setProfile(JSON.parse(saved) as Profile);
      await refreshProfile();
      setLoading(false);
    })();
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) void flushOutbox(session.user.id);
    });
    void NetInfo.fetch().then((state) => {
      if (state.isConnected) return flushOutbox(session.user.id);
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      theme,
      colors: theme === 'dark' ? dark : light,
      setTheme,
      refreshProfile,
      setProfile,
      signOut: async () => {
        await supabase.auth.signOut();
        await clearAppStorage();
        setSession(null);
        setProfile(null);
      },
    }),
    [session, profile, loading, theme],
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
