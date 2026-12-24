# InternLink Production Deployment Guide

This guide walks through deploying all three InternLink services (**`apps/api`**, **`apps/ai-service`**, **`apps/web`**) with **Neon Serverless PostgreSQL**, **Cloudinary**, **Arcjet**, and **Site24x7** uptime monitoring.

---

## Architecture Overview

```text
Browser ──► apps/web (Vercel / Netlify / Nginx)
              │  (HTTPS + Better-Auth cookies)
              ▼
            apps/api (Render / Railway / Docker VPS :3001)
              ├──► Neon Serverless PostgreSQL (DATABASE_URL)
              ├──► Cloudinary (PDF acceptance letters & certificates)
              ├──► Arcjet LIVE (bot protection, shield, rate limiting)
              └──► apps/ai-service (Private/HTTPS :8000, X-Internal-API-Key)
```

---

## 1. Neon Serverless PostgreSQL

1. Create a production project in **Neon Console** (`https://console.neon.tech`).
2. Copy both connection strings:
   - **Pooled URL** (`-pooler` host) → set as runtime `DATABASE_URL` on `apps/api`.
   - **Direct URL** (no `-pooler`) → use when applying Drizzle migrations if your environment hits WebSocket/pooler limits.
3. Apply all Drizzle migrations and seed the initial university, Computer Science department, and `SYSTEM_ADMIN` account:
   ```bash
   export DATABASE_URL="postgresql://USER:PASSWORD@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require"
   export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
   export SEED_ADMIN_EMAIL="admin@your-university.edu"
   export SEED_ADMIN_PASSWORD="<STRONG_UNIQUE_PASSWORD>"

   pnpm --filter @internlink/api db:migrate
   pnpm --filter @internlink/api db:seed
   ```
4. Immediately change or rotate any temporary seed passwords after verifying admin sign-in.

---

## 2. Deploy `apps/ai-service` (Python FastAPI)

Deploy as a Docker web service on **Render**, **Railway**, or a **VPS**:

- **Build Context:** `apps/ai-service`
- **Dockerfile:** `apps/ai-service/Dockerfile`
- **Health Check Path:** `/health`
- **Port:** `8000` (or platform-injected `$PORT`)
- **Required Environment Variables:**
  ```env
  PORT=8000
  LOG_LEVEL=INFO
  CORS_ORIGIN=https://api.your-domain.com
  INTERNAL_SERVICE_SECRET=<GENERATE_64_CHAR_SECRET>
  ```
- Generate the shared secret with:
  ```bash
  openssl rand -base64 32
  ```
- Confirm `GET https://<ai-service-url>/health` returns `200 { "status": "ok", ... }`.
- Confirm unauthenticated `POST https://<ai-service-url>/api/v1/cv/parse` returns `401`.

---

## 3. Deploy `apps/api` (Node.js Express + Drizzle + Better-Auth)

Deploy as a Docker web service on **Render**, **Railway**, or a **VPS**:

- **Build Context:** repository root (`.`)
- **Dockerfile:** `apps/api/Dockerfile`
- **Health Check Path:** `/api/health`
- **Port:** `3001` (or platform-injected `$PORT`)
- **Required Environment Variables:**
  ```env
  NODE_ENV=production
  PORT=3001
  DATABASE_URL=<NEON_POOLED_CONNECTION_STRING>
  BETTER_AUTH_SECRET=<UNIQUE_GENERATED_SECRET_MIN_32_CHARS>
  BETTER_AUTH_URL=https://api.your-domain.com
  CORS_ORIGIN=https://your-web-domain.com
  AI_SERVICE_URL=https://<ai-service-url>
  INTERNAL_SERVICE_SECRET=<EXACT_SAME_SECRET_AS_AI_SERVICE>
  CLOUDINARY_CLOUD_NAME=<YOUR_CLOUD_NAME>
  CLOUDINARY_API_KEY=<YOUR_API_KEY>
  CLOUDINARY_API_SECRET=<YOUR_API_SECRET>
  ARCJET_KEY=<YOUR_ARCJET_KEY>
  ```
- **Arcjet Production Mode:** Setting `NODE_ENV=production` automatically switches Arcjet rules (`shield`, `detectBot`, `slidingWindow`) from `DRY_RUN` to **`LIVE`**.
- **Better-Auth Cookies:** Setting `NODE_ENV=production` automatically enables `useSecureCookies: true`. If `apps/web` and `apps/api` live on different apex domains, consider serving both under subdomains of the same root domain (e.g., `app.example.com` and `api.example.com`) so session cookies work cleanly across browsers.

### Docker VPS Quick Start
```bash
docker build -f apps/api/Dockerfile -t internlink-api .
docker build -t internlink-ai-service apps/ai-service
docker build -f apps/web/Dockerfile \
  --build-arg VITE_API_URL=https://api.your-domain.com \
  -t internlink-web .
```

---

## 4. Deploy `apps/web` (Vercel / Netlify / Nginx)

### Option A: Vercel (Recommended for SPA)
- **Root Directory:** `apps/web`
- **Install Command:** `pnpm install --frozen-lockfile` (run from repo root if monorepo auto-detected)
- **Build Command:** `pnpm --filter @internlink/web build`
- **Output Directory:** `dist`
- **Environment Variable:**
  ```env
  VITE_API_URL=https://api.your-domain.com
  ```
- Ensure SPA rewrite is active (`/*` → `/index.html`).

### Option B: Netlify
- **Base Directory:** repository root
- **Build Command:** `pnpm --filter @internlink/web build`
- **Publish Directory:** `apps/web/dist`
- Add a `_redirects` rule: `/* /index.html 200`
- Set `VITE_API_URL=https://api.your-domain.com`.

---

## 5. Site24x7 Uptime Monitoring & Alerting

Add two HTTP(S) monitors in **Site24x7**:
1. **InternLink API Health:**
   - URL: `https://api.your-domain.com/api/health`
   - Expected Status: `200`, keyword `"status":"ok"`
   - Check Frequency: `1` or `5` minutes
2. **InternLink AI Service Health:**
   - URL: `https://<ai-service-url>/health`
   - Expected Status: `200`, keyword `"status":"ok"`
   - Check Frequency: `5` minutes
3. Configure email/Slack alerts on downtime or response time > 3s.

---

## 6. Post-Deployment Smoke Checklist

- [ ] `GET /api/health` and `GET /health` return `200 OK`
- [ ] `SYSTEM_ADMIN` can log in at `https://your-web-domain.com/login`
- [ ] Public document verification works at `https://your-web-domain.com/verify`
- [ ] Student CV parsing calls `apps/api` → `apps/ai-service` with `X-Internal-API-Key`
- [ ] Cloudinary receives generated Acceptance Letter & Completion Certificate PDFs
- [ ] Arcjet dashboard shows live traffic under `NODE_ENV=production`
- [ ] Zero `.env` secrets committed to Git

