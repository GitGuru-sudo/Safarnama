import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { withRetry } from '@/lib/request';

export type OutboxItem = { id: string; kind: 'meetup' | 'request' | 'profile'; payload: Record<string, unknown>; attempts: number; createdAt: string };
const KEY = 'safarnama:outbox';
let flushing = false;

export async function readOutbox(): Promise<OutboxItem[]> {
  try {
    const value: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(value) ? value as OutboxItem[] : [];
  } catch {
    return [];
  }
}

export async function enqueue(item: Omit<OutboxItem, 'attempts' | 'createdAt'>): Promise<void> {
  const all = await readOutbox();
  if (all.some((queued) => queued.id === item.id)) return;
  await AsyncStorage.setItem(KEY, JSON.stringify([...all, { ...item, attempts: 0, createdAt: new Date().toISOString() }]));
}

export async function clearOutbox(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

export async function flushOutbox(userId: string): Promise<void> {
  if (flushing || !userId) return;
  flushing = true;
  try {
    const items = await readOutbox();
    const mine = items.filter((item) => item.payload.userId === userId);
    const remaining: OutboxItem[] = items.filter((item) => item.payload.userId !== userId);
    let blocked = false;
    for (const item of mine) {
      if (blocked) {
        remaining.push(item);
        continue;
      }
      try {
        if (item.kind === 'meetup') {
          const { error } = await withRetry(() => supabase.rpc('create_meetup', {
            p_destination: item.payload.destinationId,
            p_seats: item.payload.seats,
            p_gender_filter: item.payload.genderFilter,
            p_contact_type: item.payload.contactType,
            p_contact_value: item.payload.contactValue,
            p_travel_date: item.payload.travelDate,
            p_idempotency_key: item.id,
          }), { idempotent: false });
          if (error) throw error;
        } else if (item.kind === 'request') {
          const { error } = await withRetry(() => supabase.rpc('request_join', {
            p_meetup: item.payload.meetupId,
            p_idempotency_key: item.id,
          }), { idempotent: false });
          if (error) throw error;
        } else {
          const { userId, ...profile } = item.payload;
          const { error } = await withRetry(() => supabase.from('profiles').update(profile).eq('id', userId as string), { idempotent: false });
          if (error) throw error;
        }
      } catch {
        if (item.attempts < 4) remaining.push({ ...item, attempts: item.attempts + 1 });
        blocked = true;
      }
    }
    await AsyncStorage.setItem(KEY, JSON.stringify(remaining));
  } finally {
    flushing = false;
  }
}
