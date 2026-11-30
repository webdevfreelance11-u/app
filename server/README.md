# Social media SEO — API server

TypeScript + Express + PostgreSQL (Prisma) backend for the Android app, the Flutter iOS app and
the web admin panel. All endpoint names and JSON shapes follow `docs/CONTRACT.md` in the repository root.

## Setup

```bash
cd server
npm install
cp .env.example .env          # then edit the values
npm run prisma:generate
npm run prisma:migrate        # creates the local database schema
npm run prisma:seed           # imports shared/platform-rules.json and banned-hashtags.json
npm run dev                   # http://localhost:4000/v1/healthz
```

Production:

```bash
npm run build
npm start                     # serves dist/src/server.js
```

Useful checks: `npm run typecheck`, `npm run lint`.

## Environment

See `.env.example` for every variable. The important groups are:

| Group | Variables | Notes |
| --- | --- | --- |
| Core | `PORT`, `DATABASE_URL`, `NODE_ENV`, `LOG_LEVEL`, `ALLOWED_ORIGINS` | `ALLOWED_ORIGINS=*` for development; use an explicit comma-separated list in production. |
| Claude | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `LLM_TIMEOUT_MS`, `LLM_MAX_RETRIES`, `LLM_RETRY_DELAY_MS` | With no API key the server still works and returns `meta.source: "fallback"`. The key is only read on the server. |
| Firebase | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET` | Escape private-key newlines as `\n` in `.env`. Without these, guest mode works but sign-in returns `401 UNAUTHORIZED`. |
| Admin | `JWT_ADMIN_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin credentials come from env, never the database. Use a long random JWT secret. |
| Google Play | `PLAY_SERVICE_ACCOUNT_JSON`, `ANDROID_PACKAGE_NAME` | Full service-account JSON string, or an absolute path to the JSON file. |
| App Store | `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_BUNDLE_ID` | ES256 App Store Connect API key. The key may be PEM or base64-encoded PEM. |
| Rate limits | `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX`, `RATE_LIMIT_ADMIN_MAX`, `RATE_LIMIT_BILLING_MAX` | Per-IP shared limiter for auth/history/admin/billing routes. |

## Admin login

```bash
curl -X POST http://localhost:4000/v1/admin/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"change-me"}'
```

The response contains `{ "token": "...", "expiresIn": 43200 }`. Send that JWT as
`Authorization: Bearer <token>` on all `/v1/admin/*` routes (except login). Admin routes for
platforms, prompts, announcements and ads read/write the database, and configuration changes take
effect within 15 seconds (the in-process config cache TTL).

## Claude configuration

- Prompt templates live in `prompt_templates`, one per platform plus a `global` row.
- Templates are seeded from platform guidance. Edit them in the admin panel (`/v1/admin/prompts`)
  or directly in the database. `{{topic}}`, `{{keyword}}`, `{{platform}}`, `{{language}}`, `{{tone}}`,
  `{{length}}`, `{{contentType}}`, `{{audience}}`, `{{niche}}`, `{{variation}}` are substituted in
  `userTemplate`.
- The system prompt always includes the platform's hard limits, best practices and the current
  banned-tag examples, followed by a strict JSON-only output contract.
- Claude output is parsed, validated with zod, and retried (with a timeout), then passed through
  the formatter which enforces every platform limit. Any failure falls back to the deterministic
  generator and `meta.source` becomes `"fallback"`.
- `POST /v1/admin/llm/test` checks a platform prompt without saving a generation.

## Banned hashtags

`shared/banned-hashtags.json` is the canonical global blocklist. `src/config/banned-tags.ts` reads it
at process startup; restart the server (or call `POST /v1/admin/banned-tags/reload`) after editing it.
The seed also writes a snapshot into `ads_configs.customBannedTags` so admins can see it; the runtime
formatter removes the union of the file list, the platform's `bannedExamples` and the admin-added
`customBannedTags`. Matching ignores case and a leading `#`.

## Payments

- `POST /v1/billing/verify` and `/v1/billing/restore` require a Firebase session. Guests receive
  `401 PAYMENT_REQUIRED` with the sign-in-first message.
- Google Play purchases are verified with `googleapis.androidpublisher`: in-app lifetime products
  via `purchases.products.get`, subscriptions via `purchases.subscriptionsv2.get`.
- App Store purchases are verified via the App Store Server API v2 using an ES256 signed provider
  token, with sandbox retry and a legacy `verifyReceipt` fallback for base64 receipts.
- If store credentials are missing or verification fails, the server returns `PAYMENT_REQUIRED`
  and never grants an entitlement.

## Rate limiting

Generation limits come from `ads_configs.dailyLimits` (defaults: guest 8, free 25, premium 500).
The identity is the Firebase UID, otherwise the SHA-256 hash of `X-Device-Id`. Usage is counted in
`usage_events` over a rolling 24 hours. When the quota is exhausted the API returns
`429 RATE_LIMITED`; `error.details.remainingToday` is `0`. Separate per-IP limits apply to
auth, history, admin and billing routes.

## Assumptions

- `DELETE /v1/me` removes the server-side user, generations, usage events, purchases and
  entitlement (cascade deletes), then makes a best-effort Firebase account deletion. The client is
  responsible for signing out locally.
- Guest history stays on the device; `/v1/history` is available only to signed-in users.
- `remainingToday` in a `GenerationResult` is computed at response time and is not stored in the
  database; historical records show the caller's current remaining quota.
- The API serves JSON only; static files and the admin UI are separate projects.
