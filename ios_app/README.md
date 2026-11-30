# Social media SEO — Flutter iOS app

Form-first Flutter iOS client for the shared **Social media SEO** API (v1). Pick one of eight
platforms, describe the content, tap **Generate**, then edit, copy, share and save tags,
keywords, descriptions, titles, hooks and CTAs. Guests can use the app without signing up.

This directory contains **source only**. Binary and generated Xcode project files are
intentionally omitted.

## Generate the full Xcode project (once)

If `ios/Runner.xcodeproj` or the launch storyboard assets are missing, run this a single time
from this directory (documentation only — do not run it as part of reviewing these sources):

```bash
flutter create --platforms=ios .
```

`flutter create` keeps existing source files and generates the missing Xcode project,
`LaunchScreen.storyboard`, asset catalogs and xcconfig wiring. The checked-in `ios/Runner/Info.plist`,
`AppDelegate.swift`, bridging header, `Podfile` and placeholder xcconfigs will be preserved;
review them after generation.

## Setup

### 1. Firebase

1. Create a Firebase iOS app whose bundle ID matches `PRODUCT_BUNDLE_IDENTIFIER`.
2. Download `GoogleService-Info.plist` and place it at `ios/Runner/GoogleService-Info.plist`.
   It is git-ignored and must never be committed.
3. Enable **Email/Password** and **Google** sign-in providers.
4. Copy the plist's `REVERSED_CLIENT_ID` into the `CFBundleURLSchemes` entry in `Info.plist`,
   replacing `com.googleusercontent.apps.REPLACE-WITH-REVERSED-CLIENT-ID`.
5. `Firebase.initializeApp()` in `lib/main.dart` reads the plist automatically; no API keys
   are stored in Dart source.

### 2. AdMob

1. Replace `ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX` (app ID) and the placeholder
   `SKAdNetworkItems` identifier in `ios/Runner/Info.plist` with your own values.
2. Real banner/interstitial unit IDs come from `GET /v1/config.ads` (`bannerIos`,
   `interstitialIos`) at runtime — they are never hard-coded here.
3. Ads are initialised only when `ads.enabled` is true. Banners appear only for free users
   below the generator. Interstitials can only fire **after a successful generation**, and
   only every `interstitialEveryNGenerations` generations.

### 3. StoreKit / in-app purchase

1. Create three products in App Store Connect: `remove_ads_lifetime`, `remove_ads_monthly`,
   `remove_ads_yearly`.
2. Build the StoreKit configuration / sandbox tester for local testing.
3. Purchase verification and restore call `POST /v1/billing/verify` and
   `/v1/billing/restore` with the contract body. Guests are blocked locally with the exact
   contract message before StoreKit opens.
4. On iOS the App Store receipt is supplied in `verificationData.serverVerificationData` and
   is sent as both `purchaseToken` and `receipt`; `transactionId` uses `purchaseID`. If your
   backend needs a different receipt field, adjust `PurchaseService._submissionFor`.

### 4. API base URL

Default: `https://your-server.example/v1`. Override at build/run time:

```bash
flutter run --dart-define=API_BASE_URL=https://my-server.example/v1
flutter build ios --dart-define=API_BASE_URL=https://my-server.example/v1
```

The app always sends `X-Device-Id` (a UUID persisted in SharedPreferences) and, when signed
in, `Authorization: Bearer <Firebase ID token>`. All non-2xx bodies are parsed as the shared
error envelope and shown as friendly messages.

### 5. Run (instructions only)

```bash
flutter pub get
cd ios && pod install && cd ..
flutter run
```

No build, compile, pod install or app launch was performed while writing these sources.

## Architecture

- `lib/core/` — HTTP client, endpoints, constants, Material 3 theme, router, error messages.
- `lib/models/` — exact v1 JSON shapes (including `output.keywords.longTail`, `meta.tagString`,
  `meta.charCount`, `meta.source`, `remainingToday`).
- `lib/services/` — API, storage (SQLite `generations` + SharedPreferences), auth, purchases,
  ads, sharing, clipboard and connectivity.
- `lib/state/` — Riverpod providers and controllers for config, auth, generation, settings,
  history and entitlements.
- `lib/screens/` and `lib/widgets/` — generator, results, history, favorites, tag mixer,
  settings, auth and reusable UI.
- `assets/platform-rules.json` and `assets/banned-hashtags.json` are verbatim copies of the
  shared files, bundled as an offline fallback and for the mixer's ban list. Server config
  always wins when available.

## Local storage

SQLite table `generations(id TEXT PRIMARY KEY, payload TEXT, created_at INTEGER, favorite INTEGER)`
stores the exact `GenerationResult` JSON. SharedPreferences keys follow the contract:
`theme`, `default_platform`, `default_language`, `default_tone`, `default_tag_count`,
`device_id`, `generation_count`, `premium_cached`.

## Tests

`test/generator_validation_test.dart`, `test/models_test.dart` and `test/mixer_test.dart`
cover form validation, contract parsing and tag-mixing logic. They are source files only and
were not executed.

## Assumptions

- Simple `Navigator` named routes were chosen instead of `go_router`.
- Cached premium state lives in SharedPreferences (`premium_cached`) rather than
  `flutter_secure_storage`; Firebase ID tokens are only held in memory.
- Connectivity is checked with the platform DNS resolver, avoiding an extra plugin.
- Announcement on the generator uses the highest-priority first item from
  `GET /v1/announcements` (or `config.announcement` when that endpoint is unavailable).
- Placeholder privacy/terms/contact/App Store URLs in `core/constants.dart` must be replaced
  with your real links before release.
