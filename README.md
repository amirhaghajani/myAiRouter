# AI Router

A provider-agnostic LLM gateway. You resell upstream providers (for example several DeepSeek accounts)
under a clean public model catalog. Clients can call an OpenAI-compatible API or chat on the site, while
the router tracks provider budgets, user credit, per-request cost, and margin.

## Features
- OpenAI-compatible `/v1/chat/completions` and `/v1/models` (streaming and non-streaming).
- Multiple providers per public model with ordered priority and failover.
- Per-provider prepaid budget and per-user credit with reserve-then-settle accounting.
- Idempotent requests (retried requests never double-call or double-charge).
- Chat site with conversations, model switching, and per-message token/cost.
- Admin site: providers, models, pricing, users, usages, transactions, bank accounts, payments.
- Manual bank-transfer top-ups with admin approval.
- Persian/RTL user site.

## Architecture
pnpm monorepo:
- `packages/core` — Drizzle schema, DB, auth, accounting, routing, payments.
- `apps/admin` — admin site (default port 3001).
- `apps/user` — user site (default port 3002, Persian RTL).
- Postgres is the single database.

## Prerequisites
- Node.js 22
- pnpm (`corepack enable pnpm`)
- Postgres
- (Production) Nginx + certbot

## Local development
```bash
pnpm install
cp .env.example .env      # edit DATABASE_URL, JWT_SECRET, ENCRYPTION_KEY
pnpm migrate              # creates the database if missing and applies the schema
pnpm seed                 # creates admin/user accounts and prints an API key
pnpm dev                  # starts admin (3001) and user (3002) together
```
- Admin: http://localhost:3001 — `admin@local` / `admin1234`
- User: http://localhost:3002 — `user@local` / `user1234`

Tests use a separate database (`TEST_DATABASE_URL`):
```bash
pnpm test
```

## Environment variables
`.env` (never commit it):
```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/api_router
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/api_router_test
JWT_SECRET=dev-secret-change-me-please-32chars
ENCRYPTION_KEY=dev-encryption-key-change-me-32chars
ADMIN_PORT=3001
USER_PORT=3002
SMTP_URL=
ADMIN_ALERT_EMAIL=
```
- `ENCRYPTION_KEY` encrypts provider tokens at rest. Changing it makes stored tokens undecryptable.
- `JWT_SECRET` signs sessions. Changing it logs everyone out.
- `SMTP_URL` / `ADMIN_ALERT_EMAIL` enable email alerts for payment claims; otherwise alerts go to the log.

## Production on a Linux VPS with Nginx

### 1. Server prep
```bash
sudo apt update && sudo apt install -y nginx postgresql postgresql-contrib certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt install -y nodejs
sudo corepack enable pnpm
sudo adduser --system --group --home /opt/ai-router airouter
```

### 2. Code and dependencies
```bash
sudo mkdir -p /opt/ai-router && sudo chown airouter:airouter /opt/ai-router
sudo -u airouter git clone <your-repo> /opt/ai-router
cd /opt/ai-router
sudo -u airouter pnpm install --frozen-lockfile
```

### 3. Database
```bash
sudo -u postgres psql -c "CREATE USER airouter WITH PASSWORD 'STRONG_PASSWORD';"
sudo -u postgres psql -c "CREATE DATABASE ai_router OWNER airouter;"
```

### 4. Configure `.env`
`/opt/ai-router/.env`, owned by `airouter`, mode `600`:
```env
DATABASE_URL=postgresql://airouter:STRONG_PASSWORD@127.0.0.1:5432/ai_router
JWT_SECRET=<long-random>
ENCRYPTION_KEY=<long-random>
ADMIN_PORT=3001
USER_PORT=3002
SMTP_URL=smtps://user:pass@smtp.example.com:465
ADMIN_ALERT_EMAIL=alerts@example.com
```

### 5. Migrate and seed
```bash
cd /opt/ai-router
sudo -u airouter pnpm migrate
sudo -u airouter pnpm seed
```

### 6. Systemd services
`/etc/systemd/system/ai-router-admin.service`:
```ini
[Unit]
Description=AI Router Admin
After=network.target

[Service]
Type=simple
User=airouter
WorkingDirectory=/opt/ai-router
EnvironmentFile=/opt/ai-router/.env
ExecStart=/usr/bin/pnpm --filter @ai-router/admin start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
Create the same for `ai-router-user` using `--filter @ai-router/user start`.
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now ai-router-admin ai-router-user
```

### 7. Nginx (streaming-friendly)
`/etc/nginx/sites-available/ai-router`:
```nginx
server {
  listen 80;
  server_name admin.example.com;
  location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
    chunked_transfer_encoding on;
  }
}

server {
  listen 80;
  server_name user.example.com;
  location / {
    proxy_pass http://127.0.0.1:3002;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 3600s;
    chunked_transfer_encoding on;
  }
}
```
```bash
sudo ln -s /etc/nginx/sites-available/ai-router /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d admin.example.com -d user.example.com
```

### 8. Firewall and backups
```bash
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
0 3 * * * pg_dump -U airouter ai_router | gzip > /var/backups/ai_router_$(date +\%F).sql.gz
```

### 9. SearXNG web search (Podman)
Web search uses a self-hosted SearXNG instance (free, no API key).

Install Podman:
```bash
sudo apt update && sudo apt install -y podman
```

Run SearXNG:
```bash
mkdir -p /opt/searxng
podman run -d --name searxng --replace \
  -p 8080:8080 \
  -v /opt/searxng:/etc/searxng \
  ghcr.io/searxng/searxng:latest
```

Enable JSON (required by the app) in `/opt/searxng/settings.yml`:
```yaml
search:
  formats: [html, json]
  engines:
    - duckduckgo
    - wikipedia
```
```bash
podman restart searxng
curl "http://localhost:8080/search?q=test&format=json"
```

Set in `.env`:
```env
SEARXNG_URL=http://localhost:8080
```
Then restart the services (see below). Keep SearXNG on localhost only; do not expose 8080 publicly.

## Updating production
`git pull` alone is not enough. Run:

```bash
cd /opt/ai-router
sudo -u airouter git pull

# only if pnpm-lock.yaml changed:
sudo -u airouter pnpm install --frozen-lockfile

# schema changes (new columns/tables):
sudo -u airouter pnpm migrate

# restart both services:
sudo systemctl restart ai-router-admin ai-router-user

# verify:
curl -sf 127.0.0.1:3001/health && curl -sf 127.0.0.1:3002/health
```

- `pnpm migrate` is idempotent; existing data is preserved.
- Restart is required (no hot reload in production).
- If `.env` changed (JWT_SECRET, ENCRYPTION_KEY, SMTP), restart is mandatory.
- If Nginx config changed: `sudo nginx -t && sudo systemctl reload nginx`.
- No need to seed again; seed is only for the initial admin/user.

## Operations
- Logs: `journalctl -u ai-router-user -f`
- Restart: `sudo systemctl restart ai-router-admin ai-router-user`
- Back up `.env` and the database; `ENCRYPTION_KEY` must stay stable.
- Keep `proxy_buffering off` for the user site so chat streams token-by-token.

## Out of scope
- Online card payment gateway (top-ups are manual bank transfer).
- Multi-tenant organizations and per-key rate limiting.
- Token-level stream resume (store-then-replay is used).
- Google OAuth sign-in and admin metrics dashboards.
- Privacy/NER name anonymization page.