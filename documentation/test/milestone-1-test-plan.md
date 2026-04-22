# Milestone 1 — Test Plan

| Field                | Value                                                   |
|----------------------|---------------------------------------------------------|
| Course               | CSE442 — Software Testing                               |
| Academic Session     | Semester II, 2025 / 2026                                |
| Project              | **ValueTrack** — Malaysian Grocery Price Intelligence   |
| Milestone            | 1 — Test Plan (Test Levels)                             |
| Weight               | 4 % of coursework                                       |
| Deadline             | 24 April 2026 (Friday), 4.00 pm                         |
| Document ID          | VT-TP-M1                                                |
| Version              | 2.0                                                     |
| Last Updated         | 2026-04-17                                              |

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Test Items](#2-test-items)
3. [Features to be Tested](#3-features-to-be-tested)
4. [Features Not to be Tested](#4-features-not-to-be-tested)
5. [Test Approach / Test Strategy](#5-test-approach--test-strategy)
6. [Item Pass / Fail Criteria](#6-item-pass--fail-criteria)
7. [Entry Criteria](#7-entry-criteria)
8. [Exit Criteria](#8-exit-criteria)

---

## 1. Introduction

### 1.1 Purpose

This document defines the Test Plan for **ValueTrack**, a Malaysian grocery price-tracking platform developed as a Final Year Project. It establishes a binding contract for how testing will be scoped, designed, executed, measured, and signed off across the **unit**, **integration**, and **system** levels, and across **black-box** and **white-box** techniques as required by CSE442.

More concretely, the document exists to achieve six objectives:

1. **Make expectations explicit** — everyone on the team, the academic advisor, and the external reviewer should agree on *what is being tested*, *how*, and *to what quality bar* before any test case is executed.
2. **Tie tests to requirements** — every planned test case references either a Functional Requirement (FRS-*), a Quality Requirement (QRS-*), or a Use Case (UC-*), so that coverage is auditable end-to-end.
3. **Distinguish test levels** — unit tests protect the internal logic of a single module, integration tests verify cooperation across modules and infrastructure, and system-level tests verify user-visible behaviour. Mixing these produces vague defects and fragile suites, so the plan keeps them separate.
4. **Define pass/fail criteria up-front** — a criterion written after a test has failed is easy to rationalise. Writing it now removes ambiguity later.
5. **Establish entry and exit gates** — testing begins only when the system is testable (migrations apply, services start, fixtures seed), and ends only when coverage, defect, and pass-rate thresholds are met.
6. **Support Milestone 2** — every artefact produced here (test matrix, criteria, fixtures, traceability) is consumed verbatim by the Milestone 2 final report, so that no effort is duplicated.

The plan is living: when the codebase evolves (e.g. the fuzzy-match threshold moves from 0.85 to 0.80, or Prophet replaces the previously-planned ETS model), the plan is updated and the version number is incremented.

### 1.2 Scope

#### 1.2.1 In-Scope Items

| Item                                      | Rationale                                                                                              |
|-------------------------------------------|--------------------------------------------------------------------------------------------------------|
| NestJS REST API (`apps/api`)              | Primary consumer-facing surface; owns auth, product catalogue, pricing, cart, analytics, alerts, admin |
| NestJS background worker (`apps/worker`)  | Owns scraping (4 retailers), OpenDOSM import, alert evaluation, forecast job dispatch                  |
| Python forecast service (`apps/forecast`) | Prophet-based time-series forecasting; writes to `price_predictions`                                   |
| PostgreSQL 17 schema (22 Drizzle migrations) | Source of truth for all persisted state; integrity constraints here must be tested                  |
| Redis 7.4 + BullMQ queues (`ingestion`, `forecast`, `alert`, `import`) | Message bus between API and workers; queue semantics affect correctness |
| React Native / Expo mobile application    | Primary consumer entry point; exercises the API end-to-end                                             |
| Shared libraries (`apps/api/src/common`)  | DTOs, guards, validators — small surface but high blast radius                                         |
| Infrastructure-as-code (`docker-compose.yml`) | The very environment tests execute against must be reproducible                                    |

#### 1.2.2 Out-of-Scope Items (with Reasoning)

- **Retailer storefront HTML structure** — we cannot test what we do not control. We test our *resilience* when the HTML changes, not the HTML itself.
- **OpenDOSM / MyKasih government backends** — treated as black-box producers. We test our adapter layer.
- **Native iOS / Android device driver layers** — Expo abstracts these away. We test the JavaScript layer.
- **OAuth2, multi-factor authentication, token blacklisting** — not implemented in the codebase. A Test Plan that promises to verify non-existent features is worse than silence.
- **Order fulfilment, payment processing** — ValueTrack records *prices* and *spending*; it does not process purchases. Any "cart checkout" test therefore stops at cart persistence and spending-transaction entry.
- **High-availability / disaster-recovery failover** — outside the scope of an FYP.

#### 1.2.3 Quality Attributes Addressed

Beyond functional correctness, the plan explicitly addresses:

- **Reliability** — scraper resilience (`Promise.allSettled`), idempotent re-import (`source_batch_id`), stale-job recovery.
- **Performance** — p95 < 500 ms on the compare endpoint under 5 000 concurrent users.
- **Security** — RBAC correctness, SQL-injection resistance (Drizzle-parameterised), password hashing strength (bcrypt cost 12), JWT validation.
- **Maintainability** — coverage thresholds enforce testability; tests themselves are reviewed for clarity.

---

## 2. Test Items

The system under test is a **four-service monorepo** with a supporting mobile client and a containerised infrastructure stack. Every item below is versioned in the same Git repository and produces a build artefact that flows through CI.

### 2.1 Test Item Inventory

| # | Item                              | Technology                         | Location                 | Build Artefact                   |
|---|-----------------------------------|------------------------------------|--------------------------|----------------------------------|
| 1 | REST API service                  | NestJS 10, TypeScript, Drizzle ORM | `apps/api`               | Docker image `valuetrack-api`    |
| 2 | Background worker service         | NestJS 10, BullMQ, Playwright      | `apps/worker`            | Docker image `valuetrack-worker` |
| 3 | Forecast microservice             | Python 3.11, Prophet 1.2.1         | `apps/forecast`          | Docker image `valuetrack-forecast` |
| 4 | Mobile application                | React Native, Expo SDK             | `apps/mobile`            | Expo build                       |
| 5 | PostgreSQL schema (22 migrations) | PostgreSQL 17, Drizzle             | `apps/api/src/db/migrations` | SQL migration files         |
| 6 | Redis cache + BullMQ queues       | Redis 7.4, BullMQ                  | Infrastructure container | Docker volume                    |
| 7 | Shared libraries                  | TypeScript (DTOs, guards, validators) | `apps/api/src/common` | Compiled JS                      |
| 8 | Infrastructure-as-code            | Docker Compose                     | `infrastructure/docker`  | `docker-compose.yml`             |

### 2.2 How the Items Fit Together

A consumer request typically flows as follows, and each arrow is a candidate failure boundary worth testing:

```
 Mobile App  ──HTTPS──▶  REST API  ──Drizzle──▶  PostgreSQL
                            │                         ▲
                            │ BullMQ                  │
                            ▼                         │
                         Redis  ──▶  Worker ──scrape──▶ Retailer Web
                            │              └──▶ OpenDOSM Parquet
                            │
                            └──▶ Forecast Service ──▶ PostgreSQL
```

**Observations that shape the test approach**:

- The REST API and Worker share a database. Integration tests must verify that concurrent writes from both services do not corrupt state.
- BullMQ is the *only* channel between API and Worker. Queue-level defects (dropped jobs, duplicate delivery, stalled jobs) are a recurring risk category.
- The Forecast Service runs in a different language runtime. Its contract with the rest of the system is the `forecast` queue payload + the `price_predictions` table schema — both must be tested explicitly.

### 2.3 Key Persisted Entities

The 22 migrations produce a 22-table schema. The tables that dominate test design are:

| Table                          | Owning Module   | Why It Matters for Testing                                |
|--------------------------------|-----------------|-----------------------------------------------------------|
| `users`                        | AUTH            | Source of identity; bcrypt hash stored here               |
| `products`                     | PROD            | Always `isActive = true` on create; deletion needs approval |
| `current_prices`               | PRICE           | Upserted latest price per `product_listing_id`            |
| `price_histories`              | PRICE           | Append-only, deduplicated by `(listing_id, calendar_day)` |
| `price_predictions`            | FORECAST        | Prophet output; one row per horizon                       |
| `alert_rules` / `alert_events` | ALERT           | Threshold evaluation state                                |
| `discovered_products`          | INGEST, ADMIN   | Staging zone when fuzzy match < 0.80                      |
| `approval_requests`            | ADMIN           | State machine for destructive actions                     |
| `audit_logs`                   | ADMIN, SEC      | Append-only; no DELETE endpoint exists                    |
| `job_runs` / `job_logs`        | INGEST, FORECAST | Observability; stale-job recovery reads these            |

---

## 3. Features to be Tested

Every feature is assigned one or more **test levels** (U = Unit, I = Integration, S = System/E2E) and a **priority** from P1 (foundation) to P5 (non-functional). The test-case counts below come from the module documents in [3-test-design/](3-test-design/) and have been reconciled against the actual code.

### 3.1 Feature Matrix

| Feature ID   | Feature Description                                                                                                    | Test Levels | Priority | Test Cases |
|--------------|------------------------------------------------------------------------------------------------------------------------|-------------|----------|------------|
| **F-AUTH**   | Registration with 6-digit email verification (Redis 10-min TTL); login; JWT access (15 min) + refresh (7 d, not rotated); password reset (1 h token); RBAC with roles `consumer` / `staff` / `manager` / `admin` | U, I, S | P1 | 48 (25 / 15 / 8) |
| **F-PROD**   | Product CRUD; `isActive = true` on create (no approval needed); category tree; dietary tags; search; discovered-products flow | U, I, S | P1 | 67 (35 / 20 / 12) |
| **F-PRICE**  | Current price retrieval; append-only history with dedup key `(product_listing_id, calendar_day)`; multi-retailer comparison; 30-day trend | U, I, S | P2 | 60 (30 / 20 / 10) |
| **F-CART**   | Cart CRUD; quantity limits; line totals (`qty × price`); cheapest-basket cross-store comparison                         | U, I, S | P2 | 50 (25 / 15 / 10) |
| **F-ANALY**  | Manual spending transactions; line items; category breakdown; monthly dashboard                                         | U, I, S | P3 | 43 (20 / 15 / 8) |
| **F-ALERT**  | Threshold rules; trigger evaluation on ingestion; deduplication within 1 h; daily cap; quiet hours (12 am – 8 am); FCM push | U, I, S | P2 | 58 (25 / 20 / 13) |
| **F-REC**    | Cheaper-alternative suggestions; SARA aid nudges via MyKasih; basket-level suggestions                                  | U, I, S | P3 | 64 (30 / 20 / 14) |
| **F-INGEST** | Scrapers: AEON (Playwright), Jaya (Shopify API), Lotus (HTTP), Mydin (GraphQL); OpenDOSM parquet import (batch — not a live scraper); fuzzy matching (pg_trgm) with auto-link threshold ≥ 0.80; `Promise.allSettled` cross-scraper resilience; idempotent re-import via `source_batch_id`; stale-job recovery | U, I, S | P1 | 80 (35 / 30 / 15) |
| **F-FORECAST** | Prophet time-series model (Prophet-only; ETS removed); data tiers Rich ≥ 90 / Moderate ≥ 20 / Sparse ≥ 5 / Insufficient < 5; 80 % confidence interval; BullMQ `forecast` queue | U, I, S | P3 | 51 (20 / 20 / 11) |
| **F-GOV**    | OpenDOSM parquet import (`pricecatcher_YYYY-MM.parquet`, `lookup_item.parquet`); MyKasih barcode lookup rate-limited to 1 req / 500 ms | U, I, S | P4 | 35 (15 / 12 / 8) |
| **F-ADMIN**  | Approval workflow for six `APPROVAL_REQUIRED_ACTIONS` (`delete_product`, `delete_category`, `delete_user`, `edit_aid_program`, `trigger_ingestion`, `trigger_seed`); audit log; job monitoring; user management | U, I, S | P4 | 63 (25 / 20 / 18) |
| **F-MOBILE** | Splash / login / home / product / cart / analytics screens; deep-linking from FCM; offline-first cache; SecureStore for tokens | U, I, S | P4 | 65 (25 / 18 / 22) |
| **F-SEC**    | bcrypt cost 12; JWT validation (signature, expiry, issuer, audience); RBAC guard sets (`STAFF_AND_ABOVE`, `MANAGER_AND_ABOVE`, `ADMIN_ONLY`); SQL-injection resistance via Drizzle parameterisation; rate limiting; TLS 1.2+; audit-log immutability | U, I, S | P5 | 72 (30 / 22 / 20) |
| **F-PERF**   | Compare endpoint p95 < 500 ms @ 5 000 VU; ingestion throughput; forecast batch duration; Core Web Vitals on mobile      | U, L, S | P5 | 45 (15 unit / 20 load / 10 E2E) |
| **F-EDGE**   | Malformed scraper payloads; negative prices; duplicate barcodes; empty carts; timezone boundaries; Unicode; concurrent write conflicts; state-machine integrity | U, C, B | P5 | 70 (35 unit / 20 concurrency / 15 boundary) |

**Total planned test cases: 841** (reconciled from module documents).

### 3.2 How Each Feature Maps to Test Levels

Unit, integration, and system levels answer different questions. The plan assigns levels according to the feature's *failure surface*:

- **Purely algorithmic code** (bcrypt wrapper, price-dedup predicate, Prophet tier classifier) — heavy **unit** testing; integration/E2E only as smoke tests.
- **Cross-module state transitions** (approval workflow, alert evaluation, ingestion pipeline) — **integration** tests dominate, because the interesting defects live at the seams between modules and the database.
- **User-visible workflows** (register → verify → login → browse → cart → record spending) — **system (E2E)** tests, executed through Playwright for web and Detox for mobile, are the authority.

### 3.3 Traceability to Requirements and Use Cases

Every test case ID in [3-test-design/](3-test-design/) references at least one of:

- A Functional Requirement ID in [1-requirements/functional-requirements-specification.md](1-requirements/functional-requirements-specification.md) (e.g., `FRS-AUTH-001`).
- A Quality Requirement ID in [1-requirements/quality-requirements-specification.md](1-requirements/quality-requirements-specification.md) (e.g., `QRS-PERF-002`).
- A Use Case in [1-requirements/use-cases-and-user-stories.md](1-requirements/use-cases-and-user-stories.md) (e.g., `UC-4` — Compare Prices).

This bidirectional traceability is the primary defence against "features that nobody tested, because nobody noticed."

---

## 4. Features Not to be Tested

The following items are *deliberately* excluded. Each entry includes the reasoning so that future reviewers can revisit the decision rather than inheriting an unjustified gap.

| Excluded Item                                   | Justification                                                                                      |
|-------------------------------------------------|----------------------------------------------------------------------------------------------------|
| Retailer storefront HTML structure              | Outside our control; covered only indirectly via scraper resilience tests (TC-INGEST-002)          |
| OpenDOSM / MyKasih government backends          | Third-party; we test our adapters (TC-GOV-*), not their servers                                    |
| Payment / order fulfilment                      | **Not a product feature** — ValueTrack tracks prices and spending; it does not process purchases   |
| Real-money FCM push delivery                    | Firebase infrastructure; mocked in tests via a capture proxy                                        |
| Native iOS / Android driver layers              | Handled by Expo; FYP scope limits us to the JavaScript layer                                       |
| Browser compatibility beyond Chromium           | Playwright-managed Chromium is the contractual runtime for this project                             |
| Cross-region latency                            | Single-region deployment assumed; multi-region is future work                                       |
| Disaster recovery / HA failover                 | Out of scope for an academic project                                                                |
| Third-party dependency source code              | Covered only at the dependency level via `npm audit` and `pip-audit`                                |
| OAuth2 / MFA / token blacklist                  | **Not implemented in the codebase.** A test for absent behaviour would be misleading               |
| ORDER module workflows (checkout, shipping)     | **Not implemented.** Previously documented; scope has since been narrowed to price + spending only  |
| Prophet accuracy tracking (`forecast_accuracy`) | Planned (FORECAST-011) but not in codebase; tests will be added when implementation lands          |

**A note on scope discipline**: earlier drafts of this plan contained tests for MFA enrolment, OAuth2 sign-in, a 5th scraper (Pricecatcher as a live scraper — it is actually a batch import), and an ETS forecasting model. Auditing the codebase revealed that none of these exist, so they were removed. This is the kind of drift that a disciplined scope section prevents.

---

## 5. Test Approach / Test Strategy

The approach combines **black-box** techniques (behaviour- and specification-driven) with **white-box** techniques (structure- and code-driven), applied across all three test levels. Automation is the default; manual testing is reserved for exploratory work, UX judgement, and the project presentation demo.

### 5.1 Test Design Techniques — White-Box Testing

White-box techniques look *inside* the code under test. They complement black-box techniques by verifying that the *implementation* actually executes every path the behaviour spec implies.

| Technique                           | What It Targets                                                                 | Where ValueTrack Applies It                                                                   |
|-------------------------------------|---------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| **Statement coverage**              | Every executable statement executed at least once                               | All Jest unit tests in `apps/api/src/**/*.spec.ts`; target ≥ 80 % project-wide                |
| **Branch (decision) coverage**      | Every `if`/`else`/`switch` branch taken in both directions                      | Pricing dedup (`sameCalendarDay?`), alert trigger (`price < threshold?`), approval state machine |
| **Condition coverage**              | Each sub-expression in a compound predicate evaluated to both true and false    | JWT validation `(sigValid && notExpired && issuerOk && audienceOk)` in the auth guard         |
| **MC-DC (Modified Condition/Decision Coverage)** | Each condition shown to *independently* affect the decision outcome     | **100 % MC-DC on all security-critical guards** — JWT validation, RBAC role checks             |
| **Basis-path testing**              | All linearly-independent paths through a method exercised                       | Ingestion pipeline: `parse → match → upsert current → append history` has 6 independent paths |
| **Loop testing (simple & nested)**  | Zero, one, many, max iterations for every loop                                  | Scraper pagination loops, OpenDOSM parquet row iteration                                      |
| **Data-flow (def-use) testing**     | Every variable definition paired with each of its uses                          | `source_batch_id` lifecycle in idempotent re-import; `cart.subtotal` def-use in cart updates  |
| **Mutation testing** *(stretch goal)* | Detects tests that merely execute code without asserting its behaviour        | Planned for pricing and auth modules using Stryker                                             |

#### 5.1.1 Worked Example — MC-DC on the JWT Guard

The predicate `(sigValid && notExpired && issuerMatches && audienceMatches)` has four atomic conditions. MC-DC requires one baseline test plus one test per condition that flips only *that* condition while holding others fixed:

| Test  | sigValid | notExpired | issuerOk | audienceOk | Expected |
|-------|----------|------------|----------|------------|----------|
| Base  | T | T | T | T | Allow  |
| Flip-1| **F** | T | T | T | 401   |
| Flip-2| T | **F** | T | T | 401   |
| Flip-3| T | T | **F** | T | 401   |
| Flip-4| T | T | T | **F** | 401   |

Five tests reach 100 % MC-DC on this predicate. Each condition is shown to *independently* influence the outcome, which is what aviation-grade security guidance (DO-178C) demands for safety-critical predicates and what the ValueTrack plan demands for security-critical predicates.

### 5.2 Test Design Techniques — Black-Box Testing

Black-box techniques look *at* the interface the code exposes. They are the primary way to verify that the system behaves as specified, without coupling tests to implementation details.

| Technique                           | What It Targets                                                         | Where ValueTrack Applies It                                                     |
|-------------------------------------|-------------------------------------------------------------------------|---------------------------------------------------------------------------------|
| **Equivalence Partitioning (EP)**   | Collapse large input spaces into representative classes                 | Password length classes `{<8, 8–72, >72}`; role classes `{consumer, staff, manager, admin}` |
| **Boundary Value Analysis (BVA)**   | Defects cluster at partition boundaries                                 | Cart quantity `{0, 1, 99, 100, 101}`; forecast data points `{4, 5, 19, 20, 89, 90}` |
| **Decision tables**                 | Capture the combined effect of multiple conditions                      | Approval workflow `role × action × status`; alert trigger `price × threshold × direction` |
| **State-transition testing**        | Verify every allowed and forbidden state change                         | Account `{Unverified → Verified → Active → Locked}`; approval `{Pending → Approved / Rejected / Expired}` |
| **Use-case testing**                | Walk end-to-end through a user goal                                     | HP-001 happy path (browse → compare → cart → record spending)                   |
| **Error guessing / exploratory**    | Leverage tester intuition to find what specs miss                       | Malformed parquet rows, Unicode product names, DST transitions                   |
| **Pairwise / combinatorial**        | Cover all parameter-pair combinations without exploding test count      | Product filter = brand × dietary × store × sort                                  |
| **Contract testing**                | Validate API responses against their published schema                   | OpenAPI validation of all REST endpoints via Supertest + ajv                     |
| **Negative testing**                | Deliberately trigger failure modes                                      | 401 / 403 / 404 / 409 / 422 / 429 per endpoint                                   |

#### 5.2.1 Worked Example — BVA on Forecast Data Tiers

The forecast service classifies products into four tiers based on history length. The transitions occur at 5, 20, and 90 data points. BVA demands testing just below and just at each boundary:

| n (points) | Expected tier     | Why this value                                     |
|------------|-------------------|----------------------------------------------------|
| 4          | `insufficient`    | Boundary below the lowest transition               |
| 5          | `sparse`          | Exactly on the lowest transition                   |
| 19         | `sparse`          | Boundary below the middle transition               |
| 20         | `moderate`        | Exactly on the middle transition                   |
| 89         | `moderate`        | Boundary below the upper transition                |
| 90         | `rich`            | Exactly on the upper transition (yearly seasonality on) |

Six tests fully cover the tier classifier's decision logic — far fewer than enumerating all possible values but targeted enough to catch the classic "off-by-one" at 4 vs 5 or 89 vs 90.

### 5.3 Test Levels and Their Alignment

| Level              | Primary Technique                                    | Tooling                         | Artefact Under Test                                    |
|--------------------|------------------------------------------------------|---------------------------------|--------------------------------------------------------|
| **Unit**           | White-box (statement / branch / MC-DC)               | Jest + ts-jest, pytest          | Service methods, utility functions, guards             |
| **Integration**    | Mixed — contract, data-flow, decision table          | Jest + Supertest, Testcontainers | REST endpoints against real PostgreSQL + Redis         |
| **System (E2E)**   | Black-box — use-case, state-transition, exploratory  | Playwright (web), Detox (mobile)| Full user workflows                                    |
| **Performance**    | Load, soak, spike                                    | k6                              | Compare endpoint, ingestion throughput, forecast batch |
| **Security**       | SAST / DAST / dependency audit                       | Semgrep, OWASP ZAP, npm audit, pip-audit | Source code, running API, dependency tree     |

### 5.4 Test Environments

Three environments are used:

- **Local developer** — Docker Compose; fixture data; run before every commit.
- **CI ephemeral** — GitHub Actions; Testcontainers spin up Postgres + Redis per suite; full unit + integration runs.
- **Staging** — long-lived environment mirroring production config; E2E, load, and security tests executed here; data reset weekly.

Details, environment variables, and reset procedures are in [2-test-planning/test-environment-setup.md](2-test-planning/test-environment-setup.md).

### 5.5 Test Data Strategy (Summary)

Test data is layered by test level (see [3-test-design/test-data-strategy.md](3-test-design/test-data-strategy.md)):

- **Unit tests** — in-memory factories; no database.
- **Integration tests** — JSON fixtures (`fixtures/users.json`, `products.json`, `listings.json`) loaded into a Testcontainers Postgres.
- **E2E tests** — a small, versioned staging dataset; test accounts created on demand via the API.

Personas (e.g. `consumer@test.local` / `Test@123`) are reused across the suite so that test failures can be reproduced without ambiguity.

---

## 6. Item Pass / Fail Criteria

Each test case has a **binary** outcome: pass or fail. The criteria below give concrete, objective definitions for the most important cases at each level. The *complete* pass criteria for all 841 cases are in the module documents under [3-test-design/](3-test-design/).

### 6.1 Unit-Level Pass / Fail Criteria

| Test Case ID     | Description                                              | Pass Criteria                                                                      |
|------------------|----------------------------------------------------------|------------------------------------------------------------------------------------|
| TC-AUTH-001      | Login with valid credentials                             | Returns `{ accessToken, refreshToken, user }`; `exp − iat == 900 s`; no password in `user` |
| TC-AUTH-004      | Registration with valid data                             | Row inserted with `role = consumer`; bcrypt hash starts with `$2b$12$`             |
| TC-AUTH-008      | Refresh token reuse (not rotated)                        | New `accessToken` returned; same `refreshToken` still valid (confirms no rotation) |
| TC-PROD-001      | Product create defaults `isActive = true`                | Product row persisted with `isActive = true`; no approval request raised           |
| TC-PROD-006      | Delete-product workflow requires approval                | `approval_requests` row with `status = pending, action = delete_product`; product still active |
| TC-PRICE-001     | Current price retrieval                                  | Returns `{ price, currency, retailer, lastUpdated }`; price rounded to 2 dp        |
| TC-PRICE-003     | Dedup — same listing, same calendar day                  | Exactly one row in `price_histories` for `(listing_id, date)`                       |
| TC-CART-004      | Quantity update recomputes total                         | `lineTotal == qty × unitPrice`; cart subtotal refreshed                             |
| TC-INGEST-005    | Fuzzy match below 0.80 → discovered queue                | Inserted into `discovered_products`; no auto-link; status `pending_review`         |
| TC-FORECAST-005  | Data-tier classifier                                     | `n = 5 → sparse`, `n = 20 → moderate`, `n = 90 → rich`, `n = 3 → insufficient`     |
| TC-SEC-003       | SQL-injection attempt on search                          | Drizzle parameterises input; request returns 200 with literal / empty match        |

### 6.2 Integration-Level Pass / Fail Criteria

| Test Case ID     | Description                                              | Pass Criteria                                                                                  |
|------------------|----------------------------------------------------------|-----------------------------------------------------------------------------------------------|
| TC-AUTH-027      | Register → verify → login (full DB flow)                 | HTTP 201 → 200 → 200; bcrypt hash in DB; tokens are valid JWTs                                 |
| TC-PRICE-031     | Ingestion writes both `current_prices` and `price_histories` | Both tables updated within a single DB transaction; BullMQ job acknowledged                 |
| TC-INGEST-036    | AEON scraper end-to-end pipeline                         | `listings` rows inserted; metrics `scrapes_success`, `scrapes_failed` emitted                  |
| TC-INGEST-040    | Discovered product → link / create / reject              | Each outcome persists correctly; `linkedProductId` populated on create                         |
| TC-ALERT-018     | Price below threshold queues FCM                         | Mock FCM captures payload; `alert_events` row created                                          |
| TC-ADMIN-024     | Manager approves `delete_product` request                | `approval_requests.status = approved`; product soft-deleted; audit log row written             |
| TC-FORECAST-031  | Scheduled forecast pipeline                              | Rows in `price_predictions` for all eligible products; job progress 0–100 % reported           |
| TC-PERF-008      | Compare endpoint at 5 000 VU                             | k6 reports p95 < 500 ms; error rate < 1 %                                                      |

### 6.3 System / E2E-Level Pass / Fail Criteria

| Test Case ID     | Description                                              | Pass Criteria                                                                               |
|------------------|----------------------------------------------------------|---------------------------------------------------------------------------------------------|
| HP-001           | Consumer happy path (browse → compare → cart → record)   | All 6 phases complete without console errors; verification checklist 100 % green             |
| TC-MOBILE-001    | Deep link from FCM opens product detail                  | App navigates to correct product; data renders within 500 ms of open                        |
| TC-AUTH-036      | Register → verify → login → dashboard                    | 6-digit code delivered; account activated; access + refresh tokens returned; dashboard loads |
| TC-PRICE-052     | Price drop triggers alert, deep-link to product          | FCM payload captured; tap opens correct product page                                        |
| TC-INGEST-066    | Full ingestion cycle → live product                      | Product appears in public search after the full fuzzy-match / review chain                   |

### 6.4 Exit-Quality Thresholds (Project-wide)

A release candidate passes only when **all** of the following hold simultaneously:

- Zero open **Critical** defects.
- ≤ 3 open **High** defects, each with an accepted mitigation plan and a named owner.
- ≥ 80 % statement coverage project-wide; ≥ 90 % on pricing, ingestion, and auth modules.
- 100 % pass rate on P1 test cases (AUTH, PROD, INGEST).
- ≥ 95 % pass rate on P2–P3 test cases.
- ≥ 85 % pass rate on P4–P5 test cases, with every failure justified.

These thresholds are repeated in [§8 Exit Criteria](#8-exit-criteria) and mirrored in the CI quality gate.

---

## 7. Entry Criteria

Testing may begin only when every item below is satisfied. Each item is objectively verifiable — no subjective "we feel ready" gating.

1. **Codebase freeze** — the target commit is merged to the release branch; no unapproved changes are in flight.
2. **CI green** — GitHub Actions lint + type-check + unit tests pass on the target commit.
3. **Build availability** — Docker images for `api`, `worker`, `forecast` build from the repo root via `docker compose build`.
4. **Migrations apply cleanly** — all 22 Drizzle migrations run on a fresh PostgreSQL 17 instance (`cd apps/api && npm run db:migrate`).
5. **Infrastructure up** — `docker compose up -d` brings `postgres`, `redis`, `api`, `worker`, `forecast` to healthy within 60 s.
6. **Test data seeded** — fixtures under [3-test-design/fixtures/](3-test-design/fixtures/) load without error (users, products, listings).
7. **Requirements signed off** — FRS v2.0 and QRS v2.0 have been reviewed by the academic advisor.
8. **Test environment configured** — `.env` file populated according to [2-test-planning/test-environment-setup.md](2-test-planning/test-environment-setup.md); no placeholder values remain.
9. **Tool installation verified** — Jest, ts-jest, Supertest, Playwright browsers, Detox, pytest, k6, Semgrep, OWASP ZAP all installed with expected versions.
10. **Test case execution plan available** — module documents under [3-test-design/](3-test-design/) are at the current version and approved.
11. **Defect tracker accessible** — the team has access to [5-defects/](5-defects/) and knows the triage ritual.
12. **Test lead assigned** — a named individual owns the testing effort for the milestone.

---

## 8. Exit Criteria

Testing is declared complete only when **every** gate below is met. A gate miss always requires either remediation or a documented waiver from the academic advisor.

### 8.1 Coverage Gates

| Metric                              | Target                               | Where Measured                       |
|-------------------------------------|--------------------------------------|--------------------------------------|
| Statement coverage (project-wide)   | ≥ 80 %                               | `npm run test:cov` Istanbul report   |
| Branch coverage (pricing module)    | ≥ 75 %                               | `npm run test:cov` Istanbul report   |
| MC-DC coverage (auth guards)        | 100 %                                | Manual predicate review + unit tests |
| Module-level coverage (auth)        | ≥ 90 %                               | Istanbul report                      |
| Module-level coverage (ingestion)   | ≥ 85 %                               | Istanbul report                      |
| Test case execution                 | 100 % of planned cases executed      | Execution log in [4-test-execution/](4-test-execution/) |

### 8.2 Defect Gates

| Severity     | Allowed Open Count                                                   |
|--------------|----------------------------------------------------------------------|
| Critical     | 0                                                                    |
| High         | ≤ 3, each with an accepted mitigation plan and documented owner      |
| Medium       | ≤ 10, prioritised for the next sprint                                |
| Low          | Unlimited (tracked, not blocking)                                    |

### 8.3 Pass-Rate Gates

- **P1** (AUTH, PROD, INGEST) — 100 % pass.
- **P2** (PRICE, CART, ALERT) — ≥ 95 % pass.
- **P3** (ANALY, REC, FORECAST) — ≥ 90 % pass.
- **P4 / P5** — ≥ 85 % pass, with failures explicitly justified.

### 8.4 Deliverables

- Executed test case records with timestamps and tester IDs, archived in [4-test-execution/](4-test-execution/).
- Coverage HTML report (Jest / Istanbul) archived per milestone.
- Defect log exported with status per item from [5-defects/](5-defects/).
- All P1 regression suites green on the release candidate.
- Milestone 2 report drafted and signed off by the test lead.

### 8.5 Suspension and Resumption Criteria

Testing is **suspended** if any of the following occurs, and **resumed** only after remediation:

| Suspension Trigger                                                           | Remediation Action                                           |
|------------------------------------------------------------------------------|--------------------------------------------------------------|
| Build fails on the target commit                                             | Fix build; re-verify entry criteria; resume                  |
| Database migrations cannot apply to a fresh instance                         | Suspend integration / E2E; unit tests continue on mocked DB  |
| More than 5 Critical defects raised in a 24-hour window                      | Suspend until a root-cause review is complete                |
| External dependency unavailable (e.g. OpenDOSM down, MyKasih API down)       | Skip affected cases; mark as blocked with reason in [4-test-execution/](4-test-execution/) |
| Test environment reset required (data drift, accidental destructive write)   | Reset via fixture reload; mark affected cases for re-run     |

---

## Appendix A — Related Documents

| Document                                                                                                   | Purpose                                    |
|------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| [1-requirements/functional-requirements-specification.md](1-requirements/functional-requirements-specification.md) | Authoritative functional requirements      |
| [1-requirements/quality-requirements-specification.md](1-requirements/quality-requirements-specification.md) | Non-functional requirements & SLAs         |
| [1-requirements/approval-workflows-and-business-rules.md](1-requirements/approval-workflows-and-business-rules.md) | Approval state machines & RBAC matrix      |
| [1-requirements/use-cases-and-user-stories.md](1-requirements/use-cases-and-user-stories.md)               | 16 use cases with step-by-step flows       |
| [2-test-planning/master-test-plan.md](2-test-planning/master-test-plan.md)                                 | Overarching test plan                      |
| [2-test-planning/test-strategy.md](2-test-planning/test-strategy.md)                                       | Strategic framework & techniques           |
| [2-test-planning/risk-and-mitigation-plan.md](2-test-planning/risk-and-mitigation-plan.md)                 | 8-item risk register                       |
| [2-test-planning/test-environment-setup.md](2-test-planning/test-environment-setup.md)                     | Environment provisioning                   |
| [3-test-design/README.md](3-test-design/README.md)                                                         | Test case index                            |
| [3-test-design/approval-workflow-test-matrix.md](3-test-design/approval-workflow-test-matrix.md)           | Cross-module workflow coverage             |
| [3-test-design/test-data-strategy.md](3-test-design/test-data-strategy.md)                                 | Test data hierarchy                        |
| [3-test-design/happy-path-scenarios/HP-001-first-purchase.md](3-test-design/happy-path-scenarios/HP-001-first-purchase.md) | End-to-end consumer journey |

## Appendix B — Glossary

| Term                | Meaning                                                                            |
|---------------------|------------------------------------------------------------------------------------|
| BVA                 | Boundary Value Analysis                                                            |
| EP                  | Equivalence Partitioning                                                           |
| MC-DC               | Modified Condition / Decision Coverage                                             |
| SAST / DAST         | Static / Dynamic Application Security Testing                                      |
| P1–P5               | Priority levels: P1 foundation → P5 non-functional                                |
| `Promise.allSettled`| JS pattern: resolve after every promise finishes, regardless of individual failure |
| `source_batch_id`   | Idempotency key for safe re-import of a scraper batch                              |
| pg_trgm             | PostgreSQL trigram extension for fuzzy string matching                             |
| BullMQ              | Redis-backed job queue library                                                     |
| FCM                 | Firebase Cloud Messaging — mobile push                                             |

---

**Document sign-off**

| Role             | Name      | Signature | Date       |
|------------------|-----------|-----------|------------|
| Test Lead        |           |           |            |
| Project Lead     |           |           |            |
| Academic Advisor |           |           |            |

*End of Milestone 1 — Test Plan*
