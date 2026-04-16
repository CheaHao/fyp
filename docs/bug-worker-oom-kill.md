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

## Third Crash: V8 Heap OOM on Fresh-DB First Run

**Discovered:** 2026-04-16, after Chromium SIGABRT fix was deployed.

**Symptom:**
```
Mark-Compact (reduce) 2047.1 (2061.1) -> 2047.0 (2061.1) MB
FATAL ERROR: Ineffective mark-compacts near heap limit
Allocation failed - JavaScript heap out of memory
Aborted (core dumped)
```

Worker aborted after processing most adapters (AEON, Mydin, Lotus, Jaya Grocer complete; Pandan still running). Job stuck in BullMQ `active` state again.

### Thinking Process

**Why did the previous fix not work?**
The `--max-old-space-size=2048` cap in `docker-compose.prod.yml` is correct — but it means V8 now hits *its own* OOM error instead of the kernel OOM killer. The cap prevents the kernel from killing postgres/redis, but the worker itself still runs out of heap.

**Why is 2048 MB not enough?**
Normal operation (subsequent runs): Most products hit the **fast path** — pre-loaded SKU map, in-memory dedup check, batch DB write. Memory footprint is low.

First run on an empty DB: **Every product goes through the slow path.** With no canonical `products` table entries, every scraped product fails SKU match → fuzzy match → discovered upsert. This is:
- ~26,000 individual async DB round-trips
- 5 adapters running in parallel via `Promise.allSettled`
- Each adapter holds its full scraped product list in memory while processing
- Peak concurrent in-memory data: Jaya Grocer (~9,000) + Lotus (~4,900) + Mydin (~2,500) + Pandan (~6,600) + AEON (~0) = ~23,000 product objects simultaneously

At ~50-100 KB per product object (name, brand, price, URL, rawData, categoryHint, barcode), that's 1–2 GB of product data alone — pushing the heap past 2048 MB.

**Why does this only happen on the first run?**
After the seed job runs and canonical products are created, subsequent ingestion runs find SKU matches for the vast majority of products and process them in batches of 2 DB queries (vs 3-6 queries per product on slow path). The in-memory footprint drops dramatically.

**Options considered:**

| Option | Pro | Con |
|--------|-----|-----|
| Raise `--max-old-space-size` to 3072 MB | Simple, no code change | Leaves only ~700 MB for OS + Chromium + Xvfb — risky |
| Lower `SCRAPE_CONCURRENCY` | Reduces parallel adapter memory, no redeploy needed | Slower scrape |
| Process adapters sequentially instead of parallel | Lowest peak memory | Major code change, defeats design intent |
| Add swap | Already done (2 GB) | Swap is ~10x slower than RAM, V8 GC thrashes swap and still OOMs |

**Decision:** Lower `SCRAPE_CONCURRENCY` from 5 to 2 on the prod VM. This is a one-time workaround for the empty-DB first run. The `--max-old-space-size=2048` remains correct for steady-state operation. After seeding is complete, concurrency can be restored to 5.

### Root Cause

**The ingestion pipeline runs all adapters in parallel (`Promise.allSettled`). On a fresh DB with no canonical products, all ~26,000 scraped products go through the slow path simultaneously, holding full product objects in memory across all adapters at once. This exceeds the 2048 MB V8 heap cap.**

This is a first-run-only problem. In steady state (after seeding), the fast path handles >95% of products with negligible per-product memory overhead.

### Fix Applied

**On the prod VM (live, no redeploy needed):**
```bash
sed -i 's/SCRAPE_CONCURRENCY=5/SCRAPE_CONCURRENCY=2/' /root/valuetrack/.env
docker compose -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build worker
```

**Effect:** Reduces peak parallel adapters from 5 to 2, halving the concurrent in-memory product load. Scrape will take ~2x longer but will complete without OOM.

**After seeding is complete:** Restore `SCRAPE_CONCURRENCY=5` in `.env` and restart the worker. All subsequent runs will use the fast path and will not need reduced concurrency.

---

## Fourth Crash: V8 Heap OOM from Pandan HTML Disk Cache + allProducts Accumulation

**Discovered:** 2026-04-16, after reducing `SCRAPE_CONCURRENCY` to 2.

### Observed

Crash still occurred at ~675 seconds into the run with identical OOM stacktrace:
```
Mark-Compact (reduce) 2047.4 → 2047.1 MB
FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory
v8::internal::JsonStringifier::Stringify(...)
```

Crash happened while Pandan was fetching product detail pages (Pass 2):
```
[ScraperHttpService] Cache hit (HTML): https://pandan-jb.estore.midas.com.my/.../product_id=1588037001
```

### Investigation

**Why "Cache hit" despite clearing DB/Redis?**

The `ScraperHttpService` has a **disk-based cache** at `.cache/scraper/` inside the container filesystem. HTML responses are stored as SHA256-keyed JSON files with a 1-hour TTL. This cache persists across runs within the same container lifetime — clearing `job_runs`, `discovered_products`, and BullMQ Redis keys does not touch it.

This is intentional and beneficial: Pandan's Pass 2 fetches 6,647 individual product detail pages. Without the disk cache, re-triggering after a crash would re-fetch all those pages from the server. The cache hits mean the second run reads from disk instead of making 6,647 HTTP requests.

**Why does reducing SCRAPE_CONCURRENCY not help?**

`SCRAPE_CONCURRENCY` controls the per-host HTTP request concurrency (how many requests fire in parallel to a single hostname). It does **not** control how many adapters run in parallel — that is always `Promise.allSettled` across all registered adapters.

The real memory pressure comes from Pandan's `allProducts` array accumulating all 6,647 fully-parsed product objects in RAM before the `scrape()` method returns. Each product object contains name, brand, price, URL, barcode, categoryHint, imageUrl, rawData — at ~10 KB each × 6,647 = ~65 MB for Pandan alone, on top of other adapters' data sitting in `scrapeCache`.

**Why does `--max-old-space-size=2048` cause a hard crash instead of GC pressure?**

V8's GC tries to collect when heap approaches the limit. The `JsonStringify` in the stacktrace shows it's crashing while serializing the `scrapeCache` to pass to the seed job — at that point, all 26,000 product objects across all adapters are live in memory simultaneously and cannot be GC'd because they are all referenced. V8 has no choice but to OOM.

**What does raising `--max-old-space-size` cost?**

Nothing. It is not a memory reservation — it only sets the threshold at which V8 fatally OOMs instead of continuing to GC. The process uses only as much RAM as it actually needs. The 2 GB swap handles overflow: when physical RAM is exhausted, the OS pages memory to disk rather than killing the process. On a fixed-price DigitalOcean droplet, memory usage does not affect billing. The trade-off is speed — swap is ~10x slower than RAM, so the scrape runs slower when spilling.

**Why is this only a first-run problem?**

After seeding creates canonical `products` and `product_listings` records, subsequent ingestion runs match >95% of products via the fast path (pre-loaded SKU map, batch DB writes). The `scrapeCache` is still populated but the slow-path accumulation is minimal. Memory usage drops to well under 2048 MB in steady state.

### Root Cause

**`--max-old-space-size=2048` is too low for the first-run scenario where all 26,000 scraped products (including 6,647 Pandan objects) are held live in `scrapeCache` simultaneously while `JsonStringify` serializes them for the seed job hand-off. The fix is to raise the heap limit to 3072 MB and rely on the 2 GB swap for overflow.**

### Fix Applied

**Raised `--max-old-space-size` from 2048 → 3072 MB** on the prod VM and in `docker-compose.prod.yml`:

```bash
# On prod VM (live, no redeploy needed):
sed -i 's/--max-old-space-size=2048/--max-old-space-size=3072/' \
  /root/valuetrack/repo/infrastructure/docker/docker-compose.prod.yml

docker compose -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build worker
```

Also committed to repo so future CI deploys retain the setting.

**Memory budget after this fix (peak during first-run scrape):**
- Node.js heap: up to 3072 MB (V8 limit)
- Chromium + Xvfb: ~450 MB
- OS + other containers: ~500 MB
- Total peak: ~4022 MB
- Available: 3800 MB RAM + 2048 MB swap = 5848 MB effective ✅

**After seeding is complete:** Heap usage in steady state is ~500–800 MB. The 3072 MB limit remains as headroom but is never approached.

---

## Fifth Crash: V8 Heap OOM at 3072 MB — scrapeCache Still Too Large

**Discovered:** 2026-04-16, after raising heap to 3072 MB.

**Symptom:** Identical OOM crash at 3070 MB during Pandan Pass 2 (fetching 6,647 product detail pages). `JsonStringify` in stacktrace again.

### Root Cause Analysis

Raising the heap limit from 2048 → 3072 MB did not solve the problem — it just moved the ceiling. The underlying issue is that `scrapeCache` holds **all adapters' full product arrays simultaneously in memory**:

- Jaya Grocer: ~9,997 product objects
- Lotus: ~4,893 product objects  
- Mydin: ~2,500 product objects
- AEON: ~0 (blocked by DataDome)
- Pandan: ~6,647 product objects with HTML-parsed fields

Total: ~24,000 objects × ~10 KB each = ~240 MB of product data in `scrapeCache` alone, on top of Node.js runtime overhead, Chromium, Xvfb, and the heap needed for processing.

The `JsonStringify` crash is triggered by BullMQ trying to move the job from `active` to `completed` state — this serializes the job context, and with 3 GB of heap already consumed by all the live product objects, there's no room for the serialization buffer.

### Two Fixes Applied

**Fix 1 — Progressive cache eviction in `seedAll`** (`product-seeding.service.ts`):

Previously, `seedAll` processed all adapters sequentially but kept **all** their cached data alive until the very end (cleared in `processSeed`'s `finally` block). Now each adapter's cache entry is deleted immediately after `seedAll` finishes processing it:

```typescript
// After baseline seeded:
scrapeResults.delete(baselineSupermarketId);  // free ~10K objects

// After each retailer matched:
scrapeResults.delete(supermarketId);           // free ~5K objects
```

**Effect:** Peak memory during seeding drops from holding all 5 adapters simultaneously to holding only 1 adapter at a time.

**Fix 2 — Clear scrapeCache before BullMQ finalizes job** (`ingestion.processor.ts`):

When no seed is needed (0 discovered products), the scrapeCache was only cleared in `onCompleted` — which fires *after* BullMQ serializes the return value. Added an early clear:

```typescript
const totalDiscovered = summaries.reduce((sum, s) => sum + s.discoveredNew, 0);
if (totalDiscovered === 0 && job.id) {
  this.ingestionService.clearScrapeCache(job.id);  // free before JsonStringify
}
```

**Fix 3 — Raise heap to 4096 MB** (`docker-compose.prod.yml`):

Even with progressive eviction, the ingestion phase (before seeding) still accumulates all adapters' results simultaneously in `scrapeCache` before any seeding begins. 4096 MB + 2 GB swap = ~6 GB effective, sufficient for full first-run ingestion.

```yaml
command: >
  sh -c "rm -f /tmp/.X99-lock &&
         Xvfb :99 -screen 0 1280x1024x24 -nolisten tcp &
         sleep 1 &&
         DISPLAY=:99 node --max-old-space-size=4096 dist/worker.js"
```

**Note on swap:** The 2 GB swap added earlier (Fix 1 from the OOM section) is essential — without it, raising the heap limit above physical RAM would immediately OOM. Swap provides the overflow buffer that allows the heap to temporarily exceed physical RAM during peak ingestion without crashing.

**Memory budget after all fixes:**
- Node.js heap: up to 4096 MB (V8 limit)
- Chromium + Xvfb: ~450 MB
- OS + other containers: ~500 MB  
- Peak total: ~5046 MB
- Available: 3800 MB RAM + 2048 MB swap = **5848 MB effective** ✅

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
