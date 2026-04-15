# Staging Remaining Setup

**Date checked:** 2026-04-15  
**Staging Droplet IP:** `168.144.106.191`  
**Tailscale IP:** `100.110.207.22`

---

## Current State (as of 2026-04-15)

| Item | Status |
|---|---|
| Docker installed | ✅ Done |
| Repo at `~/valuetrack/repo` | ✅ Done — on `19ed847` (master) |
| App images built | ✅ Done — `api`, `worker`, `forecast` all built |
| All containers running | ✅ Done — all 7 containers up (api, worker, forecast, postgres, redis, pgadmin, redisinsight) |
| `.env` file | ✅ Done — `~/valuetrack/.env` with symlink from repo |
| Caddy configured | ✅ Done — `valuetrack-staging.duckdns.org` → `localhost:3000` |
| Tailscale installed & authenticated | ✅ Done — IP `100.110.207.22` |
| iptables rules applied & persisted | ✅ Done — pgAdmin (5050) and RedisInsight (5540) restricted to Tailscale subnet only |
| Stores CSV staged | ✅ Done — 175 rows at `/tmp/stores.csv` (copied from prod) |
| Database migrations run | ✅ Done — all 22 migrations applied, 31 tables created |
| Supermarkets seeded | ✅ Done — 5 rows (Jaya Grocer, Lotus's, Mydin, AEON, Pandan) |
| Stores imported | ✅ Done — 175 rows copied from prod |
| Admin user created | ✅ Done — `admin@valuetrack.dev` / `Admin1234!` |
| API health check | ✅ Done — `{"status":"ok","db":true,"redis":true}` |
| Vercel staging frontend | ✅ Done — `https://valuetrack-staging.vercel.app` (tracks `staging` branch) |
| CORS configured | ✅ Done — staging API allows `https://valuetrack-staging.vercel.app` |

---

## Step 1 — SSH into Staging

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@168.144.106.191
```

---

## Step 2 — Check and Create `.env`

Check whether a `.env` file already exists:

```bash
ls -la ~/valuetrack/
ls -la ~/valuetrack/repo/
```

If `~/valuetrack/.env` does not exist, create it from the staging example:

```bash
cp ~/valuetrack/repo/.env.staging.example ~/valuetrack/.env
```

Then generate secrets and fill in values:

```bash
openssl rand -hex 32   # 1st → POSTGRES_PASSWORD
openssl rand -hex 32   # 2nd → JWT_SECRET
openssl rand -hex 32   # 3rd → JWT_REFRESH_SECRET
```

```bash
nano ~/valuetrack/.env
```

Fill in at minimum:

```
POSTGRES_PASSWORD=<1st output>
DATABASE_URL=postgresql://valuetrack:<1st output>@postgres:5432/valuetrack
JWT_SECRET=<2nd output>
JWT_REFRESH_SECRET=<3rd output>
CORS_ORIGINS=https://fyp-green-psi.vercel.app
JAYA_GROCER_SUPERMARKET_ID=<see Step 8>
LOTUS_SUPERMARKET_ID=<see Step 8>
AEON_SUPERMARKET_ID=<see Step 8>
MYDIN_SUPERMARKET_ID=<see Step 8>
PANDAN_SUPERMARKET_ID=<see Step 8>
```

> **Important:** Never reuse production secrets on staging. Generate fresh ones.

After creating `~/valuetrack/.env`, create a symlink so Docker Compose can find it from the repo working directory (Compose looks for `.env` in the current directory by default):

```bash
ln -s /root/valuetrack/.env /root/valuetrack/repo/.env
```

---

## Step 3 — Check Caddy

Verify Caddy is installed and configured:

```bash
caddy version
cat /etc/caddy/Caddyfile
```

If Caddy is not installed:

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

The Caddyfile should contain:

```caddyfile
valuetrack-staging.duckdns.org {
    reverse_proxy localhost:3000
}
```

If the content is wrong:

```bash
nano /etc/caddy/Caddyfile
systemctl reload caddy
systemctl enable caddy
```

---

## Step 4 — Build and Start Containers

The forecast image build includes CmdStan compilation (~40 minutes on 1 vCPU). Run with `nohup` so the build continues even if SSH disconnects:

```bash
cd /root/valuetrack/repo

nohup docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.staging.yml \
  --env-file /root/valuetrack/.env \
  up -d --build \
  > /root/docker-build.log 2>&1 &

echo "Build started. PID: $!"
```

Monitor build progress (from a separate SSH session or after reconnecting):

```bash
tail -f /root/docker-build.log
```

When it completes, verify containers are up:

```bash
docker ps
```

Expected running containers:
- `valuetrack-api`
- `valuetrack-worker`
- `valuetrack-forecast`
- `valuetrack-postgres`
- `valuetrack-redis`
- `valuetrack-pgadmin` (staging keeps this running by default — no `--profile debug` needed)
- `valuetrack-redisinsight` (same — staging keeps this running by default)

---

## Step 5 — Run Database Migrations

```bash
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.staging.yml \
  --env-file /root/valuetrack/.env \
  run --rm api npx drizzle-kit migrate
```

---

## Step 6 — Verify API is Running

```bash
curl http://localhost:3000/api/v1/health
curl https://valuetrack-staging.duckdns.org/api/v1/health
```

Both should return `{"status":"ok"}`.

---

## Step 7 — Set Up Tailscale

Tailscale gives direct browser access to pgAdmin and RedisInsight on staging without SSH tunnels.

```bash
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
# Open the printed URL in browser → log in with the SAME Google/GitHub account used for prod
tailscale ip -4   # note this IP — it is the staging Tailscale IP
```

Apply iptables rules to restrict pgAdmin/RedisInsight to Tailscale subnet only:

```bash
iptables -I INPUT -p tcp --dport 5050 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5050 ! -s 100.64.0.0/10 -j DROP
iptables -I INPUT -p tcp --dport 5540 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5540 ! -s 100.64.0.0/10 -j DROP
apt-get install -y iptables-persistent
netfilter-persistent save
```

After this, open pgAdmin in your browser at `http://<staging-tailscale-ip>:5050`.

**pgAdmin login:**
- Email: `admin@valuetrack.dev`
- Password: `admin`

**Add PostgreSQL server** (first time only):
- Host: `postgres`, Port: `5432`, Database: `valuetrack`, Username: `valuetrack`, Password: `valuetrack`

---

## Step 8 — Seed Supermarkets

Insert the same supermarket rows as production (using the same UUIDs so they match the `.env` values):

```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack
```

```sql
INSERT INTO supermarkets (supermarket_id, name, website_url, is_active) VALUES
  ('3bf3cdaf-ec18-4b8f-95b6-95568f581ee9', 'Jaya Grocer', 'https://jayagrocer.com', true),
  ('84adff98-2239-494d-9691-ac94f8041b48', 'Lotus''s', 'https://www.lotuss.com.my', true),
  ('a0363cab-65b1-4d5a-a2f7-bc85db0de296', 'Mydin', 'https://www.mydin.my', true),
  ('872ac28c-035b-4e62-91b6-1be41cecb2c9', 'AEON', 'https://myaeon2go.com', true),
  ('d4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f', 'Pandan', 'https://pandan-jb.estore.midas.com.my', true);
```

Now update the `.env` with these UUIDs:

```
JAYA_GROCER_SUPERMARKET_ID=3bf3cdaf-ec18-4b8f-95b6-95568f581ee9
LOTUS_SUPERMARKET_ID=84adff98-2239-494d-9691-ac94f8041b48
AEON_SUPERMARKET_ID=872ac28c-035b-4e62-91b6-1be41cecb2c9
MYDIN_SUPERMARKET_ID=a0363cab-65b1-4d5a-a2f7-bc85db0de296
PANDAN_SUPERMARKET_ID=d4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f
```

Recreate the worker to pick up the new supermarket IDs:

```bash
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.staging.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build --force-recreate worker
```

Verify adapters registered with real UUIDs:

```bash
docker logs valuetrack-worker --tail 10
```

Should show lines like:
```
Registered adapter: jaya-grocer (3bf3cdaf-ec18-4b8f-95b6-95568f581ee9)
Registered adapter: lotus (84adff98-2239-494d-9691-ac94f8041b48)
Registered adapter: aeon (872ac28c-035b-4e62-91b6-1be41cecb2c9)
Registered adapter: mydin (a0363cab-65b1-4d5a-a2f7-bc85db0de296)
Registered adapter: pandan (d4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f)
```

---

## Step 9 — Copy Stores Table from Production

Export from prod:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack \
  -c "\COPY stores TO '/tmp/stores.csv' CSV HEADER"
docker cp valuetrack-postgres:/tmp/stores.csv /tmp/stores.csv
exit
```

Copy to staging and import:

```powershell
# On your local machine (PowerShell)
scp -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139:/tmp/stores.csv C:\Temp\stores.csv
scp -i C:\Users\cch\.ssh\valuetrack_deploy C:\Temp\stores.csv root@168.144.106.191:/tmp/stores.csv
```

```bash
# Back on staging
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@168.144.106.191
docker cp /tmp/stores.csv valuetrack-postgres:/tmp/stores.csv
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack \
  -c "\COPY stores FROM '/tmp/stores.csv' CSV HEADER"
```

---

## Step 10 — Create Admin User

Insert the admin account directly (no email verification needed):

```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack
```

```sql
-- Get the bcrypt hash of 'Admin1234!' 
-- Use the same hash as production (or generate a new one)
INSERT INTO users (user_id, email, password_hash, role, is_verified, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'admin@valuetrack.dev',
  '$2b$12$YOUR_HASH_HERE',
  'admin',
  true,
  NOW(),
  NOW()
);
```

To generate the bcrypt hash without shell interpolation issues, write it to a file first:

```bash
# Write SQL to a file inside the postgres container
docker exec -i valuetrack-postgres bash -c "cat > /tmp/insert_admin.sql" << 'SQLEOF'
INSERT INTO users (user_id, email, password_hash, role, is_verified, created_at, updated_at)
VALUES (
  gen_random_uuid(),
  'admin@valuetrack.dev',
  '$2b$12$eXam2e4UzEpR8GBOlEb8qOx5SovBbFAT4HyY.b2cNs9XsU.Fqw/Eq',
  'admin',
  true,
  NOW(),
  NOW()
);
SQLEOF

docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -f /tmp/insert_admin.sql
```

> **Note:** The hash above is from production for `Admin1234!`. If the production hash is different, use that one.

---

## Step 11 — Verify End-to-End

1. Check API health: `curl https://valuetrack-staging.duckdns.org/api/v1/health`
2. Log in on the Vercel staging preview URL with `admin@valuetrack.dev` / `Admin1234!`
3. Trigger a manual ingestion job from the admin UI
4. After ~1 minute, check the database:

```sql
SELECT COUNT(*) FROM products;
SELECT COUNT(*) FROM product_listings;
SELECT COUNT(*) FROM current_prices;
```

---

## Summary Checklist

- [ ] `.env` created at `~/valuetrack/.env` with real secrets
- [ ] Symlink created: `~/valuetrack/repo/.env` → `~/valuetrack/.env`
- [ ] Caddy configured and running with `valuetrack-staging.duckdns.org`
- [ ] `docker compose up -d --build` completed (all 5 app containers running)
- [ ] Database migrations run
- [ ] API health check passes at `https://valuetrack-staging.duckdns.org/api/v1/health`
- [ ] Tailscale installed and authenticated
- [ ] iptables rules applied and persisted
- [ ] Supermarkets seeded (5 rows)
- [ ] Supermarket UUIDs set in `.env`, worker recreated, adapters show real UUIDs in logs
- [ ] Stores table copied from production
- [ ] Admin user created
- [ ] Manual ingestion job runs and saves products to database
