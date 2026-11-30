# Social media SEO — Android app

Native Kotlin + Jetpack Compose (Material 3) client for the shared `docs/CONTRACT.md` API.
`minSdk 24`, `targetSdk 35`, package `com.socialmediaseo.app`.

## Setup (do this before the first Gradle sync)

1. **Firebase**
   - Create a Firebase project and register the Android app with package `com.socialmediaseo.app`.
   - Copy `app/google-services.json.example` to `app/google-services.json` and replace **all**
     placeholder values with the real file downloaded from Firebase console. The real file is
     git-ignored; never commit it.
   - Enable **Authentication → Sign-in method → Email/Password** and **Google**. The Google
     provider needs a Web client ID; the Firebase JSON must contain a `client_type: 3` entry for
     it. The Google Services Gradle plugin generates `R.string.default_web_client_id` from that
     file, which `ServiceLocator.kt` uses to build the Google sign-in request.

2. **API base URL**
   - Edit `buildConfigField("String", "API_BASE_URL", ...)` in `app/build.gradle.kts`.
     It must end with a slash and point at the v1 root, e.g.
     `"https://your-server.example/v1/"`. All endpoints are appended without a leading slash.
   - The app sends `X-Device-Id` (stable UUID in DataStore) on every call and
     `Authorization: Bearer <Firebase ID token>` when signed in. Error envelopes are parsed into
     `AppError` and shown with friendly messages.

3. **AdMob**
   - Replace `admob_app_id` in `app/src/main/res/values/strings.xml` with your real AdMob **App ID**
     (`ca-app-pub-…~…`). The sample ID in the file is Google's test app ID.
   - Banner and interstitial **unit IDs** are read from `GET /v1/config` (`ads.bannerAndroid`,
     `ads.interstitialAndroid`, `ads.enabled`, `ads.interstitialEveryNGenerations`). Set them in
     the backend admin panel. The bundled fallback matches the official test units.
   - Interstitials are only requested after a successful generation; banners are never shown to
     entitlement-active users.

4. **Google Play Billing**
   - In Play Console create one in-app product `remove_ads_lifetime` and two subscriptions
     `remove_ads_monthly`, `remove_ads_yearly` under package `com.socialmediaseo.app`.
   - Implement server-side `POST /v1/billing/verify` and `/v1/billing/restore` exactly as in the
     contract. Purchases require sign-in so the entitlement is not lost.

5. **Rules data**
   - Platform limits/styles come from `GET /v1/config`. `Constants.DEFAULT_CONFIG` is an offline
     seed mirroring `shared/platform-rules.json`; it is never used when config loads successfully.
   - `Constants.BANNED_HASHTAGS` mirrors `shared/banned-hashtags.json` for the local mixer and
     formatter. Keep it in sync when the shared JSON changes.

## Building

This source tree intentionally contains **no binary `gradle-wrapper.jar`**. Either use an
installed Gradle 8.11.1 + JDK 17, or generate the text wrapper files locally:

```powershell
gradle wrapper --gradle-version 8.11.1 --distribution-type bin
.\gradlew assembleDebug
```

Android SDK Platform 35 and build-tools 35.0.0 are required. Unit tests: `.\gradlew test`.
Instrumented smoke test: `.\gradlew connectedAndroidTest`. Nothing is built by this source drop.

## Architecture

- `ServiceLocator.kt` is a manual DI container. To move to Hilt/Koin, provide the same types
  (`ApiService`, repositories, Room DAO, DataStore) from modules and change the `viewModel(factory = …)`
  calls in `ui/navigation/AppNavHost.kt`. Unit tests can overwrite any `ServiceLocator` field with a
  fake before constructing a ViewModel.
- Generation JSON is stored verbatim in Room `generation_entity(payload TEXT, favorite INTEGER,
  created_at INTEGER)`. The favorite flag lives on the entity, not in the contract JSON.
- Settings keys are exactly `theme`, `default_platform`, `default_language`, `default_tone`,
  `default_tag_count`, `device_id`, `generation_count`, `premium_cached`.
- Sharing uses `Intent.ACTION_SEND` directly, so no FileProvider/file_paths.xml is needed.
- `network_security_config.xml` only permits cleartext for localhost/10.0.2.2 development hosts;
  production traffic stays HTTPS.
- Themes: light/dark/system via DataStore; Material 3 dynamic color is intentionally disabled for
  consistent branding.

## Assumptions

- `docs/CONTRACT.md` v1 is authoritative; admin endpoints are not used by this app.
- Room migration `1 → 2` adds the `favorite` column; new installs start at version 2.
- Lifetime purchase is an INAPP product; monthly/yearly are SUBS products with one base offer.
- Announcements are displayed from `config.announcement`; the separate announcements endpoint is
  available in `ApiService` for future use.
- No push notification delivery is implemented; the optional notification channel exists for
  future announcement pushes and `POST_NOTIFICATIONS` is declared for Android 13+.
