# Deployment Guide

This document describes a practical production deployment for the Social Media SEO backend and static admin panel. Adapt to your infrastructure and security policies.

## Deployment goals

- HTTPS everywhere.
- Backend/API behind reverse proxy.
- PostgreSQL managed or securely hosted with backups.
- Secrets injected via environment/secret manager, never committed.
- Admin panel restricted and served over HTTPS.
- Health check and basic monitoring/alerts.

## Recommended topology

```text
Internet
  ├─ https://api.example.com  -> Nginx/TLS -> Node backend (port 4000)
  └─ https://admin.example.com -> Nginx/TLS -> static admin files

Private network
  └─ PostgreSQL 15 (5432, not public)
```

## Environment checklist

Set and verify before deploy:

- `NODE_ENV=production`
- `PORT=4000`
- `DATABASE_URL` (production Postgres)
- `ALLOWED_ORIGINS=https://admin.example.com`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `JWT_ADMIN_SECRET` (admin tokens last 12 hours)
- Firebase Admin credentials/project ID
- `ANTHROPIC_API_KEY` and model config
- Google Play / App Store billing verification credentials
- Rate limit settings (if configurable)
- Logging/monitoring config

## Docker deployment (basic)

The root `docker-compose.yml` provides a development-oriented baseline with Postgres, backend build context `./server`, and optional nginx admin profile.

### Production adjustments

- Do **not** expose Postgres port publicly.
- Use strong DB credentials from secret manager/env file not committed.
- Add restart policies and resource limits.
- Mount persistent volume for Postgres backups/dumps as appropriate.
- Run backend behind TLS proxy (nginx/Traefik/Caddy/cloud LB).
- Use a production Dockerfile/build stage for backend (no dev watchers).
- Pin image versions and scan images.

Example commands:

```bash
docker compose --profile admin up -d --build
docker compose ps
docker compose logs -f backend
```

## systemd (non-Docker) deployment

### Backend service

1. Install Node 20+ and PostgreSQL client access.
2. Copy repo/server to `/opt/social-media-seo/server` (or deploy artifact from CI).
3. Create `/etc/social-media-seo/backend.env` with restricted permissions.
4. Install dependencies and generate Prisma client in CI/build step where possible.
5. Run migrations during controlled deploy: `npm run prisma:migrate`.

Example `/etc/systemd/system/smseo-backend.service`:

```ini
[Unit]
Description=Social Media SEO Backend
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/social-media-seo/server
EnvironmentFile=/etc/social-media-seo/backend.env
ExecStart=/usr/bin/node dist/index.js
Restart=always
RestartSec=5
User=www-data
Group=www-data
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

Adjust `ExecStart` to your server entrypoint (`dist/server.js`, `dist/index.js`, etc.).

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now smseo-backend
sudo systemctl status smseo-backend
```

## Nginx + TLS

### API proxy

```nginx
server {
  listen 443 ssl http2;
  server_name api.example.com;

  ssl_certificate /etc/letsencrypt/live/api.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/api.example.com/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

### Static admin

```nginx
server {
  listen 443 ssl http2;
  server_name admin.example.com;

  ssl_certificate /etc/letsencrypt/live/admin.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/admin.example.com/privkey.pem;

  root /opt/social-media-seo/admin;
  index index.html;

  location / {
    try_files $uri $uri/ =404;
  }

  add_header X-Content-Type-Options nosniff;
  add_header X-Frame-Options DENY;
  add_header Referrer-Policy no-referrer;
}
```

Use Let's Encrypt/certbot or managed certificates. Redirect HTTP to HTTPS.

## Secrets management

- Use environment injection from your platform's secret manager (Docker secrets, Kubernetes secrets, cloud secret manager, Vault, etc.).
- Never commit `.env`, service account JSON, receipts, or private keys.
- Rotate `ADMIN_JWT_SECRET`, DB passwords, and API keys periodically.
- Use least-privilege service accounts for Firebase/Play/App Store verification.

## Monitoring and operations

- **Health check:** `GET /v1/healthz` (expect 200 and `{status:"ok"}`).
- **Logs:** centralize backend logs; include request IDs and error codes.
- **Metrics:** request rate, latency, 4xx/5xx, generation latency, LLM fallback rate, DB connection pool, rate-limit hits.
- **Alerts:** health check failures, high 5xx rate, DB unavailable, billing verification failures, LLM error spike.
- **Backups:** daily Postgres backups + restore tests. See `docs/DATABASE.md`.
- **Security:** keep dependencies updated, run vulnerability scans, restrict admin origin by CORS and network controls where possible.

## Post-deploy smoke tests

- `GET /v1/healthz`
- `GET /v1/config`
- `POST /v1/admin/login`
- `GET /v1/admin/overview` with admin JWT
- `POST /v1/generate` with guest `X-Device-Id`
- Admin panel loads over HTTPS and can login.