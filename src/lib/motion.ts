import { Easing, useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Shared Safarnama motion tokens + tactile helpers.
 * All animations run as Reanimated UI-thread worklets; every consumer checks
 * `useReducedMotion()` and falls back to a quiet opacity fade when requested.
 */
export const SPRING_SNAPPY = { damping: 18, stiffness: 220, mass: 0.9 } as const;
export const SPRING_BOUNCY = { damping: 12, stiffness: 180 } as const;
export const EASE_EXIT = { duration: 240, easing: Easing.out(Easing.cubic) } as const;

export function useReducedMotionSafe(): boolean {
  return useReducedMotion();
}

export async function hapticImpact(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.impactAsync(style);
  } catch {
    // Haptics are optional and can be unavailable on some devices.
  }
}

export async function hapticSelection(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.selectionAsync();
  } catch {
    // Haptics are optional.
  }
}

export async function hapticSuccess(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Haptics are optional.
  }
}

export async function hapticError(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  } catch {
    // Haptics are optional.
  }
}
