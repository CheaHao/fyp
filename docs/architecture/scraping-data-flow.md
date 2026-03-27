# Web Scraping Data Flow & Pipeline

> **Scope:** End-to-end data flow from retailer websites through `discovered_products`, `product_listings`, product matching, to the canonical `products` catalog with pricing data.

---

## Table of Contents

1. [High-Level Pipeline Overview](#1-high-level-pipeline-overview)
2. [Database Tables & Schema](#2-database-tables--schema)
   - [Core Table Usage](#core-table-usage) — `discovered_products`, `products`, `product_listings`
3. [Pipeline Stages (Detailed)](#3-pipeline-stages-detailed)
4. [Product Matching Algorithm](#4-product-matching-algorithm)
5. [State Transitions & Lifecycle](#5-state-transitions--lifecycle)
6. [Admin Review Workflow](#6-admin-review-workflow)
7. [Price Persistence Flow](#7-price-persistence-flow)
8. [Data Flow Diagrams](#8-data-flow-diagrams)

---

## 1. High-Level Pipeline Overview

The scraping pipeline transforms raw retailer product data into canonical, price-tracked products through a multi-stage process:

```
┌──────────────┐     ┌─────────┐     ┌──────────┐     ┌──────────────┐     ┌──────────────┐
│   Retailer   │     │  BullMQ │     │ Ingestion│     │   Matching   │     │  Canonical   │
│   Websites   │────▶│  Queue  │────▶│ Service  │────▶│   Engine     │────▶│  Products    │
│  (4 chains)  │     │ (Redis) │     │(Orchestr)│     │ (4-step)     │     │  + Pricing   │
└──────────────┘     └─────────┘     └──────────┘     └──────────────┘     └──────────────┘
                                                             │
                                                             ▼
                                                      ┌──────────────┐     ┌──────────────┐
                                                      │  Discovered  │────▶│ Admin Review  │
                                                      │  Products    │     │ (Convert/Link)│
                                                      │  (staging)   │     └──────────────┘
                                                      └──────────────┘
```

### Retailers Scraped

| Adapter     | Platform          | Method     | Products |
| ----------- | ----------------- | ---------- | -------- |
| Jaya Grocer | Shopify API       | HTTP       | ~9,800   |
| Lotus       | BFF REST API      | HTTP       | ~4,800   |
| Mydin       | Magento 2 GraphQL | HTTP       | ~2,500   |
| AEON        | Spresso SPA       | Playwright | Blocked  |

---

## 2. Database Tables & Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    supermarkets ||--o{ product_listings : "has SKUs at"
    supermarkets ||--o{ discovered_products : "source of"
    supermarkets ||--o{ stores : "has branches"

    products ||--o{ product_listings : "sold as"
    products }o--|| categories : "belongs to"
    products ||--o{ discovered_products : "match candidate"

    product_listings ||--o{ current_prices : "latest price"
    product_listings ||--o{ price_histories : "price over time"

    job_runs ||--o{ job_logs : "emits logs"

    supermarkets {
        uuid supermarket_id PK
        varchar name
        text website_url
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    products {
        uuid product_id PK
        uuid category_id FK
        varchar name
        varchar brand
        varchar unit_label
        varchar unit_size
        varchar barcode
        text image_url
        text_array dietary_tags
        tsvector search_vector
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    categories {
        uuid category_id PK
        varchar category_name
        varchar parent_name
    }

    product_listings {
        uuid product_listing_id PK
        uuid product_id FK
        uuid supermarket_id FK
        varchar retailer_sku
        text source_url
        varchar pack_size
        varchar pack_unit
        varchar barcode
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    discovered_products {
        uuid discovered_product_id PK
        uuid supermarket_id FK
        varchar retailer_sku
        text name
        varchar brand
        numeric price
        text source_url
        varchar category_hint
        text image_url
        varchar barcode
        jsonb raw_data
        timestamp discovered_at
        varchar status
        uuid match_candidate_product_id FK
        timestamp reviewed_at
        timestamp created_at
        timestamp updated_at
    }

    current_prices {
        uuid current_price_id PK
        uuid product_listing_id FK "UNIQUE"
        numeric price
        numeric unit_price
        varchar unit_price_unit
        varchar currency
        timestamp observed_at
        timestamp updated_at
    }

    price_histories {
        uuid price_history_id PK
        uuid product_listing_id FK
        numeric price
        numeric unit_price
        varchar unit_price_unit
        varchar currency
        timestamp observed_at
        varchar source
        varchar source_batch_id
    }

    job_runs {
        uuid job_run_id PK
        uuid user_id FK
        varchar bullmq_job_id
        varchar job_name
        varchar job_type
        varchar trigger_type
        varchar queue_name
        enum status
        timestamp started_at
        timestamp finished_at
        integer duration_ms
        text error_summary
    }

    job_logs {
        uuid log_id PK
        uuid job_run_id FK
        timestamp timestamp
        varchar level
        text message
    }
```

### Table Purposes Summary

| Table                 | Role                                                                | Write Frequency    |
| --------------------- | ------------------------------------------------------------------- | ------------------ |
| `supermarkets`        | Registry of retailer chains (Jaya Grocer, Lotus, AEON, Mydin)       | Rare (seeded once) |
| `products`            | Canonical, retailer-agnostic product catalog                        | On admin approval  |
| `categories`          | Hierarchical product taxonomy                                       | Rare (seeded once) |
| `product_listings`    | Junction: links a `product` to a `supermarket` via `retailer_sku`   | On match/approval  |
| `discovered_products` | Staging table for unmatched scraped items awaiting admin review     | Every scrape run   |
| `current_prices`      | Materialized latest price per listing (single row, UPSERT)          | Every scrape run   |
| `price_histories`     | Append-only time-series of all price observations (~8.97M+ records) | Every scrape run   |
| `job_runs`            | Audit log for BullMQ job execution lifecycle                        | Every scrape run   |
| `job_logs`            | Streaming progress logs from workers                                | During scrape run  |

### Core Table Usage

#### `discovered_products` — Staging Area for Unrecognized Items

The `discovered_products` table acts as a **quarantine zone** for scraped products that cannot be automatically matched to a canonical product. It is the safety net that ensures no data is lost when the 4-step matching engine fails.

**When is it written to?**

A row is inserted/upserted into `discovered_products` in two scenarios during the matching pipeline:

| Trigger                            | Cause                                                                        | `match_candidate_product_id`         | Status    |
| ---------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------ | --------- |
| **Step 2 (fuzzy, brand mismatch)** | pg_trgm found a candidate with similarity ≥ 0.3, but the brand doesn't match | Set to best candidate's `product_id` | `pending` |
| **Step 3 (no match at all)**       | Barcode, SKU, and fuzzy name all failed — completely unknown product         | `NULL`                               | `pending` |

**Key behavior:**

- **UPSERT on `(supermarket_id, retailer_sku)`** — re-scraping the same product updates name, price, imageUrl etc. without creating duplicate rows
- **Status is never overwritten by UPSERT** — once an admin sets `approved` or `dismissed`, subsequent scrapes still update the data fields but leave the status intact
- `match_candidate_product_id` provides a **pre-filled suggestion** for admin review ("this item looks like Product X")
- `raw_data` (JSONB) stores the full adapter response for debugging or re-processing

**How does data leave this table?**

```mermaid
flowchart LR
    DP["discovered_products<br/>(status=pending)"]

    DP -->|"POST /:id/convert"| CONV["Creates NEW product<br/>+ product_listing<br/>+ price records<br/>status → approved"]

    DP -->|"POST /:id/link<br/>{productId}"| LINK["Creates product_listing<br/>under existing product<br/>+ price records<br/>status → approved"]

    DP -->|"PATCH /:id/status<br/>{status:'dismissed'}"| DISMISS["Marked as rejected<br/>No product created<br/>status → dismissed"]

    style DP fill:#ff922b,color:#fff
    style CONV fill:#51cf66,color:#fff
    style LINK fill:#51cf66,color:#fff
    style DISMISS fill:#ff6b6b,color:#fff
```

**Row count:** Variable — depends on how many new products appear between admin review cycles. Typically hundreds to low thousands during initial onboarding of a new retailer, then low single digits per run once the catalog stabilizes.

---

#### `products` — Canonical, Retailer-Agnostic Product Catalog

The `products` table is the **single source of truth** for every product tracked by the system. It stores retailer-agnostic product data — the same "Milo 1kg" product is represented once in `products`, regardless of how many supermarkets sell it.

**When are rows created?**

| Source              | Method                                  | When                                                                  |
| ------------------- | --------------------------------------- | --------------------------------------------------------------------- |
| **Admin Convert**   | `POST /discovered-products/:id/convert` | Admin approves a discovered product → creates a new canonical product |
| **Product Seeding** | `SeedProductsService`                   | Bulk import from curated CSV/seed data during initial setup           |
| **Direct API**      | `POST /products`                        | Manual product creation (rare, admin-only)                            |

Products are **never created automatically** by the scraping pipeline. The matching engine only reads from `products` (barcode lookup, fuzzy name match) — it never writes new rows. This ensures data quality through mandatory admin review.

**How is it queried during scraping?**

| Matching Step           | Query                                                                                                              | Index Used                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| **Step 0: Barcode**     | `SELECT * FROM products WHERE barcode = ?`                                                                         | Partial B-tree on `barcode WHERE barcode IS NOT NULL` |
| **Step 2: Fuzzy name**  | `SELECT *, similarity(name, ?) AS score FROM products WHERE similarity(name, ?) > 0.3 ORDER BY score DESC LIMIT 5` | GIN trigram index on `name`                           |
| **Step 2: Brand-aware** | `0.7 × similarity(name, ?) + 0.3 × similarity(brand, ?)` composite score                                           | GIN trigram + brand column                            |
| **Full-text search**    | `SELECT * FROM products WHERE search_vector @@ to_tsquery(?)`                                                      | GIN index on `search_vector` (tsvector)               |

**Special columns:**

- **`search_vector`** (tsvector) — Automatically maintained by a PostgreSQL trigger that concatenates `name || ' ' || brand` and converts to a tsvector. Enables full-text search on the consumer-facing API (product search bar).
- **`barcode`** (varchar) — EAN-13 or UPC code. Backfilled from `discovered_products` or `product_listings` when a barcode is first seen. Protected by a partial index for sparse data efficiency.
- **`dietary_tags`** (text[]) — PostgreSQL array storing tags like `vegetarian`, `pescatarian`, `no_pork`, `no_beef`. Used for dietary filtering in the mobile and web apps.

---

#### `product_listings` — Junction Table Linking Products to Supermarkets

The `product_listings` table is the **many-to-many bridge** between `products` and `supermarkets`. Each row represents "Product X is sold at Supermarket Y under SKU Z." All pricing data hangs off this table — both `current_prices` and `price_histories` reference `product_listing_id`.

**Why is it separate from `products`?**

The same canonical product (e.g., "Dutch Lady Full Cream Milk 1L") may be sold at multiple supermarkets under different SKUs, URLs, and pack sizes:

| Supermarket     | retailer_sku       | source_url                    | Same `product_id` |
| --------------- | ------------------ | ----------------------------- | ----------------- |
| Jaya Grocer     | `jg-MILK-DL-1L`    | `jayagrocer.com/products/...` | `abc-123`         |
| Lotus           | `lotus-12345`      | `lotus.com.my/item/...`       | `abc-123`         |
| Mydin           | `mydin-DL-FM-1000` | `mydin.com.my/p/...`          | `abc-123`         |
| OpenDOSM (DOSM) | `opendosm-42`      | —                             | `abc-123`         |

Without `product_listings`, you'd have to duplicate the entire `products` row for each supermarket, and cross-retailer price comparison would be impossible.

**When are rows created?**

```mermaid
flowchart TD
    subgraph "Automatic (during scraping)"
        A["Step 0: Barcode match<br/>Product found, but no listing<br/>at this supermarket yet"]
        B["Step 2: Fuzzy match + brand match<br/>High confidence auto-link"]
    end

    subgraph "Admin triggered"
        C["Convert: new product<br/>+ new listing"]
        D["Link: existing product<br/>+ new listing"]
    end

    subgraph "OpenDOSM import"
        E["findOrCreateForOpendosm()<br/>retailer_sku = 'opendosm-{itemCode}'"]
    end

    A --> PL["product_listings"]
    B --> PL
    C --> PL
    D --> PL
    E --> PL

    style PL fill:#4a9eff,color:#fff
```

**`retailer_sku` format by source:**

| Source                | Format                | Example         |
| --------------------- | --------------------- | --------------- |
| Jaya Grocer (Shopify) | Shopify variant ID    | `7832913625244` |
| Lotus (BFF)           | Internal product code | `20089430`      |
| Mydin (Magento)       | Magento SKU string    | `1001234`       |
| OpenDOSM import       | `opendosm-{itemCode}` | `opendosm-42`   |

**Relationship to pricing:**

Every price observation is recorded against a `product_listing_id`, not directly against a `product_id`. This means:

- `current_prices` has a **UNIQUE constraint** on `product_listing_id` — exactly one latest price per listing
- `price_histories` has a **composite index** on `(product_listing_id, observed_at)` — efficient time-series queries
- Cross-retailer comparison queries JOIN `product_listings` → `products` to group listings by canonical product

---

## 3. Pipeline Stages (Detailed)

### Stage 1: Trigger (API Container)

```mermaid
sequenceDiagram
    actor Admin
    participant Controller as IngestionController
    participant Queue as BullMQ (Redis)
    participant DB as job_runs table

    Admin->>Controller: POST /api/v1/ingestion/trigger<br/>{supermarketId?, triggerType}
    Controller->>DB: INSERT job_runs (status='pending')
    Controller->>Queue: queue.add('ingestion', payload)
    Controller-->>Admin: 202 Accepted {jobRunId}
```

**File:** `apps/api/src/modules/ingestion/controllers/ingestion.controller.ts`

- **Endpoint:** `POST /api/v1/ingestion/trigger` (admin-only, JWT + RolesGuard)
- **Payload:** `{ supermarketId?: UUID, triggerType: 'manual' | 'scheduled' }`
- **Behavior:** Enqueues a BullMQ job on the `ingestion` queue and returns immediately
- **Optional:** If `supermarketId` is omitted, all registered adapters will run

### Stage 1.5: BullMQ Queue & Redis (Message Broker)

The BullMQ queue is the **asynchronous decoupling layer** between the API container (which accepts admin requests) and the Worker container (which executes long-running scrape jobs). Redis acts as the persistent message broker.

#### Role & Importance

A single scrape run can take **several minutes** — fetching thousands of paginated API responses from Jaya Grocer, Lotus, and Mydin, then running name matching and price upserts for every product. Without a queue, the admin's HTTP request would block for the entire duration, risk timeouts, and tie up a web server thread.

BullMQ + Redis solves this by splitting the work into two sides:

```
Admin clicks "Trigger Scrape"
        │
        ▼
┌─────────────────────────────┐
│  API Container (fast path)  │   ← Returns 202 in ~50ms
│  1. Create job_runs record  │
│  2. Enqueue payload to Redis│
│  3. Return jobRunId to admin│
└─────────────────────────────┘
        │ (Redis)
        ▼
┌─────────────────────────────┐
│  Worker Container (slow)    │   ← Runs for minutes
│  1. Dequeue job from Redis  │
│  2. Scrape retailer websites│
│  3. Match & persist products│
│  4. Update job_runs status  │
└─────────────────────────────┘
```

**Why this matters for ValueTrack:**

| Concern                | Without Queue                                        | With BullMQ + Redis                                                                |
| ---------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **HTTP response time** | Blocks for minutes (risk 504 timeout)                | Returns `202 Accepted` in ~50ms                                                    |
| **API availability**   | Scrape locks the server thread; other requests stall | API stays fully responsive during scrapes                                          |
| **Failure recovery**   | Admin must manually re-trigger on crash              | Automatic retry with exponential backoff (3 attempts)                              |
| **Crash resilience**   | Lost progress, no record of what happened            | Job payload persists in Redis (AOF); stale-run recovery marks orphans as `stopped` |
| **Observability**      | No visibility into long-running work                 | `job_runs` + `job_logs` tables track lifecycle, duration, errors in real-time      |
| **Scalability**        | Single process bottleneck                            | Can scale workers independently (add more containers consuming the same queue)     |
| **Job deduplication**  | Nothing prevents double-triggering                   | One active job per queue (concurrency=1); dedup check in price persistence         |
| **Resource isolation** | Scrape CPU/memory competes with API requests         | Worker container has its own memory/CPU limits in Docker                           |
| **Scheduling**         | Must use external cron to hit the endpoint           | BullMQ supports delayed/repeatable jobs natively (future: scheduled scrapes)       |

**In summary:** Redis acts as a durable mailbox. The API drops a message ("scrape Jaya Grocer") and walks away. The worker picks it up when ready, does the heavy lifting, and updates the database. If the worker crashes, the message stays in Redis and is retried automatically. The admin can monitor progress via `job_runs` and `job_logs` without waiting.

#### Architecture: Two-Container Model

```mermaid
flowchart LR
    subgraph "API Container (HTTP)"
        CTRL["IngestionController"]
        QUEUE_PROD["BullMQ Queue Producer<br/>(enqueue only)"]
        CTRL --> QUEUE_PROD
    end

    subgraph "Redis 7.4 (Alpine)"
        R["Redis Server<br/>AOF persistence<br/>port 6379"]
    end

    subgraph "Worker Container (No HTTP)"
        QUEUE_CONS["BullMQ Queue Consumer<br/>(dequeue + process)"]
        PROC["IngestionProcessor"]
        QUEUE_CONS --> PROC
    end

    QUEUE_PROD -->|"queue.add()"| R
    R -->|"Job dequeued"| QUEUE_CONS

    style R fill:#dc382d,color:#fff
```

- **API Container** (`apps/api/src/app.module.ts`) — HTTP server that produces jobs into Redis
- **Worker Container** (`apps/api/src/worker.ts`) — Standalone NestJS app context (no HTTP listener) that consumes and processes jobs
- **Both containers** share the same codebase but load different root modules (`AppModule` vs `WorkerAppModule`)

#### Redis Connection

```mermaid
flowchart TD
    subgraph "Docker Compose Network"
        API["api container<br/>REDIS_URL=redis://redis:6379"]
        WORKER["worker container<br/>REDIS_URL=redis://redis:6379"]
        REDIS["redis:7.4-alpine<br/>--appendonly yes<br/>port 6379"]
    end

    API -->|ioredis| REDIS
    WORKER -->|ioredis| REDIS
```

**Configuration** (both `app.module.ts` and `worker-app.module.ts`):

```typescript
BullModule.forRootAsync({
  useFactory: (configService: ConfigService) => ({
    connection: {
      url: configService.getOrThrow<string>('REDIS_URL'),
    },
  }),
  inject: [ConfigService],
});
```

| Setting            | Value                     |
| ------------------ | ------------------------- |
| **Redis image**    | `redis:7.4-alpine`        |
| **Port**           | `6379`                    |
| **Persistence**    | AOF (`--appendonly yes`)  |
| **Client library** | `ioredis` v5 (via BullMQ) |
| **Health check**   | `redis-cli ping` (Docker) |
| **Env variable**   | `REDIS_URL`               |

#### Queue Registry

Four BullMQ queues are registered in the system. All share the same `DEFAULT_JOB_OPTIONS`:

**File:** `apps/api/src/workers/worker.module.ts`

```typescript
BullModule.registerQueue(
  { name: QueueName.IMPORT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
  { name: QueueName.INGESTION, defaultJobOptions: DEFAULT_JOB_OPTIONS },
  { name: QueueName.ALERT, defaultJobOptions: DEFAULT_JOB_OPTIONS },
  { name: QueueName.FORECAST, defaultJobOptions: DEFAULT_JOB_OPTIONS },
);
```

**`QueueName` enum** (`packages/shared-types/src/index.ts`):

| Queue Name  | Redis Key        | Purpose                                       | Processor Status         |
| ----------- | ---------------- | --------------------------------------------- | ------------------------ |
| `INGESTION` | `bull:ingestion` | Retailer web scraping + product matching      | Active                   |
| `IMPORT`    | `bull:import`    | OpenDOSM PriceCatcher dataset batch imports   | Active                   |
| `FORECAST`  | `bull:forecast`  | ML price predictions (Prophet model training) | Active                   |
| `ALERT`     | `bull:alert`     | Price/spending alert evaluation               | Defined, not implemented |

#### Job Payload (Serialized into Redis)

When the controller enqueues a job, this payload is JSON-serialized and stored in Redis:

```typescript
// Interface: IngestionJobData
interface IngestionJobData {
  supermarketId?: string; // Optional UUID — omit to scrape all retailers
  triggerType?: string; // 'manual' | 'scheduled' | 'event'
  userId?: string; // Admin UUID who triggered the job
  jobRunId?: string; // Pre-created job_runs record UUID
}
```

**Enqueue code** (`ingestion.controller.ts`):

```typescript
// 1. Create persistent audit record FIRST
const run = await this.jobsService.createRun({
  jobName: 'ingestion-manual',
  jobType: JobType.INGESTION,
  triggerType: TriggerType.MANUAL,
  queueName: QueueName.INGESTION,
  status: 'pending',
  userId,
});

// 2. Enqueue BullMQ job with reference to audit record
const job = await this.ingestionQueue.add('ingestion-manual', {
  supermarketId: dto.supermarketId,
  triggerType: TriggerType.MANUAL,
  userId,
  jobRunId: run.jobRunId, // Links Redis job ↔ DB record
});
```

#### Default Job Options (Retry & Lifecycle)

**File:** `apps/api/src/workers/constants.ts`

```typescript
export const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 5_000, // Base delay: 5 seconds
  },
  removeOnComplete: {
    age: 7 * 24 * 60 * 60, // Auto-delete successful jobs after 7 days
  },
  removeOnFail: {
    age: 30 * 24 * 60 * 60, // Auto-delete failed jobs after 30 days
  },
};
```

**Retry sequence with exponential backoff:**

```mermaid
flowchart LR
    A["Attempt 1<br/>Immediate"] -->|Fails| B["⏳ 5s delay"]
    B --> C["Attempt 2<br/>Retry #1"]
    C -->|Fails| D["⏳ 25s delay<br/>(5² = 25)"]
    D --> E["Attempt 3<br/>Retry #2"]
    E -->|Fails| F["❌ Marked FAILED<br/>Kept 30 days in Redis"]
    E -->|Succeeds| G["✅ Marked COMPLETED<br/>Kept 7 days in Redis"]
    A -->|Succeeds| G

    style F fill:#ff6b6b,color:#fff
    style G fill:#51cf66,color:#fff
```

| Setting                | Value              | Explanation                           |
| ---------------------- | ------------------ | ------------------------------------- |
| **Max attempts**       | 3                  | 1 initial + 2 retries                 |
| **Backoff type**       | Exponential        | Delay doubles each retry              |
| **Base delay**         | 5,000 ms           | First retry waits 5 seconds           |
| **Second retry delay** | 25,000 ms          | 5² = 25 seconds                       |
| **Remove on complete** | After 7 days       | Redis auto-cleanup of successful jobs |
| **Remove on fail**     | After 30 days      | Failed jobs kept longer for debugging |
| **Concurrency**        | 1 (BullMQ default) | One ingestion job processed at a time |

#### Worker Bootstrap & Container Separation

The worker runs as a **headless NestJS application context** — no HTTP server, only BullMQ consumers:

**File:** `apps/api/src/worker.ts`

```typescript
const app = await NestFactory.createApplicationContext(WorkerAppModule);
logger.log('Worker process started — listening for BullMQ jobs');
```

**Docker container:** `infrastructure/docker/Dockerfile.worker`

```mermaid
flowchart TD
    subgraph "API Container"
        direction TB
        AM["AppModule"]
        AM --> HTTP["HTTP Server :3000"]
        AM --> QP["Queue Producers<br/>(enqueue only)"]
    end

    subgraph "Worker Container"
        direction TB
        WM["WorkerAppModule"]
        WM --> IP["IngestionProcessor<br/>@Processor('ingestion')"]
        WM --> OP["OpendosmImportProcessor<br/>@Processor('import')"]
        WM --> FP["ForecastProcessor<br/>@Processor('forecast')"]
        WM -.-> AP["AlertProcessor ❌<br/>(not yet implemented)"]
    end

    QP -->|Redis| IP
    QP -->|Redis| OP
    QP -->|Redis| FP

    style AP fill:#666,color:#ccc,stroke-dasharray: 5 5
```

| Aspect              | API Container          | Worker Container                  |
| ------------------- | ---------------------- | --------------------------------- |
| **Entry point**     | `apps/api/src/main.ts` | `apps/api/src/worker.ts`          |
| **Root module**     | `AppModule`            | `WorkerAppModule`                 |
| **HTTP server**     | Yes (port 3000)        | No (headless context)             |
| **Queue role**      | Producer (enqueue)     | Consumer (process)                |
| **Dockerfile**      | `Dockerfile.api`       | `Dockerfile.worker`               |
| **SIGTERM handler** | Graceful HTTP shutdown | Graceful queue drain + disconnect |

#### Job Auto-Chaining

After an ingestion job completes, the processor **automatically enqueues a follow-up seed job**:

```mermaid
sequenceDiagram
    participant IP as IngestionProcessor
    participant IS as IngestionService
    participant Queue as BullMQ (Redis)
    participant DB as job_runs

    IP->>IS: runIngestion(supermarketId)
    IS-->>IP: IngestionRunSummary[]

    Note over IP: Auto-chain: enqueue seed job
    IP->>DB: INSERT job_runs (jobName='seed-products',<br/>triggerType='event', status='pending')
    IP->>Queue: queue.add('seed-products', {jobRunId})
    Note over Queue: Seed job runs next<br/>(product seeding pipeline)
```

- **Trigger type:** `'event'` (system-initiated, not manual)
- **Purpose:** Ensures newly discovered products trigger downstream processing

#### Stale-Job Recovery

If the worker container crashes mid-job, the `job_runs` record is left in `status='running'` forever. The `BaseWorkerProcessor` handles this automatically:

```mermaid
flowchart TD
    A["Worker starts processing<br/>new job on queue"] --> B["BaseWorkerProcessor.onActive()"]
    B --> C["jobsService.stopStaleRuns(queueName)"]
    C --> D["UPDATE job_runs<br/>SET status='stopped'<br/>WHERE queue_name = ?<br/>AND status = 'running'"]
    D --> E["Create/update job_runs<br/>for current job<br/>status='running'"]

    style D fill:#ffd43b,color:#000
```

This ensures that **at most one `running` record** exists per queue at any time, and crashed jobs are marked as `stopped` for admin visibility.

#### Redis Data Structure (BullMQ Internals)

BullMQ uses Redis sorted sets and hashes to manage job lifecycle:

| Redis Key Pattern          | Type       | Purpose                             |
| -------------------------- | ---------- | ----------------------------------- |
| `bull:ingestion:waiting`   | Sorted Set | Jobs waiting to be processed        |
| `bull:ingestion:active`    | Sorted Set | Currently processing jobs           |
| `bull:ingestion:completed` | Sorted Set | Successfully completed jobs         |
| `bull:ingestion:failed`    | Sorted Set | Failed jobs (kept 30 days)          |
| `bull:ingestion:delayed`   | Sorted Set | Jobs waiting for retry backoff      |
| `bull:ingestion:{jobId}`   | Hash       | Individual job data + metadata      |
| `bull:ingestion:meta`      | Hash       | Queue metadata (paused state, etc.) |

### Stage 2: Queue Processing (Worker Container)

**File:** `apps/api/src/workers/processors/ingestion.processor.ts`

```mermaid
sequenceDiagram
    participant Queue as BullMQ (Redis)
    participant Processor as IngestionProcessor
    participant Base as BaseWorkerProcessor
    participant DB as job_runs

    Queue->>Processor: Job dequeued
    Base->>DB: UPDATE job_runs SET status='running', started_at=NOW()
    Base->>DB: Mark stale 'running' rows as 'stopped'
    Processor->>Processor: Deserialize payload
    Processor->>Processor: Call IngestionService.runIngestion()

    alt Success
        Base->>DB: UPDATE job_runs SET status='completed', duration_ms=...
    else Failure
        Base->>DB: UPDATE job_runs SET status='failed', error_summary=...
    end
```

- **Class:** `IngestionProcessor extends BaseWorkerProcessor`
- **Lifecycle hooks:**
  - `@OnWorkerEvent('active')` → Creates/updates `job_runs` record (status=`running`)
  - `@OnWorkerEvent('completed')` → Updates `job_runs` to `completed` with duration
  - `@OnWorkerEvent('failed')` → Updates `job_runs` to `failed` with error details
- **Stale-job recovery:** On activation, marks all orphaned `running` rows as `stopped`

### Stage 3: Orchestration (IngestionService)

**File:** `apps/api/src/modules/ingestion/services/ingestion.service.ts`

```mermaid
flowchart TD
    A[runIngestion] --> B{supermarketId<br/>provided?}
    B -->|Yes| C[Get single adapter]
    B -->|No| D[Get all registered adapters]
    C --> E[runAdapterIngestion]
    D --> E
    E --> F["adapter.scrape()"]
    F --> G[ScrapedProduct array]
    G --> H["Loop: processScrapedProduct()"]
    H --> I{Match result?}
    I -->|updated| J[pricesUpdated++]
    I -->|dedup| K[pricesSkippedDedup++]
    I -->|discovered| L[discoveredNew++]
    I -->|error| M[errors++]
    J --> N[IngestionRunSummary]
    K --> N
    L --> N
    M --> N
```

**Key method:** `runAdapterIngestion(adapter, options)`

1. Calls `adapter.scrape()` → returns `ScrapeResult { products[], pagesScraped, errors }`
2. Iterates each `ScrapedProduct`, calling `processScrapedProduct()`
3. Aggregates results into `IngestionRunSummary`:
   - `pricesUpdated` — matched products with price upsert
   - `pricesSkippedDedup` — already scraped today
   - `discoveredNew` — new unmatched products staged
   - `errors` — per-product processing failures

### Stage 4: Retailer Adapters (Scraping)

**Interface:** `IRetailerAdapter`

```typescript
interface IRetailerAdapter {
  readonly name: string; // e.g. 'jaya-grocer'
  readonly supermarketId: string; // UUID from DB
  scrape(): Promise<ScrapeResult>;
}
```

**Output format:** `ScrapedProduct`

```typescript
interface ScrapedProduct {
  retailerSku: string; // Retailer's unique product code
  name: string; // Product name
  brand?: string; // Brand name (if available)
  price: number; // Current price (MYR)
  currency?: string; // Default: 'MYR'
  sourceUrl?: string; // Product page URL
  categoryHint?: string; // Raw category breadcrumb
  imageUrl?: string; // Product image URL
  barcode?: string; // EAN-13/UPC (if available)
  rawData?: object; // Full raw API response
}
```

```mermaid
flowchart LR
    subgraph "HTTP Adapters"
        JG[Jaya Grocer<br/>Shopify API<br/>~9,800 products]
        LT[Lotus<br/>BFF REST<br/>~4,800 products]
        MD[Mydin<br/>Magento GraphQL<br/>~2,500 products]
    end

    subgraph "Browser Adapters"
        AE[AEON<br/>Spresso SPA<br/>⚠️ Blocked by DataDome]
    end

    subgraph "Shared Services"
        HTTP[ScraperHttpService<br/>• p-queue rate limit<br/>• SHA256 cache<br/>• UA rotation]
        PW[ScraperPlaywrightService<br/>• Headless Chromium<br/>• Stealth mode<br/>• Session persistence]
    end

    JG --> HTTP
    LT --> HTTP
    MD --> HTTP
    AE --> PW
```

### Stage 5: Product Matching & Persistence

This is the core of the pipeline — the 4-step matching process that determines whether a scraped product is known, similar, or entirely new. See [Section 4](#4-product-matching-algorithm) for full detail.

---

## 4. Product Matching Algorithm

The `processScrapedProduct()` method implements a **4-step cascading match** algorithm. Each scraped product flows through these steps in order, stopping at the first successful match.

### Complete Matching Flowchart

```mermaid
flowchart TD
    START([ScrapedProduct<br/>from adapter]) --> STEP0

    subgraph "Step 0: Barcode Match"
        STEP0{Has barcode?}
        STEP0 -->|No| STEP1
        STEP0 -->|Yes| BC_QUERY["Query: products<br/>WHERE barcode = ?"]
        BC_QUERY --> BC_FOUND{Product<br/>found?}
        BC_FOUND -->|No| STEP1
        BC_FOUND -->|Yes| BC_LISTING{"Listing exists?<br/>(by SKU + supermarket)"}
        BC_LISTING -->|Yes| BC_BACKFILL["Backfill barcode<br/>on listing & product<br/>if missing"]
        BC_LISTING -->|No| BC_CREATE["CREATE product_listing<br/>(productId, supermarketId,<br/>retailerSku)"]
        BC_BACKFILL --> UPSERT_PRICE
        BC_CREATE --> UPSERT_PRICE
    end

    subgraph "Step 1: SKU Match"
        STEP1["Query: product_listings<br/>WHERE retailer_sku = ?<br/>AND supermarket_id = ?"]
        STEP1 --> SKU_FOUND{Listing<br/>found?}
        SKU_FOUND -->|No| STEP2
        SKU_FOUND -->|Yes| SKU_BACKFILL["Backfill barcode<br/>on listing & linked product<br/>if missing"]
        SKU_BACKFILL --> UPSERT_PRICE
    end

    subgraph "Step 2: Fuzzy Name Match (pg_trgm)"
        STEP2["Query: products<br/>WHERE similarity(name, ?) > 0.3<br/>ORDER BY score DESC<br/>LIMIT 5"]
        STEP2 --> FUZZY_FOUND{Candidates<br/>returned?}
        FUZZY_FOUND -->|No| STEP3
        FUZZY_FOUND -->|Yes| BRAND_CHECK{"Brand matches?<br/>(case-insensitive<br/>or both null)"}
        BRAND_CHECK -->|Yes| AUTO_LINK["HIGH CONFIDENCE<br/>CREATE product_listing<br/>(auto-link to best match)"]
        BRAND_CHECK -->|No| STAGE_CANDIDATE["MEDIUM CONFIDENCE<br/>UPSERT discovered_products<br/>matchCandidateProductId = best.id"]
        AUTO_LINK --> UPSERT_PRICE
    end

    subgraph "Step 3: No Match"
        STEP3["UPSERT discovered_products<br/>status = 'pending'<br/>matchCandidateProductId = NULL"]
    end

    subgraph "Price Persistence"
        UPSERT_PRICE["upsertPrice()"] --> DEDUP{"price_histories<br/>already has entry<br/>for today?"}
        DEDUP -->|Yes| RESULT_DEDUP[/"Return 'dedup'"/]
        DEDUP -->|No| WRITE_PRICES["UPSERT current_prices<br/>INSERT price_histories<br/>(source='scrape')"]
        WRITE_PRICES --> RESULT_UPDATED[/"Return 'updated'"/]
    end

    STAGE_CANDIDATE --> RESULT_DISCOVERED[/"Return 'discovered'"/]
    STEP3 --> RESULT_DISCOVERED

    style STEP0 fill:#4a9eff,color:#fff
    style STEP1 fill:#4a9eff,color:#fff
    style STEP2 fill:#4a9eff,color:#fff
    style STEP3 fill:#ff6b6b,color:#fff
    style UPSERT_PRICE fill:#51cf66,color:#fff
    style RESULT_UPDATED fill:#51cf66,color:#fff
    style RESULT_DEDUP fill:#ffd43b,color:#000
    style RESULT_DISCOVERED fill:#ff922b,color:#fff
    style STAGE_CANDIDATE fill:#ff922b,color:#fff
```

### Matching Steps in Detail

#### Step 0: Barcode Match (Highest Confidence)

| Aspect       | Detail                                                         |
| ------------ | -------------------------------------------------------------- |
| **Trigger**  | Scraped product has a non-null `barcode`                       |
| **Query**    | `SELECT * FROM products WHERE barcode = :barcode`              |
| **Result**   | Exact EAN-13/UPC match → highest confidence                    |
| **Action**   | Find or create `product_listing` → upsert price                |
| **Backfill** | Propagates barcode to listing and canonical product if missing |

#### Step 1: SKU Match (High Confidence)

| Aspect       | Detail                                                                              |
| ------------ | ----------------------------------------------------------------------------------- |
| **Trigger**  | Step 0 failed or product has no barcode                                             |
| **Query**    | `SELECT * FROM product_listings WHERE retailer_sku = :sku AND supermarket_id = :id` |
| **Result**   | Known retailer SKU → this product has been seen before                              |
| **Action**   | Upsert price directly on the existing listing                                       |
| **Backfill** | Propagates barcode to listing and its linked canonical product if missing           |

#### Step 2: Fuzzy Name Match (Variable Confidence)

| Aspect           | Detail                                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **Trigger**      | Steps 0–1 failed (no barcode match, no SKU match)                                                                          |
| **Query**        | `SELECT *, similarity(name, :name) AS score FROM products WHERE similarity(name, :name) > 0.3 ORDER BY score DESC LIMIT 5` |
| **Scoring**      | Brand-aware: `0.7 × similarity(name) + 0.3 × similarity(brand)`                                                            |
| **Threshold**    | 0.3 minimum (30% character trigram overlap)                                                                                |
| **High conf.**   | Best match + brand matches (case-insensitive or both null) → **auto-link**                                                 |
| **Medium conf.** | Best match + brand mismatch → stage as `discovered` with `matchCandidateProductId`                                         |

#### Step 3: No Match (New Product)

| Aspect      | Detail                                                                  |
| ----------- | ----------------------------------------------------------------------- |
| **Trigger** | All previous steps failed — completely unrecognized product             |
| **Action**  | `UPSERT INTO discovered_products` with status=`pending`                 |
| **Unique**  | Constraint on `(supermarket_id, retailer_sku)` — re-scrapes update      |
| **Data**    | Name, brand, price, sourceUrl, categoryHint, imageUrl, barcode, rawData |

### Category Hint Mapping

Raw category strings from retailers are normalized via `CategoryHintMapService`:

```
"Fruits", "fresh produce > fruits"         → "Fruits"
"Meat", "poultry", "pork"                  → "Meat & Poultry"
"Sauce & paste", "spices & dry condiments" → "Sauces, Spices & Condiments"
```

This enriches `discovered_products.category_hint` for easier admin review.

---

## 5. State Transitions & Lifecycle

### Discovered Product Status

```mermaid
stateDiagram-v2
    [*] --> pending: Scraped product<br/>no match found

    pending --> approved: Admin converts<br/>or links product
    pending --> dismissed: Admin rejects<br/>product
    pending --> pending: Re-scraped<br/>(UPSERT updates data)

    dismissed --> pending: Admin resets<br/>status

    approved --> [*]: Product now in<br/>canonical catalog

    note right of pending
        Default state.
        May have matchCandidateProductId
        if fuzzy match found a candidate.
    end note

    note right of approved
        Conversion creates:
        1. products row (if convert)
        2. product_listings row
        3. current_prices + price_histories
    end note
```

### Job Run Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending: Job enqueued<br/>(Controller)

    pending --> running: Worker picks up job<br/>(onActive hook)
    running --> completed: Pipeline finishes<br/>(onCompleted hook)
    running --> failed: Error thrown<br/>(onFailed hook)
    running --> stopped: Worker crash<br/>(stale-job recovery)

    completed --> [*]
    failed --> [*]
    stopped --> [*]
```

### Product Data Lifecycle (End-to-End)

```mermaid
flowchart LR
    subgraph "Scraping Phase"
        A["Retailer Website"] -->|Adapter scrape| B["ScrapedProduct\n(in-memory)"]
    end

    subgraph "Matching Phase"
        B -->|Barcode/SKU/Fuzzy match| C["Existing product_listing"]
        B -->|No match| D["discovered_products\n(status=pending)"]
        B -->|Fuzzy + brand match| E["New product_listing\n(auto-linked)"]
    end

    subgraph "Admin Review Phase"
        D -->|Convert| F["New product +\nnew product_listing"]
        D -->|Link| G["Existing product +\nnew product_listing"]
        D -->|Dismiss| H["Rejected\n(no further action)"]
    end

    subgraph "Pricing Phase"
        C --> I["UPSERT current_prices\nINSERT price_histories"]
        E --> I
        F --> I
        G --> I
    end

    subgraph "Consumer APIs"
        I --> J["Search / Compare\nPrice Charts\nRecommendations\nML Forecasts"]
    end

    style D fill:#ff922b,color:#fff
    style H fill:#ff6b6b,color:#fff
    style I fill:#51cf66,color:#fff
    style J fill:#4a9eff,color:#fff
```

---

## 6. Admin Review Workflow

### API Endpoints

| Method | Endpoint                                   | Action                            |
| ------ | ------------------------------------------ | --------------------------------- |
| GET    | `/api/v1/discovered-products`              | List with status/pagination       |
| GET    | `/api/v1/discovered-products/:id`          | Get single discovered product     |
| PUT    | `/api/v1/discovered-products/:id`          | Update fields (name, brand, etc)  |
| DELETE | `/api/v1/discovered-products/:id`          | Delete discovered product         |
| PATCH  | `/api/v1/discovered-products/:id/status`   | Change status (pending/dismissed) |
| POST   | `/api/v1/discovered-products/:id/convert`  | Convert to NEW canonical product  |
| POST   | `/api/v1/discovered-products/:id/link`     | Link to EXISTING product          |
| POST   | `/api/v1/discovered-products/bulk-convert` | Batch convert multiple            |
| POST   | `/api/v1/discovered-products/bulk-link`    | Batch link multiple               |

All endpoints require **JWT authentication** + **admin role**.

### Convert Flow (New Product)

```mermaid
sequenceDiagram
    actor Admin
    participant API as DiscoveredProductsController
    participant Conv as ConversionService
    participant ProdRepo as products table
    participant ListRepo as product_listings table
    participant PriceRepo as current_prices / price_histories

    Admin->>API: POST /:id/convert<br/>{categoryId, name?, brand?,<br/>unitLabel?, unitSize?}
    API->>Conv: convert(id, dto)
    Conv->>Conv: Fetch discovered product
    Conv->>ProdRepo: INSERT INTO products<br/>(name, brand, categoryId,<br/>unitLabel, unitSize)
    ProdRepo-->>Conv: new product {productId}
    Conv->>ListRepo: INSERT INTO product_listings<br/>(productId, supermarketId,<br/>retailerSku, sourceUrl)
    ListRepo-->>Conv: new listing {productListingId}

    alt Has price
        Conv->>PriceRepo: UPSERT current_prices<br/>INSERT price_histories<br/>(source='scrape', batch='conversion-...')
    end

    Conv->>Conv: UPDATE discovered_products<br/>SET status='approved',<br/>reviewed_at=NOW()
    Conv-->>API: {productId, productListingId,<br/>discoveredProductId}
    API-->>Admin: 201 Created
```

### Link Flow (Existing Product)

```mermaid
sequenceDiagram
    actor Admin
    participant API as DiscoveredProductsController
    participant Conv as ConversionService
    participant ProdRepo as products table
    participant ListRepo as product_listings table
    participant PriceRepo as current_prices / price_histories

    Admin->>API: POST /:id/link<br/>{productId}
    API->>Conv: link(id, productId)
    Conv->>Conv: Fetch discovered product
    Conv->>ProdRepo: Verify product exists
    Conv->>ListRepo: INSERT INTO product_listings<br/>(productId, supermarketId,<br/>retailerSku, sourceUrl)
    ListRepo-->>Conv: new listing {productListingId}

    alt Has price
        Conv->>PriceRepo: UPSERT current_prices<br/>INSERT price_histories
    end

    Conv->>Conv: UPDATE discovered_products<br/>SET status='approved',<br/>reviewed_at=NOW()
    Conv-->>API: {productId, productListingId,<br/>discoveredProductId}
    API-->>Admin: 200 OK
```

---

## 7. Price Persistence Flow

### Deduplication Strategy

Each scrape run checks whether a price has already been recorded **today** for a given listing:

```mermaid
flowchart TD
    A[upsertPrice called<br/>productListingId, price, batchId, observedAt] --> B

    B["Query: SELECT FROM price_histories<br/>WHERE product_listing_id = ?<br/>AND DATE(observed_at) = DATE(NOW())"]

    B --> C{Row exists<br/>for today?}
    C -->|Yes| D["Return 'dedup'<br/>(skip write)"]
    C -->|No| E["UPSERT current_prices<br/>ON CONFLICT (product_listing_id)<br/>DO UPDATE SET price, observed_at"]
    E --> F["INSERT price_histories<br/>source = 'scrape'<br/>source_batch_id = batchId"]
    F --> G["Return 'updated'"]

    style D fill:#ffd43b,color:#000
    style G fill:#51cf66,color:#fff
```

### Tables Written Per Scrape Run

```mermaid
flowchart LR
    subgraph "Per Matched Product"
        CP["current_prices<br/>UPSERT (1 row per listing)"]
        PH["price_histories<br/>INSERT (append-only log)"]
    end

    subgraph "Per Unmatched Product"
        DP["discovered_products<br/>UPSERT (staging)"]
    end

    subgraph "Per Job"
        JR["job_runs<br/>UPDATE lifecycle"]
        JL["job_logs<br/>INSERT progress"]
    end
```

### Current Prices vs Price Histories

| Aspect           | `current_prices`                                 | `price_histories`                           |
| ---------------- | ------------------------------------------------ | ------------------------------------------- |
| **Cardinality**  | 1 row per `product_listing_id` (UNIQUE)          | Many rows per listing (append-only)         |
| **Update mode**  | UPSERT (overwrite on conflict)                   | INSERT only (never updated)                 |
| **Purpose**      | "What is the price of X at Y right now?"         | "How has the price of X changed over time?" |
| **Record count** | ~17,100 (one per active listing)                 | ~8.97M+ (growing daily)                     |
| **Source**       | Scrape runs only                                 | Scrape, OpenDOSM, manual                    |
| **Consumers**    | Search results, price comparison, cart optimizer | Charts, analytics, ML forecasting (Prophet) |

---

## 8. Data Flow Diagrams

### Complete System Data Flow

```mermaid
flowchart TB
    subgraph "External Sources"
        JG["🏪 Jaya Grocer<br/>Shopify API"]
        LT["🏪 Lotus<br/>BFF REST"]
        MD["🏪 Mydin<br/>Magento GraphQL"]
        AE["🏪 AEON<br/>Spresso SPA ⚠️"]
    end

    subgraph "Trigger Layer"
        ADMIN["👤 Admin Dashboard"]
        CRON["⏰ Scheduled Trigger"]
        ADMIN -->|POST /ingestion/trigger| CTRL["IngestionController"]
        CRON -->|POST /ingestion/trigger| CTRL
        CTRL -->|Enqueue| REDIS["Redis / BullMQ<br/>ingestion queue"]
    end

    subgraph "Worker Layer"
        REDIS -->|Dequeue| PROC["IngestionProcessor"]
        PROC -->|Lifecycle tracking| JRUNS["📋 job_runs"]
        PROC -->|Progress logs| JLOGS["📋 job_logs"]
        PROC --> SVC["IngestionService<br/>(Orchestrator)"]
    end

    subgraph "Scraping Layer"
        SVC -->|scrape()| JG
        SVC -->|scrape()| LT
        SVC -->|scrape()| MD
        SVC -->|scrape()| AE
        JG -->|ScrapedProduct[]| SVC
        LT -->|ScrapedProduct[]| SVC
        MD -->|ScrapedProduct[]| SVC
    end

    subgraph "Matching Layer"
        SVC -->|processScrapedProduct| MATCH["4-Step Matching Engine"]

        MATCH -->|"Step 0: Barcode"| PROD_TBL["📦 products"]
        MATCH -->|"Step 1: SKU"| LIST_TBL["🔗 product_listings"]
        MATCH -->|"Step 2: Fuzzy (pg_trgm)"| PROD_TBL

        MATCH -->|"Match found"| PRICE_FLOW["Price Persistence"]
        MATCH -->|"No match / partial"| DISC_TBL["🔍 discovered_products<br/>(status=pending)"]
    end

    subgraph "Price Persistence"
        PRICE_FLOW -->|UPSERT| CP["💰 current_prices"]
        PRICE_FLOW -->|INSERT| PH["📈 price_histories"]
    end

    subgraph "Admin Review"
        DISC_TBL -->|Review queue| ADMIN2["👤 Admin"]
        ADMIN2 -->|Convert| NEW_PROD["New product +<br/>product_listing"]
        ADMIN2 -->|Link| EXIST_PROD["Existing product +<br/>new product_listing"]
        ADMIN2 -->|Dismiss| REJECTED["❌ Rejected"]
        NEW_PROD --> PRICE_FLOW
        EXIST_PROD --> PRICE_FLOW
    end

    subgraph "Consumer Layer"
        CP --> SEARCH["🔍 Search API"]
        CP --> COMPARE["📊 Price Comparison"]
        PH --> CHARTS["📈 Price Charts"]
        PH --> FORECAST["🤖 ML Forecasting<br/>(Prophet)"]
        FORECAST --> PRED["📋 price_predictions"]
        CP --> RECS["💡 Recommendations"]
    end

    style DISC_TBL fill:#ff922b,color:#fff
    style CP fill:#51cf66,color:#fff
    style PH fill:#51cf66,color:#fff
    style REJECTED fill:#ff6b6b,color:#fff
    style PROD_TBL fill:#4a9eff,color:#fff
    style LIST_TBL fill:#4a9eff,color:#fff
```

### Data Volume & Cardinality

```mermaid
graph TD
    S["supermarkets<br/>4 rows"] -->|1:N| PL["product_listings<br/>~17,100 rows"]
    P["products<br/>~5,000+ rows"] -->|1:N| PL
    PL -->|1:1| CP["current_prices<br/>~17,100 rows"]
    PL -->|1:N| PH["price_histories<br/>~8.97M+ rows"]
    S -->|1:N| DP["discovered_products<br/>variable (pending review)"]
    P -.->|match candidate| DP
    C["categories<br/>~15 rows"] -->|1:N| P

    style PH fill:#ff6b6b,color:#fff
    style CP fill:#51cf66,color:#fff
    style DP fill:#ff922b,color:#fff
```

### Table Write Operations by Pipeline Stage

| Pipeline Stage        | Tables Read                               | Tables Written                                                                             |
| --------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| **1. Trigger**        | —                                         | `job_runs` (INSERT, status=pending)                                                        |
| **2. Queue Process**  | `job_runs`                                | `job_runs` (UPDATE status=running)                                                         |
| **3. Scrape**         | External retailer APIs                    | —                                                                                          |
| **4a. Barcode Match** | `products` (by barcode)                   | `product_listings` (CREATE if missing), backfill barcode                                   |
| **4b. SKU Match**     | `product_listings` (by SKU + supermarket) | Backfill barcode on listing + product                                                      |
| **4c. Fuzzy Match**   | `products` (pg_trgm similarity)           | `product_listings` (CREATE if auto-link), or `discovered_products`                         |
| **4d. No Match**      | —                                         | `discovered_products` (UPSERT, status=pending)                                             |
| **5. Price Upsert**   | `price_histories` (dedup check)           | `current_prices` (UPSERT), `price_histories` (INSERT)                                      |
| **6. Job Complete**   | —                                         | `job_runs` (UPDATE status=completed/failed)                                                |
| **7. Admin Convert**  | `discovered_products`                     | `products`, `product_listings`, `current_prices`, `price_histories`, `discovered_products` |
| **7. Admin Link**     | `discovered_products`, `products`         | `product_listings`, `current_prices`, `price_histories`, `discovered_products`             |
| **7. Admin Dismiss**  | `discovered_products`                     | `discovered_products` (status=dismissed)                                                   |

---

## Appendix: Key Source Files

| File                                                                               | Purpose                                             |
| ---------------------------------------------------------------------------------- | --------------------------------------------------- |
| `apps/api/src/modules/ingestion/controllers/ingestion.controller.ts`               | Trigger endpoints                                   |
| `apps/api/src/modules/ingestion/controllers/discovered-products.controller.ts`     | Admin review endpoints                              |
| `apps/api/src/modules/ingestion/services/ingestion.service.ts`                     | Orchestrator + 4-step matching                      |
| `apps/api/src/modules/ingestion/services/discovered-product-conversion.service.ts` | Convert/Link workflows                              |
| `apps/api/src/modules/ingestion/services/category-hint-map.service.ts`             | Category normalization                              |
| `apps/api/src/modules/ingestion/interfaces/ingestion.interface.ts`                 | Adapter & ScrapedProduct interfaces                 |
| `apps/api/src/modules/ingestion/adapters/*.adapter.ts`                             | Retailer-specific scrapers                          |
| `apps/api/src/workers/processors/ingestion.processor.ts`                           | BullMQ job processor                                |
| `apps/api/src/workers/base-worker.processor.ts`                                    | Job lifecycle tracking                              |
| `apps/api/src/modules/retailers/services/product-listings.service.ts`              | Listing CRUD + SKU lookup                           |
| `apps/api/src/modules/products/repositories/products.repository.ts`                | Barcode & fuzzy match queries                       |
| `apps/api/src/database/schema/discovered-products.ts`                              | Discovered products schema                          |
| `apps/api/src/database/schema/retailers.ts`                                        | Supermarkets, stores, product_listings schema       |
| `apps/api/src/database/schema/products.ts`                                         | Products, categories schema                         |
| `apps/api/src/database/schema/pricing.ts`                                          | Current prices, price histories, predictions schema |
| `apps/api/src/database/schema/jobs.ts`                                             | Job runs, job logs schema                           |

---

## Appendix: Pipeline Overview Diagram

A single mid-level diagram showing the scraping pipeline end-to-end — from retailer websites through matching and admin review to the final price tables, with every database table annotated at the step where it is read or written.

### Mermaid (rendered in Markdown)

```mermaid
flowchart TD
    %% ── Trigger ──
    ADMIN["👤 Admin / Scheduler"] -->|"POST /ingestion/trigger"| API["API Container"]
    API -->|"INSERT job_runs\n(status=pending)"| JR[("🗄️ job_runs")]
    API -->|"queue.add()"| REDIS["📮 BullMQ / Redis"]

    %% ── Worker picks up ──
    REDIS -->|"Job dequeued"| WORKER["Worker Container"]
    WORKER -->|"UPDATE status=running"| JR

    %% ── Scrape ──
    WORKER --> SCRAPE["Retailer Adapters\n(Jaya Grocer, Lotus, Mydin)"]
    SCRAPE -->|"ScrapedProduct[]"| HAS_BC{"Has\nbarcode?"}

    %% ── Step 0: Barcode lookup ──
    HAS_BC -->|"Yes"| BC_LOOKUP["Barcode lookup\nin products"]
    BC_LOOKUP --> PROD[("🗄️ products")]
    PROD --> BC_MATCH{"Barcode\nmatch?"}
    BC_MATCH -->|"Yes"| LIST_EXISTS{"Listing\nexists?"}
    LIST_EXISTS -->|"No"| CREATE_LIST0["CREATE\nproduct_listings"]
    LIST_EXISTS -->|"Yes"| BACKFILL0["Backfill barcode\non listing"]
    CREATE_LIST0 --> PL[("🗄️ product_listings")]
    BACKFILL0 --> PL
    PL --> PRICE_FLOW

    BC_MATCH -->|"No"| SKU_LOOKUP

    %% ── Step 1: SKU lookup ──
    HAS_BC -->|"No"| SKU_LOOKUP["SKU + supermarket\nlookup in product_listings"]
    SKU_LOOKUP --> PL2[("🗄️ product_listings")]
    PL2 --> SKU_MATCH{"SKU\nmatch?"}
    SKU_MATCH -->|"Yes"| BACKFILL1["Backfill barcode\non listing & product"]
    BACKFILL1 --> PRICE_FLOW

    %% ── Step 2: Fuzzy name match ──
    SKU_MATCH -->|"No"| FUZZY["pg_trgm fuzzy\nname search"]
    FUZZY --> PROD2[("🗄️ products")]
    PROD2 --> FUZZY_MATCH{"Fuzzy\nmatch?"}
    FUZZY_MATCH -->|"Yes"| BRAND{"Brand\nmatch?"}
    BRAND -->|"Yes → auto-link"| CREATE_LIST2["CREATE\nproduct_listings"]
    CREATE_LIST2 --> PL
    CREATE_LIST2 --> PRICE_FLOW
    BRAND -->|"No → stage\nwith candidate"| DP[("🗄️ discovered_products\n(status=pending,\nmatchCandidateProductId)")]

    %% ── Step 3: No match at all ──
    FUZZY_MATCH -->|"No"| DP

    %% ── Price persistence ──
    PRICE_FLOW["Price Persistence"]
    PRICE_FLOW -->|"dedup check\n(already today?)"| PH[("🗄️ price_histories")]
    PRICE_FLOW -->|"UPSERT"| CP[("🗄️ current_prices")]
    PRICE_FLOW -->|"INSERT\nsource='scrape'"| PH

    %% ── Admin review ──
    DP -->|"Convert\n(POST /:id/convert)"| NEW_PROD["INSERT products\n+ product_listings"]
    NEW_PROD --> PROD
    NEW_PROD --> PL
    NEW_PROD --> PRICE_FLOW

    DP -->|"Link\n(POST /:id/link)"| NEW_LIST["INSERT\nproduct_listings"]
    NEW_LIST --> PL
    NEW_LIST --> PRICE_FLOW

    DP -->|"Dismiss"| DISMISSED["status=dismissed\n(no further action)"]

    %% ── Consumer layer ──
    CP --> CONSUMERS["📊 Search · Compare · Charts · ML Forecasts"]
    PH --> CONSUMERS

    %% ── Styles ──
    style REDIS fill:#dc382d,color:#fff
    style PROD fill:#4a9eff,color:#fff
    style PROD2 fill:#4a9eff,color:#fff
    style PL fill:#4a9eff,color:#fff
    style PL2 fill:#4a9eff,color:#fff
    style DP fill:#ff922b,color:#fff
    style CP fill:#51cf66,color:#fff
    style PH fill:#51cf66,color:#fff
    style DISMISSED fill:#ff6b6b,color:#fff
    style JR fill:#868e96,color:#fff
```

### draw.io Compatible Version

Copy the XML below and import into draw.io via **Extras → Edit Diagram** (or save as `.drawio` file). This uses draw.io's Mermaid plugin — paste the Mermaid code inside the `mxGraphModel` wrapper, or use **Arrange → Insert → Advanced → Mermaid** in draw.io.

```xml
<mxfile>
  <diagram name="Scraping Pipeline" id="scraping-pipeline-overview">
    <mxGraphModel>
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <UserObject label="Mermaid Diagram — paste the code below into draw.io's Mermaid import" id="note">
          <mxCell vertex="1" parent="1">
            <mxGeometry x="20" y="20" width="600" height="40" as="geometry"/>
          </mxCell>
        </UserObject>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
```

**draw.io Mermaid code** (paste into Arrange → Insert → Advanced → Mermaid):

```text
flowchart TD
    ADMIN["Admin / Scheduler"] -->|"POST /ingestion/trigger"| API["API Container"]
    API -->|"INSERT job_runs (pending)"| JR[("job_runs")]
    API -->|"queue.add()"| REDIS["BullMQ / Redis"]

    REDIS -->|"Job dequeued"| WORKER["Worker Container"]
    WORKER -->|"UPDATE status=running"| JR

    WORKER --> SCRAPE["Retailer Adapters\n(Jaya Grocer, Lotus, Mydin)"]
    SCRAPE -->|"ScrapedProduct[]"| HAS_BC{"Has barcode?"}

    HAS_BC -->|"Yes"| BC_LOOKUP["Barcode lookup\nin products"]
    BC_LOOKUP --> PROD[("products")]
    PROD --> BC_MATCH{"Barcode match?"}
    BC_MATCH -->|"Yes"| LIST_EXISTS{"Listing exists?"}
    LIST_EXISTS -->|"No"| CREATE_LIST0["CREATE product_listings"]
    LIST_EXISTS -->|"Yes"| BACKFILL0["Backfill barcode on listing"]
    CREATE_LIST0 --> PL[("product_listings")]
    BACKFILL0 --> PL
    PL --> PRICE_FLOW

    BC_MATCH -->|"No"| SKU_LOOKUP

    HAS_BC -->|"No"| SKU_LOOKUP["SKU + supermarket\nlookup in product_listings"]
    SKU_LOOKUP --> PL2[("product_listings")]
    PL2 --> SKU_MATCH{"SKU match?"}
    SKU_MATCH -->|"Yes"| BACKFILL1["Backfill barcode\non listing & product"]
    BACKFILL1 --> PRICE_FLOW

    SKU_MATCH -->|"No"| FUZZY["pg_trgm fuzzy name search"]
    FUZZY --> PROD2[("products")]
    PROD2 --> FUZZY_MATCH{"Fuzzy match?"}
    FUZZY_MATCH -->|"Yes"| BRAND{"Brand match?"}
    BRAND -->|"Yes: auto-link"| CREATE_LIST2["CREATE product_listings"]
    CREATE_LIST2 --> PL
    CREATE_LIST2 --> PRICE_FLOW
    BRAND -->|"No: stage with candidate"| DP[("discovered_products\n(status=pending)")]

    FUZZY_MATCH -->|"No"| DP

    PRICE_FLOW["Price Persistence"]
    PRICE_FLOW -->|"dedup check"| PH[("price_histories")]
    PRICE_FLOW -->|"UPSERT"| CP[("current_prices")]
    PRICE_FLOW -->|"INSERT source=scrape"| PH

    DP -->|"Convert"| NEW_PROD["INSERT products + product_listings"]
    NEW_PROD --> PROD
    NEW_PROD --> PL
    NEW_PROD --> PRICE_FLOW

    DP -->|"Link"| NEW_LIST["INSERT product_listings"]
    NEW_LIST --> PL
    NEW_LIST --> PRICE_FLOW

    DP -->|"Dismiss"| DISMISSED["status=dismissed"]

    CP --> CONSUMERS["Search / Compare / Charts / ML"]
    PH --> CONSUMERS
```

---

## Appendix: High-Level Pipeline Overview (Mermaid)

A bird's-eye view of the scraping pipeline — equivalent to the ASCII diagram in Section 1, but rendered as Mermaid with explanatory annotations at each stage.

```mermaid
flowchart LR
    subgraph SRC["1. Retailer Websites"]
        direction TB
        JG["Jaya Grocer\n(Shopify API)"]
        LT["Lotus\n(BFF REST)"]
        MD["Mydin\n(Magento GraphQL)"]
        AE["AEON\n(Spresso SPA ⚠️)"]
    end

    subgraph QUEUE["2. BullMQ Queue"]
        direction TB
        Q["ingestion queue\n(Redis 7.4)"]
        Q_NOTE["Exponential backoff\nConcurrency = 1\nJob dedup by supermarket"]
    end

    subgraph SVC["3. Ingestion Service"]
        direction TB
        ORCH["Orchestrator\n(ingestion.service.ts)"]
        ORCH_NOTE["Calls retailer adapter\nIterates ScrapedProduct[]\nDelegates to matching engine"]
    end

    subgraph MATCH["4. Matching Engine"]
        direction TB
        ENG["4-Step Matcher"]
        ENG_NOTE["Step 0: Barcode → products\nStep 1: SKU → product_listings\nStep 2: Fuzzy name (pg_trgm)\nStep 3: No match → staging"]
    end

    subgraph DEST["5. Canonical Products + Pricing"]
        direction TB
        PROD["products\n+ product_listings"]
        PRICE["current_prices\n+ price_histories"]
    end

    subgraph STAGING["Discovered Products"]
        direction TB
        DP["discovered_products\n(status=pending)"]
        DP_NOTE["Unmatched items\nqueued for admin review"]
    end

    subgraph ADMIN["6. Admin Review"]
        direction TB
        REV["Convert / Link / Dismiss"]
        REV_NOTE["Convert → new product + listing\nLink → existing product + listing\nDismiss → rejected, no action"]
    end

    SRC -->|"HTTP scrape\n(adapter per retailer)"| QUEUE
    QUEUE -->|"Worker dequeues job\nUPDATE job_runs=running"| SVC
    SVC -->|"ScrapedProduct[]"| MATCH
    MATCH -->|"Matched"| DEST
    MATCH -->|"Unmatched"| STAGING
    STAGING --> ADMIN
    ADMIN -->|"Approved"| DEST

    style SRC fill:#e7f5ff,stroke:#4a9eff
    style QUEUE fill:#fff3f3,stroke:#dc382d
    style SVC fill:#f8f9fa,stroke:#868e96
    style MATCH fill:#fff9db,stroke:#ffd43b
    style DEST fill:#ebfbee,stroke:#51cf66
    style STAGING fill:#fff4e6,stroke:#ff922b
    style ADMIN fill:#f3f0ff,stroke:#845ef7
```

**Stage-by-stage explanation:**

| Stage | Name                             | What Happens                                                                                                                                                                  | Key Tables                                                              |
| ----- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| **1** | **Retailer Websites**            | Each adapter scrapes one supermarket's product catalog via HTTP (Shopify, REST, GraphQL). AEON uses Playwright but is currently blocked.                                      | — (external)                                                            |
| **2** | **BullMQ Queue**                 | The API container enqueues an `ingestion` job into Redis. Each supermarket is a separate job. Exponential backoff retries on transient failures.                              | `job_runs` (INSERT pending)                                             |
| **3** | **Ingestion Service**            | The worker container picks up the job, calls the appropriate adapter, and receives an array of `ScrapedProduct[]`. It then iterates each product through the matching engine. | `job_runs` (UPDATE running)                                             |
| **4** | **Matching Engine**              | Each scraped product goes through 4 sequential steps: barcode lookup → SKU lookup → fuzzy name match → no-match staging. The first step that succeeds wins.                   | `products` (READ), `product_listings` (READ/WRITE)                      |
| **5** | **Canonical Products + Pricing** | Matched products get their prices written: `current_prices` is UPSERTed (latest price), `price_histories` gets an INSERT (append-only log).                                   | `current_prices`, `price_histories`                                     |
| **6** | **Admin Review**                 | Unmatched products land in `discovered_products` for human review. Admins can Convert (create new product), Link (attach to existing), or Dismiss (reject).                   | `discovered_products`, then `products` + `product_listings` on approval |

---

## Appendix: Core Tables & Their Roles

A visual overview of every database table involved in the scraping pipeline, with a description of each table's purpose and how it relates to the pipeline.

```mermaid
flowchart TB
    subgraph CATALOG["Product Catalog"]
        PROD[("products\n─────────────────\nCanonical, retailer-agnostic\nproduct records. One row per\nunique real-world product.\nBarcode + fuzzy name indexed.\n~5,000+ rows")]
        CAT[("categories\n─────────────────\nHierarchical taxonomy\n(e.g. Dairy → Milk).\nSeeded once, rarely changed.\n~15 rows")]
        CAT -->|"1:N"| PROD
    end

    subgraph RETAIL["Retailer Layer"]
        SM[("supermarkets\n─────────────────\nRegistry of retailer chains.\nJaya Grocer, Lotus, Mydin, AEON.\nSeeded once.\n4 rows")]
        PL[("product_listings\n─────────────────\nJunction: product × supermarket.\nEach row = 'Product X sold at\nSupermarket Y under SKU Z'.\nAll pricing hangs off this table.\n~17,100 rows")]
        SM -->|"1:N"| PL
        PROD -->|"1:N"| PL
    end

    subgraph PRICING["Price Data"]
        CP[("current_prices\n─────────────────\nMaterialized latest price.\n1 row per listing (UPSERT).\nPowers search results and\nprice comparison.\n~17,100 rows")]
        PH[("price_histories\n─────────────────\nAppend-only time-series log.\nEvery price observation ever\nrecorded. Source: scrape,\nopendosm, manual.\n~8.97M+ rows")]
        PL -->|"1:1"| CP
        PL -->|"1:N"| PH
    end

    subgraph STAGING["Staging"]
        DP[("discovered_products\n─────────────────\nQuarantine for unmatched\nscraped items. Awaits admin\nConvert / Link / Dismiss.\nUPSERT on (supermarket_id,\nretailer_sku).\nVariable row count")]
        SM -->|"1:N"| DP
        PROD -.->|"match candidate\n(suggested link)"| DP
    end

    subgraph JOBS["Job Tracking"]
        JR[("job_runs\n─────────────────\nAudit log for every BullMQ\njob. Tracks status lifecycle:\npending → running → completed\nor failed. 1 row per scrape run.")]
        JL[("job_logs\n─────────────────\nStreaming progress logs\nfrom workers. INSERT-only\nduring job execution.\nN rows per job run.")]
        JR -->|"1:N"| JL
    end

    style PROD fill:#4a9eff,color:#fff
    style PL fill:#4a9eff,color:#fff
    style CP fill:#51cf66,color:#fff
    style PH fill:#51cf66,color:#fff
    style DP fill:#ff922b,color:#fff
    style SM fill:#868e96,color:#fff
    style CAT fill:#868e96,color:#fff
    style JR fill:#868e96,color:#fff
    style JL fill:#868e96,color:#fff
```

| Table                     | Role in Pipeline                                                                                                                                                   | Read By                                                | Written By                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------ |
| **`products`**            | Canonical product catalog. The matching engine reads this to find barcode and fuzzy name matches. Never written by the scraper — only by admin actions or seeding. | Matching engine (Step 0 barcode, Step 2 fuzzy)         | Admin Convert, Product Seeding                                           |
| **`categories`**          | Taxonomy for grouping products. Referenced by `products.category_id`.                                                                                              | Product creation (FK lookup)                           | Seeded once                                                              |
| **`supermarkets`**        | Registry of the 4 retailer chains. Referenced by `product_listings` and `discovered_products`.                                                                     | Adapter selection, FK lookups                          | Seeded once                                                              |
| **`product_listings`**    | Bridge between products and supermarkets. Every matched scraped product resolves to a listing. All price records hang off `product_listing_id`.                    | Matching engine (Step 1 SKU lookup), Price persistence | Matching engine (auto-create on barcode/fuzzy match), Admin Convert/Link |
| **`current_prices`**      | The "price tag" — one row per listing showing the latest price. UPSERTed on every scrape run. Powers the search API and price comparison.                          | Consumer APIs (search, compare)                        | Price persistence (UPSERT)                                               |
| **`price_histories`**     | Complete historical record of every price observation. Append-only, never updated. Powers charts, analytics, and ML forecasting.                                   | Charts API, ML forecasting (Prophet)                   | Price persistence (INSERT), OpenDOSM import                              |
| **`discovered_products`** | Quarantine for products the matching engine couldn't auto-resolve. Admins review and Convert/Link/Dismiss. UPSERT prevents duplicates across scrape runs.          | Admin review UI                                        | Matching engine (Step 2 brand mismatch, Step 3 no match)                 |
| **`job_runs`**            | Audit trail for BullMQ jobs. One row per scrape trigger. Tracks pending → running → completed/failed with duration and error summary.                              | Admin dashboard (job history)                          | API trigger (INSERT), Worker lifecycle hooks (UPDATE)                    |
| **`job_logs`**            | Detailed progress messages emitted during a scrape run. Enables real-time progress tracking and post-mortem debugging.                                             | Admin dashboard (job detail view)                      | Worker (INSERT during execution)                                         |
