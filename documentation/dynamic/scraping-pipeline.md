# ValueTrack — Web Scraping Pipeline

> **Dynamic Diagram** — Shows the scraping pipeline in motion: from an admin trigger through adapter scraping, 3-step product matching, price persistence, discovered-product staging, and alert auto-chaining. Every step maps to real source files in `apps/api/src/`.

---

## Overview

The scraping pipeline spans **two Docker containers** and **five source layers**:

| Step | Layer | Container | Files |
|---|---|---|---|
| 1 | HTTP trigger | API (`valuetrack-api`) | `ingestion.controller.ts` |
| 2 | BullMQ dispatch | Redis | — |
| 3 | Job claimed | Worker (`valuetrack-worker`) | `base-worker.processor.ts`, `ingestion.processor.ts` |
| 4 | Adapter scrape | Worker | `*.adapter.ts`, `scraper-http.service.ts` |
| 5 | Pre-load | Worker → PostgreSQL | `ingestion.service.ts` |
| 6 | Fast path (batch) | Worker → PostgreSQL | `ingestion.service.ts` |
| 7 | Slow path (match) | Worker → PostgreSQL | `ingestion.service.ts` |
| 8 | Alert auto-chain | Worker → Redis | `alert-checker.service.ts` |
| 9 | Auto-seed chain | Worker → Redis | `ingestion.processor.ts` |

**Key design decisions** explained throughout:
- **Two-container split**: API enqueues, Worker executes — keeps the HTTP server free during long scrapes
- **Pre-load optimisation**: 2 bulk queries replace N×4 per-product queries
- **3-step matching**: barcode → SKU → pg_trgm fuzzy — determines whether a scraped product is known, similar, or genuinely new
- **Dedup guard**: `price_histories` is append-only; `existsForListingToday()` prevents duplicate daily rows
- **Auto-chain seed**: if new products are discovered, a `seed-products` job is chained automatically; results pass via in-process memory cache

---

## Sequence Diagram

```mermaid
sequenceDiagram
    %% Web Scraping Pipeline — Full Sequence

    actor Admin as Admin / Cron
    participant API as NestJS API<br/>ingestion.controller.ts
    participant PG as PostgreSQL
    participant Redis as Redis<br/>ingestion queue
    participant Proc as IngestionProcessor<br/>ingestion.processor.ts
    participant Base as BaseWorkerProcessor<br/>base-worker.processor.ts
    participant Svc as IngestionService<br/>ingestion.service.ts
    participant Adapter as Retailer Adapter<br/>(one of ×5)
    participant Site as Retailer Website
    participant Alert as AlertCheckerService<br/>alert-checker.service.ts
    participant AlertQ as Redis<br/>alert queue

    %% ── STEP 1: Trigger ──────────────────────────────────────────────────
    rect rgb(20, 60, 100)
        note over Admin,Redis: STEP 1 — Trigger (API Container)
        Admin->>API: POST /api/v1/ingestion/trigger<br/>{ supermarketId? }   Bearer JWT
        API->>API: RolesGuard: MANAGER+ only
        API->>PG: INSERT job_runs (status='pending')
        PG-->>API: { jobRunId }
        API->>Redis: ingestionQueue.add('ingestion-manual',<br/>{ supermarketId, jobRunId, userId })
        Redis-->>API: { bullmqJobId }
        API->>PG: UPDATE job_runs SET bullmq_job_id=?
        API-->>Admin: 200 { jobId, jobRunId }
    end

    %% ── STEP 2: BullMQ dispatches to Worker ──────────────────────────────
    rect rgb(15, 55, 35)
        note over Redis,Base: STEP 2 — BullMQ Dispatch (Redis → Worker)
        Redis-)Proc: job claimed from ingestion queue
        Proc->>Base: @OnWorkerEvent('active') fires
        Base->>PG: stopStaleRuns(queueName)<br/>— marks orphaned 'running' rows as 'stopped'
        Base->>PG: startRun(jobRunId)<br/>— transitions job_runs: pending → running
        Base->>Base: runIdMap.set(bullmqJobId, jobRunId)
    end

    %% ── STEP 3: Orchestrate adapters ─────────────────────────────────────
    rect rgb(70, 30, 80)
        note over Proc,Svc: STEP 3 — Adapter Orchestration (Worker)
        Proc->>Svc: runIngestion(supermarketId?, { jobId, assertCanContinue })
        note right of Svc: All target adapters run in PARALLEL<br/>(Promise.allSettled)
        Svc->>Svc: assertCanContinue() — check Redis stop-request key

        %% Adapter scrape loop
        loop Per adapter (parallel)
            Svc->>Adapter: adapter.scrape()
            Adapter->>Site: HTTP REST / GraphQL / Playwright<br/>paginate all products
            Site-->>Adapter: raw product pages / JSON
            Adapter-->>Svc: ScrapeResult { products[], pagesScraped, errors[] }
            Svc->>Svc: cacheScrapeResult(jobId, supermarketId, result)<br/>— store in scrapeCache Map for seed hand-off
            Svc->>Svc: dedup by retailerSku within batch<br/>(last occurrence wins)
        end
    end

    %% ── STEP 4: Pre-load Phase ───────────────────────────────────────────
    rect rgb(100, 60, 10)
        note over Svc,PG: STEP 4 — Pre-load (2 bulk queries per adapter)
        Svc->>PG: SELECT * FROM product_listings<br/>WHERE supermarket_id = ?
        PG-->>Svc: listingsMap: Map<retailerSku, ProductListing>
        Svc->>PG: SELECT listing_ids with price_histories today<br/>WHERE listing_id IN (all) AND date = today
        PG-->>Svc: dedupSet: Set<productListingId>
        note right of Svc: These 2 queries replace N×4 per-product queries.<br/>Eliminates N+1 pattern for the fast path.
    end

    %% ── STEP 5: Fast Path ────────────────────────────────────────────────
    rect rgb(15, 70, 70)
        note over Svc,AlertQ: STEP 5 — Fast Path: SKU-matched products (batch write)
        Svc->>Svc: partition products into:<br/>  • SKU matched (listingsMap hit) → batchPriceWrites[]<br/>  • Unmatched → unmatchedProducts[]
        Svc->>Svc: skip dedupSet hits → pricesSkippedDedup++

        Svc->>PG: currentPricesRepository.upsertBatch()<br/>INSERT ... ON CONFLICT (listing_id) DO UPDATE
        Svc->>PG: priceHistoriesRepository.createBatch()<br/>INSERT (append-only)
        note right of PG: Both bulk writes run in parallel<br/>(Promise.all)

        loop Per batch-written price
            Svc->>Alert: checkPrice(productId, price, observedAt)
            Alert->>PG: SELECT 1 FROM alert_rules<br/>WHERE product_id=? AND is_active=true LIMIT 1
            alt rules exist
                Alert->>AlertQ: alertQueue.add('check-price', { productId, price })
            end
        end
    end

    %% ── STEP 6: Slow Path — 3-step matching ─────────────────────────────
    rect rgb(80, 20, 20)
        note over Svc,PG: STEP 6 — Slow Path: unmatched products (individual)

        loop Per unmatched product
            Svc->>Svc: assertCanContinue() — check stop signal

            alt product.barcode present
                Svc->>PG: SELECT * FROM products WHERE barcode = ?
                PG-->>Svc: Product | null

                alt barcode match found
                    Svc->>PG: findOrCreate product_listing<br/>(productId, supermarketId, retailerSku)
                    Svc->>Svc: upsertPrice() → current_prices + price_histories
                    Svc->>Alert: checkPrice(productId, price, now)
                    note over Svc: → result: 'updated'
                end
            end

            alt no barcode match — try SKU
                Svc->>PG: SELECT * FROM product_listings<br/>WHERE retailer_sku=? AND supermarket_id=?
                PG-->>Svc: ProductListing | null

                alt SKU match found
                    Svc->>Svc: upsertPrice() → current_prices + price_histories
                    Svc->>Alert: checkPrice(productId, price, now)
                    note over Svc: → result: 'updated'
                end
            end

            alt no SKU match — try fuzzy
                Svc->>PG: SELECT * FROM products<br/>WHERE pg_trgm_similarity(name, ?) > 0.3<br/>ORDER BY similarity DESC
                PG-->>Svc: Product[] ordered by score

                alt fuzzy match + brand matches
                    Svc->>PG: findOrCreate product_listing<br/>ON CONFLICT DO NOTHING
                    Svc->>Svc: upsertPrice() → current_prices + price_histories
                    Svc->>Alert: checkPrice(productId, price, now)
                    note over Svc: → result: 'updated'
                else fuzzy match but brand mismatch (medium confidence)
                    Svc->>PG: INSERT INTO discovered_products<br/>ON CONFLICT DO UPDATE<br/>with matchCandidateProductId set
                    note over PG: status='pending', match candidate attached
                    note over Svc: → result: 'discovered'
                else no match at all
                    Svc->>PG: INSERT INTO discovered_products<br/>ON CONFLICT DO UPDATE
                    note over PG: status='pending', no candidate
                    note over Svc: → result: 'discovered'
                end
            end
        end

        Svc-->>Proc: IngestionRunSummary[]<br/>{ pricesUpdated, pricesSkippedDedup, discoveredNew }
    end

    %% ── STEP 7: Auto-chain seed ──────────────────────────────────────────
    rect rgb(20, 60, 100)
        note over Proc,Redis: STEP 7 — Auto-chain Seed (if new products found)
        Proc->>Base: @OnWorkerEvent('completed') fires
        Base->>PG: completeRun(jobRunId, durationMs)<br/>job_runs: running → completed

        alt totalDiscovered > 0
            Proc->>PG: INSERT job_runs (seed-auto, status='pending')
            Proc->>Redis: ingestionQueue.add('seed-products',<br/>{ sourceIngestionJobId, baselineSupermarketId })
            note right of Redis: seed job reads scrapeCache<br/>in the same Worker process
        else no new products
            Proc->>Proc: log "Skipping auto-chain seed"
        end
    end
```

---

## Pipeline Flowchart

```mermaid
flowchart TD
    %% Web Scraping Pipeline — Decision Flowchart

    START(["Admin / Cron\nPOST /ingestion/trigger"])

    subgraph API_C["  API Container  "]
        ROLE{"MANAGER+?"}
        APPROVAL["Create approval_request\nStatus: PENDING\n→ 202 Accepted"]
        CREATE_RUN["INSERT job_runs\nstatus = 'pending'"]
        ENQUEUE["ingestionQueue.add()\n→ Redis"]
    end

    subgraph WORKER_C["  Worker Container  "]
        CLAIM["BullMQ claims job\nfrom Redis queue"]

        subgraph BASE_PROC["  BaseWorkerProcessor  "]
            STALE["stopStaleRuns()\norphaned rows → 'stopped'"]
            START_RUN["startRun(jobRunId)\njob_runs → 'running'"]
        end

        ASSERT1{"assertCanContinue()\nstop requested?"}
        STOP1(["Throw StopRequestedError\njob_runs → 'stopped'"])

        subgraph ADAPTER_LOOP["  Per Adapter (parallel)  "]
            SCRAPE["adapter.scrape()\nHTTP/GraphQL/Playwright"]
            DEDUP_SKU["Dedup by retailerSku\n(last wins)"]
            CACHE["cacheScrapeResult()\nin-memory Map"]
        end

        subgraph PRELOAD["  Phase 1: Pre-load (2 queries)  "]
            LOAD_LISTINGS["SELECT all product_listings\n→ Map&lt;sku, listing&gt;"]
            LOAD_DEDUP["SELECT listing IDs with\nprice_histories today\n→ Set&lt;listingId&gt;"]
        end

        subgraph FAST_PATH["  Phase 2: Fast Path (batch)  "]
            PARTITION{"SKU in\nlistingsMap?"}
            CHECK_DEDUP{"in\ndedupSet?"}
            SKIP_DEDUP["pricesSkippedDedup++"]
            COLLECT_BATCH["Collect for batch write"]
            BATCH_WRITE["upsertBatch(current_prices)\ncreateBatch(price_histories)\n(parallel)"]
            ALERT_BATCH["alertCheckerService.checkPrice()\n→ enqueue alert job if rules exist"]
        end

        subgraph SLOW_PATH["  Phase 3: Slow Path (per product)  "]
            ASSERT2{"assertCanContinue()"}
            STOP2(["StopRequestedError"])

            HAS_BARCODE{"barcode\npresent?"}
            BARCODE_MATCH{"barcode match\nin products?"}
            SKU_MATCH{"SKU match in\nproduct_listings?"}
            FUZZY_MATCH{"pg_trgm similarity\n> 0.3?"}
            BRAND_MATCH{"brand\nmatches?"}

            CREATE_LISTING_BC["findOrCreate\nproduct_listing"]
            CREATE_LISTING_SK["—"]
            CREATE_LISTING_FZ["findOrCreate listing\nON CONFLICT DO NOTHING"]

            UPSERT_PRICE["upsertPrice()\nINSERT current_prices (ON CONFLICT)\nINSERT price_histories (append)"]
            DEDUP_CHECK{"existsForListingToday?\n(price_histories)"}
            SKIP2["result = 'dedup'"]
            UPDATED["result = 'updated'\nalertCheckerService.checkPrice()"]
            ALERT_SLOW["→ enqueue alert job\nif rules exist"]

            DISC_CANDIDATE["INSERT discovered_products\nmatchCandidateProductId set\nstatus = 'pending'"]
            DISC_NEW["INSERT discovered_products\nno candidate\nstatus = 'pending'"]
        end

        subgraph COMPLETION["  Job Completion  "]
            COMPLETE_RUN["completeRun(jobRunId)\njob_runs → 'completed'"]
            ANY_DISC{"discoveredNew\n> 0?"}
            CHAIN_SEED["ingestionQueue.add('seed-products')\nAuto-chain seed job\n(reads scrapeCache)"]
            DONE(["Pipeline complete\nIngestionRunSummary[]"])
        end
    end

    START --> ROLE
    ROLE -->|"No (Staff)"| APPROVAL
    ROLE -->|"Yes (Manager+)"| CREATE_RUN
    CREATE_RUN --> ENQUEUE --> CLAIM

    CLAIM --> STALE --> START_RUN
    START_RUN --> ASSERT1
    ASSERT1 -->|"Stop!"| STOP1
    ASSERT1 -->|"Continue"| ADAPTER_LOOP

    SCRAPE --> DEDUP_SKU --> CACHE
    CACHE --> LOAD_LISTINGS
    LOAD_LISTINGS --> LOAD_DEDUP

    LOAD_DEDUP --> PARTITION
    PARTITION -->|"Yes — known product"| CHECK_DEDUP
    PARTITION -->|"No — unknown"| ASSERT2
    CHECK_DEDUP -->|"Already recorded"| SKIP_DEDUP
    CHECK_DEDUP -->|"New today"| COLLECT_BATCH
    COLLECT_BATCH --> BATCH_WRITE --> ALERT_BATCH

    ASSERT2 -->|"Stop!"| STOP2
    ASSERT2 -->|"OK"| HAS_BARCODE
    HAS_BARCODE -->|"Yes"| BARCODE_MATCH
    HAS_BARCODE -->|"No"| SKU_MATCH
    BARCODE_MATCH -->|"Found"| CREATE_LISTING_BC --> UPSERT_PRICE
    BARCODE_MATCH -->|"Not found"| SKU_MATCH
    SKU_MATCH -->|"Found"| UPSERT_PRICE
    SKU_MATCH -->|"Not found"| FUZZY_MATCH
    FUZZY_MATCH -->|"Match"| BRAND_MATCH
    FUZZY_MATCH -->|"No match"| DISC_NEW
    BRAND_MATCH -->|"Match"| CREATE_LISTING_FZ --> UPSERT_PRICE
    BRAND_MATCH -->|"Mismatch"| DISC_CANDIDATE

    UPSERT_PRICE --> DEDUP_CHECK
    DEDUP_CHECK -->|"Yes"| SKIP2
    DEDUP_CHECK -->|"No"| UPDATED --> ALERT_SLOW

    DISC_CANDIDATE --> COMPLETION
    DISC_NEW --> COMPLETION
    SKIP2 --> COMPLETION
    UPDATED --> COMPLETION
    ALERT_BATCH --> COMPLETION

    COMPLETION --> COMPLETE_RUN --> ANY_DISC
    ANY_DISC -->|"Yes"| CHAIN_SEED --> DONE
    ANY_DISC -->|"No"| DONE

    classDef decision fill:#d4691a,stroke:#a34b10,color:#fff
    classDef action fill:#1168BD,stroke:#0B4884,color:#fff
    classDef terminal fill:#2d7a2d,stroke:#1a5c1a,color:#fff
    classDef stop fill:#8b1a1a,stroke:#6b0e0e,color:#fff
    classDef db fill:#555,stroke:#333,color:#fff

    class ROLE,ASSERT1,ASSERT2,HAS_BARCODE,BARCODE_MATCH,SKU_MATCH,FUZZY_MATCH,BRAND_MATCH,CHECK_DEDUP,DEDUP_CHECK,ANY_DISC,PARTITION decision
    class APPROVAL,CREATE_RUN,ENQUEUE,CLAIM,STALE,START_RUN,SCRAPE,DEDUP_SKU,CACHE,LOAD_LISTINGS,LOAD_DEDUP,COLLECT_BATCH,BATCH_WRITE,ALERT_BATCH,CREATE_LISTING_BC,CREATE_LISTING_FZ,UPSERT_PRICE,DISC_CANDIDATE,DISC_NEW,COMPLETE_RUN,CHAIN_SEED,SKIP_DEDUP,SKIP2,ALERT_SLOW action
    class START,DONE terminal
    class STOP1,STOP2 stop
```

---

## Detailed Explanation

### Phase 0 — Trigger

**File:** [ingestion.controller.ts](../../apps/api/src/modules/ingestion/controllers/ingestion.controller.ts)

The pipeline starts at `POST /api/v1/ingestion/trigger`. The controller does **no scraping** — it is a pure dispatcher. Its only job is to:

1. **RBAC check** — `MANAGER` role or above can trigger directly; `STAFF` gets an `approval_request` created instead (202 Accepted) and a manager must approve it first.
2. **Pre-create `job_runs` row** — `status='pending'` so the admin UI can see the job in the queue before it starts executing. This row carries the `jobRunId` passed forward in the BullMQ payload.
3. **Enqueue to Redis** — `ingestionQueue.add('ingestion-manual', { supermarketId?, jobRunId, userId })` returns immediately. The API response carries `{ jobId, jobRunId }` so the caller can poll `/jobs/:jobRunId` for status.

The API container never blocks on the scrape. It just fires and forgets into the queue.

---

### Phase 0b — BullMQ Dispatch & Lifecycle Bookkeeping

**File:** [base-worker.processor.ts](../../apps/api/src/workers/base-worker.processor.ts)

`BaseWorkerProcessor` is the abstract parent for all processors. It owns the `job_runs` lifecycle through three BullMQ event hooks:

| Hook | `job_runs` transition | Side effect |
|---|---|---|
| `@OnWorkerEvent('active')` | `pending → running` | `stopStaleRuns()` first — marks orphaned `running` rows as `stopped` in case the worker restarted mid-job |
| `@OnWorkerEvent('completed')` | `running → completed` | Records `durationMs`; clears Redis stop-request key |
| `@OnWorkerEvent('failed')` | `running → failed` or `stopped` | Distinguishes `StopRequestedError` from real failures |

The `runIdMap` (`Map<bullmqJobId, jobRunId>`) is the glue between BullMQ's in-memory job identity and the PostgreSQL `job_runs` record. It is **only in-process memory** — it is rebuilt fresh when the worker restarts, which is why `stopStaleRuns()` is necessary.

---

### Phase 1 — Adapter Scrape

**File:** [ingestion.processor.ts](../../apps/api/src/workers/processors/ingestion.processor.ts) → [ingestion.service.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.ts) → `adapters/*.adapter.ts`

`IngestionProcessor.process()` delegates immediately to `IngestionService.runIngestion()`. All target adapters run **in parallel** (`Promise.allSettled`) — there is no serialisation across retailers. The `assertCanContinue` callback is checked before each adapter starts and between slow-path products, allowing the admin to stop the job mid-run via `POST /api/v1/ingestion/stop`.

Each adapter implements `IRetailerAdapter.scrape() → ScrapeResult` and maps the retailer's specific protocol (Shopify REST, GraphQL, Playwright DOM, HTML) into a uniform `ScrapedProduct[]`.

| Adapter | Protocol | SKU source | Barcode |
|---|---|---|---|
| `JayaGrocerAdapter` | Shopify `/products.json` | `variant.sku` | No |
| `LotusAdapter` | BFF REST | `lotus-{sku}` | No |
| `AeonHttpAdapter` | Spresso API via Playwright | `aeon-{gid}` | No |
| `MydinAdapter` | Magento 2 GraphQL | `mydin-{sku}` | No |
| `PandanAdapter` | OpenCart HTML | `product_id` | **Yes** — extracted from `<li class="product-ean">` |

Only `PandanAdapter` populates `barcode`. This is what enables **Step 0** (barcode matching) and later **SARA eligibility sync** via the MyKasih API.

After scraping, the raw results are stored in `scrapeCache` (an in-process `Map<jobId, Map<supermarketId, ScrapeResult>>`). This cache is the hand-off mechanism for the auto-chained seed job — because both the ingestion and seed jobs run in the same Worker process, no Redis or database round-trip is needed.

---

### Phase 2 — Pre-Load (2 queries replace N×4)

**File:** [ingestion.service.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.ts) — `runAdapterIngestion()`

Before touching any scraped product, the service fires **2 bulk queries per adapter**:

```
Query 1: SELECT * FROM product_listings WHERE supermarket_id = ?
         → builds listingsMap: Map<retailerSku, ProductListing>

Query 2: SELECT listing_id FROM price_histories
         WHERE listing_id IN (all listing ids) AND DATE(observed_at) = today
         → builds dedupSet: Set<productListingId>
```

These two in-memory structures eliminate N+1 patterns entirely for the **fast path**. Without them, processing 5,000 products from Jaya Grocer would require ~20,000 individual DB queries. With them, fast-path processing is purely in-memory lookups after the pre-load.

---

### Phase 3 — Fast Path (SKU-matched, batch write)

**File:** [ingestion.service.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.ts) — `batchWritePrices()`

Every scraped product is partitioned:
- **Hit in `listingsMap`** → already known; check `dedupSet` → if not already recorded today, add to `batchPriceWrites[]`
- **Miss in `listingsMap`** → unknown; added to `unmatchedProducts[]` for slow-path processing

After partitioning, all `batchPriceWrites` are written in **two parallel bulk operations**:

```sql
-- current_prices: one row per listing, always the latest price
INSERT INTO current_prices (product_listing_id, price, ...)
ON CONFLICT (product_listing_id) DO UPDATE SET price=excluded.price, observed_at=excluded.observed_at

-- price_histories: append-only log of every observation
INSERT INTO price_histories (product_listing_id, price, observed_at, source, source_batch_id, ...)
```

For each written price, `AlertCheckerService.checkPrice()` checks whether any active alert rules exist for that product (one lightweight `SELECT ... LIMIT 1`). If yes, it enqueues a `check-price` job to the `alert` queue — the actual rule evaluation happens asynchronously in `AlertProcessor`.

---

### Phase 4 — Slow Path: 3-Step Matching

**File:** [ingestion.service.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.ts) — `processScrapedProduct()`

Products that didn't hit the `listingsMap` go through individual matching. The steps are ordered from cheapest (exact lookup) to most expensive (fuzzy similarity):

#### Step 0 — Barcode Match
Only triggered if `product.barcode` is set (currently only `PandanAdapter`).

```sql
SELECT * FROM products WHERE barcode = ?
```

If found: create or find the `product_listing` record, then call `upsertPrice()`. Also **backfills** the barcode onto the canonical product and listing if they were missing it.

#### Step 1 — Exact SKU Match
```sql
SELECT * FROM product_listings
WHERE retailer_sku = ? AND supermarket_id = ?
```

If found: the product is already in the catalog from a previous ingestion run. Call `upsertPrice()`.

This is the most common path after the first ingestion — once a product has been matched and linked, every subsequent scrape of that SKU goes straight to Step 1 (or is pre-loaded into the fast path).

#### Step 2 — pg_trgm Fuzzy Name Match
```sql
SELECT *, similarity(name, ?) AS score
FROM products
WHERE similarity(name, ?) > 0.3
ORDER BY score DESC
```

The result is then scored with **brand-aware weighting**:
- **Brand matches (or both null)** → high confidence: auto-link by creating a `product_listing` (using `ON CONFLICT DO NOTHING` for race-condition safety), then `upsertPrice()`.
- **Brand mismatch** → medium confidence: insert into `discovered_products` with `matchCandidateProductId` set. An admin can review and confirm/reject the candidate.
- **normalizeBrand()** strips retailer store names that Shopify sometimes returns as the brand (e.g. `"Jaya Grocer | Online Store KL"` → `null`).

#### Step 3 — No Match → Discovered Products
```sql
INSERT INTO discovered_products
  (supermarket_id, retailer_sku, name, brand, price, ...)
ON CONFLICT (supermarket_id, retailer_sku)
DO UPDATE SET name=excluded.name, price=excluded.price, updated_at=now()
```

The row lands with `status='pending'`. Admin reviews it at `GET /api/v1/discovered-products`. Once the admin creates a canonical product and links a `product_listing` for it, the **next scrape** of that SKU will hit Step 1 and prices will flow normally.

---

### Price Persistence — `upsertPrice()`

**File:** [ingestion.service.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.ts)

Called when any matching step succeeds. Writes to two tables:

1. **`current_prices`** — UPSERT (`ON CONFLICT (product_listing_id) DO UPDATE`). Maintains exactly one "latest price" row per listing. The web/mobile app reads this for the current price display.

2. **`price_histories`** — INSERT (append-only). One row per observation. Used for the price history chart and as Prophet's training data. Protected by a **dedup guard**: `existsForListingToday()` checks whether a row already exists for this listing today before writing, preventing duplicate entries if the scrape cron runs twice in a day.

Both writes are followed by `AlertCheckerService.checkPrice()` to trigger alert evaluation asynchronously.

---

### Phase 5 — Auto-Chain Seed

**File:** [ingestion.processor.ts](../../apps/api/src/workers/processors/ingestion.processor.ts) — `onCompleted()`

After the ingestion job finishes (`@OnWorkerEvent('completed')`), the processor checks `totalDiscovered` across all adapter summaries. If `> 0`, it:

1. Creates a new `job_runs` row for the seed job.
2. Enqueues `ingestionQueue.add('seed-products', { sourceIngestionJobId: job.id, baselineSupermarketId })`.

The `seed-products` job runs in the **same Worker process** and reads `scrapeCache.get(sourceIngestionJobId)` — an in-process `Map` populated during the preceding ingestion. This avoids re-scraping or writing raw scraped data to the database for handoff. The cache is cleaned up in `processSeed()`'s `finally` block.

`ProductSeedingService.seedAll()` then creates canonical `products` rows and `product_listings` from the staged discovered products, bootstrapping the catalog so the next scrape's fast path picks them up.

---

## Draw.io Compatible Diagrams

### Sequence Diagram

Paste into draw.io **Extras → Edit Diagram → mermaid tab**.

```mermaid
sequenceDiagram
    %% Web Scraping Pipeline — draw.io version (condensed)
    actor Admin
    participant API as API :3000
    participant PG as PostgreSQL
    participant Redis
    participant Worker as NestJS Worker
    participant Site as Retailer Website

    Admin->>API: POST /ingestion/trigger
    API->>PG: INSERT job_runs (pending)
    API->>Redis: queue.add('ingestion-manual', {jobRunId})
    API-->>Admin: { jobId, jobRunId }

    Redis-)Worker: job claimed
    Worker->>PG: stopStaleRuns() + startRun() → running

    Worker->>Site: adapter.scrape() (×5 parallel)
    Site-->>Worker: ScrapeResult { products[] }

    Worker->>PG: SELECT all product_listings (pre-load)
    Worker->>PG: SELECT deduped listing IDs for today

    Note over Worker,PG: Fast Path — SKU-matched products
    Worker->>PG: UPSERT current_prices (batch)
    Worker->>PG: INSERT price_histories (batch)
    Worker->>Redis: alert queue — if rules exist

    Note over Worker,PG: Slow Path — unmatched products
    Worker->>PG: Step 0 barcode match (if barcode)
    Worker->>PG: Step 1 exact SKU match
    Worker->>PG: Step 2 pg_trgm fuzzy match
    alt matched
        Worker->>PG: UPSERT current_prices
        Worker->>PG: INSERT price_histories
        Worker->>Redis: alert queue
    else no match
        Worker->>PG: INSERT discovered_products (pending)
    end

    Worker->>PG: completeRun() → completed
    alt discoveredNew > 0
        Worker->>Redis: queue.add('seed-products')
    end
```

### Pipeline Flowchart

```mermaid
flowchart TD
    %% Web Scraping Pipeline — draw.io flowchart (condensed)

    A(["POST /ingestion/trigger"])
    B["INSERT job_runs (pending)\nqueue.add() → Redis"]
    C["BullMQ claims job\nstopStaleRuns()\nstartRun() → running"]
    D["adapter.scrape() × 5 parallel\nHTTP/GraphQL/Playwright"]
    E["Dedup by retailerSku\nwithin batch"]
    F["Pre-load:\n① SELECT all product_listings → Map\n② SELECT deduped today → Set"]

    G{"SKU in\nlistingsMap?"}
    H{"In\ndedupSet?"}
    I["Collect for batch write"]
    J["batchWritePrices()\ncurrent_prices upsert\nprice_histories insert"]
    K["alertCheckerService\n→ alert queue (if rules)"]

    L["Slow path:\nprocessScrapedProduct()"]
    M{"Barcode\npresent?"}
    N{"Barcode\nmatch?"}
    O{"Exact SKU\nmatch?"}
    P{"pg_trgm\nfuzzy > 0.3?"}
    Q{"Brand\nmatch?"}
    R["upsertPrice()\ncurrent_prices + price_histories\n+ alert check"]
    S["discovered_products\nwith matchCandidate"]
    T["discovered_products\nno candidate"]

    U{"discoveredNew\n> 0?"}
    V["Auto-chain\nseed-products job"]
    W(["completeRun()\njob_runs → completed"])

    A --> B --> C --> D --> E --> F
    F --> G
    G -->|Yes| H
    G -->|No| L
    H -->|Already today| W
    H -->|New| I --> J --> K --> W

    L --> M
    M -->|Yes| N
    M -->|No| O
    N -->|Found| R
    N -->|Not found| O
    O -->|Found| R
    O -->|Not found| P
    P -->|Match| Q
    P -->|No match| T
    Q -->|Match| R
    Q -->|Mismatch| S
    R --> W
    S --> W
    T --> W

    W --> U
    U -->|Yes| V --> W
    U -->|No| W

    classDef dec fill:#d4691a,stroke:#a34b10,color:#fff
    classDef act fill:#1168BD,stroke:#0B4884,color:#fff
    classDef db fill:#555,stroke:#333,color:#fff
    classDef end_ fill:#2d7a2d,stroke:#1a5c1a,color:#fff
    class G,H,M,N,O,P,Q,U dec
    class B,C,D,E,F,I,J,K,L,R,S,T,V act
    class A,W end_
```

---

_Generated: 2026-04-09 | Dynamic Diagram — Web Scraping Pipeline | Source: codebase read_
