# Safarnama device test runbook

This document is for running the app on an Android phone connected to the development laptop over USB and recording the results for the implementation team.

## 1. Supabase prerequisites

1. In the Supabase dashboard, select the project whose URL is in the local `.env` file.
2. In **SQL Editor**, run the base schema/bootstrap SQL first (the one that creates the Safarnama tables, seeds 12 destinations and 24 spots, and creates the profile trigger and `unlock_destination` RPC).
3. Run `supabase/migrations/202612220001_safarnama_security.sql` second.
4. Confirm both `meetup_feed` and `host_request_feed` views exist. The app uses these for the Local feed and host requests.

Only use the publishable/anon key in the app. Never use a service-role/secret key in `.env`, Expo, screenshots, terminal output, or test reports.

## 2. Prepare laptop and phone

1. Install Node.js and Android Platform Tools (`adb`) on the laptop.
2. Install **Expo Go** on the Android phone.
3. On the phone, enable **Developer options → USB debugging**.
4. Connect the phone by USB and accept the **Allow USB debugging** prompt.
5. In a terminal, from the Safarnama project root, verify the phone is authorized:

   ```bash
   adb devices
   ```

   The phone should show as `device`. If it shows `unauthorized`, unlock the phone and accept the authorization dialog.
6. Confirm `.env` has the Expo variables below, filled with the project URL and publishable/anon key. Do not paste the key into reports:

   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```

## 3. Start app and open on phone

From the project root:

```bash
npm install
npx expo start --localhost -c
```

Leave the Expo terminal running. Press **a** in that terminal to launch the app through Expo Go on the connected Android device. If Expo Go cannot connect, run this in a second terminal:

```bash
adb reverse tcp:8081 tcp:8081
```

Then reopen Expo Go and connect to the local development server. Keep the USB cable connected while testing.

## 4. Run these scenarios

Use two different email accounts for the host and joiner flow. Complete each test in order and mark **PASS**, **FAIL**, or **NOT RUN**.

### A. Sign up and onboarding

1. Open Safarnama, choose email sign-up, and create the first account.
2. Complete all four onboarding steps with a valid name, age 18+, terrain, and meet preference.
3. Open Profile. Confirm the account shows **1,000 coins** and the entered profile details.

### B. Unlock and coin balance

1. In Explore, choose a locked destination and unlock it.
2. Confirm it becomes unlocked and the coin balance changes from **1,000 to 998**.
3. Open that destination and confirm its spots are shown. Tap **Directions** and confirm Maps opens for the spot.
4. Try opening or unlocking the same destination again. Confirm you aren’t charged a second time.
5. Turn on airplane mode and try unlocking a different destination. Confirm the app blocks the attempt with an offline message and doesn’t change the coin balance.

### C. Host a meetup and validate the form

1. With the first account, open an unlocked destination and choose **Host a meetup**.
2. Try to publish with missing/short contact details or a non-future date. Confirm invalid input cannot be published.
3. Enter valid seats (1–10), gender filter, contact type/value, and a future date. Publish.
4. Return to Local or Profile and confirm the meetup appears with the expected destination/date/seats.

### D. Join, approve, and verify contact privacy

1. Sign out and create/sign in with a second email account.
2. Unlock the meetup’s destination if needed, then open Local and request to join the first account’s meetup.
3. Sign back into the first (host) account. In Profile, approve the pending request.
4. Sign back into the joiner account. Confirm the request is approved and the contact is visible.
5. Before approval, verify the joiner cannot see the host’s contact. If practical, also confirm an unrelated signed-in account cannot retrieve it.

### E. Offline cache and outbox

1. With a signed-in account, open Explore and at least one unlocked destination while online so its spots are cached.
2. Enable airplane mode. Confirm the Offline banner appears; Explore, the already-unlocked destination, cached spots, Directions, and Profile remain usable.
3. While offline, create a meetup with valid details. Confirm the app indicates it is pending sync (or reports it was saved for later).
4. Disable airplane mode and wait for reconnect. Confirm the pending meetup appears once, not duplicated. If it fails, record the redacted error and check whether it is dropped after five failed attempts.

### F. Visual and interaction checks

1. Check Explore, Local, Profile, onboarding, destination detail, and host form in both dark and light themes.
2. Check small-screen layout, scrolling, keyboard use, safe areas, long text, and button loading/disabled states.
3. Note any clipped content, unreadable text, dead controls, or unexpected raw error messages.

## 5. Report results

Send the completed report and screenshots to the person implementing the app. Remove passwords, tokens, secret keys, email addresses, and personal contact details from screenshots/logs.

```text
Device model / Android version:
Test date:
Bootstrap SQL applied: PASS / FAIL
Security migration applied: PASS / FAIL
A. Sign up and onboarding: PASS / FAIL / NOT RUN
B. Unlock, coins, spots, directions: PASS / FAIL / NOT RUN
C. Host form and publish: PASS / FAIL / NOT RUN
D. Join, approval, contact privacy: PASS / FAIL / NOT RUN
E. Offline cache, outbox, reconnect: PASS / FAIL / NOT RUN
F. Themes, layout, interaction: PASS / FAIL / NOT RUN
Failures (scenario, steps, expected, actual):
Screenshots or logs (redacted):
```
