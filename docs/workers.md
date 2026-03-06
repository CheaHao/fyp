# ValueTrack — Workers Architecture

> **Last updated**: 2026-03-06 | **Phase**: 11b — OpenDOSM Parquet Import Worker

## Overview

ValueTrack uses **BullMQ** (Redis-backed) for all background job processing. Workers run as a **separate process** via a dedicated `worker.ts` entrypoint (not in-process with the API) for independent scaling and process isolation.

There are 4 workers:

| Worker                  | Technology                        | Queue Name  | Trigger                        | Phase |
| ----------------------- | --------------------------------- | ----------- | ------------------------------ | ----- |
| OpenDOSM Parquet Import | Node.js (BullMQ + hyparquet)      | `import`    | Admin parquet upload           | 11b   |
| Ingestion (Scraper)     | Node.js (BullMQ + Playwright)     | `ingestion` | Scheduled (cron)               | 11c   |
| Alert & Notification    | Node.js (BullMQ + Firebase Admin) | `alert`     | Scheduled / price update event | 11d   |
| Forecast                | Python 3.12 (Prophet)             | `forecast`  | Scheduled (cron)               | 11e   |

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

### Ingestion Worker (Scraper)

**Queue**: `ingestion`
**Flow**: Job runner → retailer adapter → fetch (Playwright/HTTP) → parse DOM → normalize → entity match → dedup → upsert current prices + append price history → update search index

**Adapter Pattern**: One `IRetailerAdapter` implementation per retailer website. Each adapter knows how to navigate, extract, and normalize prices for that specific retailer.

### Alert & Notification Worker

**Queue**: `alert`
**Flow**: Job consumer → load active alert rules → fetch latest prices → evaluate thresholds → cooldown check (Redis TTL) → build notification payload → send via Firebase Admin SDK → record alert events

**Cooldown**: Uses Redis key `alert:cooldown:{ruleId}` with TTL = `cooldown_minutes` from the rule. If key exists, notification is suppressed.

### Forecast Worker

**Queue**: `forecast`
**Flow**: Job runner → extract merged price history (scrape + opendosm) → clean data → feature engineering → train model → generate predictions → evaluate (backtest) → write predictions + model version

**Technology**: Python 3.12, Prophet or statsmodels. Runs as a separate Docker container. Triggered via BullMQ (Node.js enqueues, Python consumes from Redis).

---

_Concrete worker implementations will be documented in their respective sub-phases (11b–11e)._
