# Safarnama device test results (partial run — stopped early)

Device model / Android version: Samsung SM-S931B (Galaxy S25+) / Android 17
Test date: 22 Dec 2026
Build tested: Expo Go (`host.exp.exponent`) connected to local Metro dev server (port 8081, `adb reverse tcp:8081`)
Tester: Automated UI run via adb/uiautomator (run stopped on request)

```text
Bootstrap SQL applied: PASS
Security migration applied: PASS
A. Sign up and onboarding: PASS
B. Unlock, coins, spots, directions: NOT RUN (steps 1-4 PASS, step 5 NOT RUN)
C. Host form and publish: NOT RUN
D. Join, approval, contact privacy: NOT RUN
E. Offline cache, outbox, reconnect: NOT RUN
F. Themes, layout, interaction: NOT RUN
```

## Evidence

### Prerequisites

- `.env` contains `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable/anon key only; values not recorded here).
- Base data reachable via REST with the anon key: `destinations` = 12 rows, `spots` = 24 rows.
- `meetup_feed` and `host_request_feed` views exist and respond HTTP 200 (empty before test data was created).
- Base tables are present and not readable with the anon role: `meetups` / `meetup_requests` return 401 `permission denied`, consistent with the security migration being applied.
- Local unit tests: `npm test` → 1 test file, 1 pass, 0 fail (`tests/errorMapper.test.ts`).

### A. Sign up and onboarding — PASS

1. Email sign-up created a new account (confirmation link from the inbox was used to verify the email before signing in).
2. Four onboarding steps completed: valid name, age validation checked (17 rejected with "You must be 18 or older to continue.", then 25 accepted), terrain = Mountains, meet preference = Everyone.
3. Profile showed **1000 coins**, entered name, "mountains explorer", and 0 Unlocked / 0 Hosted / 0 Pending.

### B. Unlock, coins, spots, directions

- Step 1 PASS: Manali was locked in Explore; opened its unlock screen showing "Balance after unlock: 998".
- Step 2 PASS: After tapping "Unlock for 2 coins" the "Unlocked" alert appeared, Manali showed the **Unlocked** badge, and the Explore / Local headers showed **998** coins.
- Step 3 PASS: Manali opened with its spots (Solang Valley, Mall Road) and category filters. Tapping the first **Directions** opened Google Maps driving directions for 32.3167, 77.155 (Solang Valley); back navigation returned to the app.
- Step 4 PASS: Reopening Manali went straight to the unlocked spot list; no second charge (balance stayed 998).
- Step 5 NOT RUN: airplane-mode offline unlock attempt was not executed before the run was stopped.

### C–F — NOT RUN

Not executed (run stopped on request).

## Observations / issues seen during the partial run

1. **Test environment interruption:** during the B checks the device USB connection dropped/reconnected (`adb`: "no devices/emulators found", `UsbAccessoryUriActivity` appeared, `adb reverse` lost). Around the same time the app was left on the **Host a meetup** screen in **light** theme with the date picker open, although the run had navigated back from the destination screen in dark theme. Origin was not confirmed, so the run was stopped rather than continuing from an unknown state.
2. **Copy/text encoding glitches:** several UI strings render stray characters where expected punctuation should be, e.g. the unlock card shows "Spend 2 coins to open this destination?s curated spots and meetup circle." and separators such as "·" sometimes render as "?". Needs checking in source/UI for C and F.
3. **Date picker on Host a meetup:** the Android date picker dialog appeared immediately when the Host a meetup screen was displayed, covering the form. Not formally tested in C; worth verifying expected behavior (open only on tap) during scenario C/F.
4. **Expo Go "Tools" floating button** overlaps the top-right of the app (dev-client overlay, not part of the app UI); ignore for release testing.

## Test data created (left in Supabase)

- One test account (email/password omitted) with: profile name "Aarav Host", age 25, terrain `mountains`, meet_pref `mixed`; destination 1 (Manali) unlocked by RPC; balance expected 998.
- A second signup was not created; no meetups or join requests were created.

Failures (scenario, steps, expected, actual):
- None confirmed in executed steps A and B.1–B.4.
- Not run and therefore unverified: B.5, C, D, E, F.

Screenshots or logs (redacted): none attached; temporary UI dumps/screenshots stayed on the test machine and were not kept in the project.
