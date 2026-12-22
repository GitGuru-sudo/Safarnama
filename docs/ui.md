# Safarnama UI

## Tokens

| Token | Dark | Light |
|---|---|---|
| Background | `#0B1220` | `#F8FAFC` |
| Surface | `#111A2E` | `#FFFFFF` |
| Border | `#1F2A44` | `#D8E1EC` |
| Primary | `#14B8A6` | `#0F9F91` |
| Accent | `#F97316` | `#EA580C` |
| Muted | `#94A3B8` | `#64748B` |

## Components

`Screen`, `AppHeader`, `CoinPill`, `Button`, `Card`, `JournalCard`, `OfflineBanner`, `ErrorState`, `EmptyState`, `DestinationCard`, `SpotCard`, `MeetupCard`, `PostCard`, `PostComposer`, `JournalPill`.

The app uses a 4-point spacing grid, 20px cards, 14px buttons, 44px+ touch targets, Poppins for headings, and Inter for body copy.

## Brand identity

The Safarnama mark combines mountain peaks, a winding S-shaped trail, and an orange sun. The navy background, teal mountains, and warm snow-cap color use the existing travel-journal palette. The mark intentionally has no fine strokes or lettering so it remains legible at favicon sizes.

- `assets/brand/logo.svg`: editable, transparent vector mark.
- `assets/brand/app-icon.svg`: opaque, square app-icon master; let the platform apply its own mask.
- `assets/icon.png`: 1024px app icon for iOS and Android.
- `assets/adaptive-icon.png`: transparent 1024px foreground with artwork inside the Android safe zone.
- `assets/monochrome-icon.png`: white silhouette with a transparent trail for Android themed icons.
- `assets/splash-icon.png`: transparent 512px splash artwork.
- `assets/favicon.png`: 48px browser icon.
- `BrandMark`: accessible, reusable in-app SVG image; `framed` adds a theme-aware tile.

Run `npm run brand:generate` after editing the source SVG. PNG regeneration uses ImageMagick's `magick` command; the app itself has no dependency on ImageMagick. Commit regenerated files together with source changes. Native launcher icons and splash configuration require a new development or release build; Expo Go does not replace its own launcher icon. The favicon is included in the next web export.

