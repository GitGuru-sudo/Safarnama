<p align="center">
  <img src="assets/brand/app-icon.svg" alt="Safarnama - a winding trail through the mountains" width="112" height="112" />
</p>

﻿# Safarnama — Explore, Unlock & Travel Together

> A travel discovery and community app for finding destinations, sharing local stories, and meeting fellow travellers.

[**Open the live web app →**](https://safarnama-host.serverpod.space) · [Report a bug](https://github.com/GitGuru-sudo/Safarnama/issues) · [Browse the source](https://github.com/GitGuru-sudo/Safarnama)

Safarnama is a cross-platform travel community MVP built with **Expo, React Native, Expo Router, TypeScript, and Supabase**. Travellers discover destinations, unlock places with in-app coins, browse local spots, coordinate meetups, and share destination-based posts with photos and likes.

> **Hosting note:** The web export is served on Serverpod Cloud. Serverpod handles static web hosting and a health-check endpoint; **Supabase remains the app’s authentication and data backend**.

## Contents

- [About Safarnama](#about-safarnama)
- [What you can do](#what-you-can-do)
- [Technology](#technology)
- [Get started](#get-started)
- [Supabase setup](#supabase-setup)
- [Run and test](#run-and-test)
- [Web deployment](#web-deployment)
- [Project layout](#project-layout)
- [Security notes](#security-notes)

## About Safarnama

Safarnama (सफ़रनामा, “travelogue”) brings destination discovery and traveller community features together. Browse seeded destinations such as Manali, Goa, Jaipur, and Varanasi; unlock destinations to see their curated spots and community; then post a city story or find a meetup.

The app is designed for mobile and web, with cached browsing for previously loaded travel data, an offline status banner, and queued safe writes that sync when the network returns.

## What you can do

| Explore | Connect | Share |
| --- | --- | --- |
| Browse destinations by terrain and discover spots | Find meetups and request to join | Publish a text story or photo with a caption |
| Unlock a destination to access its details | Host meetups with date, seats, and contact preferences | Like and unlike destination posts |
| Open spot directions in Google Maps | Approve or reject join requests as host | Read the feed for unlocked destinations |

Other highlights include email/password authentication, traveller onboarding, profile and travel preferences, dark/light themes, location-aware meetup browsing, and cached offline reads.

## Technology

- **App:** Expo SDK, React Native, Expo Router, TypeScript
- **Backend:** Supabase Auth, Postgres, Row Level Security, RPCs, and private Storage
- **Data/cache:** TanStack Query, AsyncStorage, NetInfo, offline outbox
- **UI:** NativeWind, Expo Image, Reanimated, Lucide icons, Poppins and Inter
- **Web hosting:** Serverpod Cloud static web hosting

### Brand assets

The Safarnama icon pairs teal mountain peaks with a winding S-shaped trail and an orange sun. The same identity appears in the app, browser tab, and native build configuration.

[View the SVG logo](assets/brand/logo.svg) | [App icon](assets/icon.png) | [Design tokens and asset guide](docs/ui.md#brand-identity)

## Get started

### Prerequisites

- Node.js and npm
- Expo Go on a supported mobile device, or a browser for the web build
- A Supabase project with the Safarnama base schema, seeded destinations/spots, profile trigger, and `unlock_destination(p_dest int)` RPC

### Install and configure

```bash
git clone https://github.com/GitGuru-sudo/Safarnama.git
cd Safarnama
npm install
```

Create a local `.env` file from `.env.example` and fill in the public client configuration:

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Never place a Supabase service-role key in the app or web bundle.

### Launch

```bash
npx expo start -c
```

Scan the QR code using Expo Go. To run the web app locally:

```bash
npx expo start --web
```

## Supabase setup

The base Safarnama schema is assumed to exist already. Apply the repository migrations in order using the Supabase SQL editor or your normal migration workflow:

1. `supabase/migrations/202612220001_safarnama_security.sql` — security policies, meetup operations, and supporting indexes/RPCs.
2. `supabase/migrations/202612220002_safarnama_profile_posts.sql` — additional traveller-profile fields and destination posts, likes, image storage, and policies.

The migrations extend the existing schema; they do not replace the initial tables, seeded destinations, or unlock RPC. Review each migration against your Supabase project before applying it.

## Run and test

```bash
npm run typecheck
npm test
npx expo-doctor
npx expo export -p web
```

The manual end-to-end flow is: sign up → complete onboarding → verify the initial 1,000-coin balance → unlock a destination → host a future meetup → request to join from another account → approve as host → verify contact access after approval. Also test destination stories, photo uploads, likes, theme changes, and airplane-mode behavior.

A configured Supabase project and two test accounts are needed for the complete backend flow. Do not use real passwords, access tokens, or personal contact details in screenshots or reports.

## Web deployment

**Live app:** [safarnama-host.serverpod.space](https://safarnama-host.serverpod.space)

The Expo web bundle is deployed as static assets to Serverpod Cloud. A lightweight health check is available at [`/ping`](https://safarnama-host.serverpod.space/ping). The app itself continues to call Supabase for authentication and application data; the Serverpod endpoints are not currently the app’s data API.

To rebuild the web export locally:

```bash
npx expo export -p web
```

## Project layout

```text
app/                  Expo Router screens and navigation
src/api/              Supabase data access
src/components/       Reusable UI and post components
src/data/             Offline first-launch seed data
src/lib/              Supabase, networking, storage, and error helpers
src/store/            Session and offline outbox state
src/types/            TypeScript database models
supabase/migrations/  Incremental database and RLS changes
```

## Security notes

- Coin balances are changed through database RPCs, never direct client updates.
- Row Level Security controls profile, meetup, destination, and social data access.
- Meetup contact details are returned only through the authorized contact flow.
- Post images are stored in a private bucket and accessed with signed URLs.
- `.env` is local-only; only the Supabase anon/publishable key belongs in the Expo client configuration.

---

Built for travellers who want to discover a place, hear from locals, and meet people along the way. 🌍
