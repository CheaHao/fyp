Let me first gather context about the existing infrastructure, containers, and app configurations to give you a well-researched plan.

Explore infrastructure and Docker setup

Explore database and workers setup

Read [](file:///d%3A/dev/valuetrack/apps/api/src)

Read [](file:///d%3A/dev/valuetrack/docs/workers.md)

Read [](file:///d%3A/dev/valuetrack/docs/database.md)

Read [](file:///d%3A/dev/valuetrack/infrastructure/scripts/init-db.sh)

Read [](file:///d%3A/dev/valuetrack/infrastructure/migrations/0010_add_bullmq_job_id_and_job_logs.sql)

Read [](file:///d%3A/dev/valuetrack/apps/forecast/worker.py#1-1), lines 1 to 100

Read [](file:///d%3A/dev/valuetrack/apps/forecast/config.py)

Read [](file:///d%3A/dev/valuetrack/docs/architecture/project-status.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-api-architecture.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-web-admin-app.md)

Read [](file:///d%3A/dev/valuetrack/docs/setup.md)

Searched for files matching `**/.github/workflows/**/*.yml`, no matches

Searched for files matching `**/.gitlab-ci.yml`, no matches

Searched for files matching `**/Jenkinsfile`, no matches

Read [](file:///d%3A/dev/valuetrack/infrastructure/docker/Dockerfile.api)

Read [](file:///d%3A/dev/valuetrack/infrastructure/docker/Dockerfile.forecast)

Read [](file:///d%3A/dev/valuetrack/pnpm-workspace.yaml)

Read [](file:///d%3A/dev/valuetrack/apps/web/next.config.ts)

Read [](file:///d%3A/dev/valuetrack/apps/forecast/requirements.txt)

Read [](file:///d%3A/dev/valuetrack/package.json)

Read [](file:///d%3A/dev/valuetrack/infrastructure/docker/docker-compose.yml)

Read [](file:///d%3A/dev/valuetrack/infrastructure/docker/Dockerfile.worker)

Read [](file:///d%3A/dev/valuetrack/turbo.json)

Read [](file:///d%3A/dev/valuetrack/apps/mobile/package.json)

Read [](file:///d%3A/dev/valuetrack/apps/web/package.json)

Read [](file:///d%3A/dev/valuetrack/apps/api/package.json)

Read [](file:///d%3A/dev/valuetrack/apps/mobile/app.json)

Read [](file:///d%3A/dev/valuetrack/apps/forecast/main.py#1-1), lines 1 to 50

Read [](file:///d%3A/dev/valuetrack/docs/architecture.md)

Searched for regex `redis|bullmq|REDIS_URL|REDIS_HOST` (`**/apps/api/src/**`), 30 results

Read [](file:///d%3A/dev/valuetrack/apps/api/src/modules)

Searched for text `constants.ts` (`**/apps/api/src/workers/**`), no results

Read [](file:///d%3A/dev/valuetrack/apps/api/src/database/database.providers.ts)

Read [](file:///d%3A/dev/valuetrack/apps/api/src/app.module.ts)

Read [](file:///d%3A/dev/valuetrack/apps/api/src/workers/worker.module.ts)

Searched for files matching `**/apps/api/src/workers/**/constants.ts`, 1 match

Searched for text `DEFAULT_JOB_OPTIONS` (`**/apps/api/src/workers`), no results

Searched for files matching `valuetrack` · `apps/api/src/.env*`, no matches

Searched for files matching `valuetrack` · `infrastructure/docker/docker-compose.yml`, 1 match

Read [](file:///d%3A/dev/valuetrack/apps/api/src/workers/constants.ts)

Read [](file:///d%3A/dev/valuetrack/infrastructure/docker/docker-compose.yml)

Searched for text `env` (`**/packages/config/src`), no results

Read [](file:///d%3A/dev/valuetrack/packages/config/src)

Searched for text `DATABASE_URL` (`**/packages/config/src/**`), 1 result

Read [](file:///d%3A/dev/valuetrack/packages/config/src/index.ts)

Read [](file:///d%3A/dev/valuetrack/apps/api/package.json)

Read [](file:///d%3A/dev/valuetrack/apps/forecast/requirements.txt)

Read [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/chat-session-resources/7ea66e00-1451-4398-9c41-76e3d031f943/toolu_bdrk_01GLcBuWiLb7caCzki95Wjwa__vscode-1774962691152/content.txt#1-1), lines 1 to 500

Read [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/chat-session-resources/7ea66e00-1451-4398-9c41-76e3d031f943/toolu_bdrk_01DfbtdmDTi8L8FSwUgRJhkR__vscode-1774962691153/content.txt)

Now I have a full picture of the system. Let me ask a quick clarifying question before drafting the plan.

Analyzing your answers...

Analyzing your answers...

Analyzing your answers...

Now I have everything. Let me create the comprehensive plan.

Created memory file [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/N2VhNjZlMDAtMTQ1MS00Mzk4LTljNDEtNzZlM2QwMzFmOTQz/plan.md)

Here's the deployment plan:

---

## Plan: Zero-Cost Deployment with Staging/Production CI/CD

Deploy everything for **$0/month** using Oracle Cloud Always Free (backend), Vercel Free (web), Expo EAS Free (mobile APK), and GitHub Actions Free (CI/CD).

---

### Architecture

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
│  ├── BullMQ Worker  (Playwright + Chromium)         │
│  └── Forecast Worker (Python Prophet)               │
└─────────────────────────────────────────────────────┘
```

---

### Phase 1: Infrastructure (Oracle Cloud)

1. **Create 2 ARM VMs** from Always Free allocation:
   - **Production**: 3 OCPUs, 18GB RAM, 150GB disk
   - **Staging**: 1 OCPU, 6GB RAM, 50GB disk
   - OS: Ubuntu 24.04 ARM. Open ports: 22, 80, 443
2. **Install Docker + Caddy** on both VMs, configure SSH key auth
3. **Free DNS** via DuckDNS (`valuetrack.duckdns.org`, `staging-valuetrack.duckdns.org`)
4. **Create `docker-compose.prod.yml`** override — remove pgadmin/redisinsight, set `NODE_ENV=production`, add resource limits (worker: 10GB mem), `restart: unless-stopped`, hide Postgres/Redis ports
5. **Create `docker-compose.staging.yml`** override — reduce worker to 4GB heap, lower `SCRAPE_CONCURRENCY=2`, keep pgadmin/redisinsight for debugging

### Phase 2: Web App (Vercel)

6. **Connect repo to Vercel**, set root to web, framework: Next.js
7. **Modify next.config.ts** — change hardcoded `localhost:3000` rewrite to `process.env.API_URL` environment variable
8. **Set Vercel env vars** — Production: `API_URL=https://valuetrack.duckdns.org`, Preview: `API_URL=https://staging-valuetrack.duckdns.org`
9. Vercel auto-deploys: `master` → production, PRs/staging → preview. No GitHub Actions needed for web.

### Phase 3: Mobile App (Expo EAS)

10. **Create `apps/mobile/eas.json`** with staging/production build profiles, each pointing to the correct `API_URL`
11. **Build APK**: `eas build --platform android --profile production` → generates shareable download link
12. **(Optional)** Google Play: $25 one-time → `eas submit --platform android`
13. **(Optional)** iOS: requires $99/year Apple Developer Program — skip for FYP

### Phase 4: CI/CD Pipeline (GitHub Actions)

14. **Create `.github/workflows/deploy-backend.yml`**:
    - **Trigger**: push to `staging` or `master`
    - **Stage 1**: Lint + Test (_parallel_)
    - **Stage 2**: Build 3 Docker images (api, worker, forecast) for `linux/arm64` (_depends on 1_)
    - **Stage 3**: Push to GHCR as `ghcr.io/chengcheahao/valuetrack-<service>:<env>-<sha>` (_depends on 2_)
    - **Stage 4**: SSH into target VM → `docker compose pull && docker compose up -d` → health check (_depends on 3_)
15. **Create `.github/workflows/build-mobile.yml`** — manual trigger, runs `eas build` for Android
16. **Configure GitHub Secrets**: `STAGING_SSH_KEY`, `STAGING_HOST`, `PROD_SSH_KEY`, `PROD_HOST`, `GHCR_TOKEN`, `EXPO_TOKEN`
17. **Branch strategy**: feature branch → PR to `staging` (auto-deploy) → PR to `master` (prod deploy after review)

### Phase 5: Hardening

18. **Security**: Caddy auto-HTTPS, Postgres/Redis no external ports, CORS locked to Vercel domain, separate JWT secrets per environment
19. **Backups**: Cron `pg_dump` nightly → keep 7 days (on VM disk or Oracle Object Storage free 10GB)
20. **Monitoring**: UptimeRobot free (50 monitors) for uptime alerts, Docker health checks

---

### Cost Summary

| Component                            | Service                      | Cost         |
| ------------------------------------ | ---------------------------- | ------------ |
| API + Worker + Forecast + DB + Redis | Oracle Cloud Always Free     | **$0**       |
| Web (Next.js)                        | Vercel Free                  | **$0**       |
| Mobile (APK)                         | Expo EAS Free (30 builds/mo) | **$0**       |
| CI/CD                                | GitHub Actions (2000 min/mo) | **$0**       |
| HTTPS                                | Let's Encrypt via Caddy      | **$0**       |
| DNS                                  | DuckDNS                      | **$0**       |
| Docker Registry                      | GHCR                         | **$0**       |
| **Total**                            |                              | **$0/month** |

Optional: custom domain ~$12/year, Google Play $25 one-time, Apple Developer $99/year.

---

### Relevant Files

- docker-compose.yml — base compose, add prod/staging overrides
- Dockerfile.api, Dockerfile.worker, Dockerfile.forecast — need `linux/arm64` builds
- next.config.ts — change hardcoded `localhost:3000` to env var
- app.json — Expo config

**New files**: `.github/workflows/deploy-backend.yml`, `.github/workflows/build-mobile.yml`, `docker-compose.prod.yml`, `docker-compose.staging.yml`, `Caddyfile`, `apps/mobile/eas.json`, `.env.production.example`, `.env.staging.example`

---

### Verification

1. SSH into Oracle VM → `docker compose up -d` → `curl localhost:3000/api/v1/health` returns OK
2. `https://valuetrack.duckdns.org/api/v1/health` accessible via HTTPS
3. Vercel web app loads, API calls succeed through proxy
4. Download APK from EAS link → install → app connects to API
5. Push to `staging` → Actions runs → staging VM updates automatically
6. Merge to `master` → Actions runs → prod VM updates automatically

---

### Further Considerations

1. **ARM64 Playwright**: Verify `mcr.microsoft.com/playwright:v1.50.0-noble` has ARM64 images. If not, use Chromium from Ubuntu ARM repos instead of Playwright's bundled binary.
2. **ARM Docker builds on GitHub Actions**: x86 runners need QEMU emulation (~3-5x slower). Alternative: self-hosted runner on the Oracle VM itself.
3. **DB migrations**: Recommend auto-run on staging, manual approval gate on production.
