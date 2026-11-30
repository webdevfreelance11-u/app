# API Reference

This document expands `docs/CONTRACT.md` with practical curl examples. **CONTRACT.md remains the source of truth** for names and behavior.

## Base conventions

- Base URL: `http://localhost:4000/v1`
- Authenticated user requests: `Authorization: Bearer <Firebase ID token>`
- Guest requests: `X-Device-Id: <stable UUID>`
- Admin requests: `Authorization: Bearer <admin JWT>`
- JSON request/response, UTF-8, ISO-8601 UTC timestamps.

## Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR | RATE_LIMITED | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | PAYMENT_REQUIRED | NETWORK_ERROR | SERVER_ERROR",
    "message": "Human readable message",
    "details": {}
  }
}
```

## Public endpoints

### GET /v1/healthz

```bash
curl -s http://localhost:4000/v1/healthz
```

### GET /v1/config

```bash
curl -s http://localhost:4000/v1/config
```

### GET /v1/platforms

```bash
curl -s http://localhost:4000/v1/platforms
```

### GET /v1/announcements

```bash
curl -s http://localhost:4000/v1/announcements
```

### POST /v1/generate (guest)

```bash
curl -s -X POST http://localhost:4000/v1/generate \
  -H "Content-Type: application/json" \
  -H "X-Device-Id: 11111111-1111-4111-8111-111111111111" \
  -d '{
    "platform":"youtube",
    "contentType":"video",
    "topic":"Beginner Python course",
    "description":"A free 10 minute lesson",
    "audience":"students",
    "niche":"Education",
    "language":"English",
    "tone":"professional",
    "keyword":"learn python",
    "length":"medium",
    "variation":0
  }'
```

### POST /v1/generate (signed-in)

```bash
curl -s -X POST http://localhost:4000/v1/generate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -d '{
    "platform":"instagram",
    "contentType":"reel",
    "topic":"Morning coffee routine",
    "language":"English",
    "tone":"casual",
    "length":"short",
    "variation":1
  }'
```

## Account endpoints

### POST /v1/auth/session

```bash
curl -s -X POST http://localhost:4000/v1/auth/session \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -d '{
    "displayName":"Alex Creator",
    "photoURL":"https://example.com/avatar.png"
  }'
```

### GET /v1/me

```bash
curl -s http://localhost:4000/v1/me \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

Guest/anonymous shape may return `user: null` depending on implementation.

### DELETE /v1/me

```bash
curl -i -X DELETE http://localhost:4000/v1/me \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

Expected: `204 No Content`.

### GET /v1/history

```bash
curl -s "http://localhost:4000/v1/history?limit=20" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

With cursor:

```bash
curl -s "http://localhost:4000/v1/history?cursor=<UUID>&limit=20" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

### DELETE /v1/history/:id

```bash
curl -i -X DELETE http://localhost:4000/v1/history/<GENERATION_UUID> \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

Expected: `204 No Content`.

## Billing endpoints

### POST /v1/billing/verify

```bash
curl -s -X POST http://localhost:4000/v1/billing/verify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -d '{
    "platform":"android",
    "productId":"remove_ads_lifetime",
    "purchaseToken":"<GOOGLE_PLAY_PURCHASE_TOKEN>",
    "packageName":"com.socialmediaseo.app"
  }'
```

iOS/App Store example:

```bash
curl -s -X POST http://localhost:4000/v1/billing/verify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -d '{
    "platform":"ios",
    "productId":"remove_ads_monthly",
    "transactionId":"<APP_STORE_TRANSACTION_ID>",
    "receipt":"<BASE64_APP_STORE_RECEIPT>"
  }'
```

### POST /v1/billing/restore

```bash
curl -s -X POST http://localhost:4000/v1/billing/restore \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -d '{
    "platform":"android",
    "productId":"remove_ads_yearly",
    "purchaseToken":"<GOOGLE_PLAY_PURCHASE_TOKEN>",
    "packageName":"com.socialmediaseo.app"
  }'
```

Guest billing calls should return `401`/`PAYMENT_REQUIRED` with message asking user to sign in before purchasing.

## Admin endpoints

Admin endpoints require `Authorization: Bearer <admin JWT>` from `/v1/admin/login`.

### POST /v1/admin/login

```bash
curl -s -X POST http://localhost:4000/v1/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"change-me"}'
```

Response: `{ "token":"...", "expiresIn":43200 }`

For convenience in shell examples:

```bash
ADMIN_TOKEN=$(curl -s -X POST http://localhost:4000/v1/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"change-me"}' | jq -r .token)
```

### GET /v1/admin/overview

```bash
curl -s http://localhost:4000/v1/admin/overview \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Platforms CRUD

List:

```bash
curl -s http://localhost:4000/v1/admin/platforms \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Create:

```bash
curl -s -X POST http://localhost:4000/v1/admin/platforms \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "platformId":"pinterest",
    "name":"Pinterest",
    "icon":"pinterest",
    "tagStyle":"hash",
    "defaultTagCount":5,
    "limits":{"title":100,"description":500,"tagsCount":10,"tagsChars":200,"hashtagsMin":2,"hashtagsMax":5},
    "promptGuidance":"Write clear, searchable pin descriptions.",
    "bestPractices":["Use keywords naturally","Add a CTA"],
    "bannedExamples":["#followme"]
  }'
```

Update:

```bash
curl -s -X PUT http://localhost:4000/v1/admin/platforms/pinterest \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Pinterest","icon":"pinterest","tagStyle":"hash","defaultTagCount":6,"limits":{"title":100,"description":500,"tagsCount":10,"tagsChars":220,"hashtagsMin":2,"hashtagsMax":6},"promptGuidance":"...","bestPractices":["..."],"bannedExamples":[]}'
```

Delete:

```bash
curl -i -X DELETE http://localhost:4000/v1/admin/platforms/pinterest \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Prompts CRUD

List:

```bash
curl -s http://localhost:4000/v1/admin/prompts \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Create:

```bash
curl -s -X POST http://localhost:4000/v1/admin/prompts \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "platformId":"youtube",
    "systemPrompt":"You are an SEO assistant for YouTube...",
    "userTemplate":"Topic: {{topic}}\nTone: {{tone}}",
    "model":"claude-3-5-sonnet-latest",
    "temperature":0.7,
    "maxTokens":1200,
    "active":true
  }'
```

Update:

```bash
curl -s -X PUT http://localhost:4000/v1/admin/prompts/<PROMPT_ID> \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "platformId":"youtube",
    "systemPrompt":"Updated system prompt",
    "userTemplate":"Updated template",
    "model":"claude-3-5-sonnet-latest",
    "temperature":0.5,
    "maxTokens":1000,
    "active":true
  }'
```

Delete:

```bash
curl -i -X DELETE http://localhost:4000/v1/admin/prompts/<PROMPT_ID> \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Ads config

Get:

```bash
curl -s http://localhost:4000/v1/admin/ads \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Update:

```bash
curl -s -X PUT http://localhost:4000/v1/admin/ads \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "enabled":true,
    "provider":"admob",
    "bannerAndroid":"ca-app-pub-3940256099942544/6300978111",
    "bannerIos":"ca-app-pub-3940256099942544/2934735716",
    "interstitialAndroid":"ca-app-pub-3940256099942544/1033173712",
    "interstitialIos":"ca-app-pub-3940256099942544/4411468910",
    "interstitialEveryNGenerations":3
  }'
```

### Announcements CRUD

List:

```bash
curl -s http://localhost:4000/v1/admin/announcements \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Create:

```bash
curl -s -X POST http://localhost:4000/v1/admin/announcements \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"Scheduled maintenance",
    "body":"We will deploy updates tonight.",
    "url":"https://example.com/status",
    "priority":5,
    "active":true
  }'
```

Update:

```bash
curl -s -X PUT http://localhost:4000/v1/admin/announcements/<ANNOUNCEMENT_ID> \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title":"Maintenance complete",
    "body":"All systems are operational.",
    "url":"https://example.com/status",
    "priority":1,
    "active":false
  }'
```

Delete:

```bash
curl -i -X DELETE http://localhost:4000/v1/admin/announcements/<ANNOUNCEMENT_ID> \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Users and usage

List users:

```bash
curl -s "http://localhost:4000/v1/admin/users?search=alex" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

Usage:

```bash
curl -s "http://localhost:4000/v1/admin/usage?days=30" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### LLM test

```bash
curl -s -X POST http://localhost:4000/v1/admin/llm/test \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"platformId":"youtube","topic":"Beginner Python course"}'
```

Expected shape: `{ "ok": true, "preview": ..., "error": ... }` (error/null depending on outcome).