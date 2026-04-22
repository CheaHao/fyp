# TC-GOV: Government APIs & Data Sources

**Document ID**: TD-010
**Version**: 1.0
**Module Code**: GOV
**Coverage Target**: 70% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 15     | GOV-001               |
| Integration | 12     | GOV-001, GOV-002      |
| E2E         | 8      | USE-CASE-UC-17        |
| **Total**   | **35** |                       |

Covers: OpenDOSM price data ingestion, MyKasih subsidy mapping, rate limiting, data freshness SLA, price ceiling enforcement, and government data overlay in UI.

---

## Unit Tests

### TC-GOV-001: OpenDOSM — Fetch Price Data

| Field       | Value   |
|-------------|---------|
| Priority    | CRITICAL |
| Type        | Unit    |
| Requirement | GOV-001 |

**Test Steps**
1. Call `govDataService.fetchOpenDOSMPrices(itemId)`

**Expected Results**
- Returns `{ productName, category, price, state, retailer, timestamp }`
- All fields mapped to internal schema

---

### TC-GOV-002: OpenDOSM — Map to Internal Products

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- OpenDOSM item: `"Rice (Grade A)"` → fuzzy match to internal product

**Expected Results**
- Product matched with confidence ≥0.8
- Mapping persisted in `gov_product_mappings` table

---

### TC-GOV-003: MyKasih — Subsidy Data Fetch

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Fetch MyKasih subsidy list by category

**Expected Results**
- Subsidy items retrieved with `{ itemName, subsidyAmount, priceCeiling }`
- Items mapped to internal products where possible

---

### TC-GOV-004: Rate Limiting — Government API

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- Government API rate limit: 100 requests/minute

**Expected Results**
- Service respects `Retry-After` header on 429 response
- Exponential backoff applied before retry

---

*Additional unit tests cover: JSON/XML response parsing, null/missing field handling, timestamp normalization (UTC), state-level data filtering, price ceiling extraction. Target: 15 total.*

---

## Integration Tests

### TC-GOV-016: OpenDOSM Scheduled Fetch Job

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Pre-conditions**
- Daily scheduled job configured (twice daily)

**Test Steps**
1. Job runs; fetches OpenDOSM price data
2. Data stored in `government_price_data` table
3. Mapped to internal products

**Expected Results**
- Data fetched and stored within 30 minutes of schedule
- No duplicate rows (idempotent on re-run)
- Mappings applied and tracked

---

### TC-GOV-017: Price Ceiling — Violation Detection

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- Product has MyKasih price ceiling of 5 MYR
- Ingested retailer price: 6 MYR

**Expected Results**
- Anomaly flagged in `gov_price_violations` table
- Admin alert generated for review

---

### TC-GOV-018: Data Freshness — SLA Monitoring

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. Simulate scenario where scheduled fetch is missed
2. Data age exceeds 24-hour SLA

**Expected Results**
- Alert dispatched with last-successful-fetch timestamp
- Dashboard shows staleness indicator

---

*Additional integration tests cover: API failure handling with local cache fallback, multi-source data consolidation, historical data retention policy, regional price aggregation by state. Target: 12 total.*

---

## E2E Tests

### TC-GOV-031: Government Subsidy Badge on Product Page

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Pre-conditions**
- Product is in the MyKasih subsidy list

**Test Steps**
1. User navigates to the product detail page

**Expected Results**
- "Government Subsidised" badge visible
- Price ceiling shown with OpenDOSM verification label

---

### TC-GOV-032: Government Price Overlay on Price Chart

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Test Steps**
1. User views price history chart for a subsidised product

**Expected Results**
- Government official price displayed as a reference line
- Legend clearly labels government data vs retailer data

---

*Additional E2E tests cover: subsidy eligibility indicator, government data availability status, compliance view in admin dashboard, government data export. Target: 8 total.*

---

## Traceability

| Test Case  | Requirement | Description                     |
|------------|-------------|---------------------------------|
| TC-GOV-001 | GOV-001     | OpenDOSM price fetch            |
| TC-GOV-016 | GOV-002     | Scheduled fetch and persistence |
| TC-GOV-017 | GOV-003     | Price ceiling enforcement       |
