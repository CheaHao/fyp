# Deployment Plan: Zero-Cost Staging/Production CI/CD

Deploy everything for **$0/month** using Oracle Cloud Always Free or DigitalOcean (GitHub Student Pack) for the backend, Vercel Free (web), Expo EAS Free (mobile APK), and GitHub Actions Free (CI/CD).

---

## Backend Provider Options

| Provider                               | Cost                | Duration  | RAM            | Notes                                                        |
| -------------------------------------- | ------------------- | --------- | -------------- | ------------------------------------------------------------ |
| **Oracle Cloud Always Free**           | $0                  | Forever   | 18 GB (3 OCPU) | Best long-term; ARM capacity often unavailable in AP-KULAI-2 |
| **DigitalOcean** (GitHub Student Pack) | $0 from $200 credit | ~8 months | 4–8 GB         | Easiest setup; credit from GitHub Student Developer Pack     |

**Use DigitalOcean if:** you have the GitHub Student Pack and want to deploy immediately without waiting for Oracle capacity.

**Use Oracle if:** you want a permanent free deployment after FYP.

Both use identical Docker Compose configuration. Phases 2–5 (Vercel, EAS, CI/CD, hardening) are the same regardless of which provider you choose.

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
│  VM: Oracle Cloud ARM  OR  DigitalOcean Droplet     │
│  Caddy reverse proxy (auto Let's Encrypt HTTPS)     │
│  ├── PostgreSQL 17  (internal only)                 │
│  ├── Redis 7.4      (internal only)                 │
│  ├── NestJS API     (port 3000)                     │
│  ├── BullMQ Worker  (Playwright + Chromium + Xvfb)  │
│  └── Forecast Worker (Python Prophet)               │
└─────────────────────────────────────────────────────┘
```

---

## Phase 1A: Infrastructure (DigitalOcean — Recommended for FYP)

> Use this if you have the **GitHub Student Developer Pack** ($200 DigitalOcean credit).
> Skip to [Phase 1B](#phase-1b-infrastructure-oracle-cloud--free-forever) if you want Oracle instead.

### Step 1 — Claim DigitalOcean Credit

1. Go to education.github.com/pack → sign in with your university GitHub account
2. Find **DigitalOcean** → click **Get access** → follow the link to claim $200 credit
3. Create a DigitalOcean account — the $200 credit is applied automatically

### Step 2 — Create Droplets

1. In DigitalOcean dashboard → **Create → Droplets**
2. Create the **production** Droplet:
   - Region: **Singapore** (`SGP1`) — closest to Malaysia
   - OS: **Ubuntu 24.04 (LTS) x64**
   - Size: **Basic → Regular → 4 GB RAM / 2 vCPU / 80 GB SSD** ($24/month)
   - Authentication: **SSH Key** → add your public key (`C:\Users\cch\.ssh\valuetrack_deploy.pub`)
   - Hostname: `valuetrack-prod`
3. Create the **staging** Droplet (same steps):
   - Size: **Basic → Regular → 2 GB RAM / 1 vCPU / 50 GB SSD** ($12/month)
   - Hostname: `valuetrack-staging`

> Total: ~$36/month from your $200 credit → **~5.5 months free**

### Step 3 — Configure Firewall

In DigitalOcean → **Networking → Firewalls → Create Firewall**:

- Name: `valuetrack-firewall`
- Inbound rules:
  - SSH: port `22`, All IPv4
  - HTTP: port `80`, All IPv4
  - HTTPS: port `443`, All IPv4
- Apply to both Droplets under **Apply to Droplets**

### Step 4 — Set Up DuckDNS

1. Go to duckdns.org → log in with GitHub
2. Create two subdomains:
   - `valuetrack` → paste the **public IP** of the production Droplet
   - `valuetrack-staging` → paste the **public IP** of the staging Droplet

You now have:

- `https://valuetrack.duckdns.org` → prod
- `https://valuetrack-staging.duckdns.org` → staging

### Step 5 — Install Docker on Both Droplets

SSH into each Droplet and run:

```bash
# Must specify the key explicitly — DigitalOcean uses the key you added during Droplet creation
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@<DROPLET_PUBLIC_IP>

# Type "yes" when asked about host authenticity (first connection only)

curl -fsSL https://get.docker.com | sh
# DigitalOcean Droplets default to root — no sudo needed
# If using a non-root user: sudo usermod -aG docker $USER && newgrp docker

# Verify
docker --version
docker compose version
```

Prod IP: `178.128.100.139` (DigitalOcean, logged in as `root`)
Staging IP: `168.144.106.191`

### Step 6 — Install Caddy on Both Droplets

```bash
apt-get update
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | tee /etc/apt/sources.list.d/caddy-stable.list
apt-get update
apt-get install -y caddy
```

### Step 7 — Configure Caddyfile

On the **production** Droplet, edit `/etc/caddy/Caddyfile`:

```caddyfile
valuetrack.duckdns.org {
    reverse_proxy localhost:3000
}
```

On the **staging** Droplet:

```caddyfile
valuetrack-staging.duckdns.org {
    reverse_proxy localhost:3000
}
```

Then on each Droplet:

```bash
systemctl reload caddy
systemctl enable caddy
```

### Step 8 — Create App Directory

```bash
mkdir -p ~/valuetrack
```

### Step 9 — Create `.env` on Each Droplet

Run from the repo root (`D:\dev\valuetrack`) in PowerShell — must specify the SSH key explicitly:

```powershell
cd D:\dev\valuetrack

# Copy to prod
scp -i C:\Users\cch\.ssh\valuetrack_deploy .env.production.example root@178.128.100.139:~/valuetrack/.env

# Copy to staging
scp -i C:\Users\cch\.ssh\valuetrack_deploy .env.staging.example root@168.144.106.191:~/valuetrack/.env
```

**Production Droplet (`178.128.100.139`):**

SSH in and generate 3 secrets — run `openssl rand -hex 32` three times, one per secret:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139

# Run once for each secret — copy each output before running the next
openssl rand -hex 32   # 1st output → POSTGRES_PASSWORD
openssl rand -hex 32   # 2nd output → JWT_SECRET
openssl rand -hex 32   # 3rd output → JWT_REFRESH_SECRET
```

Then edit the `.env` file:

```bash
nano ~/valuetrack/.env
```

Fill in these values (everything else can stay as the template default):

```
POSTGRES_PASSWORD=<1st openssl output>
DATABASE_URL=postgresql://valuetrack:<1st openssl output>@postgres:5432/valuetrack
JWT_SECRET=<2nd openssl output>
JWT_REFRESH_SECRET=<3rd openssl output>
CORS_ORIGINS=https://valuetrack.vercel.app
```

> `DATABASE_URL` and `POSTGRES_PASSWORD` must use the **same password**. The rest of `DATABASE_URL` (`valuetrack` username, `postgres` host, `5432` port, `valuetrack` db name) stays unchanged.

> **What is CORS and why does this matter?**
> CORS (Cross-Origin Resource Sharing) is a browser security rule that blocks web pages from making API calls to a different domain unless that domain explicitly allows it. When your Vercel frontend at `https://valuetrack.vercel.app` calls the API at `https://valuetrack.duckdns.org`, the browser checks if the API's response includes `valuetrack.vercel.app` in its allowed-origins list. If `CORS_ORIGINS` contains the wrong URL (e.g. an old Vercel preview URL), the browser will block the request and you will see: _"Access to fetch ... has been blocked by CORS policy"_. The fix is to set `CORS_ORIGINS` to the exact production URL shown in the Vercel dashboard, then recreate the container — **`docker restart` does NOT apply env changes**, you must use `docker compose up -d`:
>
> ```bash
> cd /root/valuetrack/repo
> docker compose -f infrastructure/docker/docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml --env-file /root/valuetrack/.env up -d --no-build api
> ```

> **Production `.env` location:** The `.env` lives at `/root/valuetrack/.env`. The repo is cloned at `/root/valuetrack/repo/`, and `/root/valuetrack/repo/.env` is a **symlink** pointing to `/root/valuetrack/.env`. Never delete `/root/valuetrack/.env` directly — doing so breaks the symlink and all containers lose their env vars on next restart.

Save: `Ctrl+X` → `Y` → `Enter`

---

**Staging Droplet (`168.144.106.191`):**

Generate 3 **new** secrets — never reuse prod secrets on staging:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@168.144.106.191

openssl rand -hex 32   # 1st output → POSTGRES_PASSWORD (staging)
openssl rand -hex 32   # 2nd output → JWT_SECRET (staging)
openssl rand -hex 32   # 3rd output → JWT_REFRESH_SECRET (staging)
```

Then edit:

```bash
nano ~/valuetrack/.env
```

Fill in:

```
POSTGRES_PASSWORD=<1st openssl output>
DATABASE_URL=postgresql://valuetrack:<1st openssl output>@postgres:5432/valuetrack
JWT_SECRET=<2nd openssl output>
JWT_REFRESH_SECRET=<3rd openssl output>
CORS_ORIGINS=https://valuetrack.vercel.app
```

> For staging, set `CORS_ORIGINS` to the staging Vercel preview URL. Update this value whenever the Vercel URL changes.

Save: `Ctrl+X` → `Y` → `Enter`

### Step 10 — First Manual Deploy

SSH into prod and clone the repo:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
mkdir -p ~/valuetrack
cd ~/valuetrack
```

If the repo is **public**:

```bash
git clone https://github.com/CheaHao/fyp.git repo
```

If the repo is **private** (generate a token at GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) → select `repo` scope):

```bash
git clone https://<your-github-token>@github.com/CheaHao/fyp.git repo
```

Then start the stack:

```bash
cd /root/valuetrack/repo

# The base docker-compose.yml has env_file: ../../.env which resolves relative
# to the compose file location. With the repo at /root/valuetrack/repo, this
# resolves to /root/valuetrack/.env — which already exists. No copy needed.

docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --build

# Run migrations
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  run --rm api npx drizzle-kit migrate

# Verify
curl http://localhost:3000/api/v1/health
curl https://valuetrack.duckdns.org/api/v1/health
```

> **Important:** Always clone into `~/valuetrack/repo` (i.e. run `git clone` from inside `~/valuetrack/`). If the repo ends up elsewhere (e.g. `/root/repo`), the `env_file: ../../.env` path in `docker-compose.yml` will resolve to the wrong location and fail.

Repeat Step 10 on staging (`168.144.106.191`) using `docker-compose.staging.yml` instead of `docker-compose.prod.yml`.

> **Note on docker-compose overrides:** The prod/staging overrides use `ports: !reset []` to remove external Postgres/Redis ports. This syntax requires Docker Compose v2.24+. Verify with `docker compose version` — DigitalOcean Ubuntu 24.04 ships with a recent enough version.

### Step 11 — Configure SMTP and Create First User

The database starts empty — no users exist after first deploy. The register flow requires an email verification code. Without SMTP configured, the code is only printed to the API container logs (not sent to your inbox).

#### Option A — Set up Gmail SMTP (recommended, so real emails are delivered)

1. In your Google Account → **Security → 2-Step Verification** (must be enabled) → **App passwords**
2. Create an app password for "Mail" — you get a 16-character password like `abcd efgh ijkl mnop` (no spaces when pasting)
3. SSH into prod and add to `.env`:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
nano /root/valuetrack/.env
```

Add these lines:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your.gmail@gmail.com
SMTP_PASS=abcdefghijklmnop
EMAIL_FROM=your.gmail@gmail.com
```

Save: `Ctrl+X` → `Y` → `Enter`

Recreate the API container to pick up the new env vars (**`docker restart` does not reload env — always use `docker compose up -d`**):

```bash
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build api
```

Now register through the app — the verification code will arrive in your inbox.

#### Option B — Read the code from logs (no SMTP needed, quick workaround)

If SMTP is not configured, the API logs the verification code instead of emailing it:

1. On the Vercel app, go to the register page and submit your email address
2. SSH into prod and read the log:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
docker logs valuetrack-api --tail 30
```

Look for a line like:

```
[DEV] Verification code for your@email.com: 482910
```

3. Type that 6-digit code into the verification screen on the app to complete registration

#### Useful Docker commands (apply env changes, check logs, restart services)

```bash
# Recreate a single service after editing .env (e.g. api, worker, forecast)
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build api

# Recreate ALL services after editing .env
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build

# View live logs for a service
docker logs valuetrack-api -f
docker logs valuetrack-worker -f
docker logs valuetrack-forecast -f

# View last N lines
docker logs valuetrack-api --tail 50

# Check running containers and their status
docker ps

# Check what env vars a container is actually using
docker inspect valuetrack-api --format '{{range .Config.Env}}{{println .}}{{end}}'

# Restart a service (WARNING: does NOT reload .env — use docker compose up -d instead)
docker restart valuetrack-api
```

---

## Phase 1B: Infrastructure (Oracle Cloud — Free Forever)

> Use this for a permanent free deployment. If Oracle ARM capacity is unavailable in AP-KULAI-2,
> see [deployment-troubleshooting.md](deployment-troubleshooting.md) for the OCI CLI auto-retry approach.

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
CORS_ORIGINS=https://fyp-green-psi.vercel.app        # prod (use actual Vercel deployment URL)
#            https://fyp-green-psi.vercel.app       # staging (same, or use specific preview URL)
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
git clone https://github.com/<your-username>/fyp.git repo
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

| Secret            | Value                                                                        |
| ----------------- | ---------------------------------------------------------------------------- |
| `PROD_SSH_KEY`    | Private key — same file used for both VMs (see below)                        |
| `PROD_HOST`       | `178.128.100.139`                                                            |
| `STAGING_SSH_KEY` | Same private key as `PROD_SSH_KEY` — both VMs share the same key             |
| `STAGING_HOST`    | `168.144.106.191`                                                            |
| `GHCR_TOKEN`      | GitHub Personal Access Token (classic) with `write:packages` scope           |
| `EXPO_TOKEN`      | From expo.dev → Account Settings → Access Tokens                             |

#### SSH Key (`PROD_SSH_KEY` and `STAGING_SSH_KEY`)

Both the production VM (`178.128.100.139`) and staging VM (`168.144.106.191`) are authorized with the **same SSH key**: `C:\Users\cch\.ssh\valuetrack_deploy`. Both secrets get the same private key value.

To get the key content to paste into GitHub:

```powershell
# Run in PowerShell on your local machine
Get-Content C:\Users\cch\.ssh\valuetrack_deploy
```

Copy the **entire output** — from `-----BEGIN OPENSSH PRIVATE KEY-----` to `-----END OPENSSH PRIVATE KEY-----` inclusive — and paste it as the secret value. Do this for both `PROD_SSH_KEY` and `STAGING_SSH_KEY`.

> **Both VMs log in as `root`.** The deploy workflow uses `username: root` for all SSH steps. This is already set correctly in `deploy-backend.yml`. The workflow connects as `root@178.128.100.139` (prod) and `root@168.144.106.191` (staging) — the same way you SSH from your local machine with `ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@<IP>`.

#### GHCR Token (`GHCR_TOKEN`)

This lets GitHub Actions push Docker images to the GitHub Container Registry (GHCR), and lets the VM pull them down during deploy.

1. GitHub → your profile → **Settings → Developer settings → Personal access tokens → Tokens (classic)**
2. Click **Generate new token (classic)**
3. Note: `valuetrack GHCR deploy`
4. Expiration: **No expiration** (or 1 year — you'll need to rotate it if it expires)
5. Scopes: tick **`write:packages`** (this automatically includes `read:packages` and `repo`)
6. Click **Generate token** — copy it immediately (shown only once)
7. Save it as the `GHCR_TOKEN` secret in GitHub

### Step 17 — Backend Deploy Workflow

Already created at [.github/workflows/deploy-backend.yml](../.github/workflows/deploy-backend.yml).

**Trigger:** push to `staging` or `master`

**Pipeline stages:**

| Stage | Job                                                                      | Depends on |
| ----- | ------------------------------------------------------------------------ | ---------- |
| 1     | Lint (`pnpm lint`)                                                       | —          |
| 2     | Build 3 Docker images for `linux/amd64` (DigitalOcean x64)               | Stage 1    |
| 3     | Push to GHCR as `ghcr.io/<owner>/valuetrack-<service>:<env>-<sha>`       | Stage 2    |
| 4     | SSH → pull GHCR images, tag as `valuetrack-*:latest`, `docker compose up -d --no-build` | Stage 3    |
| 5     | SSH → `docker run --rm --network docker_valuetrack-net` migration container | Stage 4    |
| 6     | SSH → `curl localhost:3000/api/v1/health` (retries for 60s)              | Stage 5    |

Push to `staging` deploys to the staging VM. Push to `master` deploys to the production VM.

> **Migrations note:** The app does not auto-run migrations on startup. Stage 5 runs them explicitly after the containers are up and before declaring the deploy healthy.
>
> Migrations run via `docker run --rm` (not `docker compose run`) to avoid depending on the compose project context. Several gotchas were discovered and fixed during initial pipeline setup:
>
> | Problem | Root cause | Fix applied |
> |---------|-----------|-------------|
> | `drizzle.config.json not found` | `npx drizzle-kit` defaults to `drizzle.config.json`; config is `.ts` which can't run without a TypeScript compiler in the production image | Created `apps/api/drizzle.config.migrate.js` (plain JS) copied into the image |
> | `Please install latest version of drizzle-orm` | `npx` downloads latest `drizzle-kit` (0.31.x) incompatible with `drizzle-orm@0.40` in the image | Use local binary `/app/apps/api/node_modules/.bin/drizzle-kit` with `NODE_PATH` set |
> | `network valuetrack-net not found` | Docker Compose prefixes network names with the project name — actual name is `docker_valuetrack-net` (compose was invoked from `infrastructure/docker/`) | Changed to `--network docker_valuetrack-net` |
> | `password authentication failed` | `docker run --env-file` does not support `#` comments in `.env` files — comment lines are parsed as variable names, corrupting values | Extract `DATABASE_URL` explicitly: `grep '^DATABASE_URL=' .env \| cut -d'=' -f2-` and pass via `-e DATABASE_URL=...` |
> | `type "user_role" already exists` | DB was set up manually before CI/CD existed — `drizzle.__drizzle_migrations` table was absent so drizzle tried to re-run all migrations | Manually seeded `drizzle.__drizzle_migrations` with SHA-256 hashes of all 23 existing migration files |
>
> **Hotfix conflict gotcha:** If you edit files directly on the server (e.g. `sed -i` to patch a config as a live hotfix), `git pull` in the deploy step will fail with `error: Your local changes would be overwritten by merge`. The workflow uses `git reset --hard origin/<branch>` instead of `git pull` so it always discards server-side edits and applies the repo version. **Rule: never treat the server repo as the source of truth — always commit changes locally and let CI deploy them.**

> **How the VM gets new code without rebuilding:**
>
> Building Docker images (compiling TypeScript, installing dependencies) is CPU/RAM intensive. The worker image alone is ~4.9 GB. Doing this on the VM would take 10–20 minutes and risk running out of memory. Instead, the pipeline splits the work:
>
> 1. **GitHub Actions builds** the image on GitHub's servers (7 GB RAM, fast internet) — this is the full compile + package step
> 2. **Pushes the built image** to GHCR tagged as `ghcr.io/cheahao/valuetrack-api:prod-<sha>`
> 3. **SSHes into the VM** and runs:
>    ```bash
>    docker pull ghcr.io/cheahao/valuetrack-api:prod-<sha>  # download pre-built image
>    docker tag  ghcr.io/cheahao/valuetrack-api:prod-<sha> valuetrack-api:latest
>    docker compose up -d --no-build                        # restart using the tagged image
>    ```
>
> `--no-build` tells docker compose to skip building entirely and use whatever image is already tagged `valuetrack-api:latest` on the VM. Since we just pulled and re-tagged it, the VM gets the new code in ~1 minute without compiling anything.
>
> The `image: valuetrack-api:latest` line in `docker-compose.yml` is what makes `--no-build` work — compose knows which local image to use instead of trying to build from source.
>
> ```
> git push master
>     │
>     ▼
> GitHub Actions (build — ~5 min)
>     │  compile TypeScript, install deps, build image
>     │  push → ghcr.io/cheahao/valuetrack-api:prod-abc1234
>     │
>     ▼
> prod VM (deploy — ~1 min)
>     │  docker pull  → download pre-built image from GHCR
>     │  docker tag   → rename to valuetrack-api:latest
>     │  docker compose up -d --no-build  → restart container
>     │  drizzle-kit migrate              → apply DB migrations
>     │  curl /health                     → verify API is up
>     ▼
> New code is live
> ```

### Step 18 — Create GitHub Environments

The workflow references two environments by name. They must exist in GitHub or the deploy job will fail.

Go to your GitHub repo → **Settings → Environments → New environment** and create:

| Environment name | Purpose                              |
| ---------------- | ------------------------------------ |
| `production`     | Used when pushing to `master` branch |
| `staging`        | Used when pushing to `staging` branch |

No protection rules or secrets needed — create them empty.

> **Note on Vercel environments:** Vercel auto-creates environments like `Preview – valuetrack`, `Production – valuetrack`, `Production – fyp-web`, etc. These are separate from the two you create above and can be ignored. Only `production` and `staging` (exact lowercase names) matter for the deploy workflow.

> **GHCR packages:** The packages (`valuetrack-api`, `valuetrack-worker`, `valuetrack-forecast`) appear at `github.com/CheaHao` → **Packages** only after the first successful pipeline run. You do not need to create them manually — the workflow creates them on first push. After they appear, you can set their visibility to Private if desired, but the default works fine.

### Step 19 — Mobile Build Workflow

Already created at [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml).

**Trigger:** manual (`workflow_dispatch`) with a `profile` input (`production` or `preview`)

Run from GitHub: **Actions → Build Mobile APK → Run workflow → select profile**.

### Step 21 — Branch Strategy

```
feature/xxx  ──PR──▶  staging  ──auto-deploy──▶  staging VM + Vercel preview
                         │
                       ──PR──▶  master  ──auto-deploy──▶  prod VM + Vercel production
```

---

## Phase 5: Hardening

### Step 22 — Nightly Database Backups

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

### Step 23 — UptimeRobot Monitoring

1. Go to uptimerobot.com → sign up (free, 50 monitors)
2. **Add Monitor** for each endpoint:
   - Type: HTTPS, Interval: 5 minutes
   - `https://valuetrack.duckdns.org/api/v1/health`
   - `https://valuetrack-staging.duckdns.org/api/v1/health`
3. Add alert contacts (email or Slack) for downtime notifications.

---

## Cost Summary

### Option A — DigitalOcean (GitHub Student Pack)

| Component                            | Service                        | Cost                   |
| ------------------------------------ | ------------------------------ | ---------------------- |
| API + Worker + Forecast + DB + Redis | DigitalOcean $24/month Droplet | from $200 credit       |
| Staging VM                           | DigitalOcean $12/month Droplet | from $200 credit       |
| Web (Next.js)                        | Vercel Free                    | **$0**                 |
| Mobile (APK)                         | Expo EAS Free (30 builds/mo)   | **$0**                 |
| CI/CD                                | GitHub Actions (2000 min/mo)   | **$0**                 |
| HTTPS                                | Let's Encrypt via Caddy        | **$0**                 |
| DNS                                  | DuckDNS                        | **$0**                 |
| Docker Registry                      | GHCR                           | **$0**                 |
| **Total**                            |                                | **$0 for ~5.5 months** |

Credit runs out after ~5.5 months ($36/month × 5.5 ≈ $200). After that: $36/month.

### Option B — Oracle Cloud Always Free

| Component                            | Service                      | Cost                 |
| ------------------------------------ | ---------------------------- | -------------------- |
| API + Worker + Forecast + DB + Redis | Oracle Cloud Always Free     | **$0**               |
| Web (Next.js)                        | Vercel Free                  | **$0**               |
| Mobile (APK)                         | Expo EAS Free (30 builds/mo) | **$0**               |
| CI/CD                                | GitHub Actions (2000 min/mo) | **$0**               |
| HTTPS                                | Let's Encrypt via Caddy      | **$0**               |
| DNS                                  | DuckDNS                      | **$0**               |
| Docker Registry                      | GHCR                         | **$0**               |
| **Total**                            |                              | **$0/month forever** |

Optional (either option): custom domain ~$12/year, Google Play $25 one-time, Apple Developer $99/year.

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
| [.github/workflows/deploy-backend.yml](../.github/workflows/deploy-backend.yml)                                             | Created — CI/CD pipeline; fixed `username: root`, image tagging strategy                          |
| [.github/workflows/build-mobile.yml](../.github/workflows/build-mobile.yml)                                                 | Created — manual APK builder                                                                       |
| [infrastructure/docker/docker-compose.yml](../infrastructure/docker/docker-compose.yml)                                     | Added `image:` names to api/worker/forecast so CI pulled images are used with `--no-build`        |
| [apps/api/src/workers/processors/ingestion.processor.ts](../apps/api/src/workers/processors/ingestion.processor.ts)         | Set `lockDuration: 14_400_000` — prevents BullMQ stall detection from re-queuing long scrape jobs |
| [apps/api/src/workers/worker.module.ts](../apps/api/src/workers/worker.module.ts)                                           | Set `attempts: 0` for ingestion queue — disables auto-retry on stall/failure                      |

---

## Verification Checklist

1. SSH into VM → `curl http://localhost:3000/api/v1/health` returns `200 OK`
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
