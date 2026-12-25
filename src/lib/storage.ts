import AsyncStorage from '@react-native-async-storage/async-storage';
export const CACHE_VERSION = 'safarnama-cache-v1';
export const THEME_STORAGE_KEY = 'safarnama:theme';
export async function clearAppStorage(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  // The appearance choice is a device preference and survives signing out.
  const appKeys = keys.filter(
    (key) =>
      (key.startsWith('safarnama:') || key.startsWith('safarnama-') || key === 'safarnama:query-cache-v1') &&
      key !== THEME_STORAGE_KEY,
  );
  if (appKeys.length) await AsyncStorage.multiRemove(appKeys);
}
