# Admin Panel (Static)

Plain HTML/CSS/JS admin panel for the Social Media SEO backend. No npm build, no bundler, no CDN dependency.

## Files

- `index.html` - app shell: sidebar nav, header, section containers, modal/toast.
- `login.html` - admin login form (`POST /v1/admin/login`), stores JWT in `localStorage`.
- `css/styles.css` - responsive light/dark UI with CSS variables.
- `js/config.js` - API base URL default and localStorage keys.
- `js/api.js` - fetch wrapper with Bearer admin token, error envelope handling, expiry redirect.
- `js/app.js` - router, auth guard, modal/toast helpers.
- `js/*.js` - section modules: dashboard, platforms, prompts, ads, announcements, users, usage, llm-test.

## Serve locally

The panel must be served over HTTP (not `file://`) so `fetch` and module scripts behave consistently.

### Option A: Python

```bash
cd admin
python -m http.server 5174
```

Open `http://localhost:5174/login.html`.

### Option B: Node static server

```bash
npx serve admin -l 5174
```

### Option C: Docker/nginx

Use the optional `admin` service in the repository root `docker-compose.yml`, or serve `./admin` with any static web server.

## Login

1. Start the backend and ensure admin env vars are set (`ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_JWT_SECRET` as defined by the server).
2. Open the admin login page.
3. Set **API Base URL** if needed. Default is `http://localhost:4000/v1`.
4. Sign in with the configured admin email/password.
5. On success, the panel stores:
   - `smseo_admin_token` - admin JWT.
   - `smseo_admin_token_expires_at` - computed from `expiresIn`.
   - `smseo_admin_email` - display in header.
   - `smseo_admin_api_base_url` - selected API base.

## CORS / Allowed Origins

The browser calls the backend directly. The backend must allow the admin panel origin in CORS configuration.

Examples:

- Local static server: `http://localhost:5174`
- Local file-serving alternative: `http://127.0.0.1:5174`

If you see a network error in the UI, check:

- Backend is running.
- API Base URL is correct.
- Backend CORS allows the admin origin.
- Admin endpoint requires a valid, non-expired JWT.

## Admin endpoints used

All endpoints are under `/v1` and match `docs/CONTRACT.md`:

- `POST /admin/login`
- `GET /admin/overview`
- `GET|POST|PUT|DELETE /admin/platforms[/:id]`
- `GET|POST|PUT|DELETE /admin/prompts[/:id]`
- `GET|PUT /admin/ads`
- `GET|POST|PUT|DELETE /admin/announcements[/:id]`
- `GET /admin/users?search=`
- `GET /admin/usage?days=30`
- `POST /admin/llm/test`

## Notes

- This is source code only. There is no production build artifact.
- The UI handles the CONTRACT error envelope `{ error: { code, message, details } }`.
- On `401/UNAUTHORIZED` or expired token, the panel clears auth and redirects to `login.html?reason=session`.
- For real deployment, serve behind HTTPS and restrict admin access appropriately.