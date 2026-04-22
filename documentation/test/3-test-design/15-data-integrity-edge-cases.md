# TC-EDGE: Data Integrity & Edge Cases

**Document ID**: TD-015
**Version**: 1.0
**Module Code**: EDGE
**Coverage Target**: 85% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type          | Count  | Requirement Reference |
|---------------|--------|-----------------------|
| Unit          | 35     | EDGE-001              |
| Concurrency   | 20     | EDGE-002              |
| Boundary/Edge | 15     | EDGE-003              |
| **Total**     | **70** |                       |

Covers: input validation boundaries, negative values, unicode, null handling, floating-point precision, concurrent write conflicts, transaction atomicity, cascading deletes, pagination edge cases, date boundaries, and state machine integrity.

---

## Unit Tests

### TC-EDGE-001: Price Validation — Negative Value

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | EDGE-001 |

**Test Steps**
1. Attempt to set `price = -5`

**Expected Results**
- Throws `BadRequestException`
- Message: `"Price must be greater than or equal to 0"`
- DB constraint also enforced as a safety net

---

### TC-EDGE-002: Price Validation — Extreme Value and Precision

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- Price: `999999999.99` (maximum allowed)
- Price: `1.999` (more than 2 decimal places)

**Expected Results**
- Max value: accepted if within DB column constraint
- Excess precision: truncated or rejected with clear error
- DB column enforces `DECIMAL(12, 2)`

---

### TC-EDGE-003: Product Name — Unicode Characters

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Data**
- `"米粉"` (Chinese — rice flour)
- `"அரிசி"` (Tamil — rice)
- `"أرز"` (Arabic — rice)

**Expected Results**
- All characters stored and retrieved correctly (UTF-8 encoding)
- Search by unicode term returns correct results

---

### TC-EDGE-004: Required Field — Null and Empty String

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Data**
- `name = null`
- `name = ""`
- `name = "   "` (whitespace only)

**Expected Results**
- All three cases rejected with `BadRequestException`
- Message: `"Name is required"`

---

### TC-EDGE-005: Quantity Boundary Values

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- `quantity = 0` → rejected
- `quantity = 1` → accepted (minimum valid)
- `quantity = 999999` → accepted (maximum valid)
- `quantity = 1000000` → rejected

**Expected Results**
- Boundary values handled per documented business rules
- Clear error messages for out-of-range values

---

### TC-EDGE-006: Date Range — Inclusive Boundaries

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Price history records on day1, day2, day3
2. Query with `start=day1&end=day3`

**Expected Results**
- All three records returned (start and end are inclusive)
- No off-by-one errors at range boundaries

---

### TC-EDGE-007: Floating-Point Precision — Financial Calculations

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Calculate: `0.1 + 0.2` in a financial context

**Expected Results**
- Result is `0.30` not `0.30000000000000004`
- `DECIMAL` or `BigDecimal` type used; no native `float` for money values

---

*Additional unit tests cover: empty array handling, enum validation (invalid status values), foreign key reference validation, cyclic dependency detection, optional field defaults, string length limits, special character escaping. Target: 35 total.*

---

## Concurrency & State Tests

### TC-EDGE-028: Race Condition — Concurrent Cart Updates

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Concurrency |

**Test Steps**
1. Two concurrent requests update the same cart item:
   - Thread A: set `quantity = 5`
   - Thread B: set `quantity = 10`

**Expected Results**
- One update wins (last-write-wins or optimistic lock conflict)
- Final `quantity` is either 5 or 10 — never 0, null, or corrupted
- Optimistic lock retry attempted; conflict surfaced if unresolvable

---

### TC-EDGE-029: Race Condition — Concurrent Product Approval

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Concurrency |

**Test Steps**
1. Two managers attempt to approve the same product simultaneously

**Expected Results**
- Exactly one approval succeeds
- Product `status = APPROVED` with one approver recorded
- Second request receives `409 Conflict` or `400 Bad Request`

---

### TC-EDGE-030: Transaction Rollback — Partial Bulk Insert Failure

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Concurrency |

**Test Steps**
1. Bulk insert: 5 listings for a product in a single transaction
2. 3rd listing fails (e.g., duplicate key violation)

**Expected Results**
- Transaction rolled back entirely
- No partial rows inserted (all-or-nothing)
- DB state identical to pre-insert

---

### TC-EDGE-031: Cascading Delete — Orphan Prevention

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Concurrency |

**Test Steps**
1. Delete a product that has 100 listings and 500 price history rows
2. Cascading delete configured via DB foreign key constraints

**Expected Results**
- Product row deleted
- All linked `listings` and `price_history` rows deleted
- No orphaned records remain in any related table

---

*Additional concurrency tests cover: deadlock detection and resolution, lock timeout handling, optimistic locking conflict retry, write conflict under high concurrency, stale cache invalidation on concurrent writes. Target: 20 total.*

---

## Boundary & Edge Case Tests

### TC-EDGE-048: Date Boundary — Leap Year

| Field    | Value     |
|----------|-----------|
| Priority | MEDIUM    |
| Type     | Edge Case |

**Test Steps**
1. Insert price history entry dated `2024-02-29` (valid leap year)
2. Insert entry dated `2025-02-29` (invalid — not a leap year)

**Expected Results**
- `2024-02-29`: accepted and stored
- `2025-02-29`: rejected with date validation error
- No off-by-one errors at year boundaries

---

### TC-EDGE-049: Pagination — Last Page and Beyond

| Field    | Value     |
|----------|-----------|
| Priority | MEDIUM    |
| Type     | Edge Case |

**Pre-conditions**
- Total items: 100; page size: 10

**Test Cases**
- Page 10 (last): returns 10 items
- Page 11 (beyond): returns empty array `[]` with HTTP 200, not an error

---

### TC-EDGE-050: Filter — No Matching Results

| Field    | Value     |
|----------|-----------|
| Priority | MEDIUM    |
| Type     | Edge Case |

**Test Steps**
1. `GET /api/products?category=NonExistent`

**Expected Results**
- HTTP 200 with `{ data: [], totalCount: 0 }`
- No error thrown; empty result is a valid response

---

*Additional boundary tests cover: very large datasets (1M+ rows), timezone transitions (UTC+8 / DST), URL encoding in search queries, batch operation size limits (max 1000 items per request), API version compatibility. Target: 15 total.*

---

## Data Consistency Checklist

The following consistency invariants are verified across modules:

| Invariant                              | Verified In            |
|----------------------------------------|------------------------|
| No negative prices                     | TC-EDGE-001            |
| Foreign key integrity (listings → products) | TC-EDGE-031       |
| State machine: valid status transitions| TC-EDGE-029            |
| Atomic bulk operations                 | TC-EDGE-030            |
| No orphaned records after delete       | TC-EDGE-031            |
| Eventual consistency in async pipelines| TC-INGEST-032, TC-ALERT-032 |
