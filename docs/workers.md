# ValueTrack — Workers Architecture

> **Last updated**: 2026-03-04 | **Phase**: 1 — Foundation & Infrastructure

## Overview

ValueTrack uses **BullMQ** (Redis-backed) for all background job processing. There are 4 workers:

| Worker               | Technology                        | Queue Name  | Trigger                        | Phase |
| -------------------- | --------------------------------- | ----------- | ------------------------------ | ----- |
| OpenDOSM CSV Import  | Node.js (BullMQ)                  | `import`    | Admin CSV upload               | 11b   |
| Ingestion (Scraper)  | Node.js (BullMQ + Playwright)     | `ingestion` | Scheduled (cron)               | 11c   |
| Alert & Notification | Node.js (BullMQ + Firebase Admin) | `alert`     | Scheduled / price update event | 11d   |
| Forecast             | Python 3.12 (Prophet)             | `forecast`  | Scheduled (cron)               | 11e   |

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

### OpenDOSM CSV Import Worker

**Queue**: `import`
**Flow**: Locate CSV → stream parse → validate schema → normalize → entity map → merge policy → bulk load → reindex search → audit record

**Merge Policy**: OpenDOSM data backfills historical prices. For overlapping date windows, scrape data takes precedence over OpenDOSM data.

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

_Detailed implementation will be documented when workers are built in Phase 11._
