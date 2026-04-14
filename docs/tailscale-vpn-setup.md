# Tailscale VPN Setup

Tailscale creates a private network between your PC and the Droplets so you can access internal services (pgAdmin, RedisInsight) directly in your browser — no SSH tunnels needed.

**Prod Tailscale IP:** `100.105.131.118`

---

## Problem: How to Access pgAdmin on Production

pgAdmin and RedisInsight run inside Docker on the Droplet. The question was: how do you access them from your PC?

### Initial Approach — SSH Tunnel

The first working solution was an SSH tunnel:

```powershell
ssh -i C:\Users\cch\.ssh\valuetrack_deploy -L 5050:localhost:5050 root@178.128.100.139
```

This forwards `localhost:5050` on your PC through the SSH connection to `localhost:5050` on the Droplet. Open `http://localhost:5050` in your browser and you're connected to the live production database.

**It works, but has friction:**
- Must open a separate PowerShell window and keep it open every time
- If the window closes, the tunnel drops and pgAdmin disconnects
- Must remember to run the command before opening the browser

### Question: Is There a Better Way?

The goal was to open `http://<droplet-ip>:5050` directly without a tunnel. Three options were considered:

**Option 1 — Open port 5050 in the DigitalOcean firewall publicly**
Rejected immediately. Anyone on the internet could try to brute-force the pgAdmin login. Never expose database UIs publicly.

**Option 2 — Bind the Docker port to the Tailscale IP only in docker-compose**
Attempted. The plan was to change `docker-compose.prod.yml` to bind pgAdmin to `100.105.131.118:5050` instead of `0.0.0.0:5050`.

Three attempts failed:

- **Attempt 1:** Added `ports: - '100.105.131.118:5050:5050'` to the prod override. Docker Compose merged it with the base `5050:5050` binding — both `0.0.0.0:5050` AND `100.105.131.118:5050` were bound. Opening firewall to Tailscale IP would also expose it publicly via `0.0.0.0`.

- **Attempt 2:** Used `ports: !reset` followed by the new binding on the next line. Docker Compose treated this as `!reset []` (clear all) — no port was bound at all. pgAdmin became unreachable entirely.

- **Attempt 3:** Used `ports: !reset ['100.105.131.118:5050:5050']` (inline list). Docker Compose still cleared all ports without applying the replacement. Same result — unreachable.

Conclusion: Docker Compose's `!reset` tag only supports clearing (`!reset []`), not replacing with a new value. Cannot control which IP Docker binds to from the compose override alone.

**Option 3 — Use iptables to restrict ports 5050/5540 to the Tailscale subnet**
This was the correct approach. Docker still binds to `0.0.0.0:5050`, but iptables rules at the OS level drop any connection to port 5050 that does NOT come from the Tailscale subnet (`100.64.0.0/10`). The DigitalOcean firewall also blocks 5050 from the public internet — double protection.

Result: `http://100.105.131.118:5050` opens directly in the browser with no tunnel.

---

## Why Tailscale (Not Just iptables)

iptables alone would restrict access to the Tailscale subnet, but you still need Tailscale running on your PC to have an IP in that subnet. Tailscale is the VPN that:

1. Gives your PC a `100.x.x.x` IP address in the same private network as the Droplet
2. Gives the Droplet a permanent `100.105.131.118` IP that never changes (unlike the public IP which could change if the Droplet is recreated)
3. Encrypts all traffic between your PC and the Droplet (WireGuard protocol)

This is industry standard — companies use Tailscale (or similar VPNs) so internal tools are only accessible from within the private network. The alternative at larger companies is a corporate VPN (Cisco, Palo Alto) or zero-trust access (Cloudflare Access, Google BeyondCorp) — same concept, more complexity.

---

## How It Works

```
Your PC (Tailscale) ──── Tailscale network ──── Prod Droplet (Tailscale IP: 100.105.131.118)
                                                    │
                                                    ├── port 5050 (pgAdmin)      ← Tailscale only (iptables)
                                                    ├── port 5540 (RedisInsight) ← Tailscale only (iptables)
                                                    ├── port 443 (HTTPS API)     ← public
                                                    └── port 22  (SSH)           ← public
```

iptables rules allow ports 5050 and 5540 only from `100.64.0.0/10` (Tailscale subnet). All other sources are dropped. The DigitalOcean firewall independently blocks these ports from the public internet — defense in depth.

---

## Setup (Already Done for Prod)

### On the Droplet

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
apt-get install -y iptables-persistent
netfilter-persistent save
```

### On Windows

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

**Step 2 — Open in browser** (Tailscale must be running in system tray):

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

> **If you get "password authentication failed":** The postgres user password may not match `.env` — this happens when the container was first created before the password was set. Fix:
> ```bash
> ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
> docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -c \
>   "ALTER USER valuetrack WITH PASSWORD '8edcc2ccbacf8a644db8099d8d88874233b13a23ca4789899c1121cea12cd790';"
> ```
> Then retry in pgAdmin. Root cause: PostgreSQL initializes the user password from `POSTGRES_PASSWORD` at first container startup. If the container was created before the correct password was in `.env`, it used whatever default was there. `ALTER USER` syncs it manually.

**Step 3 — Stop pgAdmin when done** (no reason to leave the database UI running 24/7):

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

**Add Redis connection** (first time only):
- Click **Add Redis Database**
- Host: `redis`
- Port: `6379`
- Name: `valuetrack-prod`
- No password
- Click **Add Redis Database**

**Stop when done:**

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
docker stop valuetrack-redisinsight && docker rm valuetrack-redisinsight
```

---

## SSH Still Uses the Key

Tailscale provides direct access to internal ports but SSH still requires your key. Use either IP:

```powershell
# Via public IP
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139

# Via Tailscale IP (works even if public IP changes, more reliable)
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@100.105.131.118
```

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
