import seed from '@/data/seed.json';
import { supabase } from '@/lib/supabase';
import type { CreatePostInput, Destination, DestinationPost, Meetup, Profile, Spot } from '@/types/db';
import type { MeetupRequestWithDetails } from '@/types/db';
import { withRetry } from '@/lib/request';
const seededDestinations = seed as Array<Destination & { spots: Omit<Spot, 'id' | 'destination_id'>[] }>;
export async function getDestinations(userId?: string): Promise<Destination[]> {
  const [destResult, spotResult] = await Promise.all([
    withRetry(() => supabase.from('destinations').select('id,name,terrain,unlock_cost,cover_url').order('id')),
    withRetry(() => supabase.from('spots').select('destination_id')).catch(() => ({ data: null, error: null })),
  ]);
  if (destResult.error) throw destResult.error;
  const spotCounts = new Map<number, number>();
  for (const row of ((spotResult.data ?? []) as Array<{ destination_id: number }>)) {
    spotCounts.set(row.destination_id, (spotCounts.get(row.destination_id) ?? 0) + 1);
  }
  const destinations = ((destResult.data ?? []) as Destination[]).map((item) => ({
    ...item,
    spot_count: spotCounts.get(item.id) ?? 0,
  }));
  if (!userId) return destinations;
  const { data: unlocks, error: unlockError } = await withRetry(() => supabase.from('unlocks').select('destination_id').eq('user_id', userId));
  if (unlockError) throw unlockError;
  const unlocked = new Set((unlocks ?? []).map((item) => item.destination_id));
  return destinations.map((item) => ({ ...item, unlocked: unlocked.has(item.id) }));
}
export async function getSpots(destinationId: number): Promise<Spot[]> { const { data, error } = await withRetry(() => supabase.from('spots').select('id,destination_id,name,category,description,lat,lng').eq('destination_id', destinationId).order('category')); if (error) throw error; return (data ?? []) as Spot[]; }
export async function getProfile(userId: string): Promise<Profile> {
  const { data, error } = await withRetry(() => supabase.from('profiles').select('id,name,age,terrain,meet_pref,profession,travel_pace,travel_company,travel_frequency,coins').eq('id', userId).single());
  if (error) throw error;
  return data as Profile;
}
export async function getMeetups(): Promise<Meetup[]> { const { data, error } = await withRetry(() => supabase.from('meetup_feed').select('id,host_id,destination_id,seats,gender_filter,travel_date,created_at,host_name,host_terrain,destination_name').order('created_at', { ascending: false }).limit(20)); if (error) throw error; return (data ?? []).map((row) => ({ ...row, destination: { id: row.destination_id, name: row.destination_name }, host: { id: row.host_id, name: row.host_name, terrain: row.host_terrain } })) as unknown as Meetup[]; }
export async function getHostedMeetups(userId: string): Promise<Meetup[]> { const { data, error } = await withRetry(() => supabase.from('meetup_feed').select('id,host_id,destination_id,seats,gender_filter,travel_date,created_at,destination_name').eq('host_id', userId).order('created_at', { ascending: false }).limit(20)); if (error) throw error; return (data ?? []).map((row) => ({ ...row, destination: { id: row.destination_id, name: row.destination_name } })) as unknown as Meetup[]; }
export async function getHostedRequests(userId: string): Promise<MeetupRequestWithDetails[]> { const { data, error } = await withRetry(() => supabase.from('host_request_feed').select('id,meetup_id,user_id,status,host_id,destination_id,requester_name,requester_terrain,travel_date,destination_name').eq('host_id', userId).eq('status', 'pending').order('id', { ascending: false })); if (error) throw error; return (data ?? []).map((row) => ({ id: row.id, meetup_id: row.meetup_id, user_id: row.user_id, status: row.status, meetup: { id: row.meetup_id, destination_id: row.destination_id, travel_date: row.travel_date, host_id: row.host_id, destination: { name: row.destination_name } }, requester: { id: row.user_id, name: row.requester_name, terrain: row.requester_terrain } })) as unknown as MeetupRequestWithDetails[]; }
export async function respondToRequest(requestId: number, status: 'approved' | 'rejected'): Promise<void> { const { error } = await withRetry(() => supabase.rpc('respond_request', { p_request: requestId, p_status: status }), { idempotent: false }); if (error) throw error; }
export async function getMyRequests(userId: string): Promise<Array<{ meetup_id: number; status: 'pending' | 'approved' | 'rejected' }>> { const { data, error } = await withRetry(() => supabase.from('meetup_requests').select('meetup_id,status').eq('user_id', userId)); if (error) throw error; return (data ?? []) as Array<{ meetup_id: number; status: 'pending' | 'approved' | 'rejected' }>; }
export async function getMeetupContact(meetupId: number): Promise<{ contact_type: string; contact_value: string } | null> { const { data, error } = await withRetry(() => supabase.rpc('get_meetup_contact', { p_meetup: meetupId })); if (error) throw error; const value = Array.isArray(data) ? data[0] : data; return value ?? null; }
export async function getDestinationPosts(destinationId: number): Promise<DestinationPost[]> {
  const { data, error } = await withRetry(() => supabase.rpc('get_destination_posts', { p_destination: destinationId }));
  if (error) {
    const text = (error.message ?? '').toLowerCase();
    // Gracefully treat locked / not-yet-migrated journals as an empty feed instead
    // of stranding a raw "Something went wrong" box under the composer.
    if (text.includes('destination locked') || text.includes('could not find the function') || text.includes('schema cache')) {
      return [];
    }
    throw error;
  }
  return (data ?? []) as DestinationPost[];
}

export async function createDestinationPost(input: CreatePostInput): Promise<DestinationPost> {
  const { data, error } = await withRetry(() => supabase.rpc('create_social_post', {
    p_destination: input.destinationId,
    p_kind: input.kind,
    p_title: input.title?.trim() || null,
    p_body: input.body.trim(),
    p_image_path: input.imagePath || null,
  }), { idempotent: false });
  if (error) throw error;
  const created = Array.isArray(data) ? data[0] : data;
  return created as DestinationPost;
}

export async function toggleDestinationPostLike(postId: number, liked: boolean): Promise<void> {
  const { error } = await withRetry(() => supabase.rpc('toggle_post_like', { p_post: postId, p_liked: liked }), { idempotent: false });
  if (error) throw error;
}
export function getSeedDestinations(): Destination[] {
  return seededDestinations.map(({ spots, ...destination }) => ({ ...destination, unlocked: false, spot_count: spots.length }));
}
export function getSeedSpots(destinationId: number): Spot[] { const match = seededDestinations.find((item) => item.id === destinationId); return (match?.spots ?? []).map((spot, index) => ({ ...spot, id: destinationId * 10 + index, destination_id: destinationId })); }
export function getDestinationCenter(destinationId: number): { latitude: number; longitude: number } | null { const spot = seededDestinations.find((item) => item.id === destinationId)?.spots[0]; return spot ? { latitude: spot.lat, longitude: spot.lng } : null; }

