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

### Step 1 — Create Oracle Cloud Account & VMs

1. Go to cloud.oracle.com → sign up (credit card required for verification, Always Free never charges)
2. In the Console: **Compute → Instances → Create Instance**
3. Create the **production** VM with these settings:
   - Name: `valuetrack-prod`
   - Image: **Ubuntu 24.04** (click "Change Image" → Ubuntu → `2026.02.28-0`)
   - Shape: **VM.Standard.A1.Flex** (Always Free ARM)
   - OCPUs: `3`, Memory: `18 GB`
   - Boot volume: `50 GB` (minimum; can be expanded later without recreating the VM)
   - Add your SSH public key (paste content of `~/.ssh/id_rsa.pub`)
4. **Networking — VCN setup:**
   - If no VCN exists yet, select **"Create new virtual cloud network"**
     - VCN name: `valuetrack-vcn`
     - IPv4 CIDR block: type `10.0.0.0/16` and press Enter (it is a text input, not a dropdown)
   - Otherwise select `valuetrack-vcn` from the dropdown
   - Under Subnet: select **"Create new public subnet"**
     - Subnet name: `public-subnet`
     - IPv4 CIDR block: `10.0.0.0/24`
   - Ensure **"Assign a public IPv4 address"** is set to `Yes`
5. Click **Create** and wait ~2 minutes for the instance to reach **Running** state
6. Note the **Public IP address** from the instance detail page

> **If you get "Out of capacity" error:** The home region `AP-KULAI-2` has only one availability domain (`FHgI:AP-KULAI-2-AD-1`) so you cannot switch ADs. Try creating with **1 OCPU / 6 GB** first — smaller shapes get capacity more easily. After the VM is provisioned, resize via **More Actions → Edit Shape** (requires a reboot, no data lost). Retry periodically; capacity frees up within hours. See [deployment-troubleshooting.md](deployment-troubleshooting.md) for details.

7. Create the **staging** VM (same steps, after prod resize succeeds — see note below):
   - Name: `valuetrack-staging`
   - OCPUs: `1`, Memory: `6 GB`, Boot volume: `50 GB`

> **Always Free ARM pool:** Total across all instances is **4 OCPUs / 24 GB RAM**. Do not create the staging VM until the prod VM is running at 3 OCPUs — otherwise the pool (1+1=2 OCPUs) will not have enough headroom for the prod resize to 3.

8. For each VM: **Subnet → Security List → Add Ingress Rules**
   - Source CIDR: `0.0.0.0/0`, Protocol: TCP, Port: `80`
   - Source CIDR: `0.0.0.0/0`, Protocol: TCP, Port: `443`
   - Port `22` is already open by default

### Step 2 — Set Up DuckDNS

1. Go to duckdns.org → log in with GitHub
2. Create two subdomains:
   - `valuetrack` → paste the **public IP** of the production VM
   - `valuetrack-staging` → paste the **public IP** of the staging VM

You now have:

- `https://valuetrack.duckdns.org` → prod
- `https://valuetrack-staging.duckdns.org` → staging

### Step 3 — Install Docker on Both VMs

SSH into each VM and run:

```bash
ssh ubuntu@<VM_PUBLIC_IP>

curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker ubuntu
newgrp docker

# Verify
docker --version
docker compose version
```

### Step 4 — Install Caddy on Both VMs

```bash
sudo apt-get update
sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update
sudo apt-get install -y caddy
```

### Step 5 — Configure Caddyfile

On the **production** VM, edit `/etc/caddy/Caddyfile`:

```caddyfile
valuetrack.duckdns.org {
    reverse_proxy localhost:3000
}
```

On the **staging** VM, edit `/etc/caddy/Caddyfile`:

```caddyfile
valuetrack-staging.duckdns.org {
    reverse_proxy localhost:3000
}
```

Then on each VM:

```bash
sudo systemctl reload caddy
sudo systemctl enable caddy
```

Caddy automatically obtains and renews Let's Encrypt certificates.

### Step 6 — Create App Directory on Both VMs

```bash
mkdir -p ~/valuetrack
```

### Step 7 — Create `docker-compose.prod.yml`

File already created at [infrastructure/docker/docker-compose.prod.yml](../infrastructure/docker/docker-compose.prod.yml):

- Removes pgAdmin and RedisInsight (moved to `debug` profile)
- Hides Postgres and Redis external ports
- Sets `NODE_ENV=production`, enforces `CORS_ORIGINS` and JWT secrets from `.env`
- Worker: `mem_limit: 10g` (Node.js heap pinned to 8192 MB in Dockerfile)
- `SCRAPE_HEADLESS=false` kept — Xvfb + headed Chromium is required to bypass DataDome

### Step 8 — Create `docker-compose.staging.yml`

File already created at [infrastructure/docker/docker-compose.staging.yml](../infrastructure/docker/docker-compose.staging.yml):

- Keeps pgAdmin and RedisInsight enabled for debugging
- Worker: `mem_limit: 4g`, `--max-old-space-size=3072`, `SCRAPE_CONCURRENCY=2`
- Uses separate JWT secrets from production (set in `.env` on the staging VM)

### Step 9 — Create `.env` on Each VM

Copy the example files and fill in real values:

```bash
# From your local machine
scp .env.production.example ubuntu@<PROD_VM_IP>:~/valuetrack/.env
scp .env.staging.example    ubuntu@<STAGING_VM_IP>:~/valuetrack/.env
```

Then SSH into each VM and edit with real secrets:

```bash
ssh ubuntu@<VM_IP>
nano ~/valuetrack/.env
```

Key values to fill in — generate secrets with `openssl rand -hex 32`:

```
POSTGRES_PASSWORD=<strong random password>
JWT_SECRET=<openssl rand -hex 32>
JWT_REFRESH_SECRET=<openssl rand -hex 32>
CORS_ORIGINS=https://valuetrack.vercel.app          # prod
#            https://valuetrack-staging.vercel.app  # staging
# Retailer supermarket IDs from each retailer's API/docs
JAYA_GROCER_SUPERMARKET_ID=...
LOTUS_SUPERMARKET_ID=...
AEON_SUPERMARKET_ID=...
MYDIN_SUPERMARKET_ID=...
```

Template files: [.env.production.example](../.env.production.example), [.env.staging.example](../.env.staging.example)

### Step 10 — First Manual Deploy

Clone the repo and start the stack on each VM:

```bash
ssh ubuntu@<VM_IP>
cd ~/valuetrack
git clone https://github.com/<your-username>/valuetrack.git repo
cd repo

# Production
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file ~/valuetrack/.env \
  up -d --build

# Run migrations (first deploy only — CI/CD handles subsequent runs)
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file ~/valuetrack/.env \
  run --rm api npx drizzle-kit migrate

# Verify
curl http://localhost:3000/api/v1/health
curl https://valuetrack.duckdns.org/api/v1/health
```

---

## Phase 2: Web App (Vercel)

### Step 11 — Fix `next.config.ts`

Already updated at [apps/web/next.config.ts](../apps/web/next.config.ts). The rewrite destination is now environment-aware:

```typescript
destination: `${process.env.API_URL ?? 'http://localhost:3000'}/api/:path*`;
```

`localhost:3000` is the dev fallback — in production Vercel injects `API_URL`.

### Step 12 — Connect Repo to Vercel

1. Go to vercel.com → **Add New Project** → import your GitHub repo
2. Set **Root Directory** to `apps/web`
3. Framework: **Next.js** (auto-detected)
4. Click **Deploy** (first deploy may fail API calls until env vars are set in the next step)

### Step 13 — Set Vercel Environment Variables

In Vercel dashboard → your project → **Settings → Environment Variables**:

| Variable              | Environment | Value                                           |
| --------------------- | ----------- | ----------------------------------------------- |
| `API_URL`             | Production  | `https://valuetrack.duckdns.org`                |
| `API_URL`             | Preview     | `https://valuetrack-staging.duckdns.org`        |
| `NEXT_PUBLIC_API_URL` | Production  | `https://valuetrack.duckdns.org/api/v1`         |
| `NEXT_PUBLIC_API_URL` | Preview     | `https://valuetrack-staging.duckdns.org/api/v1` |

Both variables are required:

- `API_URL` — used by the Next.js rewrite rule (server-side proxy, not exposed to browser)
- `NEXT_PUBLIC_API_URL` — used by client components in [apps/web/lib/constants.ts](../apps/web/lib/constants.ts) that call the API directly

After saving, **Deployments → latest → Redeploy**.

Vercel auto-deploys from this point: `master` → production URL, all other branches/PRs → preview URLs. No GitHub Actions needed for web.

---

## Phase 3: Mobile App (Expo EAS)

### Step 14 — Update `eas.json`

Already updated at [apps/mobile/eas.json](../apps/mobile/eas.json). The `preview` and `production` profiles now include `env` blocks:

```json
"preview": {
  "extends": "base",
  "distribution": "internal",
  "env": {
    "EXPO_PUBLIC_API_URL": "https://valuetrack-staging.duckdns.org/api/v1"
  }
},
"production": {
  "extends": "base",
  "autoIncrement": true,
  "env": {
    "EXPO_PUBLIC_API_URL": "https://valuetrack.duckdns.org/api/v1"
  }
}
```

### Step 15 — Install EAS CLI and Build APK

```bash
# Install EAS CLI globally
npm install -g eas-cli

# Log in to your Expo account (create one at expo.dev if needed)
eas login

# Build production APK (runs on Expo's build servers, not locally)
cd apps/mobile
eas build --platform android --profile production
```

When the build finishes, EAS prints a download link (e.g. `https://expo.dev/artifacts/eas/xxxx.apk`). Share this link to install on Android devices.

Optional steps:

- **Google Play** ($25 one-time): `eas submit --platform android`
- **iOS** ($99/year Apple Developer): skip for FYP

---

## Phase 4: CI/CD Pipeline (GitHub Actions)

### Step 16 — Configure GitHub Secrets

In your GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**

| Secret            | Value                                                            |
| ----------------- | ---------------------------------------------------------------- |
| `PROD_SSH_KEY`    | Private key for prod VM (contents of `~/.ssh/valuetrack_deploy`) |
| `PROD_HOST`       | `valuetrack.duckdns.org`                                         |
| `STAGING_SSH_KEY` | Private key for staging VM                                       |
| `STAGING_HOST`    | `valuetrack-staging.duckdns.org`                                 |
| `GHCR_TOKEN`      | GitHub Personal Access Token with `write:packages` scope         |
| `EXPO_TOKEN`      | From expo.dev → Account Settings → Access Tokens                 |

Generate a dedicated deploy key pair (recommended over reusing your personal key):

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/valuetrack_deploy -N ""

# Authorize the public key on each VM
ssh-copy-id -i ~/.ssh/valuetrack_deploy.pub ubuntu@<PROD_VM_IP>
ssh-copy-id -i ~/.ssh/valuetrack_deploy.pub ubuntu@<STAGING_VM_IP>

# Copy the private key content into the GitHub secret
cat ~/.ssh/valuetrack_deploy
```

### Step 17 — Backend Deploy Workflow

Already created at [.github/workflows/deploy-backend.yml](../.github/workflows/deploy-backend.yml).

**Trigger:** push to `staging` or `master`

**Pipeline stages:**

| Stage | Job                                                                | Depends on |
| ----- | ------------------------------------------------------------------ | ---------- |
| 1     | Lint (`pnpm lint`)                                                 | —          |
| 2     | Build 3 Docker images for `linux/arm64` via QEMU                   | Stage 1    |
| 3     | Push to GHCR as `ghcr.io/<owner>/valuetrack-<service>:<env>-<sha>` | Stage 2    |
| 4     | SSH → `docker compose pull && up -d` on target VM                  | Stage 3    |
| 5     | SSH → `docker compose run --rm api npx drizzle-kit migrate`        | Stage 4    |
| 6     | SSH → `curl localhost:3000/api/v1/health` (retries for 60s)        | Stage 5    |

Push to `staging` deploys to the staging VM. Push to `master` deploys to the production VM.

> **Migrations note:** The app does not auto-run migrations on startup. Stage 5 runs them explicitly after the containers are up and before declaring the deploy healthy.

### Step 18 — Mobile Build Workflow

Already created at [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml).

**Trigger:** manual (`workflow_dispatch`) with a `profile` input (`production` or `preview`)

Run from GitHub: **Actions → Build Mobile APK → Run workflow → select profile**.

### Step 19 — Branch Strategy

```
feature/xxx  ──PR──▶  staging  ──auto-deploy──▶  staging VM + Vercel preview
                         │
                       ──PR──▶  master  ──auto-deploy──▶  prod VM + Vercel production
```

---

## Phase 5: Hardening

### Step 20 — Nightly Database Backups

Run on **both VMs**:

```bash
mkdir -p ~/valuetrack/backups

cat > ~/valuetrack/backup.sh << 'EOF'
#!/bin/bash
set -e
BACKUP_DIR=~/valuetrack/backups
DATE=$(date +%Y-%m-%d)
FILENAME="valuetrack-${DATE}.sql.gz"

docker exec valuetrack-postgres \
  pg_dump -U valuetrack valuetrack | gzip > "${BACKUP_DIR}/${FILENAME}"

# Keep only the last 7 days
find "${BACKUP_DIR}" -name "*.sql.gz" -mtime +7 -delete
echo "Backup complete: ${FILENAME}"
EOF

chmod +x ~/valuetrack/backup.sh

# Schedule at 3 AM daily
(crontab -l 2>/dev/null; echo "0 3 * * * ~/valuetrack/backup.sh >> ~/valuetrack/backups/backup.log 2>&1") | crontab -
```

### Step 21 — UptimeRobot Monitoring

1. Go to uptimerobot.com → sign up (free, 50 monitors)
2. **Add Monitor** for each endpoint:
   - Type: HTTPS, Interval: 5 minutes
   - `https://valuetrack.duckdns.org/api/v1/health`
   - `https://valuetrack-staging.duckdns.org/api/v1/health`
3. Add alert contacts (email or Slack) for downtime notifications

---

## Cost Summary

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

## Files Changed

| File                                                                                                    | Change                                                                                             |
| ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [apps/web/next.config.ts](../apps/web/next.config.ts)                                                   | Rewrite destination uses `API_URL` env var                                                         |
| [apps/mobile/eas.json](../apps/mobile/eas.json)                                                         | Added `EXPO_PUBLIC_API_URL` env per build profile                                                  |
| [apps/forecast/requirements.txt](../apps/forecast/requirements.txt)                                     | Added `statsmodels>=0.14,<1` for ETS models                                                        |
| [package.json](../package.json)                                                                         | Added `pnpm.overrides` to pin `react`, `react-dom`, `@types/react` to `19.2.x` across the monorepo |
| [infrastructure/docker/docker-compose.prod.yml](../infrastructure/docker/docker-compose.prod.yml)       | Created — production overrides                                                                     |
| [infrastructure/docker/docker-compose.staging.yml](../infrastructure/docker/docker-compose.staging.yml) | Created — staging overrides                                                                        |
| [.env.production.example](../.env.production.example)                                                   | Created — prod env template                                                                        |
| [.env.staging.example](../.env.staging.example)                                                         | Created — staging env template                                                                     |
| [.github/workflows/deploy-backend.yml](../.github/workflows/deploy-backend.yml)                         | Created — CI/CD pipeline                                                                           |
| [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml)                             | Created — manual APK builder                                                                       |

---

## Verification Checklist

1. SSH into Oracle VM → `curl http://localhost:3000/api/v1/health` returns `200 OK`
2. `https://valuetrack.duckdns.org/api/v1/health` returns `200 OK` (Caddy TLS working)
3. Vercel web app loads, API calls succeed through Next.js proxy rewrite
4. Download APK from EAS link → install on Android → app connects to correct API
5. Push to `staging` branch → Actions runs all 6 stages → staging VM updated → migrations ran
6. Merge to `master` → Actions runs → prod VM updated → migrations ran

---

## Considerations & Risks

1. **ARM64 Playwright**: `mcr.microsoft.com/playwright:v1.50.0-noble` publishes ARM64 manifests, but confirm the exact tag before the first CI build. If ARM64 is unavailable for that tag, use Chromium from Ubuntu ARM repos instead of Playwright's bundled binary.

2. **ARM Docker builds on GitHub Actions**: x86 runners use QEMU emulation (~3–5× slower). The `api` and `worker` images take longest. Alternative: use the Oracle VM itself as a self-hosted GitHub Actions runner to build natively on ARM64.

3. **Database migrations**: Migrations run automatically as part of every deploy (Stage 5). For production migrations involving destructive schema changes (DROP COLUMN, etc.), add a manual approval gate using GitHub Environments before Stage 5.

4. **Forecast job lock duration**: The forecast worker holds a 2-hour BullMQ lock per job (Prophet MCMC can run 40+ minutes). On the 1-OCPU staging VM this may cause lock timeouts under CPU pressure — monitor job failure rates after first staging deploy.
