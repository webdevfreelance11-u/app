# Testing Matrix

This project ships source code only; this matrix focuses on **manual verification**. No build commands are required to read/use this checklist, but running tests requires setting up the relevant components.

## Test environment prep

- Backend running with test DB and seeded platform rules.
- Admin panel served locally.
- Android app running in emulator/device with test AdMob IDs.
- iOS Flutter app running in simulator/device with test AdMob/StoreKit config.
- Test Firebase users (email/password + Google).
- Test billing sandbox accounts (Google Play license tester, App Store sandbox).

## 1. Guest generation

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| G-01 | Guest generate YouTube | Send POST `/v1/generate` with `X-Device-Id`, required fields | 200 with `GenerationResult`, `meta.source` llm/fallback, `remainingToday` decremented |
| G-02 | Missing required fields | Omit `topic` or `platform` | 400 `VALIDATION_ERROR` envelope |
| G-03 | Invalid platform | Use unknown platform | 400/404 per backend validation; clear message |
| G-04 | Variation regenerate | Same input with `variation` 1..5 | Different valid result or changed output; request accepted |
| G-05 | Guest without device ID | Omit `X-Device-Id` | 400/401 validation/auth behavior as implemented; no crash |

## 2. Rate limits

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| RL-01 | Guest daily limit | Generate as guest until limit exceeded | 429 `RATE_LIMITED`, friendly message, `remainingToday: 0` |
| RL-02 | Signed-in free limit | Generate as free user past limit | 429 `RATE_LIMITED` |
| RL-03 | Premium limit | Premium user generates beyond free limit | Allowed up to premium limit |
| RL-04 | Rolling window | Check usage after 24h window | Counts reset according to rolling 24h policy |

## 3. Copy/share and local behavior

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| CS-01 | Copy tag string | Generate result, tap copy on tags | `meta.tagString` copied; format matches platform tagStyle |
| CS-02 | Copy description | Copy description/caption | Full text copied; no truncation in clipboard |
| CS-03 | Share | Use share action | OS share sheet opens with formatted content |
| CS-04 | Local history | Generate as guest/signed-in | Result saved locally in app storage contract format |
| CS-05 | Favorite toggle | Mark/unmark favorite | Favorite flag persists locally |

## 4. Favorites and history

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| H-01 | Auth session | POST `/v1/auth/session` with Firebase token | User, entitlement, remainingToday, dailyLimit returned |
| H-02 | Cloud history list | GET `/v1/history?limit=20` | Items array of GenerationResult, nextCursor/null |
| H-03 | History delete | DELETE `/v1/history/:id` | 204; item removed |
| H-04 | History ownership | Delete another user's item | 403/404; no deletion |
| H-05 | Account deletion | DELETE `/v1/me` | 204; account/cloud data removed |

## 5. Ads

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| AD-01 | Banner shown | Free user opens screen with banner | Test ad displays when ads enabled |
| AD-02 | Interstitial frequency | Generate N times per config | Interstitial appears every N generations |
| AD-03 | Premium no ads | Active entitlement user | Ads hidden/disabled per app behavior |
| AD-04 | Ads config update | Change via admin `/v1/admin/ads` | New config reflected in `/v1/config` and app after refresh/restart |

## 6. Premium / billing

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| B-01 | Verify purchase signed-in | POST `/v1/billing/verify` valid payload | Entitlement active with correct plan/source/productId |
| B-02 | Restore purchase | POST `/v1/billing/restore` | Entitlement restored |
| B-03 | Guest purchase blocked | Billing verify/restore without auth | 401 `PAYMENT_REQUIRED`, sign-in message |
| B-04 | Invalid receipt/token | Bad payload | Validation/server error with safe message; no entitlement granted |
| B-05 | Product IDs | Check all three IDs | `remove_ads_lifetime`, `remove_ads_monthly`, `remove_ads_yearly` supported |

## 7. Restore

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| R-01 | Reinstall restore | Reinstall app, sign in, restore | Premium entitlement restored |
| R-02 | Cross-session | Login on same account | `/v1/me` shows active entitlement |

## 8. Admin edits

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| A-01 | Admin login | POST `/v1/admin/login` valid env creds | Token + expiresIn returned |
| A-02 | Platform CRUD | Create/update/delete platform | Changes reflected in `/v1/admin/platforms` and `/v1/platforms` as applicable |
| A-03 | Prompt CRUD | Create/update/delete prompt | Template saved; LLM test/generation behavior reflects active template |
| A-04 | Ads update | PUT `/v1/admin/ads` | `/v1/config.ads` updated |
| A-05 | Announcement CRUD | Create/update/delete announcement | `/v1/admin/announcements` and `/v1/announcements` reflect changes |
| A-06 | Users search | GET `/v1/admin/users?search=` | Matching users returned |
| A-07 | Usage report | GET `/v1/admin/usage?days=30` | Daily counts returned |
| A-08 | LLM test | POST `/v1/admin/llm/test` | `{ok, preview, error}` shape |

## 9. Light/dark mode

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| UI-01 | Admin theme toggle | Click Theme in admin panel | Light/dark CSS variables switch; persists in localStorage |
| UI-02 | Mobile theme | Switch theme in app settings | UI readable in both modes; persists |

## 10. Offline / error handling

| ID | Scenario | Steps | Expected |
|---|---|---|---|
| E-01 | Backend down | Stop backend, try generate | User-friendly network error; app doesn't crash |
| E-02 | Admin API down | Open admin with backend off | Network error toast/message |
| E-03 | Token expired | Use expired admin token | Redirect to login/session message |
| E-04 | LLM unavailable | Disable Anthropic key or simulate failure | Generation returns valid fallback with `meta.source: "fallback"` |
| E-05 | Invalid admin creds | Wrong password | 401/forbidden-style error envelope; no token stored |