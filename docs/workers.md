# ValueTrack — Workers Architecture

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker (Python)

## Overview

ValueTrack uses **BullMQ** (Redis-backed) for all background job processing. Workers run as a **separate process** via a dedicated `worker.ts` entrypoint (not in-process with the API) for independent scaling and process isolation.

There are 4 workers:

| Worker                  | Technology                        | Queue Name  | Trigger                        | Phase |
| ----------------------- | --------------------------------- | ----------- | ------------------------------ | ----- |
| OpenDOSM Parquet Import | Node.js (BullMQ + hyparquet)      | `import`    | Admin parquet upload           | 11b   |
| Ingestion (Scraper)     | Node.js (BullMQ + Playwright)     | `ingestion` | Scheduled (cron)               | 11c   |
| Alert & Notification    | Node.js (BullMQ + Firebase Admin) | `alert`     | Scheduled / price update event | 11d   |
| Forecast                | Python 3.12 (Prophet + ETS)       | `forecast`  | Scheduled (cron)               | 11e   |

## Infrastructure (Phase 11a)

### Process Model

Workers run via a standalone NestJS application (`worker.ts`) with no HTTP listener. The worker process:

- Imports `WorkerAppModule` (root module with ConfigModule, DatabaseModule, BullModule, WorkerModule)
- Connects to Redis for BullMQ queue consumption
- Connects to PostgreSQL for `job_runs` lifecycle tracking
- Handles graceful shutdown on SIGTERM/SIGINT (drains active jobs before exit)

### Base Worker Processor

All concrete workers extend `BaseWorkerProcessor` (abstract class extending `WorkerHost`):

```
BaseWorkerProcessor (abstract)
├── @OnWorkerEvent('active')   → Creates job_runs record (status: running)
├── @OnWorkerEvent('completed') → Updates record (status: completed, durationMs)
├── @OnWorkerEvent('failed')    → Updates record (status: failed, errorSummary)
├── abstract process(job)       → Concrete worker implements this
└── abstract getJobType()       → Returns job type string (e.g. 'import')
```

### Queue Registration

All 4 queues are registered with shared default job options from `workers/constants.ts`:

```typescript
// Queue names (QueueName enum in @valuetrack/shared-types)
QueueName.IMPORT = 'import';
QueueName.INGESTION = 'ingestion';
QueueName.ALERT = 'alert';
QueueName.FORECAST = 'forecast';
```

### Admin Queue Stats

`GET /api/v1/admin/queues` (admin-only) returns stats for all 4 queues:

```json
{
  "queues": [
    { "name": "import", "waiting": 0, "active": 0, "completed": 10, "failed": 1, "delayed": 0 },
    ...
  ]
}
```

### Health Check Integration

`GET /api/v1/health` now includes queue health:

```json
{
  "status": "ok",
  "db": true,
  "redis": true,
  "uptime": 3600,
  "queues": [
    { "name": "import", "waiting": 0, "active": 0, "completed": 10, "failed": 1, "delayed": 0 },
    ...
  ]
}
```

### Docker

```yaml
# docker-compose.yml
worker:
  build:
    context: ../../
    dockerfile: infrastructure/docker/Dockerfile.worker
  depends_on:
    postgres: { condition: service_healthy }
    redis: { condition: service_healthy }
```

### Build

```bash
pnpm --filter @valuetrack/api run build        # builds main.js + worker.js
pnpm --filter @valuetrack/api run build:worker  # builds worker.js only
```

## Queue Configuration

All queue config is loaded from environment variables:

| Env Variable     | Description                 | Default                           |
| ---------------- | --------------------------- | --------------------------------- |
| `REDIS_URL`      | Redis connection for BullMQ | `redis://localhost:6379`          |
| `INGESTION_CRON` | Ingestion schedule          | `0 */6 * * *` (every 6 hours)     |
| `FORECAST_CRON`  | Forecast schedule           | `0 2 * * 0` (weekly Sunday 2am)   |
| `ALERT_CRON`     | Alert evaluation schedule   | `*/15 * * * *` (every 15 minutes) |

## Retry & Dead Letter Queue Policy

All workers share a base retry configuration:

| Setting            | Value                  |
| ------------------ | ---------------------- |
| Max attempts       | 3                      |
| Backoff type       | Exponential            |
| Backoff delay      | 5000ms (5s, 25s, 125s) |
| Dead letter queue  | `{queueName}:dlq`      |
| Remove on complete | After 7 days           |
| Remove on fail     | After 30 days          |

## Worker Details

### OpenDOSM Parquet Import Worker (Phase 11b — Completed)

**Queue**: `import`
**Processor**: `OpendosmImportProcessor` (extends `BaseWorkerProcessor`)
**Library**: `hyparquet` (pure JS, zero dependencies)

**Two upload flows**:

1. **Lookup Item** (`POST /imports/opendosm/lookup-item`) — **Sync**: Upload `lookup_item.parquet` → parse → upsert all items into `opendosm_items` → return count
2. **Pricecatcher** (`POST /imports/opendosm/pricecatcher`) — **Async**: Upload `pricecatcher_YYYY-MM.parquet` → save file → create import record → enqueue BullMQ job → worker processes in 1000-row batches → insert `opendosm_prices`

**Database tables**: `opendosm_items`, `opendosm_prices`, `product_opendosm_mappings` (admin-curated linking of Malay OpenDOSM items → English supermarket products for forecast enrichment)

**Flow**: Upload .parquet → validate columns → parse via hyparquet → batch insert (1000 rows) → update import record progress → set final status

**File storage**: Multer diskStorage → `uploads/opendosm/` (persistent volume in Docker)

**Error handling**: Per-batch error capture — rejected rows are counted without aborting the entire import. Import record tracks `rows_read`, `rows_loaded`, `rows_rejected` progressively.

### Ingestion Worker (Scraper) — Phase 11c (Completed)

**Queue**: `ingestion`
**Processor**: `IngestionProcessor` (extends `BaseWorkerProcessor`)
**Adapters**: 4 registered (Jaya Grocer via HTTP, Lotus's / AEON / Mydin via Playwright)

**Architecture**: Adapter pattern — `IRetailerAdapter` interface per retailer. Each adapter implements `scrape()` → returns `ScrapeResult` with normalized products.

**Pipeline**: Scrape → SKU-match (productListings.retailerSku) → fuzzy-match (pg_trgm similarity) → dedup (1 per listing/day) → upsert currentPrices + append priceHistories → stage unmatched as discoveredProducts (pending admin review)

**Anti-bot protections**:

- `ScraperHttpService`: Rate-limited via p-queue (1 req at a time), randomized delays (±30%), User-Agent rotation (user-agents lib)
- Request caching: SHA256-keyed JSON files in `.cache/scraper/` with configurable TTL
- `SCRAPE_DRY_RUN=true`: Skip all HTTP requests, return empty results (safe for development)
- `SCRAPE_MAX_PAGES`: Cap per-adapter page limit (default: 50)
- HTTP 429/503 → exponential backoff with Retry-After header support

**Scheduling**: BullMQ repeatable job (`INGESTION_CRON`, default: every 6h). Production-only — disabled when `NODE_ENV !== 'production'`.

**Discovered Products**: Unmatched scraped items are staged in `discovered_products` table with status `pending`. Admin can review via `GET /ingestion/discovered`, then approve/dismiss via `PATCH /ingestion/discovered/:id`.

**Environment variables**:
| Variable | Description | Default |
| --- | --- | --- |
| `JAYA_GROCER_SUPERMARKET_ID` | UUID of Jaya Grocer in supermarkets table | (required) |
| `JAYA_GROCER_BASE_URL` | Shopify store URL | `https://jayagrocer.com` |
| `SCRAPE_DRY_RUN` | Skip HTTP requests | `false` |
| `SCRAPE_MAX_PAGES` | Max pages per adapter | `50` |
| `SCRAPE_CACHE_TTL_MS` | Cache TTL for HTTP responses | `3600000` (1h) |
| `SCRAPE_BASE_DELAY_MS` | Base delay between requests | `2000` |
| `INGESTION_CRON` | Cron schedule | `0 */6 * * *` |

**New dependencies**: `user-agents` (UA rotation), `p-queue` (concurrency control), `playwright` (browser automation)

**Database**: `discovered_products` table + `pg_trgm` extension + GIN trigram index on `products.name`

#### Playwright Adapters (Phase 11c-2)

`ScraperPlaywrightService` manages a shared Chromium browser with stealth settings (webdriver masking, viewport randomization, Malaysian locale). Each adapter creates an isolated `BrowserContext`.

| Adapter             | Retailer     | URL                 | Strategy                                                    |
| ------------------- | ------------ | ------------------- | ----------------------------------------------------------- |
| `JayaGrocerAdapter` | Jaya Grocer  | jayagrocer.com      | Shopify `/products.json` HTTP API                           |
| `LotusAdapter`      | Lotus's      | lotuss.com.my       | SPA — category pages + CSS selectors + auto-scroll          |
| `AeonAdapter`       | AEON         | myaeon2go.com       | Script tag JSON + DOM fallback per category                 |
| `MydinAdapter`      | Mydin        | mydin.com.my        | Category pages + CSS selectors + pagination                 |
| `PandanAdapter`     | Pandan Midas | pandanmidasmart.com | 2-pass OpenCart: category crawl → detail pages for barcodes |

**Docker**: Worker Dockerfile uses `mcr.microsoft.com/playwright:v1.50.0-noble` (includes Chromium + deps).

**Additional environment variables**:
| Variable | Description | Default |
| --- | --- | --- |
| `LOTUS_SUPERMARKET_ID` | UUID of Lotus's in supermarkets table | (required) |
| `LOTUS_BASE_URL` | Lotus's store URL | `https://www.lotuss.com.my` |
| `LOTUS_CATEGORIES` | JSON array of category paths | `["/c/groceries","/c/fresh-food",...` |
| `AEON_SUPERMARKET_ID` | UUID of AEON in supermarkets | (required) |
| `AEON_BASE_URL` | AEON store URL | `https://www.myaeon2go.com` |
| `AEON_CATEGORIES` | JSON array of category paths | `["/category/groceries",...` |
| `MYDIN_SUPERMARKET_ID` | UUID of Mydin in supermarkets | (required) |
| `MYDIN_BASE_URL` | Mydin store URL | `https://www.mydin.com.my` |
| `MYDIN_CATEGORIES` | JSON array of category paths | `["/grocery","/fresh-food",...` |
| `SCRAPE_HEADLESS` | Run Chromium headless | `true` |

### Alert & Notification Worker

**Queue**: `alert`
**Flow**: Job consumer → load active alert rules → fetch latest prices → evaluate thresholds → cooldown check (Redis TTL) → build notification payload → send via Firebase Admin SDK → record alert events

**Cooldown**: Uses Redis key `alert:cooldown:{ruleId}` with TTL = `cooldown_minutes` from the rule. If key exists, notification is suppressed.

### Forecast Worker (Phase 11e — Completed)

**Queue**: `forecast`
**Processor (NestJS)**: `ForecastProcessor` (extends `BaseWorkerProcessor`) — lifecycle tracking only
**Processor (Python)**: `apps/forecast/worker.py` — actual ML work

**Architecture**: Split-worker pattern — NestJS records `job_runs` via `BaseWorkerProcessor` hooks, Python container consumes from the same BullMQ queue and does the actual forecasting.

**Pipeline**: Extract daily median prices (SQL: `PERCENTILE_CONT(0.5)` across retailers) → classify tier by data point count → train models (Prophet + ETS) → generate predictions for 7/14/30 day horizons → batch-write to `price_predictions` table

**Model selection by data tier**:

| Tier         | Threshold | Models        | Rows per Product |
| ------------ | --------- | ------------- | ---------------- |
| Rich         | ≥ 90 pts  | Prophet + ETS | 6                |
| Moderate     | ≥ 20 pts  | Prophet + ETS | 6                |
| Sparse       | ≥ 10 pts  | ETS only      | 3                |
| Insufficient | < 10 pts  | Skipped       | 0                |

**Models**:

- **Prophet** (primary): Bayesian additive regression with Malaysian holidays, tier-aware seasonality (rich = yearly ON, moderate = yearly OFF). 80% confidence interval
- **ETS** (baseline): Holt-Winters Exponential Smoothing scaled by data (≥14 pts = trend + weekly seasonal, ≥5 pts = trend only, <5 = simple). Fallback if Prophet fails

**Output**: Each prediction includes `yhat`, `yhat_lower`, `yhat_upper`, `base_price`, `pct_change`, `pct_change_lower`, `pct_change_upper`

**DB write strategy**: DELETE-then-INSERT per `(product_id, model_name)` pair in a single transaction

**Scheduling**: BullMQ repeatable job (`FORECAST_CRON`, default: weekly Sunday 2 AM). BullMQ concurrency = 1 (Prophet MCMC is CPU-intensive)

**Docker**: Separate container (`Dockerfile.forecast`) with Prophet + cmdstanpy + statsmodels

**Python dependencies**: `prophet==1.2.1`, `cmdstanpy>=1.2`, `pandas>=2.1`, `statsmodels>=0.14`, `psycopg2-binary>=2.9`, `bullmq>=2.0`

**Tests**: `tests/test_data.py`, `tests/test_models.py`
