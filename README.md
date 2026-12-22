# Safarnama

Safarnama is a coin-powered travel community MVP built with Expo Router, React Native, TypeScript, and Supabase.

## Setup

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. Run `supabase/migrations/202612220001_safarnama_security.sql` in the Supabase SQL editor.
4. Run `supabase/migrations/202612220002_safarnama_profile_posts.sql` after it; this adds traveller-profile fields, the private city-post feed, likes, image bucket, RPCs, and RLS.
5. Install packages with `npm install`.
6. Start with `npx expo start -c` and scan the QR code in the latest Expo Go.

The app never uses a service role key. Do not put secrets in the client bundle.

## Device smoke-test runbook

See [`TESTING.md`](TESTING.md) for Android USB setup, test steps, and the report template.

## Manual test script

- Create an account, complete onboarding, and confirm the profile starts with 1000 coins.
- Unlock a destination and confirm the server balance becomes 998.
- Open the same destination again and confirm it is already unlocked.
- Host a meetup with a future date and valid contact details.
- From a second account, request to join; from the host account, approve the request.
- Confirm the contact is only returned after approval.
- Open the Stories tab from the bottom navigation after unlocking a city; publish a text blog post, publish a photo with a caption, and like/unlike both.
- Open a locked city and confirm its spots, meetup action, and Stories route remain unavailable until unlock.
- Turn on airplane mode: the offline banner appears, cached destinations still load, unlock is blocked, and a new meetup is marked pending sync.
- Reconnect and confirm the queued write is flushed once using its idempotency key.

## Performance

React Query uses stale-while-revalidate defaults, 24-hour destination/spot freshness, 2-minute meetup freshness, and 24-hour garbage collection. Dev profiling should record time-to-first-content for cached screens under 300ms and uncached screens under 1.5s on 4G.

## Validation

- `npm test` â€” 3 friendly-error checks pass.
- `npx tsc --noEmit` â€” passes.
- `npx expo-doctor` â€” 20/20 checks pass.
- `npx expo export --platform web` â€” Metro web bundle exports successfully.
- The full two-account Supabase flow and airplane-mode flush still require configured Supabase credentials and a device/emulator.

## Notes

- OAuth requires Supabase provider setup and redirect URLs; email/password is the reliable Expo Go path.
- Location is requested gracefully and the Local feed falls back to all meetups when permission is denied.
- Pending safe writes flush in order on reconnect and are dropped after five failed attempts; queued writes are scoped to their owning signed-in account.
- Contact details are returned only by `get_meetup_contact` to the host or an approved joiner.
- The two migrations extend the existing seeded schema; a fresh Supabase project must first have the tables and `unlock_destination(p_dest int)` RPC described in the app setup.
- Social image uploads use the private `post-images` bucket and signed URLs; contact values still come only from `get_meetup_contact`.


