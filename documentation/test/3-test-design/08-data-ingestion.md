# TC-INGEST: Data Ingestion (Scrapers & ETL)

**Document ID**: TD-008
**Version**: 1.0
**Module Code**: INGEST
**Coverage Target**: 75% for ingestion logic
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference           |
|-------------|--------|---------------------------------|
| Unit        | 35     | INGEST-001, INGEST-007, INGEST-008 |
| Integration | 30     | INGEST-007, INGEST-008          |
| E2E         | 15     | USE-CASE-UC-15, UC-16           |
| **Total**   | **80** |                                 |

Covers: AEON (Playwright), Jaya (Shopify API), Lotus (HTTP), Mydin (GraphQL), Pricecatcher scraping; fuzzy product matching; discovered product queue; retry logic; Dead Letter Queue (DLQ); ingestion metrics and alerting.

---

## Unit Tests

### TC-INGEST-001: Parser — Valid AEON Product Page

| Field       | Value      |
|-------------|------------|
| Priority    | CRITICAL   |
| Type        | Unit       |
| Requirement | INGEST-001 |

**Test Steps**
1. Provide HTML snapshot of AEON product page
2. Call `aeonParser.parse(html)`

**Expected Results**
- Returns `{ name, barcode, price, unit, images, metadata }`
- `price` is a number with 2 decimal places
- Missing optional fields return `null` (not undefined); `parseWarnings` populated for any missing required field

---

### TC-INGEST-002: Parser — Missing Price Field

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Provide HTML where price element is absent

**Expected Results**
- Returns object with `price = null` and `parseWarnings = ["price_missing"]`
- Listing routed to discovered pipeline (not silently dropped)

---

### TC-INGEST-003: Fuzzy Match — Exact Barcode Match

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Match scraped listing against product with identical barcode

**Expected Results**
- `confidence = 1.0`; `matchType = "barcode_exact"`
- Listing automatically linked to product

---

### TC-INGEST-004: Fuzzy Match — High Name Similarity

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- Listing name: `"ABC Rice 5kg"` vs product name: `"ABC Golden Rice 5 kg"`

**Expected Results**
- `confidence ≥ 0.9`
- Auto-linked because confidence ≥ 0.85 threshold

---

### TC-INGEST-005: Fuzzy Match — Low Similarity (Discovered Queue)

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Provide listing with name that scores `confidence < 0.85` against all products

**Expected Results**
- Listing inserted into `discovered_products` for manual staff review
- No automatic product link created

---

### TC-INGEST-006: Deduplication — Same Listing from Multiple Scrapers

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Two scrapers return the same listing within a short window

**Expected Results**
- Deduplicated by `listing_key = retailer + product_id + timestamp_tolerance`
- Exactly one ingestion event processed; second event discarded

---

### TC-INGEST-007: Retry Logic — Transient Network Error

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Simulate transient connection error during scrape
2. Worker retries with exponential backoff: 1s, 5s, 15s

**Expected Results**
- Up to 3 retries attempted
- On final failure, job moved to Dead Letter Queue (DLQ) with metadata

---

*Additional unit tests cover: rate limiter compliance, proxy rotation, session cookie management, pagination traversal, image download validation, price unit conversion, price string parsing edge cases. Target: 35 total.*

---

## Integration Tests

### TC-INGEST-036: AEON Scraper — Full Ingestion Pipeline

| Field       | Value       |
|-------------|-------------|
| Priority    | CRITICAL    |
| Type        | Integration |
| Requirement | INGEST-008  |

**Pre-conditions**
- Mock AEON web server running with sample product pages
- Worker configured to target mock endpoints

**Test Steps**
1. Trigger AEON scraper job
2. Worker fetches pages, parses listings, runs fuzzy match, persists results
3. Matched listings linked to products; unmatched pushed to discovered queue

**Expected Results**
- Rows inserted in `listings` table
- Fuzzy match results stored
- Metrics emitted: `scrapes_success`, `scrapes_failed`

---

### TC-INGEST-037: Jaya (Shopify API) — Authenticated Data Pull

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Mock Shopify API returns paginated product list
2. Ingestion worker pulls all pages respecting rate limits

**Expected Results**
- All pages retrieved; 429 responses trigger backoff + retry
- Items stored and matched correctly

---

### TC-INGEST-038: Mydin (GraphQL) — Schema Change Handling

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Mock GraphQL returns response with an undocumented field
2. Worker processes response

**Expected Results**
- Worker does not crash; unknown fields logged for review
- Known fields parsed and stored correctly

---

### TC-INGEST-039: Dead Letter Queue — Exhausted Retries

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Force ingestion job to fail on all 3 retry attempts

**Expected Results**
- Job moved to DLQ with `{ jobId, error, retryCount, failedAt }`
- Admin alert triggered (e.g., Slack or email) for manual review

---

### TC-INGEST-040: Discovered Product — Batch Staff Review → Create

| Field       | Value       |
|-------------|-------------|
| Priority    | HIGH        |
| Type        | Integration |
| Requirement | INGEST-007  |

**Pre-conditions**
- Discovered items queued with fuzzy score <0.85

**Test Steps**
1. Staff processes batch: selects a subset to create as new products
2. New products created and linked back to discovered items

**Expected Results**
- New product rows created with `status = pending`
- `discovered_products.linkedProductId` populated
- Unlinked items remain in queue for further review

---

*Additional integration tests cover: DLQ manual replay, metrics emission and dashboard, concurrent pipeline runs, proxy failure handling, auth failure on 3rd-party APIs. Target: 30 total.*

---

## E2E Tests

### TC-INGEST-066: Full Ingestion Cycle → Live Product

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Trigger ingestion worker against mock retailer
2. Listing parsed and matched, or added to discovered queue
3. If discovered: staff approves → product created → manager approves → product goes live
4. Consumer searches for product on public site

**Expected Results**
- Product visible in public search after full approval chain
- Complete audit trail present for every state transition

---

### TC-INGEST-067: Retry → DLQ → Manual Reprocess

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. Simulate transient error; job enters DLQ after retries exhausted
2. Admin identifies and reprocesses DLQ job after fix applied

**Expected Results**
- DLQ job reprocessed successfully
- Data persisted correctly; no duplicate rows

---

*Additional E2E tests cover: ingestion schedule trigger verification, ingestion dashboard metrics display, high-failure-rate alerting, discovered product volume spike handling, bulk import job stability. Target: 15 total.*

---

## Observability Requirements

| Metric                 | Alert Threshold              |
|------------------------|------------------------------|
| `ingest_failure_rate`  | >5% for 10 consecutive minutes |
| `dlq_count`            | >10 unprocessed items        |
| `fuzzy_match_rate`     | <80% auto-link rate          |
| `ingest_rate`          | Baseline deviation >30%      |

---

## Security Requirements

- Scraper credentials stored in KeyVault; tests verify secrets are never logged
- Ingestion trigger endpoints require API key; missing/invalid key returns HTTP 401

---

## Traceability

| Test Case      | Requirement | Description                      |
|----------------|-------------|----------------------------------|
| TC-INGEST-001  | INGEST-001  | AEON parser acceptance           |
| TC-INGEST-036  | INGEST-008  | End-to-end ingestion flow        |
| TC-INGEST-040  | INGEST-007  | Discovered product review flow   |
