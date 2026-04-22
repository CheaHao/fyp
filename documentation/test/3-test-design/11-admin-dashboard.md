# TC-ADMIN: Admin Dashboard & Operations

**Document ID**: TD-011
**Version**: 1.0
**Module Code**: ADMIN
**Coverage Target**: 75% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference     |
|-------------|--------|---------------------------|
| Unit        | 25     | ADMIN-001, AUTH-002       |
| Integration | 20     | ADMIN-001, INGEST-007     |
| E2E         | 18     | USE-CASE-UC-12, UC-15     |
| **Total**   | **63** |                           |

Covers: product approval workflow, discovered product batch review, ingestion metrics, bulk operations, audit logging, RBAC enforcement, user management, and system configuration.

---

## Unit Tests

### TC-ADMIN-001: Product Approval — Submit

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | ADMIN-001 |

**Test Steps**
1. Staff calls `adminService.submitProductForApproval(productData)`

**Expected Results**
- Product row created with `status = PENDING_APPROVAL`
- `submittedBy` and `submittedAt` recorded
- Validation: required fields present

---

### TC-ADMIN-002: Product Approval — Reviewer Decision

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `adminService.approveProduct(productId)` — approve path
2. Call `adminService.rejectProduct(productId, reason)` — reject path

**Expected Results**
- Approve: `status = APPROVED`, reviewer and timestamp recorded
- Reject: `status = REJECTED`, rejection reason stored
- Audit log entry created for each decision

---

### TC-ADMIN-003: Discovered Product — List for Batch Review

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `adminService.listDiscoveredProducts({ limit: 50, sort: "created_date" })`

**Expected Results**
- Returns paginated list of unlinked discovered items
- Each item includes: fuzzy score, images, match suggestions

---

### TC-ADMIN-004: Ingestion Metrics — 24-Hour Summary

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Call `adminService.getIngestionMetrics({ hours: 24 })`

**Expected Results**
- Returns: `{ successCount, failedCount, dlqCount, retryCount }`
- Per-retailer breakdown included

---

### TC-ADMIN-005: Audit Log — Record User Actions

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. User performs an action (e.g., product approval, role change)

**Expected Results**
- Audit entry created: `{ userId, action, timestamp, before, after }`
- Log is append-only; no update or delete operations exposed

---

### TC-ADMIN-006: RBAC — Role Enforcement

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

| Role    | Can Access              | Cannot Access              |
|---------|-------------------------|----------------------------|
| Staff   | Discovered items, submit | Approve products, user mgmt |
| Manager | Approve products        | User management            |
| Admin   | All functions           | —                          |

**Expected Results**
- Unauthorized access throws `ForbiddenException` (HTTP 403)

---

*Additional unit tests cover: bulk status updates, permission matrix, audit log retention policy, batch price corrections, staff performance metrics, feature flag management. Target: 25 total.*

---

## Integration Tests

### TC-ADMIN-031: Discovered Products — Batch Processing API

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. `GET /api/admin/discovered-products?limit=100`
2. Staff submits batch decisions: `POST /api/admin/discovered-products/batch`
3. Each item: `{ id, action: "link"|"create"|"reject", targetProductId? }`

**Expected Results**
- Batch processed atomically
- DB updated for all items in batch
- Response includes success/failure counts

---

### TC-ADMIN-032: Product Approval — Full Workflow API

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. `POST /api/admin/products` — create product (status: `PENDING_APPROVAL`)
2. `PUT /api/admin/products/{id}/approve` — approve
3. `GET /api/products/{id}` — verify public visibility

**Expected Results**
- Each step transitions status correctly
- Notification dispatched to approvers at submission
- Product publicly searchable only after approval

---

### TC-ADMIN-033: Ingestion Metrics Endpoint

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. `GET /api/admin/metrics/ingestion?hours=24`

**Expected Results**
- Returns `{ scrapeCount, successRate, dlqCount }` with per-retailer breakdown
- Response time <500ms

---

### TC-ADMIN-034: Bulk Price Correction

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. Submit bulk correction: `POST /api/admin/prices/correct` with `[{ listingId, correctPrice }]`
2. All corrections applied in a single transaction

**Expected Results**
- All prices updated atomically (all or none)
- Audit log entries created for each correction
- `price_history` rows include `corrected = true` flag

---

*Additional integration tests cover: user role assignment API, staff performance dashboard data, analytics export, config management endpoints, email notification template testing. Target: 20 total.*

---

## E2E Tests

### TC-ADMIN-051: Staff Reviews Discovered Products

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Staff logs into admin UI; navigates to "Discovered Products"
2. Reviews batch of 50 items: images, name, match score, suggestions
3. Links item to existing product or creates new product

**Expected Results**
- All items rendered correctly
- Link/create/reject actions update item state immediately
- No page errors

---

### TC-ADMIN-052: Staff Submits Product for Approval

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. Staff completes product creation form (name, category, images, suppliers)
2. Clicks "Submit for Approval"

**Expected Results**
- Form validation catches missing fields before submission
- Product created with `PENDING_APPROVAL`
- Manager notified via in-app notification

---

### TC-ADMIN-053: Manager Reviews and Approves Products

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Manager opens "Pending Approvals" queue
2. Reviews product details; clicks "Approve" or "Reject with reason"

**Expected Results**
- Pending queue loads with sortable columns (date, category)
- Approval transitions product to live; rejection sends feedback to submitter
- Audit trail captured and viewable in admin logs

---

### TC-ADMIN-054: Metrics Dashboard — Ingestion Overview

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Test Steps**
1. Admin opens "Metrics" tab
2. Views ingestion stats: success rate, DLQ count, average parse time
3. Charts display per-retailer breakdown

**Expected Results**
- Dashboard loads in <3s
- Charts render with correct data
- Drill-down to detailed error logs available

---

*Additional E2E tests cover: bulk operations UI, audit log viewer with filters, staff performance dashboard, analytics export (CSV/PDF), configuration editor for thresholds. Target: 18 total.*
