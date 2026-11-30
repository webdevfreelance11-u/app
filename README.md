# Social Media SEO

Source-code repository for **Social Media SEO**: a mobile-first content generator with a Node/Express/PostgreSQL backend, a static web admin panel, and native mobile clients (Kotlin Android + Flutter iOS).

> **Important:** This repository ships **source code only**. Nothing is pre-built. No compiled backend, no packaged admin artifact, no APK/AAB/IPA, and no generated Prisma client is included. Follow the setup steps below to install dependencies, configure environment, and run locally.

## What it does

Social Media SEO generates platform-aware SEO content from a topic and content settings:

- **Titles** (platform-appropriate)
- **Tags / hashtags** formatted by platform rules
- **Primary, secondary, and long-tail keywords**
- **Description/caption** with hooks/CTA where appropriate
- **Platform limits and validation** enforced server-side
- **Banned/spam hashtag filtering** from `shared/banned-hashtags.json`
- **LLM generation with deterministic fallback** when Claude is unavailable (`meta.source: llm | fallback`)

## Architecture

```text
+----------------------+        +---------------------------+        +----------------------+
|  Android App         |        |  Flutter iOS App          |        |  Web Admin Panel     |
|  Kotlin / native UI  |        |  Flutter / Dart           |        |  Plain HTML/CSS/JS   |
|  - guest/device auth |        |  - guest/device auth      |        |  - admin JWT login   |
|  - generate/history  |        |  - generate/history       |        |  - CRUD/config       |
|  - local Room cache  |        |  - local SQLite cache     |        |  - usage/LLM test    |
+----------+-----------+        +-------------+-------------+        +----------+-----------+
           |                                  |                                 |
           |          HTTPS JSON + Firebase ID token / X-Device-Id                |
           +----------------------------------+----------------------------------+
                                              |
                                              v
                                +-----------------------------+
                                | Node/Express Backend (/v1)  |
                                | - config/platforms/generate |
                                | - auth/session/me/history   |
                                | - billing verify/restore    |
                                | - admin endpoints           |
                                | - rate limiting/validation  |
                                +---------------+-------------+
                                                |
                        +-----------------------+-----------------------+
                        |                                               |
                        v                                               v
             +-----------------------+                      +-------------------------+
             | PostgreSQL + Prisma   |                      | Anthropic Claude API    |
             | users, entitlements,  |                      | (optional; fallback     |
             | purchases, templates, |                      | template engine used    |
             | generations, usage... |                      | when unavailable)       |
             +-----------------------+                      +-------------------------+

Shared contracts/data:
- docs/CONTRACT.md            (API/data contract, source of truth)
- shared/platform-rules.json  (seed/default platform rules)
- shared/banned-hashtags.json (global blocked hashtags)
```

## Repository structure

```text
.
├── admin/                    # Static web admin panel (no build)
│   ├── css/
│   ├── js/
│   ├── index.html
│   ├── login.html
│   └── README.md
├── android/                  # Kotlin Android app source (Jetpack Compose)
├── docs/                     # Project documentation
│   ├── CONTRACT.md           # Shared contract - DO NOT modify casually
│   ├── SETUP.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── ADMIN.md
│   ├── PLATFORM_RULES.md
│   ├── DEPLOYMENT.md
│   ├── PRIVACY.md
│   ├── TERMS.md
│   ├── CONTACT.md
│   └── TESTING.md
├── ios_app/                  # Flutter iOS app source
├── server/                   # Node/Express + Prisma backend source
├── shared/                   # Shared rule JSON used by backend/apps
│   ├── banned-hashtags.json
│   ├── platform-rules.json
│   └── README.md
├── .github/workflows/        # GitHub Actions: builds Android + iOS artifacts
├── docker-compose.yml        # Postgres + backend + optional static admin
├── .gitignore
└── README.md
```

All four codebases are included as source. Generated/secret files (Prisma client, Gradle wrapper JAR, Xcode project, `google-services.json`, `.env`) are intentionally not committed.

## Feature summary

### Guest users
- Can generate content without signing in.
- Must send stable `X-Device-Id` header (UUID stored on device).
- Subject to guest daily limit (`limits.guestDaily`, default 8/day).
- Can use local device history/favorites in mobile apps (local storage contract).

### Registered users
- Sign in through Firebase ID token flow (`POST /v1/auth/session`).
- Cloud profile/entitlement lookup via `/v1/me`.
- Cloud history endpoints (`GET/DELETE /v1/history`).
- Higher free daily limit (`limits.freeDaily`, default 25/day).
- Can restore/verify purchases; purchases should be linked to account.

### Premium users
- Active entitlement from Google Play / App Store verification.
- Ads disabled/adjusted by app behavior and config.
- Higher daily limit (`limits.premiumDaily`, default 500/day).

### Admin users
- Separate admin JWT login (`POST /v1/admin/login`, env-configured credentials).
- Manage platform rules, prompt templates, ads config, announcements.
- View users and usage.
- Run LLM test endpoint.

## Prerequisites

- **Node.js 20+** and npm (backend/admin tooling)
- **PostgreSQL 15+** (local or Docker)
- **Android Studio** (latest stable) + Android SDK/JDK as required by Android project
- **Flutter SDK** (stable) + Xcode for iOS builds
- **Firebase project** (Auth; optional analytics/crash as needed)
- **AdMob account** (test IDs for development)
- **Google Play Console / App Store Connect** for billing products
- **Anthropic API key** for Claude generation (optional; fallback engine exists)

## Quick start (backend)

1. **Install dependencies and create the environment file**
   ```bash
   cd server
   npm install
   cp .env.example .env
   ```
   Fill in the values in `server/.env` (see [`docs/SETUP.md`](docs/SETUP.md)). For Docker Compose, copy the root `.env.example` to `.env` at the repository root instead, since `env_file: .env` is resolved there.

2. **Generate Prisma client and run migrations**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   npm run prisma:seed
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

4. **Verify**
   - `GET http://localhost:4000/v1/healthz` should return `{ "status": "ok", "time": "..." }`.

## Quick start (admin panel)

The admin panel is static and has **no build step**.

1. Start backend (see above).
2. Serve the `admin/` folder:
   ```bash
   cd admin
   python -m http.server 5174
   ```
3. Open `http://localhost:5174/login.html`.
4. Set API Base URL (default `http://localhost:4000/v1`) and sign in with backend admin env credentials.

See [`admin/README.md`](admin/README.md) and [`docs/ADMIN.md`](docs/ADMIN.md).

## Quick start (Android app)

1. Open `android/` in **Android Studio**.
2. Add Firebase config: place `google-services.json` in the Android app module as required by the project.
3. Configure API base URL (local emulator usually `http://10.0.2.2:4000/v1`; physical device uses LAN/HTTPS URL).
4. Configure AdMob app ID and use **AdMob test ad unit IDs** during development.
5. Configure Google Play Billing products:
   - `remove_ads_lifetime`
   - `remove_ads_monthly`
   - `remove_ads_yearly`
6. Run from Android Studio on emulator/device. No prebuilt APK is included.

## Quick start (iOS Flutter app)

1. Install Flutter dependencies:
   ```bash
   cd ios_app
   flutter pub get
   ```
2. Add Firebase iOS config: `GoogleService-Info.plist` in the iOS Runner target.
3. Configure AdMob IDs (test IDs in development).
4. Configure StoreKit/App Store Connect products with the same IDs:
   - `remove_ads_lifetime`
   - `remove_ads_monthly`
   - `remove_ads_yearly`
5. Set API base URL in app config.
6. Run with `flutter run` or from Xcode. No prebuilt IPA is included.

## Environment / configuration notes

- Backend admin auth uses env credentials (`POST /v1/admin/login`), not DB users.
- Mobile clients send Firebase ID token as `Authorization: Bearer <token>` when signed in.
- Guest requests include `X-Device-Id`.
- Rate limits: guest 8/day, free 25/day, premium 500/day (configurable by admin/server config).
- CORS must allow admin panel origin for browser access.

## Documentation

- [Contract (source of truth)](docs/CONTRACT.md)
- [Setup](docs/SETUP.md)
- [Database](docs/DATABASE.md)
- [API reference + curl examples](docs/API.md)
- [Admin guide](docs/ADMIN.md)
- [Platform rules](docs/PLATFORM_RULES.md)
- [Deployment](docs/DEPLOYMENT.md)
- [CI builds on GitHub Actions](docs/CI.md)
- [Testing matrix](docs/TESTING.md)
- [Privacy policy draft](docs/PRIVACY.md)
- [Terms draft](docs/TERMS.md)
- [Contact](docs/CONTACT.md)

## License

MIT (see `LICENSE` if present in this repository).