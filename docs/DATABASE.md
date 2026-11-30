# Database Guide

The backend uses **PostgreSQL 15+** with **Prisma**. The contract's database section names the logical tables/models; this document explains expected table responsibilities, key fields, indexes, retention, and backup considerations.

> Source of truth for API shapes: `docs/CONTRACT.md`. For exact Prisma schema, see `server/prisma/schema.prisma` in the backend source.

## Tables / models

### `users`
Stores authenticated user identity (Firebase-backed).

| Field (typical) | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key, returned as user ID. |
| `firebaseUid` | string | Unique Firebase UID. |
| `email` | string? | From Firebase token/profile. |
| `displayName` | string? | Optional profile hint. |
| `photoURL` | string? | Optional profile hint. |
| `provider` | string? | `password`, `google.com`, etc. |
| `isAdmin` | boolean | Optional if DB-backed admin flags are used; contract admin login is env-based. |
| `createdAt` / `updatedAt` | timestamp | Audit. |

**Indexes:** unique on `firebaseUid`, index on `email`, `createdAt`.

### `entitlements`
Current premium/ad-removal entitlement state per user.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK. |
| `userId` | UUID | FK to `users`, unique/one active record per user depending design. |
| `active` | boolean | Current entitlement status. |
| `plan` | enum/string | `none`, `lifetime`, `monthly`, `yearly`. |
| `expiresAt` | timestamp? | Null for lifetime. |
| `source` | enum/string | `none`, `google_play`, `app_store`. |
| `productId` | string? | `remove_ads_lifetime/monthly/yearly`. |
| `updatedAt` | timestamp | Last verification/restore. |

**Indexes:** unique/index on `userId`, index on `active`, `expiresAt`.

### `purchases`
Purchase verification records/audit trail.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK. |
| `userId` | UUID | FK to `users`. |
| `platform` | string | `android` or `ios`. |
| `productId` | string | Contract product ID. |
| `purchaseToken` | string? | Google Play token. |
| `transactionId` | string? | App Store transaction ID. |
| `receipt` | text? | Base64 receipt / raw payload as needed; store carefully. |
| `status` | string | verified, restored, invalid, expired, etc. |
| `rawResponse` | json? | Sanitized verification response for debugging. |
| `createdAt` | timestamp | Audit. |

**Indexes:** index on `userId`, `productId`, unique/index on `purchaseToken` or `transactionId` where applicable.

### `platform_templates`
Editable platform rules served by `/v1/platforms` and admin CRUD.

| Field | Type | Notes |
|---|---|---|
| `id` | string/UUID | Contract uses platform id like `youtube`; keep stable. |
| `name` | string | Display name. |
| `icon` | string | Icon key. |
| `tagStyle` | string | `comma`, `hash`, `inline`. |
| `defaultTagCount` | int | UI default. |
| `limits` | json | `{title, description, tagsCount, tagsChars, hashtagsMin, hashtagsMax}`. |
| `promptGuidance` | text | LLM guidance. |
| `bestPractices` | json/string[] | Best practices. |
| `bannedExamples` | json/string[] | Examples, not global blocklist. |
| `createdAt`/`updatedAt` | timestamp | Audit. |

**Indexes:** primary key on `id`, optional index on `updatedAt`.

### `prompt_templates`
Per-platform prompt templates used by generation.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK. |
| `platformId` | string | FK/reference to platform. |
| `systemPrompt` | text | System instruction. |
| `userTemplate` | text | Template with placeholders. |
| `model` | string | Claude model name. |
| `temperature` | float | Generation temperature. |
| `maxTokens` | int | Max output tokens. |
| `active` | boolean | Active template flag. |
| `createdAt`/`updatedAt` | timestamp | Audit. |

**Indexes:** index on `platformId`, `active`; consider unique partial index for one active template per platform.

### `ads_configs`
Ads configuration exposed in `/v1/config.ads` and editable via `/v1/admin/ads`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID/int | Singleton row or versioned config. |
| `enabled` | boolean | Ads enabled. |
| `provider` | string | `admob`. |
| `bannerAndroid` / `bannerIos` | string | Ad unit IDs. |
| `interstitialAndroid` / `interstitialIos` | string | Ad unit IDs. |
| `interstitialEveryNGenerations` | int | Frequency. |
| `updatedAt` | timestamp | Audit. |

**Indexes:** singleton by convention; if versioned, index `updatedAt`.

### `announcements`
Admin-managed announcements.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK. |
| `title` | string | Short title. |
| `body` | text | Message body. |
| `url` | string? | Optional link. |
| `priority` | int | Higher can mean more prominent. |
| `active` | boolean | Active flag. |
| `createdAt`/`updatedAt` | timestamp | Audit. |

**Indexes:** index on `active`, `priority`, `createdAt`.

### `generations`
Stored generation results for history/authenticated users (and optionally analytics-safe records).

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK; same as `GenerationResult.id`. |
| `userId` | UUID? | Null/absent for guest if stored; history endpoint is auth-required. |
| `deviceHash` | string? | Hashed `X-Device-Id` for guest/rate tracking association if used. |
| `platform` | string | Platform id. |
| `input` | json | Request input. |
| `output` | json | Generated output. |
| `meta` | json | `tagStyle`, `tagString`, `charCount`, `limits`, `source`, `truncated`. |
| `createdAt` | timestamp | Creation time. |

**Indexes:** index on `userId, createdAt desc`, `platform`, `createdAt`.

### `usage_events`
Rate-limit and usage accounting. Contract states rolling 24h window counted in `usage_events`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | PK. |
| `userId` | UUID? | Set for signed-in users. |
| `deviceHash` | string? | SHA-256 hash of `X-Device-Id` for guests. |
| `kind` | string | e.g. `generate`. |
| `createdAt` | timestamp | Event time. |
| `metadata` | json? | Optional platform/source. |

**Indexes:** critical index on `(userId, createdAt)`, `(deviceHash, createdAt)`, and `createdAt` for cleanup.

## Relationships (logical)

```text
users 1---1 entitlements
users 1---* purchases
users 1---* generations
users 1---* usage_events
platform_templates 1---* prompt_templates (by platformId)
announcements (standalone)
ads_configs (singleton/config)
```

## Retention

- **usage_events**: keep at least 24h for rate limiting; optionally retain 30-90 days for admin analytics, then aggregate/delete raw events.
- **generations**: retain according to product/privacy policy; allow deletion by user (`DELETE /v1/history/:id`, `DELETE /v1/me`).
- **purchases**: retain as required for accounting/audit/fraud prevention; minimize receipt payload.
- **announcements/prompts/platform rules**: retain until deleted by admin.

## Backup notes

- Use `pg_dump`/managed PostgreSQL backups daily; test restores regularly.
- Back up before migrations.
- Encrypt backups at rest and in transit.
- Keep secrets out of DB dumps where possible; receipts/tokens should be handled carefully.
- For point-in-time recovery, enable WAL archiving in production.
- Document restore procedure in ops runbook: restore DB, run migrations if needed, verify `/v1/healthz` and admin login.