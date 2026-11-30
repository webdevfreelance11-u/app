# Admin Guide

This guide covers day-to-day use of the web admin panel and the corresponding admin API.

## Access and authentication

- Admin UI: static files in `admin/`.
- Login endpoint: `POST /v1/admin/login`.
- Credentials come from **server environment variables** (not database users).
- Successful login returns `{ token, expiresIn }`; the admin panel stores the JWT in `localStorage`.
- All admin endpoints require `Authorization: Bearer <admin JWT>`.

## Starting the admin panel

```bash
cd admin
python -m http.server 5174
```

Open `http://localhost:5174/login.html`. Set API Base URL if backend is not at `http://localhost:4000/v1`.

## Dashboard

- Uses `GET /v1/admin/overview`.
- Review totals, recent usage, and recent users.
- If data looks stale, use Refresh and confirm backend health.

## Platform rules

Section: **Platforms** (`/v1/admin/platforms`).

Use this to manage platform-specific limits and generation guidance. Fields should align with `shared/platform-rules.json` and contract platform objects:

- `id`, `name`, `icon`, `tagStyle`
- `limits`: `title`, `description`, `tagsCount`, `tagsChars`, `hashtagsMin`, `hashtagsMax`
- `promptGuidance`, `bestPractices`, `bannedExamples`

### Best practices
- Keep `id` stable and lowercase.
- Set realistic limits; server enforces them before returning generation results.
- `tagStyle` affects `meta.tagString`: `comma`, `hash`, or `inline`.
- After changing rules, run a generation test for that platform.

## Prompt templates

Section: **Prompts** (`/v1/admin/prompts`).

Each prompt template includes:

- `platformId`
- `systemPrompt`
- `userTemplate`
- `model`
- `temperature`
- `maxTokens`
- `active`

### Best practices
- Keep one clearly active template per platform unless backend supports multiple.
- Include platform constraints in system prompt/user template.
- Use low-to-moderate temperature for consistent SEO output.
- After edits, use **LLM Test** before relying on production behavior.

## Ads configuration

Section: **Ads** (`GET/PUT /v1/admin/ads`).

Config shape matches `/v1/config.ads`:

- `enabled`
- `provider` (`admob`)
- `bannerAndroid`, `bannerIos`
- `interstitialAndroid`, `interstitialIos`
- `interstitialEveryNGenerations`

### Best practices
- Use AdMob test IDs in development.
- Set interstitial frequency carefully; too low is intrusive, too high reduces ad coverage.
- Confirm mobile apps pick up config after restart/refresh.

## Announcements

Section: **Announcements** (`/v1/admin/announcements`).

Fields: `title`, `body`, `url`, `priority`, `active`, `createdAt`.

### Best practices
- Use clear, short titles.
- Set `active=false` for expired announcements.
- Use priority to control prominence where supported.
- Verify `/v1/announcements` and `/v1/config.announcement` behavior after changes.

## Users

Section: **Users** (`GET /v1/admin/users?search=`).

- Search by email/name as supported by backend.
- Review entitlement and usage count.
- This view is read-only in the static admin panel.

## Usage

Section: **Usage** (`GET /v1/admin/usage?days=30`).

- Inspect daily generation counts for 7/30/90 day windows.
- Use for rate-limit tuning, capacity planning, and anomaly detection.

## LLM test

Section: **LLM Test** (`POST /v1/admin/llm/test`).

Request: `{ platformId, topic }`.
Response: `{ ok, preview, error }`.

Use it to:
- Validate Anthropic key/model configuration.
- Confirm prompt template output shape.
- Debug platform-specific generation issues.

If Claude is unavailable, generation endpoint should still return fallback content; LLM test may report the upstream error depending on backend implementation.

## Rate limits and banned tags workflow

### Rate limits
Contract defaults:
- Guest: 8/day
- Free signed-in: 25/day
- Premium: 500/day

Identity: Firebase UID when signed in, else SHA-256 of `X-Device-Id`. Window: rolling 24h via `usage_events`.

These three values are stored in the `AdsConfig` row and can be edited in the admin panel under
**Ads** (`guestDaily`, `freeDaily`, `premiumDaily`). Changes are served by `GET /v1/config` within
15 seconds. The same screen edits `minAppVersion` and additional banned tags.

### Banned hashtags
- Global list: `shared/banned-hashtags.json` (edit the file, then restart the backend).
- Admin panel **Ads → Additional banned tags** adds to that list at runtime via `customBannedTags`.
- Platform rules may include `bannedExamples` for prompt guidance; the union of all three lists is
  removed from tags/hashtags and injected into the LLM prompt as examples to avoid.