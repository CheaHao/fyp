# TC-PRICE: Price Tracking & History

**Document ID**: TD-003
**Version**: 1.0
**Module Code**: PRICE
**Coverage Target**: 90% for pricing logic
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference    |
|-------------|--------|--------------------------|
| Unit        | 30     | PRICE-001, PRICE-002     |
| Integration | 20     | PRICE-001, INGEST-005    |
| E2E         | 10     | USE-CASE-UC-4            |
| **Total**   | **60** |                          |

Covers: current price retrieval, price history storage, deduplication, multi-retailer comparison, trend analysis, normalization, caching, and API contract validation.

---

## Unit Tests

### TC-PRICE-001: Fetch Current Price — Valid Product

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | PRICE-001 |

**Test Steps**
1. Call `pricingService.getCurrentPrice(productId)`
2. Service queries `current_prices` table

**Expected Results**
- Returns `{ price, currency, retailer, lastUpdated }`
- Price normalized to 2 decimal places

---

### TC-PRICE-002: Store Price History — On New Price

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Ingest a price change for a listing
2. `pricingService` persists to `price_histories`

**Expected Results**
- New row inserted in `price_histories` with timestamp
- `current_prices` updated to new value
- No duplicate rows for the same listing within the same timestamp tolerance window

---

### TC-PRICE-003: Deduplication — Same Price on Same Day

| Field       | Value     |
|-------------|-----------|
| Priority    | HIGH      |
| Type        | Unit      |
| Requirement | PRICE-002 |

**Test Steps**
1. Ingest the same price for the same `product_listing_id` twice within the same calendar day

**Expected Results**
- Only one `price_histories` row inserted (dedup logic in ingestion pipeline)
- `current_prices` upserted with the single observed price
- No duplicate history rows for the same listing on the same day

---

### TC-PRICE-004: Price Comparison — Multiple Retailers

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `pricingService.compare(productId, stores: ["aeon", "jaya", "lotus"])`

**Expected Results**
- Returns array sorted price ascending
- Each entry includes `{ price, store, unit, timestamp }`
- Response time <500ms (in-memory mock)

---

### TC-PRICE-005: Price Trend — 30-Day Aggregation

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `pricingService.getTrend(productId, days: 30)`

**Expected Results**
- Returns `{ dailyAverage, p05, p95, slope, volatility }`
- Confidence metadata included

---

### TC-PRICE-006: Price Normalization — Unit and Currency

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Ingest prices in different units (per kg vs per pack) and currencies
2. Service normalizes to per-unit base for comparison

**Expected Results**
- Normalized values computed correctly using configured conversion rates
- Comparison uses normalized values

---

*Additional unit tests cover: rounding, currency conversion edge cases, negative price rejection, price rollback on ingestion failure, cache TTL management. Target: 30 total.*

---

## Integration Tests

### TC-PRICE-031: Ingest Price — Full Scraper Pipeline

| Field       | Value       |
|-------------|-------------|
| Priority    | CRITICAL    |
| Type        | Integration |
| Requirement | INGEST-005  |

**Pre-conditions**
- Ingestion worker running; DB and Redis available

**Test Steps**
1. Simulate scraper push with listing payload
2. Worker processes: match product → update `current_prices` → append `price_histories`

**Expected Results**
- `current_prices` row updated
- `price_histories` row inserted
- Worker acknowledges job completion

---

### TC-PRICE-032: Duplicate Price Events — Idempotency

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Send identical price payloads twice within a 1-minute window

**Expected Results**
- Exactly one `price_histories` row created (idempotent)
- Dedup key: `product_listing_id` + same calendar day (PRICE-002)

---

### TC-PRICE-033: Price History API — Date Range and Pagination

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. `GET /api/products/{id}/prices?start=2026-03-01&end=2026-04-01&limit=50`

**Expected Results**
- Returns records within date range only
- Response includes `{ data, totalCount, page, next, prev }`

---

### TC-PRICE-034: Price Comparison API — Schema Contract

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. `GET /api/products/{id}/compare`
2. Validate response against OpenAPI spec

**Expected Results**
- All required fields present: `price`, `retailer`, `url`, `lastSeen`
- No extra undocumented fields

---

*Additional integration tests cover: scheduled cleanup jobs, archival of stale history, cache invalidation on update, recommendation signal generation. Target: 20 total.*

---

## E2E Tests

### TC-PRICE-051: User Views Price History Chart

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. User navigates to a product page
2. Clicks the "Price History" tab
3. Chart renders last 30 days; hovering shows date + price tooltip

**Expected Results**
- Chart displayed with correct data points
- No console errors

---

### TC-PRICE-052: Price Drop Triggers Alert and Deep Link

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. User subscribes to a price alert for a product
2. Ingestion worker processes a price below the alert threshold
3. Alert evaluation service queues FCM notification
4. User taps notification to deep-link to product

**Expected Results**
- FCM payload captured in mock service
- Deep link resolves to correct product detail page

---

*Additional E2E tests cover: forecast vs actual comparison UI, dedup visualization, cross-retailer comparison widget. Target: 10 total.*

---

## Performance Targets

| Scenario                        | Tool | SLA        |
|---------------------------------|------|------------|
| Compare endpoint, 5K concurrent | k6   | p95 <500ms |

---

## Traceability

| Test Case   | Requirement | Description                 |
|-------------|-------------|-----------------------------|
| TC-PRICE-001 | PRICE-001  | Current price retrieval     |
| TC-PRICE-031 | INGEST-005 | Ingestion pipeline          |
