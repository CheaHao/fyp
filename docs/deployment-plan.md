# Deployment Plan: Zero-Cost Staging/Production CI/CD

Deploy everything for **$0/month** using Oracle Cloud Always Free (backend), Vercel Free (web), Expo EAS Free (mobile APK), and GitHub Actions Free (CI/CD).

---

## Architecture

```
                    GitHub Actions (CI/CD)
                    ├── staging branch → Staging VM + Vercel Preview
                    └── master branch  → Production VM + Vercel Production

┌─────────────────────┐     ┌──────────────────────────┐
│   Vercel (Free)     │     │  Expo EAS (Free)         │
│   Next.js Web App   │     │  Android APK builds      │
│   Auto HTTPS        │     │  (30 builds/month)       │
└────────┬────────────┘     └──────────┬───────────────┘
         │ HTTPS                       │ HTTPS
         ▼                             ▼
┌─────────────────────────────────────────────────────┐
│  Oracle Cloud ARM VM (Always Free, permanent)       │
│  Caddy reverse proxy (auto Let's Encrypt HTTPS)     │
│  ├── PostgreSQL 17  (internal only)                 │
│  ├── Redis 7.4      (internal only)                 │
│  ├── NestJS API     (port 3000)                     │
│  ├── BullMQ Worker  (Playwright + Chromium + Xvfb)  │
│  └── Forecast Worker (Python Prophet)               │
└─────────────────────────────────────────────────────┘
```

---

## Phase 1: Infrastructure (Oracle Cloud)

1. **Create 2 ARM VMs** from Always Free allocation:
   - **Production**: 3 OCPUs, 18 GB RAM, 150 GB disk
   - **Staging**: 1 OCPU, 6 GB RAM, 50 GB disk
   - OS: Ubuntu 24.04 ARM. Open ports: 22, 80, 443

2. **Install Docker + Caddy** on both VMs, configure SSH key auth

3. **Free DNS** via DuckDNS (`valuetrack.duckdns.org`, `staging-valuetrack.duckdns.org`)

4. **Create `docker-compose.prod.yml`** override:
   - Remove pgAdmin and RedisInsight services
   - Set `NODE_ENV=production`
   - Set `CORS_ORIGINS` to Vercel production domain (e.g. `https://valuetrack.vercel.app`) — the default is `http://localhost:3001` which must be overridden
   - Set strong `JWT_SECRET` and `JWT_REFRESH_SECRET` (the base compose has placeholder "change-me" values)
   - Worker: `mem_limit: 10g`, `--max-old-space-size=8192` (Node.js heap stays at 8 GB within the 10 GB container limit)
   - Hide Postgres/Redis external ports (remove port mappings)
   - `restart: unless-stopped` on all services

5. **Create `docker-compose.staging.yml`** override:
   - Keep pgAdmin and RedisInsight for debugging
   - Set `CORS_ORIGINS` to Vercel preview domain
   - Worker: `mem_limit: 4g`, `--max-old-space-size=3072`, `SCRAPE_CONCURRENCY=2`
   - Separate `JWT_SECRET`/`JWT_REFRESH_SECRET` values from production

   > **Note on scraping:** The worker runs Chromium in **headed mode** via Xvfb (virtual display) to bypass DataDome anti-bot protection. `SCRAPE_HEADLESS=false` is the intended production setting — do not change this to headless unless you verify the target retailers no longer use DataDome.

---

## Phase 2: Web App (Vercel)

6. **Connect repo to Vercel**, set root to `apps/web`, framework: Next.js

7. **Update [apps/web/next.config.ts](../apps/web/next.config.ts)** — replace the hardcoded rewrite destination:
   ```typescript
   // Before (hardcoded, breaks in deployment):
   destination: 'http://localhost:3000/api/:path*'

   // After (environment-aware):
   destination: `${process.env.API_URL}/api/:path*`
   ```

8. **Set Vercel environment variables**:
   - `API_URL` (server-side rewrite target):
     - Production: `https://valuetrack.duckdns.org`
     - Preview: `https://staging-valuetrack.duckdns.org`
   - `NEXT_PUBLIC_API_URL` (client-side calls via [apps/web/lib/constants.ts](../apps/web/lib/constants.ts)):
     - Production: `https://valuetrack.duckdns.org/api/v1`
     - Preview: `https://staging-valuetrack.duckdns.org/api/v1`

   > Both variables are needed: `API_URL` is used by the Next.js rewrite rule (server-side), and `NEXT_PUBLIC_API_URL` is used by client components that call the API directly.

9. Vercel auto-deploys: `master` → production, PRs/staging branch → preview. No GitHub Actions needed for web.

---

## Phase 3: Mobile App (Expo EAS)

10. **Update `apps/mobile/eas.json`** (file already exists with build profiles) — add `env` blocks per profile to point each build at the correct API:
    ```json
    "build": {
      "staging": {
        "extends": "base",
        "distribution": "internal",
        "env": {
          "EXPO_PUBLIC_API_URL": "https://staging-valuetrack.duckdns.org/api/v1"
        }
      },
      "production": {
        "extends": "base",
        "autoIncrement": true,
        "env": {
          "EXPO_PUBLIC_API_URL": "https://valuetrack.duckdns.org/api/v1"
        }
      }
    }
    ```

11. **Build APK**: `eas build --platform android --profile production` → generates shareable download link

12. **(Optional)** Google Play: $25 one-time → `eas submit --platform android`

13. **(Optional)** iOS: requires $99/year Apple Developer Program — skip for FYP

---

## Phase 4: CI/CD Pipeline (GitHub Actions)

14. **Create `.github/workflows/deploy-backend.yml`**:
    - **Trigger**: push to `staging` or `master`
    - **Stage 1**: Lint + Test (parallel)
    - **Stage 2**: Build 3 Docker images (`api`, `worker`, `forecast`) for `linux/arm64` (depends on Stage 1)
    - **Stage 3**: Push to GHCR as `ghcr.io/<username>/valuetrack-<service>:<env>-<sha>` (depends on Stage 2)
    - **Stage 4**: SSH into target VM → `docker compose pull && docker compose up -d` (depends on Stage 3)
    - **Stage 5**: Run database migrations → `docker compose run --rm api npx drizzle-kit migrate` (depends on Stage 4, before health check)
    - **Stage 6**: Health check → `curl https://<domain>/api/v1/health` (depends on Stage 5)

    > Migrations are **not** auto-run by the app on startup — the `init-db.sh` script must be explicitly invoked as part of the deploy pipeline. Run migrations after containers are up but before declaring the deploy successful.

15. **Create `.github/workflows/build-mobile.yml`** — manual trigger, runs `eas build --platform android`

16. **Configure GitHub Secrets**: `STAGING_SSH_KEY`, `STAGING_HOST`, `PROD_SSH_KEY`, `PROD_HOST`, `GHCR_TOKEN`, `EXPO_TOKEN`

17. **Branch strategy**: feature branch → PR to `staging` (auto-deploy to staging VM) → PR to `master` (prod deploy after review)

---

## Phase 5: Hardening

18. **Security**:
    - Caddy handles TLS (auto Let's Encrypt)
    - Postgres and Redis have no external port mappings in prod
    - CORS locked to Vercel domain per environment
    - Separate JWT secrets per environment (never share prod secrets with staging)

19. **Backups**: Cron `pg_dump` nightly → keep 7 days (on VM disk or Oracle Object Storage free 10 GB)

20. **Monitoring**: UptimeRobot free (50 monitors) for uptime alerts, Docker health checks

---

## Cost Summary

| Component                               | Service                       | Cost         |
|-----------------------------------------|-------------------------------|--------------|
| API + Worker + Forecast + DB + Redis    | Oracle Cloud Always Free      | **$0**       |
| Web (Next.js)                           | Vercel Free                   | **$0**       |
| Mobile (APK)                            | Expo EAS Free (30 builds/mo)  | **$0**       |
| CI/CD                                   | GitHub Actions (2000 min/mo)  | **$0**       |
| HTTPS                                   | Let's Encrypt via Caddy       | **$0**       |
| DNS                                     | DuckDNS                       | **$0**       |
| Docker Registry                         | GHCR                          | **$0**       |
| **Total**                               |                               | **$0/month** |

Optional: custom domain ~$12/year, Google Play $25 one-time, Apple Developer $99/year.

---

## Relevant Files

Existing files that need changes:
- [infrastructure/docker/docker-compose.yml](../infrastructure/docker/docker-compose.yml) — base compose; add prod/staging overrides
- [infrastructure/docker/Dockerfile.api](../infrastructure/docker/Dockerfile.api) — verify `linux/arm64` build
- [infrastructure/docker/Dockerfile.worker](../infrastructure/docker/Dockerfile.worker) — verify `linux/arm64` build; base image is `mcr.microsoft.com/playwright:v1.50.0-noble`
- [infrastructure/docker/Dockerfile.forecast](../infrastructure/docker/Dockerfile.forecast) — verify `linux/arm64` build; ~1.2 GB image due to CmdStan compilation
- [apps/web/next.config.ts](../apps/web/next.config.ts) — change hardcoded `localhost:3000` to `process.env.API_URL`
- [apps/mobile/eas.json](../apps/mobile/eas.json) — add `env` blocks to staging/production build profiles

New files to create:
- `.github/workflows/deploy-backend.yml`
- `.github/workflows/build-mobile.yml`
- `infrastructure/docker/docker-compose.prod.yml`
- `infrastructure/docker/docker-compose.staging.yml`
- `infrastructure/caddy/Caddyfile`
- `.env.production.example`
- `.env.staging.example`

---

## Verification Checklist

1. SSH into Oracle VM → `docker compose up -d` → `curl localhost:3000/api/v1/health` returns OK
2. `https://valuetrack.duckdns.org/api/v1/health` accessible via HTTPS (Caddy TLS)
3. Vercel web app loads, API calls succeed through Next.js proxy rewrite
4. Download APK from EAS link → install → app connects to correct API endpoint
5. Push to `staging` → Actions runs → staging VM updates automatically → migrations run
6. Merge to `master` → Actions runs → prod VM updates automatically → migrations run

---

## Considerations & Risks

1. **ARM64 Playwright**: `mcr.microsoft.com/playwright:v1.50.0-noble` publishes ARM64 manifests, but confirm the exact tag before building. If ARM64 is unavailable, use Chromium from Ubuntu ARM repos instead of Playwright's bundled binary.

2. **ARM Docker builds on GitHub Actions**: x86 runners require QEMU emulation (~3–5× slower build times). Alternative: self-hosted runner on the Oracle VM itself to build natively.

3. **Database migrations**: Auto-run as part of CD pipeline on both staging and production (Stage 5 above). Consider adding a manual approval gate for production migrations that involve destructive schema changes.

4. **`statsmodels` dependency**: The forecast service uses ETS models (statsmodels) in addition to Prophet. Verify that `statsmodels` is included — either as a direct entry in [apps/forecast/requirements.txt](../apps/forecast/requirements.txt) or as a transitive dependency of Prophet — before building the production image. If missing, add `statsmodels>=0.14,<1` to requirements.txt.

5. **Forecast job lock duration**: The forecast worker holds a 2-hour BullMQ lock per job (Prophet MCMC sampling can run 40+ minutes). Ensure the staging VM has enough CPU to avoid lock timeouts under resource constraints.
