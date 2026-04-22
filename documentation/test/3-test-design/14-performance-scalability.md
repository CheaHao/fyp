# TC-PERF: Performance & Scalability

**Document ID**: TD-014
**Version**: 1.0
**Module Code**: PERF
**Coverage Target**: 80% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 15     | PERF-001              |
| Load        | 20     | PERF-001, PERF-002    |
| E2E         | 10     | USE-CASE-UC-14        |
| **Total**   | **45** |                       |

Covers: query optimization, cache hit rates, lazy loading, N+1 prevention, load testing endpoints, spike testing, endurance testing, CDN performance, and Core Web Vitals.

---

## Unit Tests

### TC-PERF-001: Database Query — Index Usage

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | PERF-001 |

**Test Steps**
1. Execute `SELECT * FROM products WHERE category_id = ?` (parameterized)
2. Inspect query plan with `EXPLAIN ANALYZE`

**Expected Results**
- Index on `category_id` used; no sequential scan
- Query time <10ms on 1M-row table

---

### TC-PERF-002: Cache — Redis Hit on Repeated Queries

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Query same product twice within TTL window
2. Monitor Redis hit/miss counters

**Expected Results**
- First query: cache miss (DB hit)
- Second query: cache hit (Redis served)
- TTL respected (default: 1 hour)

---

### TC-PERF-003: Lazy Loading — Image Viewport Optimization

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Expected Results**
- Only images within the viewport loaded on initial render
- Off-screen images deferred with `loading="lazy"` or Intersection Observer
- Initial page load time <3s

---

### TC-PERF-004: Pagination — Large Result Sets

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Query returning 10,000 products; paginate with `limit=50`

**Expected Results**
- Each page response time <200ms
- Full dataset never loaded into memory simultaneously
- Cursor or offset pagination applied consistently

---

### TC-PERF-005: N+1 Prevention — Batch Loading

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Fetch 100 products with their categories
2. Monitor query count via ORM query logger

**Expected Results**
- Total queries: 1 (JOIN) or 2 (batch load) — never 101
- DataLoader or equivalent batching applied

---

*Additional unit tests cover: connection pool sizing, prepared statement caching, response compression (gzip), JS/CSS minification, image optimization pipeline, DB connection timeout handling. Target: 15 total.*

---

## Load & Performance Tests

All load tests use **k6**. Scenarios defined in `tests/performance/`.

### TC-PERF-021: Load Test — Product List Endpoint

| Field    | Value     |
|----------|-----------|
| Priority | CRITICAL  |
| Type     | Load Test |

| Parameter     | Value                                    |
|---------------|------------------------------------------|
| VUs           | 1,000 virtual users                      |
| Ramp-up       | 2 minutes                                |
| Duration      | 10 minutes                               |
| Endpoint      | `GET /api/products?category=produce&limit=50` |

**Thresholds**
- p50 latency: <200ms
- p95 latency: <500ms
- p99 latency: <1,000ms
- Error rate: <0.1%

---

### TC-PERF-022: Load Test — Product Detail Endpoint

| Field    | Value     |
|----------|-----------|
| Priority | CRITICAL  |
| Type     | Load Test |

| Parameter  | Value                      |
|------------|----------------------------|
| VUs        | 500                        |
| Duration   | 10 minutes                 |
| Endpoint   | `GET /api/products/{id}`   |

**Thresholds**
- p50 latency: <150ms
- p95 latency: <400ms
- Cache hit rate: >80%

---

### TC-PERF-023: Load Test — Cart Operations

| Field    | Value     |
|----------|-----------|
| Priority | HIGH      |
| Type     | Load Test |

| Parameter  | Value                                      |
|------------|--------------------------------------------|
| VUs        | 500                                        |
| Duration   | 10 minutes                                 |
| Mix        | 40% POST (add), 40% PUT (update), 20% GET  |

**Thresholds**
- p95 latency (all operations): <300ms
- No race conditions; DB connection pool not exhausted

---

### TC-PERF-024: Load Test — Ingestion Pipeline Throughput

| Field    | Value     |
|----------|-----------|
| Priority | CRITICAL  |
| Type     | Load Test |

| Parameter  | Value                                  |
|------------|----------------------------------------|
| Load       | 1,000 price events/second (multi-scraper) |
| Duration   | 15 minutes                             |

**Thresholds**
- All events processed within 5-second SLA
- Worker throughput: ≥10,000 events/second sustained
- DLQ count: <5% of total events

---

### TC-PERF-025: Spike Test — Sudden Traffic Surge

| Field    | Value     |
|----------|-----------|
| Priority | HIGH      |
| Type     | Spike Test |

**Scenario**
- Baseline: 100 concurrent users for 5 minutes
- Spike: instant ramp to 1,000 users; hold 5 minutes
- Ramp-down: back to 100 users

**Thresholds**
- System handles spike with <5% error rate
- Recovery to normal latency within 2 minutes
- No cascading failures (circuit breakers hold)

---

*Additional tests cover: stress test (ramp until failure point), capacity test (find breaking point), endurance test (48-hour run for memory leaks), DB connection pool exhaustion scenarios. Target: 20 total.*

---

## E2E Performance Tests

### TC-PERF-046: Web App — Core Web Vitals

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Tool**: Lighthouse / WebPageTest

| Metric                      | Target   |
|-----------------------------|----------|
| First Contentful Paint (FCP) | <2.0s   |
| Largest Contentful Paint (LCP)| <2.5s  |
| Cumulative Layout Shift (CLS) | <0.10  |
| Time to Interactive (TTI)   | <3.5s    |

---

### TC-PERF-047: Mobile App — Startup Time

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

| Scenario    | Target  |
|-------------|---------|
| Cold start  | <3 seconds |
| Warm start  | <1 second  |

---

*Additional E2E tests cover: slow 3G network throttling scenarios, image loading degradation on constrained network, list scroll frame rate (60 FPS target), search endpoint latency at scale. Target: 10 total.*

---

## SLA Reference

| Endpoint Category | p50    | p95    | p99    |
|-------------------|--------|--------|--------|
| Product search     | <200ms | <500ms | <1s    |
| Product detail     | <150ms | <400ms | <800ms |
| Cart operations    | <200ms | <300ms | <600ms |
| Alert evaluation   | <1s    | <5s    | <10s   |
| Forecast API       | <100ms | <500ms | <1s    |
