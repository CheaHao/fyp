# Bug: Worker OOM-Killed Mid-Scrape

**Date:** 2026-04-16
**Symptom:** `valuetrack-worker` container crashed repeatedly during ingestion runs, leaving a stale `active: 1` job in the BullMQ `ingestion` queue. Canonical products (`products` table) were not being populated despite `discovered_products` filling up normally.

---

## Observed Symptoms

1. **BullMQ queue stuck** — `redis-cli LLEN bull:ingestion:active` returned `1` with the worker idle. The job was never completed or failed; it just disappeared from the worker's perspective.
2. **Worker logs showed Redis `ETIMEDOUT` errors** immediately before a hard `Killed` line — not a graceful shutdown, not an uncaught exception.
3. **Worker restarted cleanly** (Docker `restart: unless-stopped`) with no job logs after startup — it was waiting for new jobs, unaware of the stuck active one.
4. **`discovered_products` filling but `products` table empty** — the scraping phase completed on some runs but the seed phase (which creates canonical products) never ran.

---

## Investigation Process

### Step 1 — Read the worker logs

```
docker logs valuetrack-worker --tail 100
```

Key findings:
- Previous process (PID 12) was scraping Pandan products at 1:40 AM when it died.
- The last lines before death were three consecutive Redis `ETIMEDOUT` errors, followed by `Killed` — the Linux OOM killer signal, not a Node.js exception or a Docker stop.
- New process (PID 11) started cleanly at 2:47 AM with all adapters registered but no job activity.

The `Killed` keyword is unambiguous — it is the kernel's OOM killer terminating the process, not a crash or signal from the application.

### Step 2 — Check VM memory and container stats

```
free -h
docker stats --no-stream
```

Findings:
- VM total RAM: **3.8 GB**
- VM swap: **0 B** — no swap at all
- Running containers at the time:
  - `valuetrack-pgadmin`: 264 MB
  - `valuetrack-redisinsight`: 143 MB
  - `valuetrack-worker`: ~217 MB idle (much higher during scraping)
  - `valuetrack-api`: 104 MB
  - `valuetrack-forecast`: 87 MB
  - `valuetrack-postgres`: 62 MB
  - `valuetrack-redis`: 13 MB

Idle total: ~890 MB. During a scrape the worker grows significantly — it holds the full scraped product set in memory across 5 parallel adapters, plus a Chromium browser process for AEON (DataDome bypass), plus Xvfb.

### Step 3 — Check the kernel OOM log

```
dmesg | grep -i 'oom\|killed\|out of memory'
```

The kernel log showed three separate OOM kill events, all targeting the worker's `node` process:

```
Out of memory: Killed process 359062 (node) total-vm:14253792kB, anon-rss:2491408kB
Out of memory: Killed process 625966 (node) total-vm:14143960kB, anon-rss:2360356kB
Out of memory: Killed process 638513 (node) total-vm:14142084kB, anon-rss:2363092kB
```

The worker's RSS at kill time was consistently **~2.4 GB**. With the other containers consuming ~670 MB at idle, total usage exceeded 3.8 GB and the kernel killed the largest process.

### Step 4 — Find why the heap was allowed to grow to 2.4 GB

Checked `Dockerfile.worker` CMD:

```
node --max-old-space-size=8192 dist/worker.js
```

The Node.js heap was set to **8192 MB (8 GB)**. This means Node.js's garbage collector doesn't apply back-pressure until the heap reaches 8 GB. On a 3.8 GB VM, the kernel OOM killer fires at ~2.4 GB before V8's GC ever tries to reclaim memory.

Checked `docker-compose.prod.yml`:

```yaml
worker:
  deploy:
    resources:
      limits:
        memory: 10g
```

The Docker memory limit was **10 GB** — again sized for the original Oracle Cloud 18 GB VM that was never provisioned. The actual VM is a 3.8 GB DigitalOcean droplet. Docker's cgroup memory limit of 10 GB is larger than the physical RAM, so it never triggers; the kernel OOM killer acts first.

### Step 5 — Identify why pgAdmin and RedisInsight were running in prod

`docker-compose.prod.yml` adds `profiles: [debug]` to pgAdmin and redisinsight, which is correct — but the containers were already running from a prior `docker compose up` before the profiles override was in effect, or they were started manually during debugging and never removed. They were consuming ~400 MB with no production purpose.

### Step 6 — Trace why canonical products weren't being populated

Reading `ingestion.processor.ts` and `ingestion.service.ts`:

The pipeline has two phases:
1. **Ingestion job** — scrapes all adapters, writes matched products to `current_prices`/`price_histories`, writes unmatched products to `discovered_products`. Returns `discoveredNew` count.
2. **Seed job** — auto-chained from `onCompleted` only if `discoveredNew > 0`. Reads the in-memory `scrapeCache` (a `Map` on the worker process) and runs `ProductSeedingService.seedAll()` to create canonical `products` and `product_listings` records.

When the worker was OOM-killed:
- The ingestion job was mid-run and never completed.
- `onCompleted` never fired → no seed job was ever enqueued.
- The `scrapeCache` (in-memory) was wiped when the process died.
- BullMQ left the job in `active` state. With `lockDuration: 14_400_000` (4 hours), it would not be reclaimed until ~5:40 AM.

So `discovered_products` had rows (written before the kill), but no canonical products were created because the seed job that creates them never ran.

---

## Root Cause

**The Node.js heap limit (`--max-old-space-size=8192`) and Docker memory limit (`memory: 10g`) were both set for the planned Oracle Cloud 18 GB VM. The actual production VM is a 3.8 GB DigitalOcean droplet with no swap. During a scrape run, the worker's RSS grew to ~2.4 GB (Node.js heap + Chromium + scrapeCache + Xvfb), exhausted physical RAM, and the Linux kernel OOM killer terminated the process. This happened three times.**

Secondary contributor: **pgAdmin and RedisInsight were running in production**, consuming ~400 MB with no purpose — reducing the available headroom for the worker during scraping.

---

## Fixes Applied

### Fix 1 — Add swap to the VM (immediate, applied live)

**Why:** Without swap, any memory spike past physical RAM results in an immediate OOM kill. Swap gives the OS a pressure relief valve — it's slower than RAM but far better than a hard kill.

**Command run on the prod VM:**

```bash
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

The `/etc/fstab` entry ensures the swapfile is re-enabled after any VM reboot. Verified with `swapon --show`: 2 GB swap now active.

**Effect:** Available memory went from 2.2 GB to 2.6 GB at idle. The 2 GB swap gives the worker headroom to spike without hitting the OOM killer immediately.

---

### Fix 2 — Cap Node.js heap to match the actual VM (in docker-compose.prod.yml)

**Why:** V8's garbage collector only applies back-pressure when the heap approaches `--max-old-space-size`. At 8192 MB on a 3.8 GB VM, GC never triggers before the OOM killer fires. Setting the heap to 2048 MB forces V8 to GC aggressively before the process can grow to a dangerous size.

The Docker `memory: 3g` hard limit is set below VM RAM so that if the worker somehow exceeds 3 GB, Docker kills just that container cleanly rather than letting the kernel OOM killer choose a random victim (which could be postgres or redis).

**Change in `docker-compose.prod.yml`:**

```yaml
worker:
  command: >
    sh -c "rm -f /tmp/.X99-lock &&
           Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp &
           sleep 1 &&
           DISPLAY=:99 node --max-old-space-size=2048 dist/worker.js"
  deploy:
    resources:
      limits:
        memory: 3g
```

**Takes effect:** On the next CI deploy (after pushing this change).

---

### Fix 3 — Stop pgAdmin and RedisInsight on the prod VM (immediate, applied live)

**Why:** These are debug tools with no production purpose. At 264 MB + 143 MB = ~400 MB combined, they meaningfully reduce the available headroom for the worker during scraping. The `docker-compose.prod.yml` already adds `profiles: [debug]` to suppress them on future deploys; this step removed the already-running containers immediately.

**Commands run:**

```bash
docker stop valuetrack-pgadmin valuetrack-redisinsight
docker rm valuetrack-pgadmin valuetrack-redisinsight
```

**Effect:** Available RAM increased by ~400 MB immediately. These containers will not be recreated by future `docker compose up -d` calls because `docker-compose.prod.yml` gates them behind `--profile debug`.

---

## Memory Budget After Fixes

At idle on the 3.8 GB VM after fixes:

| Container | RSS |
|---|---|
| valuetrack-worker | ~218 MB (idle) |
| valuetrack-api | ~104 MB |
| valuetrack-forecast | ~87 MB |
| valuetrack-postgres | ~60 MB |
| valuetrack-redis | ~13 MB |
| **Total idle** | **~482 MB** |

Available headroom during a scrape: ~3.3 GB RAM + 2 GB swap = ~5.3 GB effective. The worker heap is capped at 2 GB + Chromium (~400 MB) + Xvfb (~50 MB) = ~2.5 GB peak, well within budget.

---

## Current State (as of 2026-04-16)

All fixes applied and verified:

| Fix | Status | Details |
|-----|--------|---------|
| 2 GB swapfile | ✅ Live | `swapon --show` confirms `/swapfile 2G` active and in `/etc/fstab` |
| Node.js heap capped to 2048 MB | ✅ Live | `docker-compose.prod.yml` `command:` override deployed via CI |
| Docker memory limit 3g on worker | ✅ Live | `docker stats` shows `97 MiB / 3 GiB` |
| pgAdmin + RedisInsight stopped | ✅ Live | Containers removed; `profiles: [debug]` prevents future restarts |
| VM timezone set to UTC+8 | ✅ Live | `timedatectl set-timezone Asia/Kuala_Lumpur` |

**Memory at idle after fixes:**

| Container | RSS |
|---|---|
| valuetrack-worker | ~98 MB (idle) |
| valuetrack-api | ~74 MB |
| valuetrack-forecast | ~111 MB |
| valuetrack-postgres | ~58 MB |
| valuetrack-redis | ~13 MB |
| **Total idle** | **~354 MB** |

Available headroom during a scrape: ~3.4 GB RAM + 2 GB swap = ~5.4 GB effective. Worker peak expected ~2.5 GB (heap 2 GB + Chromium ~400 MB + Xvfb ~50 MB) — well within budget.

**BullMQ / DB cleanup:** Stuck job records and ghost `discovered_products` rows cleared manually via:
```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -c 'DELETE FROM job_runs;' -c 'DELETE FROM discovered_products;'
docker exec valuetrack-redis redis-cli keys 'bull:ingestion:*' | xargs docker exec -i valuetrack-redis redis-cli del
```

**Next step:** Trigger a fresh ingestion from the UI — the job should now run to completion without OOM kills, and the seed job will auto-chain to populate canonical products.

---

## Secondary Crash: Chromium SIGABRT (`core dumped`)

**Discovered:** 2026-04-16, after OOM fixes were deployed.

**Symptom:** Worker crashed with `Aborted (core dumped)` ~19 minutes into a scrape run. No OOM events in `dmesg`. Worker restarted cleanly but left the BullMQ job stuck in `active` state again.

**Investigation:**
- `dmesg` showed no OOM kill events — ruled out memory pressure
- `Aborted (core dumped)` = **SIGABRT**, not SIGKILL — this is Chromium crashing internally
- The crash occurs during AEON scraping which uses `ScraperPlaywrightService` to launch Chromium for DataDome bypass
- `/dev/shm` inside the worker container: **64 MB** (Docker default)
- Chromium uses shared memory (`/dev/shm`) for GPU and renderer IPC. When it can't allocate enough shared memory it aborts with a core dump

**Root cause:** Docker containers mount `/dev/shm` at **64 MB** by default. Chromium requires more shared memory for its multi-process architecture (GPU process, renderer process). Without `--disable-dev-shm-usage`, Chromium attempts to use `/dev/shm` and aborts when it fills up.

**Fix applied in `scraper-playwright.service.ts`:**

```typescript
args: [
  '--disable-blink-features=AutomationControlled',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',  // redirect shared memory to /tmp — /dev/shm is 64MB in Docker
  '--disable-gpu',            // no GPU in container, prevents GPU process crashes
],
```

- `--disable-dev-shm-usage`: redirects Chromium's shared memory usage from `/dev/shm` to `/tmp`, which has no size limit
- `--disable-gpu`: disables the GPU process entirely — safe because the container has no GPU and the DataDome bypass only needs DOM/JS rendering, not GPU compositing

**Why `--disable-gpu` is safe here:** `AeonHttpAdapter` uses Playwright only to load the homepage and clear DataDome's JS challenge, then switches to HTTP API calls for actual product scraping. No visual rendering is needed.

---

## Additional Bug: CI Migration — Wrong Postgres Password in `.env`

**Discovered:** 2026-04-16 during CI/CD pipeline debugging.

**Symptom:** `password authentication failed for user "valuetrack"` in the migration container, even though the running API container connected fine.

**Root cause:** The `.env` on the prod VM had `POSTGRES_PASSWORD` and `DATABASE_URL` set to a long hash (`8edcc2cc...`) that was generated during initial setup planning. However, the postgres container was initialized using the `docker-compose.yml` defaults (`POSTGRES_PASSWORD=valuetrack`) — not from the `.env` file. So the actual postgres password was `valuetrack`, but the `.env` said otherwise.

The running API and worker containers connected fine because their `docker-compose.yml` environment block hardcodes `DATABASE_URL=postgresql://valuetrack:valuetrack@postgres:5432/valuetrack` as a default, overriding the `.env` value. The migration container used the `.env` value directly, so it got the wrong password.

**Why the discrepancy existed:** When the stack was first deployed manually, `docker compose up --build` used the inline defaults from `docker-compose.yml` to initialize postgres. The `.env` hash password was never applied to postgres because:
1. Postgres only reads `POSTGRES_PASSWORD` once on first init (when the data directory is empty)
2. The `docker-compose.yml` inline environment block takes precedence over `env_file` for postgres

**Fix applied on server:**
```bash
sed -i 's|DATABASE_URL=postgresql://valuetrack:8edcc2cc...@postgres|DATABASE_URL=postgresql://valuetrack:valuetrack@postgres|' /root/valuetrack/.env
sed -i 's|POSTGRES_PASSWORD=8edcc2cc...|POSTGRES_PASSWORD=valuetrack|' /root/valuetrack/.env
```

**Verified:** Running the migration container manually after the fix produced `[✓] migrations applied successfully!`.

**Lesson:** The actual postgres password is `valuetrack` (the compose default). The `.env` hash password was aspirational — it was never used to initialize the DB. Do not change the postgres password without also reinitializing the DB data directory or running `ALTER ROLE`.
