import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
export function useNetworkStatus(): boolean { const [online, setOnline] = useState(true); useEffect(() => { void NetInfo.fetch().then((s) => setOnline(Boolean(s.isConnected))).catch(() => setOnline(false)); }, []); useEffect(() => { const unsubscribe = NetInfo.addEventListener((s) => setOnline(Boolean(s.isConnected))); return unsubscribe; }, []); return online; }
export async function isOnline(): Promise<boolean> { const state = await NetInfo.fetch(); return Boolean(state.isConnected); }
