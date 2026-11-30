# Social Media SEO — Shared API & Data Contract (v1)

This file is the single source of truth shared by the Android app, the Flutter iOS app, the Node
backend, and the web admin panel. All four projects must match these names exactly.
Nothing in this repository is pre-built; see `README.md` for setup.

## Conventions

- Base URL: `https://<your-server>/v1`
- Optional auth header on every call: `Authorization: Bearer <Firebase ID token>`
- Guest calls must include a stable `X-Device-Id` header (UUID stored on device).
- All request/response bodies are JSON, UTF-8.
- Timestamps are ISO-8601 UTC strings.
- IDs are UUID v4 strings.

### Error envelope (all non-2xx responses)

```json
{
  "error": {
    "code": "VALIDATION_ERROR | RATE_LIMITED | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | PAYMENT_REQUIRED | NETWORK_ERROR | SERVER_ERROR",
    "message": "A short, human-readable message safe to show in the app",
    "details": {}
  }
}
```

Suggested statuses: validation 400, auth 401, admin 403, missing 404, rate limit 429, server 500.

## Public endpoints

### `GET /v1/healthz`
→ `{ "status": "ok", "time": "..." }`

### `GET /v1/config`
Everything the app needs on startup. Safe for guests; no secrets.

```json
{
  "platforms": [
    {
      "id": "youtube",
      "name": "YouTube",
      "icon": "youtube",
      "tagStyle": "comma",
      "limits": {
        "title": 100,
        "description": 5000,
        "tagsCount": 15,
        "tagsChars": 500,
        "hashtagsMin": 0,
        "hashtagsMax": 5
      }
    }
  ],
  "contentTypes": ["video", "reel", "short", "image post", "text post", "article", "story"],
  "niches": ["Education", "Tech", "Travel", "Food", "Fitness", "Business", "Entertainment", "Fashion", "Gaming", "Health", "Other"],
  "languages": ["English", "Spanish", "French", "German", "Portuguese", "Hindi", "Arabic", "Urdu", "Japanese", "Korean", "Other"],
  "tones": ["professional", "casual", "funny", "inspiring", "persuasive"],
  "lengths": ["short", "medium", "long"],
  "limits": { "guestDaily": 8, "freeDaily": 25, "premiumDaily": 500 },
  "ads": {
    "enabled": true,
    "provider": "admob",
    "bannerAndroid": "ca-app-pub-3940256099942544/6300978111",
    "bannerIos": "ca-app-pub-3940256099942544/2934735716",
    "interstitialAndroid": "ca-app-pub-3940256099942544/1033173712",
    "interstitialIos": "ca-app-pub-3940256099942544/4411468910",
    "interstitialEveryNGenerations": 3
  },
  "announcement": null,
  "minAppVersion": { "android": 1, "ios": 1 }
}
```

`announcement`, when present: `{ "id", "title", "body", "url", "priority" }`.

### `GET /v1/platforms`
Array of full platform rule objects (same shape as `config.platforms` plus
`promptGuidance`, `bestPractices`, `bannedExamples`). Read from the database so admins can edit rules.

### `GET /v1/announcements`
→ `{ "items": [ { "id", "title", "body", "url", "priority", "createdAt" } ] }`

### `POST /v1/generate`
Request:

```json
{
  "platform": "youtube",
  "contentType": "video",
  "topic": "Beginner Python course",
  "description": "A free 10 minute lesson",
  "audience": "students",
  "niche": "Education",
  "language": "English",
  "tone": "professional",
  "keyword": "learn python",
  "length": "medium",
  "variation": 0
}
```

`topic`, `platform`, `language`, `tone`, `length`, `contentType` are required; everything else optional.
`variation` is an integer 0-5 used by Regenerate to force a different result.

Response (`GenerationResult`):

```json
{
  "id": "uuid",
  "createdAt": "2026-01-01T12:00:00.000Z",
  "platform": "youtube",
  "input": { "...": "the request above" },
  "output": {
    "titles": ["Learn Python in 10 Minutes"],
    "tags": ["learn python", "python for beginners"],
    "hashtags": ["#Python"],
    "keywords": {
      "primary": ["learn python"],
      "secondary": ["python basics"],
      "longTail": ["learn python for beginners free"]
    },
    "description": "In this video...",
    "hook": "",
    "cta": "Subscribe for more lessons"
  },
  "meta": {
    "tagStyle": "comma",
    "tagString": "learn python, python for beginners",
    "charCount": { "title": 30, "description": 820, "tags": 122 },
    "limits": { "title": 100, "description": 5000, "tagsChars": 500 },
    "source": "llm | fallback",
    "truncated": []
  },
  "remainingToday": 7
}
```

Rules enforced by the server before returning:
- `tagString`: YouTube → `"a, b, c"`; X/Threads/Facebook → hashtags inline `"#a #b"`; Instagram/TikTok → hashtags block `"#a #b #c"`.
- X: 280 chars for description, 1-3 hashtags. Threads: 500 chars, 0-2 hashtags.
- LinkedIn: 3-5 professional hashtags, 3000 char description.
- Instagram/TikTok: 8-15 hashtags, 2200 char caption; TikTok output includes a hook.
- YouTube: tags within 500 chars and at most 15 tags; description within 5000 chars.
- Banned/spammy hashtags (see `shared/banned-hashtags.json`) are removed, never suggested.
- If Claude is unavailable, `source: "fallback"` and a deterministic local template engine returns valid content.

## Account endpoints (all optional auth)

### `POST /v1/auth/session`
Body: `{ "displayName": "...", "photoURL": "..." }` (optional profile hints).
Verifies the Firebase ID token, upserts the user, returns:

```json
{
  "user": { "id": "uuid", "email": "a@b.com", "displayName": "A", "photoURL": "", "provider": "password | google.com" },
  "entitlement": { "active": false, "plan": "none", "expiresAt": null, "source": "none", "productId": null },
  "remainingToday": 25,
  "dailyLimit": 25,
  "isAdmin": false
}
```

### `GET /v1/me` → same shape as `/auth/session` (or `user: null` for guests)
### `DELETE /v1/me` → 204 (deletes account + cloud data)
### `GET /v1/history?cursor=<uuid>&limit=20` → `{ "items": [GenerationResult], "nextCursor": null }` (auth required)
### `DELETE /v1/history/:id` → 204 (auth required, must own item)

### `POST /v1/billing/verify` and `POST /v1/billing/restore`
Body:

```json
{
  "platform": "android | ios",
  "productId": "remove_ads_lifetime",
  "purchaseToken": "...",
  "packageName": "com.socialmediaseo.app",
  "transactionId": "...",
  "receipt": "<base64 App Store receipt>"
}
```

Response: `{ "entitlement": { "active": true, "plan": "lifetime | monthly | yearly", "expiresAt": null, "source": "google_play | app_store", "productId": "..." } }`
Guest calls (no auth) return `401 PAYMENT_REQUIRED` with message "Sign in or create an account before purchasing so your purchase is not lost."

Product IDs (both stores): `remove_ads_lifetime`, `remove_ads_monthly`, `remove_ads_yearly`.

## Admin endpoints (require `Authorization: Bearer <admin JWT>`)

### `POST /v1/admin/login`
Body `{ "email": "admin@example.com", "password": "..." }` → `{ "token": "JWT", "expiresIn": 43200 }`.
Credentials come from server env, not from the database.

- `GET /v1/admin/overview` → counts, recent usage, recent users.
- `GET|POST|PUT|DELETE /v1/admin/platforms[/:id]` — platform rules.
- `GET|POST|PUT|DELETE /v1/admin/prompts[/:id]` — `{ id, platformId, systemPrompt, userTemplate, model, temperature, maxTokens, active }`.
- `GET|PUT /v1/admin/ads` — ads config object from `/v1/config.ads`.
- `GET|POST|PUT|DELETE /v1/admin/announcements[/:id]` — `{ id, title, body, url, priority, active, createdAt }`.
- `GET /v1/admin/users?search=` → user list with entitlement + usage count.
- `GET /v1/admin/usage?days=30` → daily generation counts.
- `POST /v1/admin/llm/test` → `{ platformId, topic }` → `{ ok, preview, error }`.

## Database (PostgreSQL + Prisma)

Tables: `users`, `entitlements`, `purchases`, `platform_templates`, `prompt_templates`,
`ads_configs`, `announcements`, `generations`, `usage_events`. See `prisma/schema.prisma` and
`docs/DATABASE.md`.

## Local storage contract (apps)

Both apps store the exact `GenerationResult` JSON locally:
- Android: Room `generation_entity` table (id TEXT PK, payload TEXT, created_at INTEGER, favorite INTEGER).
- iOS/Flutter: SQLite `generations` table (id TEXT PK, payload TEXT, created_at INTEGER, favorite INTEGER).
Settings keys: `theme`, `default_platform`, `default_language`, `default_tone`, `default_tag_count`, `device_id`, `generation_count`, `premium_cached`.

## Rate limiting

- Identity: Firebase UID when signed in, otherwise SHA-256 hash of `X-Device-Id`.
- Window: rolling 24 hours, counted in `usage_events`.
- Limits: guest 8/day, signed-in free 25/day, premium 500/day (overridable in admin config).
- Response on exceed: `429 RATE_LIMITED` with `remainingToday: 0` and a friendly message.
