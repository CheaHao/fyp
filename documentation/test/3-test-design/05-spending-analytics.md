# TC-ANALY: Spending Analytics

**Document ID**: TD-005
**Version**: 1.0
**Module Code**: ANALY
**Coverage Target**: 75% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 20     | ANALY-001             |
| Integration | 15     | ANALY-001, ANALY-002  |
| E2E         | 8      | USE-CASE-UC-6         |
| **Total**   | **43** |                       |

Covers: spending aggregation by date/category/retailer, year-on-year comparison, budget threshold alerts, savings estimation, data export, and dashboard rendering.

---

## Unit Tests

### TC-ANALY-001: Calculate Spending — Monthly Date Range

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | ANALY-001 |

**Pre-conditions**
- User has 5 completed orders in March 2026

**Test Steps**
1. Call `analyticsService.getSpending(userId, { start: "2026-03-01", end: "2026-03-31" })`

**Expected Results**
- Total = sum of all order amounts in range
- Each order counted once
- Cancelled/refunded orders excluded

---

### TC-ANALY-002: Category Breakdown — Pie Chart Data

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Request spending breakdown by category (produce, dairy, beverages, etc.)

**Expected Results**
- Percentage distribution calculated; all percentages sum to 100%
- Top category identified

---

### TC-ANALY-003: Year-on-Year Trend Comparison

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Compare spending: March 2025 vs March 2026

**Expected Results**
- Growth percentage calculated
- Confidence interval provided

---

### TC-ANALY-004: Retailer Spending Distribution

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Get spending split by retailer

**Expected Results**
- Breakdown by Aeon, Jaya, Lotus, Mydin
- Total across retailers == grand total

---

### TC-ANALY-005: Budget Threshold Alert

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- User has monthly budget set to 500 MYR

**Test Steps**
1. Spending reaches 450 MYR (90% of budget)
2. `analyticsService.checkBudget(userId)` runs

**Expected Results**
- Alert generated with `level = WARNING`
- At 100% threshold: `level = CRITICAL`

---

### TC-ANALY-006: Savings Estimation — Price Drop

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Pre-conditions**
- User purchased product 3 months ago at 10 MYR; current price is 7 MYR

**Test Steps**
1. Call `analyticsService.estimateSavings(userId, productId)`

**Expected Results**
- Savings per purchase = 3 MYR
- Annual savings projected using purchase frequency

---

*Additional unit tests cover: currency conversion, null/empty data handling, invalid date range rejection, boundary dates (first/last day of month). Target: 20 total.*

---

## Integration Tests

### TC-ANALY-031: Spending API — Date Range Filter

| Field       | Value       |
|-------------|-------------|
| Priority    | CRITICAL    |
| Type        | Integration |
| Requirement | ANALY-001   |

**Test Steps**
1. `GET /api/user/spending?start=2026-03-01&end=2026-03-31`

**Expected Results**
- Returns spending summary with category and retailer breakdown
- Includes pagination for order detail rows

---

### TC-ANALY-032: Trend Calculation — Real DB Data

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- DB seeded with 12 months of order history

**Test Steps**
1. Call trend endpoint for a 12-month window

**Expected Results**
- Trend computed correctly
- Seasonal patterns identifiable in output

---

### TC-ANALY-033: Budget Alert — Notification Dispatch

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. User places order that brings spending above budget threshold
2. `alertService` evaluates budget and queues notification

**Expected Results**
- FCM and/or email notification dispatched
- Alert status logged in DB

---

### TC-ANALY-034: Spending Export — PDF and CSV

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. `GET /api/user/spending/export?format=csv&period=2026-Q1`

**Expected Results**
- File returned with correct MIME type
- Contains summary row and per-order detail rows
- All amounts match API data

---

*Additional integration tests cover: cached analytics refresh on order completion, audit trail for budget changes, multi-currency handling. Target: 15 total.*

---

## E2E Tests

### TC-ANALY-046: Spending Dashboard — Load and Filter

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. User navigates to "My Spending" page
2. Dashboard loads: spend trend chart, category breakdown, retailer distribution
3. User changes date range filter

**Expected Results**
- All charts re-render with filtered data
- No console errors; load time <2s

---

### TC-ANALY-047: Set Budget → Spend → Receive Warning

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. User sets monthly budget to 600 MYR in settings
2. User places an order bringing spend to 550 MYR
3. User returns to dashboard

**Expected Results**
- Warning badge visible on dashboard (e.g., "92% of budget used")
- Notification received via FCM/email

---

*Additional E2E tests cover: savings opportunity card, export download flow, historical period comparison, budget history chart. Target: 8 total.*
