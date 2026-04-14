# Tailscale VPN Setup

Tailscale creates a private network between your PC and the Droplets so you can access internal services (pgAdmin, RedisInsight) directly in your browser — no SSH tunnels needed.

**Prod Tailscale IP:** `100.105.131.118`

---

## Why Tailscale

DigitalOcean firewall only allows ports 22, 80, and 443 publicly. Internal admin tools (pgAdmin on 5050, RedisInsight on 5540) are intentionally blocked from the public internet.

Without Tailscale, you'd need an SSH tunnel every time:
```powershell
ssh -i C:\Users\cch\.ssh\valuetrack_deploy -L 5050:localhost:5050 root@178.128.100.139
# then open http://localhost:5050
```

With Tailscale + iptables, you open the browser directly:
```
http://100.105.131.118:5050
```

This is industry standard — companies use Tailscale (or similar VPNs like WireGuard) so internal tools are only accessible from within the private network.

---

## How It Works

```
Your PC (Tailscale) ──── Tailscale network ──── Prod Droplet (Tailscale IP: 100.105.131.118)
                                                    │
                                                    ├── port 5050 (pgAdmin)   ← accessible from Tailscale only
                                                    ├── port 5540 (RedisInsight) ← accessible from Tailscale only
                                                    ├── port 443 (HTTPS API)  ← public
                                                    └── port 22  (SSH)        ← public
```

iptables rules on the Droplet allow ports 5050 and 5540 only from the Tailscale subnet (`100.64.0.0/10`). Requests from any other IP are dropped.

---

## Setup (Already Done)

### Prod Droplet

```bash
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
# Open the printed URL in browser → log in with Google/GitHub
```

iptables rules (already applied, persist across reboots via `iptables-persistent`):

```bash
iptables -I INPUT -p tcp --dport 5050 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5050 ! -s 100.64.0.0/10 -j DROP
iptables -I INPUT -p tcp --dport 5540 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5540 ! -s 100.64.0.0/10 -j DROP
netfilter-persistent save
```

### Windows PC

1. Download from **tailscale.com/download/windows** and install
2. Click the Tailscale tray icon → **Log in** → use the **same Google/GitHub account** as the Droplet
3. Both devices appear in your Tailscale admin at **login.tailscale.com**

---

## Accessing pgAdmin (Production Database)

**Step 1 — Start pgAdmin** (if not already running):

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  --profile debug \
  up -d pgadmin
```

**Step 2 — Open in browser** (no tunnel needed — Tailscale must be running on your PC):

```
http://100.105.131.118:5050
```

**pgAdmin login:**
- Email: `admin@valuetrack.dev`
- Password: `admin`

**Add PostgreSQL server** (first time only):
- Right-click **Servers → Register → Server**
- **General tab** → Name: `valuetrack-prod`
- **Connection tab:**
  - Host: `postgres`
  - Port: `5432`
  - Database: `valuetrack`
  - Username: `valuetrack`
  - Password: `8edcc2ccbacf8a644db8099d8d88874233b13a23ca4789899c1121cea12cd790`

> **If you get "password authentication failed":** The postgres user password may not match `.env` (this happens when the container was first created with a different password). Fix by running:
> ```bash
> ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
> docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -c \
>   "ALTER USER valuetrack WITH PASSWORD '8edcc2ccbacf8a644db8099d8d88874233b13a23ca4789899c1121cea12cd790';"
> ```
> Then retry the connection in pgAdmin.

**Step 3 — Stop pgAdmin when done:**

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
docker stop valuetrack-pgadmin && docker rm valuetrack-pgadmin
```

---

## Accessing RedisInsight (Queue Monitor)

**Start RedisInsight:**

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  --profile debug \
  up -d redisinsight
```

**Open in browser:**

```
http://100.105.131.118:5540
```

Connect to Redis at `redis:6379` (no password).

---

## SSH Still Uses the Key

Tailscale provides direct access to internal ports but SSH still requires your key. Use either IP — they both work:

```powershell
# Via public IP
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139

# Via Tailscale IP (works even if public IP changes)
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@100.105.131.118
```

The Tailscale IP (`100.105.131.118`) is permanent and never changes, making it more reliable than the public IP.

---

## Adding Staging Droplet to Tailscale (When Staging is Deployed)

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@168.144.106.191
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up
# Open the printed URL and log in with the same account
tailscale ip -4   # note the Tailscale IP

# Apply the same iptables rules
iptables -I INPUT -p tcp --dport 5050 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5050 ! -s 100.64.0.0/10 -j DROP
iptables -I INPUT -p tcp --dport 5540 -s 100.64.0.0/10 -j ACCEPT
iptables -I INPUT -p tcp --dport 5540 ! -s 100.64.0.0/10 -j DROP
apt-get install -y iptables-persistent
netfilter-persistent save
```

Staging uses `docker-compose.staging.yml` which keeps pgAdmin and RedisInsight running by default — no `--profile debug` needed.

---

## Tailscale Free Tier

| Limit | Value |
|---|---|
| Devices | 3 (your PC + prod + staging = exactly 3) |
| Bandwidth | Unlimited |
| Cost | $0 |
