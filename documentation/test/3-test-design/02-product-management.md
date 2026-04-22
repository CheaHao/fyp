# TC-PROD: Product Management

**Document ID**: TD-002
**Version**: 1.0
**Module Code**: PROD
**Coverage Target**: 80% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference          |
|-------------|--------|--------------------------------|
| Unit        | 35     | PROD-001, PROD-002             |
| Integration | 20     | PROD-001, PROD-002, INGEST-007 |
| E2E         | 12     | USE-CASE-UC-12, UC-15          |
| **Total**   | **67** |                                |

Covers: product lifecycle (create, update, delete), approval workflow, barcode normalization, search, category assignment, discovered product review, CSV import, and audit logging.

---

## Unit Tests

### TC-PROD-001: Create Product — Valid Data

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | PROD-001 |

**Pre-conditions**
- Caller has `staff` role
- All required fields provided

**Test Steps**
1. Call `productService.create({ name, barcode, categoryId, retailInfo })`
2. Service validates fields and saves draft to DB

**Expected Results**
- Product row created with `isActive = true` (products are immediately active on creation; no pending state)
- `createdBy` matches staff user ID
- Name length ≥3 and ≤100 characters; barcode format valid (8–14 digits)

---

### TC-PROD-002: Create Product — Missing Required Field

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `productService.create()` without `name`

**Expected Results**
- Throws `BadRequestException`
- Error message lists the missing `name` field

---

### TC-PROD-003: Create Product — Duplicate Barcode

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Another product with the same barcode and retailer already exists

**Expected Results**
- Throws `ConflictException`
- Message: `"Barcode already exists for this retailer"`

---

### TC-PROD-004: Update Product — Valid Fields

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `productService.update(productId, { description, tags })`

**Expected Results**
- Changed fields persisted
- `updatedAt` refreshed
- Audit log entry created with before/after diff

---

### TC-PROD-005: Update Product — Unauthorized Role

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. A `consumer` role calls `productService.update()`

**Expected Results**
- Throws `ForbiddenException`, message: `"Insufficient privileges"`

---

### TC-PROD-006: Delete Product — Manager Approval Required

| Field       | Value    |
|-------------|----------|
| Priority    | HIGH     |
| Type        | Unit     |
| Requirement | PROD-010 |

**Pre-conditions**
- Product exists with `isActive = true`; requester has `staff` role

**Test Steps**
1. Call `productService.requestDelete(productId)` as `staff`

**Expected Results**
- `approval_requests` row inserted with `status = PENDING`, `action = delete_product`
- Product `isActive` remains `true` until Manager approves
- Cannot approve own submission (enforced by approval constraint)

---

### TC-PROD-007: Search Products — Basic Query

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `productService.search({ q: "rice", page: 1, limit: 20 })`

**Expected Results**
- Returns matching products with relevance ranking applied
- Response time <200ms in unit test (mocked DB)

---

### TC-PROD-008: Barcode Normalization

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Create product with barcode containing spaces and dashes (e.g., `978-495 630-7024`)

**Expected Results**
- Stored barcode is digits-only: `9784956307024`
- Duplicate detection uses normalized form

---

### TC-PROD-009: Category Assignment — Valid Category

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Create product with a `categoryId` referencing an existing leaf category

**Expected Results**
- Product saved with category link
- Only leaf categories accepted (parent categories rejected)

---

### TC-PROD-010: Dietary Tags — Valid and Invalid

| Field    | Value |
|----------|-------|
| Priority | LOW   |
| Type     | Unit  |

**Test Steps**
1. Assign tags `["vegetarian", "no_pork"]` (valid; from predefined list)
2. Assign tag `"halal"` (not in allowed list)

**Expected Results**
- Valid tags accepted (allowed values: `vegetarian`, `pescatarian`, `no_pork`, `no_beef`)
- Invalid tag throws `BadRequestException`

---

*Additional unit tests cover: field length limits, metadata defaults, slug generation, image validation, SKU generation, supplier links, partial updates. Target: 35 total.*

---

## Integration Tests

### TC-PROD-036: Create Product — Full Approval Flow

| Field       | Value       |
|-------------|-------------|
| Priority    | CRITICAL    |
| Type        | Integration |
| Requirement | PROD-002    |

**Pre-conditions**
- PostgreSQL test DB running; Redis available; staff user authenticated

**Test Steps**
1. `POST /api/admin/products` with valid payload
2. Verify DB row created with `isActive = true`; `audit_logs` entry present
3. Manager calls `POST /api/admin/approvals/{id}/approve` for a delete request (delete is the action requiring Manager approval)
4. Verify product transitions to `isActive = false` after approved deletion

**Expected Results**
- Creation: HTTP 201; product immediately `isActive = true` and publicly searchable
- Delete approval: product hidden from consumer endpoints (`isActive = false`); audit log updated

---

### TC-PROD-037: Create Product — Concurrent Duplicate (Race Condition)

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Fire two simultaneous `POST /api/admin/products` requests with the same barcode

**Expected Results**
- Exactly one row created (unique constraint enforced)
- Second request returns HTTP 409

---

### TC-PROD-038: Bulk Import — CSV with Validation

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Upload CSV with 100 rows to `POST /api/admin/products/import`
2. Service validates each row; inserts valid rows in a transaction; skips invalid

**Expected Results**
- Response summary: e.g., `{ inserted: 95, failed: 5, errors: [...] }`
- Failed rows include row number and reason
- Only inserted rows appear in DB

---

### TC-PROD-039: Discovered Product — Link / Create / Reject Flow

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- Ingestion worker has created discovered items with fuzzy similarity score <0.80 (INGEST-006: items ≥0.80 are auto-linked and do not appear in the review queue)

**Test Steps**
1. Staff links discovered item to existing product → `product_listings` entry created; price goes live immediately
2. Staff creates new product from discovered item → product stored with `isActive = true` via standard creation flow
3. Staff rejects item → item hidden from discovered list

**Expected Results**
- Link: `discovered_products.status = LINKED`; `product_listings` row created
- Create: new product row created with `isActive = true`; `discovered_products.status = CREATED`
- Reject: `discovered_products.status = REJECTED`; item removed from review queue

---

### TC-PROD-040: Product Update — Audit Log Integrity

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. Manager updates product description via `PUT /api/admin/products/{id}`
2. Retrieve audit log via `GET /api/admin/products/{id}/audit`

**Expected Results**
- Audit entry contains: `userId`, `timestamp`, `before` JSON, `after` JSON
- Log is immutable (no `DELETE` endpoint exists)

---

*Additional integration tests cover: search pagination, category tree maintenance, visibility toggles, image processing pipeline, CSV export, access control boundaries. Target: 20 total.*

---

## E2E Tests

### TC-PROD-056: Create Product → Immediate Visibility → Delete Requires Approval

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | E2E      |
| Requirement | PROD-001, PROD-010 |

**Test Steps**
1. Staff logs into admin UI and submits a new product via form
2. Consumer immediately searches for the product on the public site (no approval needed for creation)
3. Staff requests product deletion → approval request created
4. Manager opens approval queue, approves deletion
5. Consumer searches again — product no longer visible

**Expected Results**
- After creation (step 1): HTTP 201, product `isActive = true` and immediately searchable
- After deletion approval: product `isActive = false`; absent from consumer search results
- Product detail page shows correct category, dietary tags, and price history link while active

---

### TC-PROD-057: Consumer Search and Product Detail

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Consumer searches for a product keyword
2. Selects a result to open the detail page
3. Reviews images, 30-day price history chart, and Add to Cart button

**Expected Results**
- All displayed data consistent with backend values
- Price history chart renders without errors

---

### TC-PROD-058: Discovered Product Review UI

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. Staff opens discovered items list in admin UI
2. Reviews fuzzy match score and suggestion
3. Selects an action (link / create / reject)

**Expected Results**
- UI reflects resulting state immediately after action
- Item removed from pending queue

---

*Additional E2E tests cover: product edit with re-approval, deletion with admin override, import UI feedback, image upload + CDN propagation. Target: 12 total.*

---

## Traceability

| Test Case    | Requirement  | Description                    |
|--------------|--------------|--------------------------------|
| TC-PROD-001  | PROD-001     | Create product acceptance      |
| TC-PROD-036  | PROD-002     | Approval workflow              |
| TC-PROD-039  | INGEST-007   | Discovered product review flow |
