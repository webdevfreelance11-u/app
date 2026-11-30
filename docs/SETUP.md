# Setup Guide

This guide covers local development setup for the Social Media SEO repository. This repo ships **source code only**; no binaries/build artifacts are included.

## 1. Prerequisites

| Component | Recommended |
|---|---|
| Node.js | 20+ |
| npm | Comes with Node 20+ |
| PostgreSQL | 15+ |
| Android Studio | Latest stable |
| Flutter SDK | Stable channel |
| Xcode | Required for iOS builds (macOS) |
| Docker | Optional, for Postgres/admin/backend container workflows |

## 2. Clone / open repository

```bash
cd "E:\D\Remain and create\Apps\Social media tags"
```

Review the contract and shared rules first:
- `docs/CONTRACT.md`
- `shared/platform-rules.json`
- `shared/banned-hashtags.json`

## 3. Backend environment

### 3.1 Environment file

Copy the example env file into the server directory:

```bash
cd server
cp .env.example .env
```

These are the exact variable names read by `server/src/env.ts`. For Docker Compose, copy the root
`.env.example` to `.env` at the repository root instead (that is where `env_file: .env` is resolved;
the root example also includes the Postgres container variables).

```env
# Server
NODE_ENV=development
PORT=4000
LOG_LEVEL=info

# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/social_media_seo?schema=public

# Web admin auth (env-based, not DB). Admin tokens last 12 hours.
JWT_ADMIN_SECRET=replace-with-a-long-random-secret-at-least-32-characters
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me

# Firebase Admin (leave blank for guest-only development)
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=your-project.appspot.com

# Claude / LLM (leave the key blank to use the deterministic fallback generator)
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-5-20250929
LLM_TIMEOUT_MS=20000
LLM_MAX_RETRIES=2
LLM_RETRY_DELAY_MS=400

# Billing verification
PLAY_SERVICE_ACCOUNT_JSON=/path/to/google-play-service-account.json
ANDROID_PACKAGE_NAME=com.socialmediaseo.app
APPLE_ISSUER_ID=...
APPLE_KEY_ID=...
APPLE_PRIVATE_KEY=...
APPLE_BUNDLE_ID=com.socialmediaseo.app

# CORS and shared HTTP rate limits
ALLOWED_ORIGINS=http://localhost:5174,http://127.0.0.1:5174
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=120
RATE_LIMIT_ADMIN_MAX=15
RATE_LIMIT_BILLING_MAX=30
```

Daily generation limits (guest 8, free 25, premium 500) are stored in the `AdsConfig` row and can be
changed in the admin panel; they are not plain environment variables.

### 3.2 Install and run backend

```bash
cd server
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run dev
```

Check health:

```bash
curl http://localhost:4000/v1/healthz
```

Expected: `{"status":"ok","time":"..."}`.

## 4. PostgreSQL setup

### Local PostgreSQL

- Create database/user matching `DATABASE_URL`.
- Ensure PostgreSQL 15+ is running.
- Run Prisma migrate/seed from `server/`.

### Docker PostgreSQL (via repo compose)

From repo root:

```bash
docker compose up -d postgres
```

Then point `DATABASE_URL` to `localhost:5432` (from host) or `postgres:5432` (from containers).

## 5. Admin panel setup

The admin panel is static.

```bash
cd admin
python -m http.server 5174
```

Open `http://localhost:5174/login.html`.

- Set API Base URL to `http://localhost:4000/v1` (default).
- Login uses `POST /v1/admin/login`.
- Backend CORS must allow `http://localhost:5174`.

See `admin/README.md`.

## 6. Firebase project setup

1. Create a Firebase project.
2. Enable Authentication providers:
   - **Email/Password**
   - **Google**
3. Register Android app (package e.g. `com.socialmediaseo.app`) and download `google-services.json`.
4. Register iOS app (bundle ID) and download `GoogleService-Info.plist`.
5. Create a Firebase Admin service account for backend token verification.
6. Configure backend env vars with Firebase Admin credentials/project ID.
7. Ensure mobile apps use Firebase Auth and send ID token to backend as `Authorization: Bearer <Firebase ID token>`.

## 7. AdMob setup

1. Create AdMob account and apps for Android/iOS.
2. Create ad units (banner, interstitial).
3. Use **official AdMob test IDs** during development.
4. Configure backend/admin Ads config (`/v1/admin/ads`) with platform-specific ad unit IDs.
5. Mobile apps should also include AdMob app IDs in platform config files/manifests as required.

Test IDs (from contract defaults):
- Banner Android: `ca-app-pub-3940256099942544/6300978111`
- Banner iOS: `ca-app-pub-3940256099942544/2934735716`
- Interstitial Android: `ca-app-pub-3940256099942544/1033173712`
- Interstitial iOS: `ca-app-pub-3940256099942544/4411468910`

## 8. Google Play Billing setup

1. Create app in Google Play Console.
2. Create in-app/subscription products matching contract IDs:
   - `remove_ads_lifetime`
   - `remove_ads_monthly`
   - `remove_ads_yearly`
3. Configure Play Console license testers.
4. Configure backend Google Play verification credentials (service account with appropriate Play Developer API access).
5. Android app sends verification payload to `POST /v1/billing/verify` and restore to `/v1/billing/restore`.

## 9. App Store Connect / StoreKit setup

1. Create app in App Store Connect.
2. Create in-app purchase/subscription products with same IDs:
   - `remove_ads_lifetime`
   - `remove_ads_monthly`
   - `remove_ads_yearly`
3. Configure StoreKit testing/sandbox testers.
4. Configure backend App Store verification (shared secret / App Store Server API credentials as implemented).
5. iOS app sends receipt/transaction payload to backend verify/restore endpoints.

## 10. Anthropic API key

1. Create an Anthropic API key.
2. Set `ANTHROPIC_API_KEY` in backend `.env`.
3. Confirm `/v1/admin/llm/test` works from admin panel.
4. If key is missing or Claude unavailable, backend should return valid fallback content with `meta.source: "fallback"` per contract.

## 11. Production domains / CORS

Before production:
- Set backend `CORS_ORIGINS` to explicit admin and web origins (HTTPS).
- Serve admin over HTTPS.
- Configure mobile API base URLs to production HTTPS endpoint.
- Set secure admin credentials and JWT secret.
- Do not use AdMob test IDs in production.
- Review Firebase authorized domains and OAuth redirect settings.

## 12. Common local issues

- **CORS/network error in admin**: backend not allowing admin origin.
- **401 on admin endpoints**: missing/expired admin JWT; re-login.
- **Prisma errors**: `DATABASE_URL` incorrect or Postgres not running.
- **Billing verify fails**: sandbox/test config mismatch or missing server credentials.
- **LLM test fails**: missing/invalid `ANTHROPIC_API_KEY`; fallback should still work for generation endpoint if implemented.