# Approval Workflows & Business Rules

**Document Type**: Business Process Specification
**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved
**Scope**: Approval chains, decision logic, validation rules

---

## Overview

ValueTrack implements an approval workflow system for sensitive operations via the `approval_requests` table. Requests follow a **Staff (submit) → Manager+ (approve/reject)** pattern for most operations, with Admin required for the most destructive actions.

All workflow state is persisted in `approval_requests`; all approver actions are written to `audit_logs`.

---

## Approval-Required Actions

The following action types are defined in `APPROVAL_REQUIRED_ACTIONS` and routed through the approval system:

| Action Type        | Requester  | Approver     | Effect on Approval               |
|--------------------|------------|--------------|----------------------------------|
| `delete_product`   | Staff+     | Manager+     | Product `isActive = false`       |
| `delete_category`  | Staff+     | Manager+     | Category soft-deleted            |
| `delete_user`      | Admin only | Admin only   | User account deactivated         |
| `edit_aid_program` | Staff+     | Manager+     | Aid program record updated       |
| `trigger_ingestion`| Manager+   | (self-approve)| Ingestion BullMQ job queued     |
| `trigger_seed`     | Manager+   | (self-approve)| Seed-products BullMQ job queued  |

**Note**: Scheduled ingestion (cron) is auto-approved with no manual step required.

---

## Workflow 1: Delete Product

**Trigger**: Staff or Manager requests product deletion
**Requester Role**: Staff+
**Approver Role**: Manager+

| Stage | Actor   | Action                                     | State             |
|-------|---------|--------------------------------------------|-------------------|
| 1     | Staff   | `DELETE /products/:id` → creates approval request | `PENDING`  |
| 2     | Manager | Reviews request in admin UI; approves or rejects | —           |
| 3a    | System  | Approved → `products.isActive = false`     | `APPROVED`        |
| 3b    | System  | Rejected → no change to product            | `REJECTED`        |

**Validation Rules**:
- Product name: 3–100 characters; no leading/trailing whitespace
- Barcode: 8–14 digits (EAN-13/UPC); unique in `products.barcode`
- Category: must exist in `categories` table
- Dietary tags: must be from predefined list (vegetarian, pescatarian, no_pork, no_beef)
- Cannot approve own submission

**Soft Delete Behaviour**:
- Product hidden from consumer-facing endpoints (`isActive = false`)
- Still visible to staff+ for audit purposes
- Related `price_histories` and `alert_rules` preserved (not cascaded)
- `product_listings` linked to product remain but prices no longer updated

---

## Workflow 2: Delete Category

**Trigger**: Staff or Manager requests category deletion
**Requester Role**: Staff+
**Approver Role**: Manager+

| Stage | Actor   | Action                                   | State      |
|-------|---------|------------------------------------------|------------|
| 1     | Staff   | Request deletion → approval_request created | `PENDING` |
| 2     | Manager | Approves or rejects                      | —          |
| 3a    | System  | Approved → category soft-deleted         | `APPROVED` |
| 3b    | System  | Rejected → no change                    | `REJECTED` |

---

## Workflow 3: Trigger Data Ingestion (Manual)

**Trigger**: Manager initiates on-demand ingestion via admin UI
**Requester Role**: Manager+
**Approver Role**: Self (manager+ can self-approve)

| Stage | Actor   | Action                                            | State     |
|-------|---------|---------------------------------------------------|-----------|
| 1     | Manager | `POST /jobs` with type `ingestion`                | `PENDING` |
| 2     | Manager | Approves immediately (same actor for manager+)    | `APPROVED`|
| 3     | System  | BullMQ job queued in `ingestion` queue            | Running   |

**Validation Rules**:
- Ingestion not already actively running (check `job_runs` for running status)
- Requester must have Manager+ role

**Auto-Approval**:
- Nightly cron-scheduled ingestion is auto-approved with no manual step
- Manual trigger via API requires Manager+ role

---

## Workflow 4: Trigger Seed-Products Job

**Trigger**: Manager initiates a product seeding run after ingestion
**Requester Role**: Manager+
**Approver Role**: Self (manager+)

| Stage | Actor   | Action                                 | State     |
|-------|---------|----------------------------------------|-----------|
| 1     | Manager | `POST /jobs` with type `seed`          | `PENDING` |
| 2     | Manager | Approves (self)                        | `APPROVED`|
| 3     | System  | Seed-products BullMQ job queued        | Running   |

---

## Workflow 5: Approve Discovered Products

**Trigger**: Ingestion pipeline finds scraped item with fuzzy match confidence <0.80
**Requester Role**: System (automatic)
**Approver Role**: Staff+

| Stage | Actor   | Action                                            | State        |
|-------|---------|---------------------------------------------------|--------------|
| 1     | System  | Low-confidence match → item inserted into `discovered_products` | `PENDING_REVIEW` |
| 2     | Staff   | Reviews in admin UI: scraped data + similarity suggestions | — |
| 3a    | Staff   | Chooses "Link" → selects existing product         | `LINKED`     |
| 3b    | Staff   | Chooses "Create" → submits product creation       | `CREATED`    |
| 3c    | Staff   | Chooses "Reject" → item hidden                    | `REJECTED`   |

**Link Decision Logic**:
- Staff sees fuzzy-match suggestions sorted by pg_trgm similarity score
- Selects closest match → `product_listings` entry created → price live immediately

**Create Decision Logic**:
- No acceptable match found
- Staff submits as new product → enters standard product creation flow

**Reject Decision Logic**:
- Item is duplicate, erroneous, or irrelevant
- `discovered_products.status = rejected`; hidden from review queue

---

## Workflow 6: Edit Aid Program

**Trigger**: Staff requests to edit a SARA aid program record
**Requester Role**: Staff+
**Approver Role**: Manager+

| Stage | Actor   | Action                                  | State      |
|-------|---------|-----------------------------------------|------------|
| 1     | Staff   | Submits edit to `aid_programs`          | `PENDING`  |
| 2     | Manager | Approves or rejects                     | —          |
| 3a    | System  | Approved → `aid_programs` record updated| `APPROVED` |
| 3b    | System  | Rejected → no change                   | `REJECTED` |

---

## Approval Request States

```
PENDING
  ├─ APPROVED  (Manager reviewed + approved)
  │   └─ Action auto-executed
  └─ REJECTED  (Manager reviewed + rejected)
      └─ No action taken; requester can resubmit
```

All state transitions recorded in `approval_requests.reviewed_at`, `reviewed_by`, and `review_note`.

---

## Approval Decision Matrix

| Action Type         | Requester  | Approver        | Auto-Execute? | Notes                         |
|---------------------|------------|-----------------|---------------|-------------------------------|
| Delete product      | Staff+     | Manager+        | Yes           | Soft delete on approval       |
| Delete category     | Staff+     | Manager+        | Yes           | Soft delete on approval       |
| Delete user         | Admin      | Admin           | Yes           | Requires explicit admin action|
| Edit aid program    | Staff+     | Manager+        | Yes           | Record updated on approval    |
| Trigger ingestion (manual) | Manager+ | Self      | Yes           | BullMQ job queued             |
| Trigger seed        | Manager+   | Self            | Yes           | BullMQ job queued             |
| Trigger ingestion (cron) | System | Auto            | Yes           | No approval step              |
| Review discovered   | Staff+     | N/A             | Yes (per action)| Link/Create/Reject           |

---

## Business Rules

### Product Validation

- Name: required; 3–100 characters; no leading/trailing whitespace
- Barcode: optional; 8–14 digits (EAN-13 or UPC); unique constraint enforced in DB
- Category: required; must exist in `categories` table; leaf categories preferred
- Dietary tags: from predefined list (vegetarian, pescatarian, no_pork, no_beef)
- Brand: optional; 1–50 characters

### Fuzzy Match Thresholds (Ingestion)

- Score ≥0.80: auto-linked to existing product (no review needed)
- Score <0.80: staged in `discovered_products` for staff review
- OpenDOSM import uses same thresholds; unmapped items staged for review

### Price Handling

- Price must be ≥0 MYR; stored with 2 decimal places
- NULL price = product unavailable at store (preserved in history)
- `price_histories` is append-only; rows are never updated or deleted
- `source_batch_id` enables idempotent re-import of OpenDOSM files

### Alert Rules

- Cooldown default: 1,440 minutes (24 hours); configurable per rule
- Cooldown enforced by checking `alert_events.triggered_at` before sending FCM
- Multiple alerts for the same product evaluated independently
- No limit on number of alert rules per user

### Approval Constraints

- Cannot approve own submission
- Rejection requires a `review_note` (reason)
- Approvals do not expire automatically (no TTL currently implemented)
- All approval actions logged in `audit_logs`

---

## Role-Based Permissions

### Consumer

- Browse products, prices, forecasts, recommendations
- Manage own cart, spending, alerts, preferences
- Cannot trigger any approval workflows

### Staff

- All consumer permissions
- Create and update products and categories
- Submit deletion requests (product, category)
- Submit edit requests for aid programs
- Review discovered products (link / create / reject)

### Manager

- All staff permissions
- Approve/reject any pending approval request
- Trigger ingestion and seed jobs (self-approve)
- View audit logs
- Stop running BullMQ jobs
- Cannot approve own requests

### Admin

- All manager permissions
- Delete users (submit + approve own request)
- Assign roles to users
- View and manage all system configuration
- Cannot bypass audit logging

---

## Audit Logging

All operations that modify data produce an `audit_logs` entry containing:

| Field         | Content                                      |
|---------------|----------------------------------------------|
| `entityType`  | Table/resource type (e.g., `product`, `user`)|
| `entityId`    | UUID of the modified record                  |
| `action`      | `create`, `update`, `delete`, `approve`, etc.|
| `userId`      | Actor who performed the action               |
| `oldValue`    | JSONB snapshot of state before change        |
| `newValue`    | JSONB snapshot of state after change         |
| `createdAt`   | Timestamp of the event                       |

`audit_logs` is append-only: no UPDATE or DELETE operations are exposed on this table. Accessible to Manager+ via `GET /audit-logs`.
