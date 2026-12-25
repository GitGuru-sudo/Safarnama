# Safarnama — Principal UI/UX, Motion & Auth-Security Audit (`audit.md`)

**Target:** Safarnama (`app/`, `src/`) — Expo / React Native + Web + Supabase  
**Benchmark:** Flagship consumer travel apps (Airbnb, Polarsteps, Wanderlog, Culture Trip, Hopper)  
**Audit Basis:** Visual inspection of the 5 live mobile screenshots (`Explore`, `Local`, `Stories`, `Profile`) cross-referenced directly against the current source code (`app/`, `src/`, `assets/`, `package.json`).

---

## 1. Executive Verdict: Why the App Currently Feels "AI-Generated"

Right now, the UI looks like a **first-draft AI code-gen prototype** rather than a handcrafted travel product because of five compounding issues visible across the screenshots and codebase:

1. **Broken Layout Geometry & Word Splitting:** On `Explore`, card titles and category labels break mid-word (`"Manal\ni"`, `"Shiml\na"`, `"Mountai\nns"`) because the badge sits on the same horizontal flex row as the text in a narrow 2-column grid.
2. **Broken & Mismatched Seed Media:** `Manali` (`Mountains`) displays a tropical coconut-palm beach photo (identical to `Goa`'s `cover_url` in `src/data/seed.json`), immediately breaking user trust.
3. **Zero Auth Enforcement on Tabs & Inner Routes:** Unauthenticated users can bypass `/auth` via the `"Try without account"` button or direct URL navigation to `/(tabs)/explore`, `/(tabs)/local`, `/(tabs)/stories`, `/(tabs)/profile`, `/destination/[id]`, `/host`, and `/onboarding`.
4. **Lifeless Loading & Static Transitions:** Opening the app shows a bare `<ActivityIndicator />` (`app/index.tsx`), `Skeleton` (`src/components/ui.tsx`) is a single static `120px` grey box with zero shimmer, and none of the 4 main tabs use the installed `react-native-reanimated` (`4.7.1`) or `expo-blur` (`58.0.7`) libraries.
5. **Split-Brain Visual Language & Raw Database Copy:**
   - `Stories` drops a bright warm-beige `#F4E9D8` `PostComposer` card straight onto a `#0B1220` dark navy screen while displaying a fatal `"Something went wrong, try again."` error directly underneath it.
   - `Profile` exposes raw database enums (`"self employed · balanced pace · solo company · rarely trips"`, `"Meeting preference: male"`), repeats the `✨ 998` pill twice on the same viewport, renders two identical empty-state `MapPin` blocks back-to-back, and contains literal `?` character encoding bugs in `local.tsx` and `profile.tsx`.

---

## 2. Screen-by-Screen Visual & Code Audit (All 5 Screenshots)

### 2.1 Explore Tab (`app/(tabs)/explore.tsx` + `src/components/ui.tsx` + `src/data/seed.json`)
- **P0 — Mid-Word Text Wrapping (`DestinationCard`):** `"Manal\ni"`, `"Shiml\na"`, `"Mountai\nns"` wrap mid-word.
  - *Root Cause:* `src/components/ui.tsx` renders the title/terrain column (`flex: 1`) in a horizontal `flexDirection: 'row'` alongside the `"Unlocked"` / `"2 coins"` pill inside a 2-column card (~154px wide on mobile), squeezing the text column below ~55px.
- **P0 — Wrong Photography (`src/data/seed.json`):** Manali's `cover_url` (`photo-1512343879784-a960bf40e7f2`) is a Goa palm beach.
- **P1 — Generic Grid & Zero Hierarchy:** Every destination has identical visual weight (`212px` height), no featured/trending hero banner, no search bar, no spots count / active meetup count / distance badge, and no bookmark action.
- **P1 — Unexplained Coin Badge (`998`):** Shows an icon + number with no `"coins"` label and no tap-to-open wallet/rewards drawer.
- **P1 — Unauthenticated Seed Leak:** `explore.tsx` defaults to `getSeedDestinations()` and `profile?.coins ?? 1000` even when `user` is `null`.

### 2.2 Local Circle Tab (`app/(tabs)/local.tsx`)
- **P0 — Dead-End Empty State:** `"Your circle is quiet"` shows a single `30px` `MapPin` icon and `"Unlock a destination and host the first meetup."` with **zero primary CTA button** (`Explore destinations` or `Host a meetup`).
- **P1 — Encoding Bug in Live Code:** `local.tsx` renders `'Location is off ? showing all meetups.'` (a literal `?` instead of `·`).
- **P1 — Missing Discovery Context:** Even with device location active (blue location pin in status bar), there is no animated radar/location chip showing `"Within 250 km of you"`, no filter badge counts, and no preview of upcoming community trips.

### 2.3 Stories / City Journal Tab (`app/(tabs)/stories.tsx` + `src/components/PostComposer.tsx`)
- **P0 — Visible Runtime Error Below Composer:** Screenshot shows `"Something went wrong, try again."` + `Retry` right below the form. `stories.tsx` renders `PostComposer` unconditionally in `ListHeaderComponent` while the feed beneath it is failing, creating a broken split screen.
- **P0 — Visual Clash & Viewport Hijack:** The beige `#F4E9D8` `PostComposer` occupies ~65% of the screen above the fold on top of `#0B1220` dark navy, pushing the feed off-screen and making the top header/city pills clip or scroll out immediately.
- **P1 — Redundant Composer Controls:** `PostComposer.tsx` has `"Blog post"` / `"Photo post"` pills at the top **AND** `"Add a photo"` at the bottom **below** the primary `"Publish to this city"` CTA.
- **P1 — Zero Feed Richness:** `PostCard.tsx` lacks double-tap-to-like animation, photo zoom/lightbox, author terrain badge, or progressive image loading.

### 2.4 Profile Tab (`app/(tabs)/profile.tsx` — 2 Screenshots)
- **P0 — Redundant Double Coin Pill:** `✨ 998` appears in `AppHeader` top-right AND again inside the profile hero card (`150px` below).
- **P0 — Raw Enum & Encoding Bugs:**
  - `"self employed · balanced pace · solo company · rarely trips"` (`rarely trips` is grammatically broken; `self employed` lacks hyphen/capitalization).
  - `"Meeting preference: male"` reads like raw JSON rather than human UX copy.
  - `"mountains explorer"` is lowercase (`mountains`).
  - `profile.tsx` renders `{new Date(meetup.travel_date).toLocaleDateString()} ? {meetup.seats} seats` — literal `?` instead of `·`.
- **P1 — Repetitive Empty States:** `"Pending requests"` and `"My hosted meetups"` render the exact same `MapPin` icon + centered text block stacked vertically.
- **P1 — Oversized Destructive Button:** `"Sign out"` is rendered as a full-width card-style button with heavy visual weight.
- **P1 — Missing Core Travel Profile Features:** No avatar photo upload, no `"Edit travel style"` modal, no unlocked destinations passport grid, no coin transaction history.

### 2.5 Global Shell & Tab Bar (`app/(tabs)/_layout.tsx` + `src/components/ui.tsx`)
- **P1 — Flat AI-Template Tab Bar:** Solid `#111A2E` bar (`height: 72`) with no blur/glassmorphism, no animated active indicator pill, no icon scale spring or haptic feedback, and no safe-area bottom padding adjustment for mobile web/gesture bars.
- **P1 — Repeated Top-Left Logo:** `AppHeader` shows the framed `44x44` mountain logo on every single tab, consuming valuable header width and compressing page titles.

---

## 3. STRICT REQUIREMENT #1: Zero-Bypass Authentication & Route Protection

> **Rule:** *No unauthenticated user may EVER view, navigate to, or preview any tab (`Explore`, `Local`, `Stories`, `Profile`) or inner app route (`/destination/*`, `/host`, `/onboarding`) without an active authenticated session.*

### 3.1 Security & Routing Gaps Found in Current Code
1. **`app/_layout.tsx`:** Uses `<Stack screenOptions={{ headerShown: false, animation: 'fade' }} />` with **no `Stack.Protected` guards**. Direct URLs (`/explore`, `/local`, `/stories`, `/profile`, `/host`, `/destination/1`) bypass `/auth`.
2. **`app/(tabs)/_layout.tsx`:** Has **zero session check** and mounts `<Tabs>` unconditionally when `session === null`.
3. **`app/auth.tsx`:** Contains `"Try without account"` (`router.replace('/onboarding')`), letting unauthenticated users enter the app flow.
4. **`app/(tabs)/explore.tsx`:** Uses `getSeedDestinations()` and `profile?.coins ?? 1000` even when `user === null`.
5. **`app/destination/[id].tsx` & `app/destination/posts/[id].tsx`:** Line `if (!hasSupabaseConfig || !user) return unlocked === '1'` allows URL param spoofing (`?unlocked=1`) without authentication.
6. **`app/onboarding.tsx` & `app/host.tsx`:** Have no mount-level auth redirect (only check `if (!user)` during submit).

### 3.2 Mandatory Strict Fixes (Must Implement 100%)
1. **Enforce Expo Router `Stack.Protected` in `app/_layout.tsx`:**
   - Gate route groups declaratively on `loading`, `Boolean(session)`, and `isProfileComplete(profile)`:
     - `loading === true`: Render **ONLY** `AnimatedLaunchScreen` (never mount tabs or stack routes).
     - `!session`: **ONLY** `auth` (and `auth/callback` for OAuth) is reachable. Any deep link or URL to `/(tabs)/*`, `/onboarding`, `/host`, `/destination/*` **must immediately redirect to `/auth`**.
     - `session && !isProfileComplete(profile)`: **ONLY** `onboarding` is reachable.
     - `session && isProfileComplete(profile)`: `/(tabs)` and authenticated stack screens (`host`, `destination/[id]`, `destination/posts/[id]`) are unlocked.
2. **Add Defense-in-Depth Layout Guards:**
   - At the top of `app/(tabs)/_layout.tsx`, `app/onboarding.tsx`, `app/host.tsx`, `app/destination/[id].tsx`, and `app/destination/posts/[id].tsx`:
     ```tsx
     const { session, loading } = useSession();
     if (loading) return <AnimatedLaunchScreen />;
     if (!session) return <Redirect href="/auth" />;
     ```
   - Never render a single frame of tab UI or seed content before `session` is verified.
3. **Remove Unauthenticated Bypass in `app/auth.tsx`:**
   - Strictly delete the `"Try without account"` button (`tertiaryWrap` / `router.replace('/onboarding')`).
4. **Eliminate Unauthenticated Seed Fallbacks & Query-Param Spoofing:**
   - In `explore.tsx`, set `enabled: Boolean(user)` and remove unauthenticated `initialData: getSeedDestinations()`.
   - Remove `unlocked === '1'` fallback in `destination/[id].tsx` and `destination/posts/[id].tsx`.
   - Remove `?? 1000` fake coin fallback on authenticated headers; render a shimmer pill until `profile` resolves.
5. **Hardened Sign-Out (`src/store/session.tsx`):**
   - Clear `supabase.auth.signOut()`, `queryClient.clear()`, `clearAppStorage()`, and `router.replace('/auth')` so browser back navigation cannot reveal cached screens.

---

## 4. Screen-by-Screen Improvement Blueprint (100,000x Better UX)

### 4.1 App Open / Launch Experience (`app/index.tsx` & `app/_layout.tsx`)
**Current:** Native splash vanishes immediately → plain `#0B1220` void with a tiny `<ActivityIndicator color="#14B8A6" />`.  
**GOATED Redesign (`AnimatedLaunchScreen`):**
- **Visual Stage:** Full-bleed `#080E1A` canvas with subtle animated radial aurora glow (`#14B8A6` at `12%` opacity) behind the `96px` `BrandMark`.
- **Route Trail Motif:** Animated dashed travel arc (`react-native-svg` + Reanimated `strokeDashoffset`) or `assets/lottie/travel.json` looping above the wordmark.
- **Typography & Micro-Progress:**
  - Staggered `"Safarnama"` (`Poppins_600SemiBold`, `34px`) + `"TRAVEL TOGETHER"` (`11px`, `letterSpacing: 3`, `#5EEAD4`).
  - Sleek `160px × 3px` pill progress bar sweeping teal-to-amber (`#14B8A6 → #F59E0B`).
  - Rotating status micro-copy every `1.1s`: `"Charting local trails..."` → `"Verifying your passport..."` → `"Preparing your circle..."`.
- **Minimum Display Hold:** Hold minimum `750ms`–`900ms` (or until fonts + session + cached profile resolve) so the transition feels intentional, never a jittery flicker.

### 4.2 Auth Screen (`app/auth.tsx`)
**Current:** Has decent card/Lottie foundation, but includes `"Try without account"` bypass and fake `1,248 travellers online right now` metric.  
**GOATED Improvements:**
- **Delete `"Try without account"`** completely.
- **Replace fake `1,248` counter** with authentic value strip: `"Verified traveller circles · Curated local spots · Zero spam"`.
- **Segmented Sliding Tab Pill (`Sign in` | `Create account`):** Replace two separate bordered buttons with a unified capsule track where a glowing teal indicator pill glides horizontally between options.
- **Interactive Input Micro-Feedback:** Subtle floating icon (`Mail`, `Lock`), animated border glow (`#14B8A6`), and gentle horizontal **shake animation (`translateX: [-6, 6, -4, 4, 0]`) + error haptic** on invalid submit.
- **Auth Loading Overlay:** When signing in with Email or Google, morph the button into a smooth Lottie spinner + disable inputs cleanly, then fire `confetti.json` + success haptic before cross-fading to `/` (Onboarding or Explore).

### 4.3 Onboarding Flow (`app/onboarding.tsx`)
**Current:** Beige `JournalCard` on dark screen with instant step swaps and static progress bar.  
**GOATED Improvements:**
- **Cohesive Dark Expedition Card:** Use `#111A2E` surface with `1px` `rgba(255,255,255,0.08)` border and warm amber (`#F59E0B`) step pill (`Step 3 of 8`) instead of jarring cream paper.
- **Visual Choice Cards with Icons:** Add Lucide icons to each option (e.g., `Mountain`, `Waves`, `Building2` for terrain; `Turtle`, `Compass`, `Zap` for pace; `User`, `Users`, `Sparkles` for company).
- **Sticky Bottom Action Bar:** Keep `Back` / `Next` pinned cleanly above the keyboard with `KeyboardAvoidingView` so mobile users never scroll to hit `Next`.
- **Final Step Celebration:** On `"Start exploring"`, show a `Preparing your passport...` micro-loader state on the button while saving to Supabase, then unlock into `Explore`.

### 4.4 Explore Tab (`app/(tabs)/explore.tsx` + `src/components/ui.tsx`)
**Current:** Static `"Where next?"`, 4 pills, 2x2 grid with mid-word text breaks (`Manal\ni`) and wrong Manali beach photo.  
**GOATED Redesign:**
```
+---------------------------------------------------+
| [BrandMark]  Explore        [ ✨ 998 coins  v ]   |  <- Tap opens Coin Wallet sheet
+---------------------------------------------------+
|  Where next, Saksham?                             |
|  [ 🔍 Search cities, mountains, beaches...     ]  |  <- Live instant filter
|  ( All )  ( 🏔 Mountains )  ( 🏖 Beach )  ( 🏙 City )
+---------------------------------------------------+
|  FEATURED EXPEDITION (Parallax Hero Card)         |
|  +---------------------------------------------+  |
|  | [Mountain Photo]         [ ★ Staff Pick ]   |  |
|  | Leh · High-altitude trails                  |  |
|  | 2 curated spots · 2 coins                   |  |
|  +---------------------------------------------+  |
+---------------------------------------------------+
|  Popular Destinations                             |
|  +--------------------+  +--------------------+   |
|  | [Unlocked]         |  | [ 🔒 2 coins ]     |   |  <- Badge pinned TOP-RIGHT
|  |                    |  |                    |   |
|  | Manali (1 line)    |  | Shimla (1 line)    |   |  <- Full-width bottom stack
|  | 🏔 Mountains · 2   |  | 🏔 Mountains · 2   |   |  <- Never wraps mid-word!
|  +--------------------+  +--------------------+   |
+---------------------------------------------------+
```
**Specific Must-Do Fixes:**
1. **Fix `DestinationCard` Layout:** Move badge (`Unlocked` / `🔒 2 coins`) to top-right absolute position; keep city name (`numberOfLines={1}`) and terrain + spots subtitle full-width at the bottom over a 3-stop scrim (`['rgba(8,14,26,0.18)', 'rgba(8,14,26,0.35)', 'rgba(8,14,26,0.94)']`).
2. **Fix `Manali` Photo & Audit All 12 Seed Images (`src/data/seed.json`):** Replace Manali's Goa beach URL with a real Himalayan snow-mountain/pine-valley photo and verify every destination's photo matches its terrain.
3. **Add Live Search Bar:** Instant client-side filtering across city name & terrain with clear `X` button.
4. **Add Featured Hero Card:** Highlight the top unlocked or terrain-matched destination in a wide `185px` hero card above the 2-column grid.
5. **Interactive `CoinPill`:** Add `"coins"` text or coin icon clarity, and tapping it opens a clean modal/bottom sheet showing current balance, `"How coins work"` (unlocking a destination costs 2 coins), and unlocked count.

### 4.5 Destination Detail & Unlock Ceremony (`app/destination/[id].tsx`)
**Current:** Locked state is a plain centered `<Card>`; unlocked state is a flat scroll list with plain buttons.  
**GOATED Redesign:**
- **Parallax Hero Header (`280px`):** Full-bleed destination cover image with collapsing header bar (`Back` frosted pill + `Share` / `Directions` icon) as user scrolls.
- **Locked Paywall Preview (High-Conversion Teaser):** Show blurred preview cards of the destination's spots (`"2 curated local spots + active meetups + city stories waiting inside"`) behind a frosted glass unlock card (`Unlock Manali for 2 coins` + current balance `998 → 996`).
- **Unlock Ceremony:** Clicking unlock plays a button spinner → server RPC completes → coin pill counts down smoothly (`withTiming`) → **Passport Stamp + `confetti.json` burst** → spot cards stagger in immediately.
- **Spot Cards (`SpotCard`):** Add category color tags (`Photo`, `Historical`, `Street Food`, `Shopping`), coordinates/distance chip if location enabled, and a sleek `"Open in Maps"` pill.

### 4.6 Local Circle Tab (`app/(tabs)/local.tsx` + `app/host.tsx`)
**Current:** Plain list + dead-end `"Your circle is quiet"` with no button + `Location is off ?` encoding bug.  
**GOATED Redesign:**
- **Active Radius Header Pill:** Show a live pulsing green/teal radar dot (`"Searching within 250 km"` or `"Location off · Showing all circles"` with a `"Enable location"` tap chip).
- **Rich `MeetupCard`:**
  - Host avatar initials/photo + host terrain badge (`"Mountains explorer"`) + verified travel date chip (`"Fri, 28 Dec"`).
  - Remaining seats visualized as small seat dots (`●●○ 2 of 3 seats left`) + gender preference pill (`Everyone` / `Men` / `Women`).
  - Morphing CTA button: `Request to join` → inline loader → `Pending approval` (amber) → `Approved · Tap to copy @handle` (emerald with one-tap clipboard copy + toast).
- **Actionable Empty State (`"Your circle is quiet"`):**
  - Replace tiny `MapPin` with an animated Lottie radar/compass illustration.
  - Add **two clear action buttons**: Primary `"Explore destinations"` (navigates to `Explore`) and Secondary `"Host a meetup"` (if user has unlocked destinations, opens destination picker / `/host`).
- **Fix `?` Typo:** Replace `'Location is off ? showing all meetups.'` with `'Location is off · showing all meetups.'`.

### 4.7 Stories / City Journal Tab (`app/(tabs)/stories.tsx` + `src/components/PostComposer.tsx`)
**Current:** Giant beige card pasted onto dark navy + `"Something went wrong, try again."` below it + redundant photo controls.  
**GOATED Redesign:**
- **Unified Dark Editorial Theme:** Remove the jarring `#F4E9D8` beige rectangle on `#0B1220`. Style composer and cards in cohesive `#111A2E` / `#17223B` with warm amber (`#F59E0B`) editorial tags.
- **Compact Prompt Bar + Bottom-Sheet Composer:**
  - Replace the 400px inline composer with a compact `64px` prompt card at the top of the feed: `[Avatar] "Share a story or photo from Manali..." [📷]`.
  - Tapping it opens a smooth **Reanimated Modal/Bottom Sheet** containing clean segmented mode (`Note` | `Photo`), optional title, body, single photo picker with upload progress bar, and `"Publish story"` CTA.
- **City Filter Strip with Counts:** Horizontal animated pill list (`Manali`, `Shimla`, etc.) with active glowing teal border.
- **Diagnose & Fix Error Handling:** Ensure `getDestinationPosts` returns empty array gracefully or shows a clear, non-breaking inline retry banner ONLY when the query fails—never stranded beneath a huge form.
- **Upgraded `PostCard`:** Edge-to-edge `16:10` photo with double-tap heart burst, tap-to-zoom full-screen image viewer, animated heart counter pop, and clean author metadata.

### 4.8 Profile & Travel Passport Tab (`app/(tabs)/profile.tsx`)
**Current:** Double `998` pill, raw DB enum copy, two duplicate empty states, `?` typo, huge `Sign out` button.  
**GOATED Redesign:**
- **Remove Duplicate `CoinPill`:** Keep `CoinPill` only in the top header (clickable for balance details); remove the second `CoinPill` inside the profile hero card.
- **Hero Passport Header:** Avatar ring (with camera badge for future/photo upload), Name (`Saksham`), capitalized badge (`"Mountains Explorer"`), and a compact `"Edit style"` pill button in the corner.
- **Humanized Travel Style Chips (Replace Raw Enum Dump):**
  Render clean icon pills inside `"Your travel style"`:
  - `💼 Self-employed` (mapped from `self_employed`)
  - `🧭 Balanced pace` (mapped from `balanced`)
  - `🎒 Solo traveller` (mapped from `solo`)
  - `🗓️ Occasional trips` (mapped from `rarely`)
  - `🤝 Open to meeting: Men` (mapped from `meet_pref: 'male'`)
- **Segmented Activity Tabs (Eliminates Stacked Empty States):**
  Replace two stacked `MapPin` empty states with a sleek 3-way segmented control:
  `Requests (0)` | `Hosted (0)` | `Passport (1)`
  - `Requests`: Incoming join requests with instant `Approve` / `Decline` loaders.
  - `Hosted`: Hosted meetups (fixing the `?` typo to `·`) + `"Host new meetup"` CTA when empty.
  - `Passport`: Visual mini-grid of unlocked destination stamps (e.g., `Manali ✓`)!
- **De-emphasize Sign Out:** Move `Sign out` to a clean `LogOut` icon button in the header or a quiet footer text button (`Sign out of Safarnama`), keeping focus on travel actions.

---

## 5. Exact Animation Choreography Blueprint ("How Must They Be Animated")

Use **`react-native-reanimated` (`4.7.1`)**, **`lottie-react-native` (`~7.5.0`)**, **`react-native-gesture-handler` (`~3.3.0`)**, and **`expo-haptics` (`~58.0.8`)** (all already installed in `package.json`) running on **UI-thread worklets (`60fps`)**. Never animate layout with JS-thread `Animated` on new screens.

### 5.1 Shared Motion Tokens & Physics Presets (`src/lib/motion.ts`)
- `SPRING_SNAPPY`: `{ damping: 18, stiffness: 220, mass: 0.9 }` — buttons, filter chips, tab indicator, card press-in.
- `SPRING_BOUNCY`: `{ damping: 12, stiffness: 180 }` — heart pop, passport unlock stamp, coin reward badge.
- `EASE_EXIT`: `{ duration: 240, easing: Easing.out(Easing.cubic) }` — screen fades, sheet dismisses, launch exit.
- **Accessibility Gate:** Respect OS reduced-motion settings everywhere via Reanimated's `useReducedMotion()` (fall back to subtle opacity fades when enabled).

### 5.2 Screen-by-Screen Animation Playbook

#### A. Launch Screen (`app/index.tsx`)
- **Logo Halo Breath:** `BrandMark` (`96px`) sits inside a soft radial `#14B8A6` glow scaling gently `1.0 → 1.08 → 1.0` (`withRepeat` + `withSequence`, `1100ms` each way).
- **Route Trail Animation:** Animated SVG dashed arc (`strokeDashoffset`) or `assets/lottie/travel.json` plays above the wordmark.
- **Staggered Wordmark & Progress Bar:** `"Safarnama"` slides up (`translateY: 16 → 0`, `opacity: 0 → 1`), followed `120ms` later by the `160px × 3px` teal-to-amber sweep bar.
- **Exit Cross-Dissolve:** Once `loading === false`, launch view scales subtly (`1 → 1.04`) and fades out (`FadeOut.duration(260)`) into `/auth`, `/onboarding`, or `/(tabs)/explore`.

#### B. Floating Glassmorphic Tab Bar (`app/(tabs)/_layout.tsx`)
- **Dock Container:** Frosted `BlurView` (`intensity={45}`) floating `12px` above the bottom safe-area (`borderRadius: 28`, `1px` top edge highlight).
- **Sliding Active Indicator:** Teal capsule (`width = tabWidth - 12`) glides horizontally on `translateX` with `SPRING_SNAPPY` whenever the active route changes.
- **Icon Bounce + Haptic:** Active icon scales `1 → 1.18 → 1` (`SPRING_BOUNCY`) while inactive icons softly dim (`opacity: 0.6`) + trigger `Haptics.impactAsync(Light)`.

#### C. Auth Screen (`app/auth.tsx`)
- **Migrate to Reanimated 4:** Replace legacy RN `Animated` with UI-thread worklets.
- **Segmented Auth Mode Switch:** Sliding indicator pill moves smoothly between `Sign in` and `Create account` (`SPRING_SNAPPY`).
- **Tactile Input Focus & Error Shake:** Focused field border smoothly interpolates to `#14B8A6`; invalid submission triggers a crisp horizontal shake (`translateX: [-7, 7, -4, 4, 0]`, `50ms` steps) + `Haptics.notificationAsync(Error)`.
- **Success Celebration:** Valid sign-in triggers `assets/lottie/confetti.json` (`autoPlay`, `loop={false}`) + `Haptics.notificationAsync(Success)` before routing.

#### D. Onboarding Flow (`app/onboarding.tsx`)
- **Smooth Progress Track:** Top progress bar width animates smoothly via `withSpring((step + 1) / 8)` instead of snapping instantaneously.
- **Directional Step Slides:** Pressing `Next` slides the new question card in from right (`SlideInRight.duration(260)`) while the previous exits left (`SlideOutLeft.duration(200)`); pressing `Back` reverses direction (`SlideInLeft` / `SlideOutRight`).
- **Choice Cards:** Selected card bounces (`scale: 0.98 → 1`), radio dot scales in (`0 → 1`, `SPRING_BOUNCY`), and border glows `#14B8A6` + `Haptics.selectionAsync()`.

#### E. Explore Tab (`app/(tabs)/explore.tsx` + `DestinationCard`)
- **Collapsing Sticky Header:** `useAnimatedScrollHandler` tracks `scrollY` and smoothly collapses `"Where next, Saksham?"` (`opacity: 1 → 0`, `height` interpolation over `0–90px`), keeping the search bar + terrain chips pinned cleanly.
- **Featured Hero Carousel Parallax:** Horizontal paging featured cards translate inner cover images subtly (`-18px → +18px`) as the user swipes horizontally.
- **Staggered Grid Reveal:** Cards enter sequentially on mount or terrain filter change (`entering={FadeInDown.delay(index * 55).springify().damping(16)}`, capped at 8 items so long lists stay instant).
- **Card Press Tactile Feel:** `onPressIn` scales the card to `0.96` while zooming the background photo slightly (`1.0 → 1.04`) with `SPRING_SNAPPY`.

#### F. Destination Detail & Unlock Ceremony (`app/destination/[id].tsx`)
- **Hero Parallax Image:** Scrolling up stretches/translates the `280px` cover photo (`0.5x` scroll rate) and fades in a frosted sticky top bar with the city title.
- **Unlock Ceremony Sequence:**
  1. Button morphs to `assets/lottie/loading.json` spinner (`"Unlocking..."`).
  2. On RPC success: `CoinPill` rolls down smoothly (`998 → 996`), `assets/lottie/confetti.json` bursts across screen + `Haptics.notificationAsync(Success)`.
  3. Locked overlay fades/scales out while `SpotCard`s stagger in (`FadeInDown.delay(i * 65)`).

#### G. Local Circle & Host Meetup (`app/(tabs)/local.tsx` + `app/host.tsx`)
- **Live Location Radar Pulse:** Active status dot next to `"Within 250 km"` pulses continuously (`opacity: 0.35 ↔ 1.0`, `scale: 0.9 ↔ 1.15`).
- **Card Layout Morphs (`Layout.springify()`):** Tapping `Request to join` smoothly transitions the button from teal CTA → spinner → amber `Pending` pill without layout snapping.
- **Animated Empty State:** `"Your circle is quiet"` uses `assets/lottie/travel.json` gently looping above the `"Explore destinations"` CTA button.

#### H. Stories / City Journal (`app/(tabs)/stories.tsx` + `PostCard.tsx` + `PostComposer.tsx`)
- **Bottom-Sheet Composer:** Tapping the compact `"Share a moment..."` prompt opens a blurred backdrop (`FadeIn`) and slides the dark composer sheet up (`SlideInDown.springify().damping(20)`).
- **Double-Tap Heart Burst (`PostCard`):** `Gesture.Tap().numberOfTaps(2)` on a story photo spawns a centered glowing heart (`scale: 0 → 1.35 → 0`, `opacity: 1 → 0`) while popping the bottom heart counter (`1 → 1.38 → 1`, `SPRING_BOUNCY`) + light haptic.
- **Optimistic Post Entrance:** Newly published stories prepend to the `FlatList` with `FadeInDown.springify()` so the user sees their story land immediately.

#### I. Profile & Travel Passport (`app/(tabs)/profile.tsx`)
- **Segmented Tab Indicator (`Requests` | `Hosted` | `Passport`):** Sliding pill indicator (`SPRING_SNAPPY`) glides under the selected tab while list content cross-fades (`FadeIn.duration(180)`).
- **Passport Stamp Reveal:** Unlocked destinations in `Passport` pop in with a slight stamp rotation (`-4deg` to `0deg`) and subtle entrance stagger.
- **Request Approve/Reject Transition:** Approving/rejecting a pending request smoothly collapses that card height (`FadeOutUp.duration(220)` + `Layout.springify()`) so remaining cards slide up cleanly.

### 5.3 Existing Lottie Asset Utilization (`assets/lottie/`)
| Asset File | Where to Use It | Playback Rules |
| :--- | :--- | :--- |
| `assets/lottie/travel.json` | `AnimatedLaunchScreen`, `AuthScreen` tagline, `Local` empty state | `autoPlay`, `loop={true}`, subtle size (`56px–96px`) |
| `assets/lottie/loading.json` | Auth buttons, Destination Unlock button, Host Meetup submit, Story Publish | `autoPlay`, `loop={true}`, `24px–28px` inline |
| `assets/lottie/confetti.json` | Auth login success, Destination Unlock ceremony, First Meetup Hosted | `autoPlay`, `loop={false}`, `pointerEvents="none"` overlay |

### 5.4 Compact Choreography Summary Matrix

| Screen / Element | Trigger | Exact Animation Specification | Parameters / API |
| :--- | :--- | :--- | :--- |
| **Launch Screen (`app/index.tsx`)** | App open / hydrating | BrandMark halo breathes gently; route path draws itself; wordmark slides up + fades in; exits with soft scale-out dissolve. | Halo: `withRepeat(withSequence(withTiming(1.08, {duration: 1100}), withTiming(1, {duration: 1100})))`; Exit: `FadeOut.duration(260)` |
| **Floating Glass Tab Bar (`app/(tabs)/_layout.tsx`)** | Tab press / active change | Frosted `BlurView` dock (`intensity={45}`) floats `12px` above bottom safe-area; active teal pill slides smoothly to active tab index; active icon bounces + light haptic. | Pill X: `withSpring(tabIndex * tabWidth, { damping: 18, stiffness: 190 })`; Icon scale: `withSequence(withSpring(1.18), withSpring(1))` + `Haptics.impactAsync(Light)` |
| **Explore Header (`explore.tsx`)** | Vertical scroll | `"Where next?"` greeting + search bar smoothly collapse height & opacity as list scrolls, pinning filter chips cleanly at the top. | `useAnimatedScrollHandler` + `interpolate(scrollY.value, [0, 90], [1, 0], Extrapolation.CLAMP)` |
| **Destination Cards (`DestinationCard`)** | Mount / filter switch & press | Cards stagger upward when mounted or filtered; pressing springs card inward and subtly zooms cover photo. | Mount: `entering={FadeInDown.delay(index * 55).springify().damping(16)}`; PressIn: `scale: withSpring(0.96)`, image `scale: withSpring(1.04)` |
| **Filter Pills (All screens)** | Tap chip | Active pill background cross-fades; chip gives subtle micro-bounce (`0.94 → 1`) + selection haptic. | `Haptics.selectionAsync()` + `withSpring` scale |
| **Destination Unlock (`destination/[id].tsx`)** | Unlock RPC succeeds | Coin counter animates downward (`998 → 996`), `confetti.json` plays full-screen once, locked overlay fades + scales away, and `SpotCard`s stagger in. | `confettiSource` (`autoPlay`, `loop={false}`), `Haptics.notificationAsync(Success)`, `SpotCard` `FadeInDown.delay(i * 65)` |
| **Local Radar & Meetup Cards (`local.tsx`)** | Screen focus & scroll | Live status dot pulses softly (`opacity 0.4 → 1`); meetup cards enter staggered; tapping `Request to join` smoothly morphs button height/color to `Pending`. | `withRepeat(withTiming(...))` + `Layout.springify()` |
| **Story Double-Tap Like (`PostCard.tsx`)** | Double-tap image or tap heart | Heart icon pops (`1 → 1.38 → 1`); double-tap spawns a centered glowing heart burst over the photo that scales up and fades out. | `Gesture.Tap().numberOfTaps(2)` + `withSequence(withSpring(1.35), withTiming(0, {duration: 320}))` |
| **Story Composer Sheet (`PostComposer.tsx`)** | Tap `"Share a moment..."` | Bottom sheet slides up over blurred backdrop (`BlurView`); keyboard adjusts sheet smoothly; photo preview fades in (`FadeIn.duration(220)`). | `SlideInDown.springify().damping(20)` / `FadeIn` backdrop |
| **Onboarding Steps (`onboarding.tsx`)** | Next / Back tap | Progress bar width interpolates smoothly; question card slides horizontally in navigation direction; radio choice dot pops on select. | Progress: `withSpring((step+1)/8)`; Step view: `key={step}` with `SlideInRight.duration(260)` / `SlideOutLeft.duration(200)` |
| **Auth Error Shake (`auth.tsx`)** | Validation / login error | Form container performs crisp horizontal shake + error haptic so mistakes feel tactile. | `withSequence(withTiming(-7, {duration: 50}), withTiming(7, {duration: 50}), withTiming(-4, {duration: 50}), withTiming(0, {duration: 50}))` |

---

## 6. Complete Loader & Loading State Matrix ("Where Should We Apply a Loader?")

Never show a blank white/black screen, never leave a button frozen without feedback, and **replace the single static `120px` grey `Skeleton` box in `src/components/ui.tsx`** with a dedicated **`ShimmerSkeleton`** system.

### 6.1 Core Shimmer Engine (`src/components/Shimmer.tsx`)
- Build one shared **`ShimmerBox`** (`width`, `height`, `borderRadius`, `style`) powered by Reanimated:
  - Base color: `#121A2B`
  - Sweeping `LinearGradient` highlight: `['transparent', 'rgba(148, 163, 184, 0.14)', 'transparent']`
  - Continuous `translateX` loop (`-width → +width`, `duration: 1150ms`, `Easing.inOut(Easing.ease)`).

### 6.2 Mandatory Loaders Across Every Async Touchpoint

| Where | Condition / Trigger | Exact Loader Type to Apply | Fallback / Exit Behavior |
| :--- | :--- | :--- | :--- |
| **1. Cold App Open (`app/index.tsx` & `_layout.tsx`)** | `!fontsLoaded \|\| sessionLoading` | **Full-Screen `AnimatedLaunchScreen`** (pulsing `BrandMark`, Lottie/SVG route trail, gradient progress bar, rotating status copy). | Smooth `FadeOut` cross-dissolve into `/auth`, `/onboarding`, or `/(tabs)/explore`. Never flashes tabs! |
| **2. Auth Actions (`app/auth.tsx`)** | Sign in, Sign up, Google OAuth, Password Reset | **Inline Button Lottie Spinner (`loading.json`)** + disabled/dimmed sibling controls + subtle `"Connecting..."` label. | On success: `confetti.json` burst (`1100ms`) → redirect. On error: stop spinner + shake form + error banner. |
| **3. Onboarding Submit (`app/onboarding.tsx`)** | Final step `"Start exploring"` | **Button Spinner + `"Saving your passport..."`** text + disabled back button. | Navigates cleanly to `/(tabs)/explore` once profile row returns. |
| **4. Explore Feed Initial Load (`explore.tsx`)** | `query.isLoading` | **`ExploreSkeleton`**: Search bar pill + 4 filter chip pills + 1 wide `185px` hero card + 4 grid card shimmers (`2x2`). | Staggered `FadeInDown` reveal of real cards once loaded. |
| **5. Destination Cover Photos (`DestinationCard`)** | Remote Unsplash image downloading | **`expo-image` Blurhash + Shimmer Placeholder** (`transition={300}`) so cards never pop in abruptly as empty black boxes. | Smooth `300ms` cross-fade from blurhash/shimmer to crisp image. |
| **6. Explore / Local / Stories Pull-to-Refresh** | User pulls down list | Branded **`RefreshControl` (`tintColor="#14B8A6"`, `colors={['#14B8A6', '#F59E0B']}`)** + subtle top `"Updating..."` pill on web where native PTR isn't visible. | Smooth settle back to top with updated cards. |
| **7. Destination Detail & Access Check (`destination/[id].tsx`)** | `access.isLoading \|\| spots.isLoading` | **`DestinationDetailSkeleton`**: `260px` hero image shimmer + 2 button shimmers + 3 `SpotCard` shimmers. | Cross-fades into locked paywall preview or unlocked spots list. |
| **8. Destination Unlock Action (`destination/[id].tsx`)** | User taps `"Unlock for 2 coins"` | **Button Loader (`"Unlocking..."`)** → **Lottie Confetti + Stamp Slam** + animated coin balance decrement. | Immediately reveals spots & updates `Explore` cache. |
| **9. Local Meetups & Contacts (`local.tsx`)** | `meetups.isLoading \|\| requests.isLoading` | **`LocalSkeleton`**: 3 `MeetupCard` skeletons (avatar circle + title bar + 2 detail lines + button bar). | Reveals cards or actionable empty state (`Explore destinations` CTA). |
| **10. Join Meetup / Approve / Reject (`local.tsx`, `profile.tsx`)** | Tapping `Request to join`, `Approve`, `Reject` | **Per-Card Button Spinner** (only on the tapped card's `busyId`, never locking the whole screen) + optimistic status morph. | Reverts with error toast if RPC fails. |
| **11. Stories Feed (`stories.tsx` & `destination/posts/[id].tsx`)** | `destinations.isLoading \|\| posts.isLoading` | **`StoriesSkeleton`**: 4 horizontal city pill shimmers + 2 `PostCard` shimmers (avatar + `190px` photo box + 3 text lines). | Reveals posts or clean `"Be the first to share"` empty state with CTA. |
| **12. Story Photo Upload & Publish (`PostComposer.tsx`)** | Uploading image to Supabase Storage + RPC | **Linear Upload Progress Bar (`0% → 100%`)** under the photo preview + button spinner (`"Publishing story..."`). | Optimistically prepends new story card at top of feed and closes sheet. |
| **13. Profile Hydration (`profile.tsx`)** | `unlocks.isLoading \|\| hosted.isLoading \|\| requests.isLoading` | **`ProfileSkeleton`** (or section shimmer inside segmented tab) + `CoinPill` shimmer (never fake `1000` coins!). | Reveals real stats, passport stamps, and segmented lists. |
| **14. Offline Outbox Sync (`src/store/outbox.ts`)** | Reconnecting after offline action | **Slim Top Sync Banner** (`"Syncing 1 saved meetup..."` with tiny pulsing dot → `"All caught up ✓"` auto-dismiss after `2s`). | Keeps user confident queued actions actually synced. |

---

## 7. Unified Design System Rules (Eliminating the Split-Brain Theme)

- **Primary Canvas:** Deep Midnight Ocean `#080E1A`
- **Card Surface:** Elevated Slate `#111A2E` + `1px` hairline border `rgba(255,255,255,0.08)`
- **Sheets / Modals / Popovers:** `#17223B` + `1px` border `rgba(255,255,255,0.12)`
- **Primary Brand Accent:** Aurora Teal `#14B8A6` (glow `#2DD4BF`)
- **Coins / Rewards / Warm Highlights:** Sunset Amber `#F59E0B` (`rgba(245, 158, 11, 0.14)` soft fill)
- **Strict Rule on Warm Cream (`#F4E9D8`):** Stop rendering raw `#F4E9D8` beige cards directly on `#080E1A` dark screens (`PostComposer` / `JournalCard`). Keep dark mode cohesive across **every** screen and reserve warm sand `#F6DDB4` only for subtle micro-badges/typography highlights.
- **Humanized Copy Formatter (`src/lib/formatters.ts`):** Centralize enum-to-label mappings so raw strings like `self_employed`, `rarely trips`, `solo company`, and `Meeting preference: male` never reach the UI again.

---

## 8. Strict Priority Execution Roadmap

| Phase | Scope | Files |
| :--- | :--- | :--- |
| **P0 — Security & Broken UI** | Enforce `Stack.Protected` + layout auth guards across all tabs/routes; delete `"Try without account"` and `unlocked=1` spoof; fix `DestinationCard` word-wrap + `Manali` photo; fix `?` encoding bugs; fix `Stories` error/composer clash; fix `Profile` raw enums & duplicate coin pill. | `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/auth.tsx`, `app/onboarding.tsx`, `app/host.tsx`, `app/destination/[id].tsx`, `app/destination/posts/[id].tsx`, `src/components/ui.tsx`, `src/data/seed.json`, `app/(tabs)/local.tsx`, `app/(tabs)/stories.tsx`, `src/components/PostComposer.tsx`, `app/(tabs)/profile.tsx` |
| **P1 — Launch, Loaders & Core Motion** | Build `AnimatedLaunchScreen`; build `ShimmerBox` + per-screen skeletons (`ExploreSkeleton`, `LocalSkeleton`, `StoriesSkeleton`, `ProfileSkeleton`, `DestinationDetailSkeleton`); build Floating `BlurView` Tab Bar with sliding indicator + haptics; add staggered Reanimated entrances & collapsing Explore header. | `app/index.tsx`, `src/components/Shimmer.tsx`, `src/components/ui.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/explore.tsx`, `app/onboarding.tsx` |
| **P2 — Flagship Travel Polish** | Explore search bar + featured hero carousel + interactive `CoinPill` wallet sheet; Destination blurred paywall preview + unlock stamp ceremony; Local radar pulse + actionable empty states + one-tap contact copy; Stories bottom-sheet composer + upload progress + double-tap heart burst; Profile segmented `Requests / Hosted / Passport` tabs + humanized chips + edit style shortcut. | `app/(tabs)/explore.tsx`, `app/destination/[id].tsx`, `app/(tabs)/local.tsx`, `app/(tabs)/stories.tsx`, `src/components/PostCard.tsx`, `src/components/PostComposer.tsx`, `app/(tabs)/profile.tsx` |

---

## 9. Verification Checklist Before Shipping
- [ ] **Auth Penetration Check:** Navigating directly to `/explore`, `/local`, `/stories`, `/profile`, `/host`, `/onboarding`, or `/destination/1?unlocked=1` while logged out redirects immediately to `/auth` with zero flash of authenticated UI or seed cards.
- [ ] **Launch & Cold Start Check:** App transitions cleanly from native splash → `AnimatedLaunchScreen` → Auth or Explore with zero bare `<ActivityIndicator />` frames.
- [ ] **Loader Coverage Check:** Throttling network to Slow 3G shows custom shimmer skeletons on every screen and progress/button loaders on every mutation—never a blank list or static grey box.
- [ ] **360px Mobile Viewport Check:** Zero mid-word wrapping (`Manal\ni`), zero clipped headers, and Manali displays mountain photography.
- [ ] **60fps Motion Check:** Floating tab bar, collapsing Explore header, staggered cards, unlock ceremony, bottom-sheet composer, and double-tap likes run smoothly on UI-thread worklets.
