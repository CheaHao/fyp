# Approval Workflow Test Matrix

**Document ID**: TD-WF-001
**Version**: 1.0
**Last Updated**: 2026-04-17

---

## Purpose

This matrix maps the primary approval and state-transition workflows across modules to their corresponding test cases. It ensures that business rule transitions are tested at every decision point, with no workflow gaps.

---

## Workflow 1: Product Approval

**Trigger**: Staff submits a new product for review
**Actors**: Staff → Manager / Admin
**Traceability**: `FRS-ADMIN-001`, `USE-CASE-UC-12`

| Step    | Actor   | Module | Test Case    | Input                        | Expected Output                          |
|---------|---------|--------|--------------|------------------------------|------------------------------------------|
| Submit  | Staff   | ADMIN  | TC-ADMIN-001 | Product metadata             | `status = PENDING_APPROVAL`; timestamp   |
| Assign  | System  | ADMIN  | TC-ADMIN-032 | Product ID, assignee         | Assignment tracked in audit log          |
| Review  | Manager | ADMIN  | TC-ADMIN-053 | Product details              | Reviewer can view all fields             |
| Approve | Manager | ADMIN  | TC-ADMIN-002 | Product ID                   | `status = APPROVED`; audit entry created |
| Live    | System  | PROD   | TC-PROD-056  | Approved product             | Product visible in public search         |
| Reject  | Manager | ADMIN  | TC-ADMIN-002 | Product ID, rejection reason | `status = REJECTED`; reason stored       |

---

## Workflow 2: Discovered Product Review

**Trigger**: Ingestion worker finds listing with fuzzy match score <0.85
**Actors**: System → Staff → Link / Create / Reject
**Traceability**: `FRS-INGEST-007`, `USE-CASE-UC-15`

| Step          | Actor  | Module | Test Case     | Input                              | Expected Output                          |
|---------------|--------|--------|---------------|------------------------------------|------------------------------------------|
| Discover      | System | INGEST | TC-INGEST-005 | Scraped listing, score <0.85       | Item inserted into `discovered_products` |
| Batch Review  | Staff  | ADMIN  | TC-ADMIN-003  | Batch of 50 items                  | Paginated list with match suggestions    |
| Link to Product | Staff | ADMIN | TC-ADMIN-031  | Discovered item + existing product | `linkedProductId` set; listing linked    |
| Create Product | Staff | ADMIN  | TC-ADMIN-052  | Discovered item + new product form | New product created (→ Workflow 1)       |
| Auto-backlink | System | INGEST | TC-INGEST-040 | New product ID                     | Discovered item `linkedProductId` set    |
| Reject Item   | Staff  | ADMIN  | TC-ADMIN-051  | Discovered item ID                 | Item hidden from review queue            |

---

## Workflow 3: Price Alert Decision Tree

**Trigger**: Ingestion worker publishes a new price event
**Actors**: System → Alert service → FCM/Email
**Traceability**: `FRS-ALERT-002`, `USE-CASE-UC-8`

| Condition                          | Module | Test Case    | Decision   | Action                       |
|------------------------------------|--------|--------------|------------|------------------------------|
| Price drops below threshold        | ALERT  | TC-ALERT-002 | TRIGGER    | Queue FCM + email            |
| Price enters high/low range        | ALERT  | TC-ALERT-006 | TRIGGER    | Queue notification           |
| Price moves but outside range      | ALERT  | TC-ALERT-002 | NO-TRIGGER | Skip; no action              |
| Alert triggered <1h ago            | ALERT  | TC-ALERT-003 | SUPPRESS   | Deduplicate; mark suppressed |
| Daily notification limit reached   | ALERT  | TC-ALERT-005 | HOLD       | Queue for next window        |
| Quiet hours active (12am–8am)      | ALERT  | TC-ALERT-034 | DEFER      | Schedule for 8am delivery    |
| Alert status = CANCELLED           | ALERT  | TC-ALERT-004 | SKIP       | No action; alert inactive    |

---

## Workflow 4: Ingestion Error Handling

**Trigger**: Scraper job encounters failure at any stage
**Actors**: Worker → Retry → DLQ → Admin
**Traceability**: `FRS-INGEST-008`, `USE-CASE-UC-16`

| Failure Point               | Module | Test Case     | Error Type           | Retry Policy              | Resolution                    |
|-----------------------------|--------|---------------|----------------------|---------------------------|-------------------------------|
| Network timeout             | INGEST | TC-INGEST-007 | Transient connection | 3× backoff: 1s, 5s, 15s  | Retry then DLQ                |
| Parse error (missing price) | INGEST | TC-INGEST-002 | Incomplete data      | 0 (non-retryable)         | Discovered queue              |
| Fuzzy match score <0.85     | INGEST | TC-INGEST-005 | Low similarity       | 0 (non-retryable)         | Discovered queue + staff review |
| DB constraint violation     | INGEST | TC-INGEST-031 | Duplicate listing    | Up to 3× with backoff     | Idempotent upsert or DLQ      |
| Retries exhausted           | INGEST | TC-INGEST-039 | Final failure        | —                         | DLQ entry + admin alert       |
| DLQ manual replay           | INGEST | TC-INGEST-067 | Manual reprocess     | Up to 3× again            | Success or escalate           |

---

## Workflow 5: Order Lifecycle

**Trigger**: User initiates checkout from cart
**Actors**: Consumer → Payment processor → Order system → Fulfillment
**Traceability**: `FRS-ORDER-001`, `USE-CASE-UC-5`

| Stage              | Module | Test Case     | Status              | Next Action             | SLA              |
|--------------------|--------|---------------|---------------------|-------------------------|------------------|
| Cart created       | CART   | TC-CART-031   | `CART_ACTIVE`       | Add items               | —                |
| Checkout initiated | CART   | TC-CART-046   | `CHECKOUT_STARTED`  | Payment method selection | <5s             |
| Payment authorized | ORDER  | *(planned)*   | `PAYMENT_PENDING`   | Processor response      | <10s             |
| Payment confirmed  | ORDER  | *(planned)*   | `PAYMENT_SUCCESS`   | Order creation          | <2s              |
| Order created      | ORDER  | *(planned)*   | `ORDER_CREATED`     | Fulfillment queue       | <1s              |
| Order shipped      | ORDER  | *(planned)*   | `SHIPPED`           | Customer notification   | Retailer SLA     |
| Order delivered    | ORDER  | *(planned)*   | `DELIVERED`         | Review prompt           | Shipper SLA      |

*Note: ORDER module test cases are pending implementation.*

---

## Workflow 6: MFA Enrolment

**Trigger**: User enables two-factor authentication
**Actors**: User → System → Authenticator app
**Traceability**: `FRS-SEC-005`

| Step               | Module | Test Case  | Input                | Expected Output                |
|--------------------|--------|------------|----------------------|--------------------------------|
| Request MFA        | SEC    | TC-SEC-032 | User ID              | TOTP secret + QR code          |
| Scan QR code       | SEC    | —          | Mobile authenticator | Secret registered in app       |
| Verify TOTP code   | SEC    | TC-SEC-032 | 6-digit TOTP code    | MFA enabled; backup codes issued |
| Login with MFA     | SEC    | TC-SEC-032 | Password + TOTP      | Session created                |
| Invalid TOTP code  | SEC    | TC-SEC-032 | Wrong code           | Attempt counter incremented    |
| Account locked     | SEC    | TC-SEC-007 | N failed attempts    | Lockout + unlock instructions  |

---

## Key Business Rules

| Rule                              | Modules              | Test Cases                    | Enforcement Layer     |
|-----------------------------------|----------------------|-------------------------------|-----------------------|
| No negative prices                | PRICE, CART          | TC-EDGE-001, TC-EDGE-002      | Service + DB constraint |
| Fuzzy match ≥0.85 → auto-link    | INGEST               | TC-INGEST-004                 | Configurable threshold |
| Price alert max 1× per day        | ALERT                | TC-ALERT-005                  | Frequency controller  |
| DLQ retry up to 3×                | INGEST               | TC-INGEST-007                 | BullMQ retry policy   |
| MFA required for Admin role       | SEC, ADMIN           | TC-SEC-032, TC-ADMIN-006      | Auth middleware        |
| PII encrypted at rest (AES-256)   | SEC                  | TC-SEC-033                    | DB column encryption  |
| Audit logs are append-only        | ADMIN, SEC           | TC-ADMIN-005, TC-SEC-035      | No DELETE on audit table |
| HTTPS only (TLS 1.2+)             | SEC                  | TC-SEC-034                    | Load balancer / NGINX |
