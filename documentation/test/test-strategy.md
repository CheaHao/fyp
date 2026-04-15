# ValueTrack Test Strategy

> **Scope**: This document defines *how* testing will be carried out for ValueTrack. It covers test levels, approaches (black-box, white-box, manual, automated), functional vs. quality coverage, environment strategy, CI/CD integration, and a phased implementation plan. Concrete step-by-step test cases live in [test-cases.md](test-cases.md).

---

## 1. Current State & Risk

- **65 Jest `.spec.ts` files** exist across [apps/api/src/](../../apps/api/src/) covering services, guards, and adapters — never executed in CI.
- **2 Python `pytest` files** in [apps/forecast/tests/](../../apps/forecast/tests/) covering tier classification and prediction dataclass only.
- **0 E2E tests** — the [apps/api/test/jest-e2e.json](../../apps/api/test/jest-e2e.json) config exists but no `.e2e-spec.ts` files.
- **0 web / mobile tests** — no Vitest, no React Testing Library, no Detox/Maestro.
- **CI runs lint only** — [.github/workflows/deploy-backend.yml](../../.github/workflows/deploy-backend.yml) builds and deploys without test gates.

**Primary risk**: every merge to `master` or `staging` reaches production with zero automated verification beyond ESLint.

---

## 2. System Under Test

| Container | Tech | Role |
|---|---|---|
| NestJS API | NestJS 11 + Drizzle + BullMQ | REST API, auth, catalog, pricing, jobs |
| NestJS Worker | NestJS 11 + Playwright | Async jobs: scraping, imports, alerts |
| Python Forecast | Python 3.11 + Prophet 1.2.1 | Bayesian price forecasting |
| Next.js Web | Next.js 16 + React 19 | Consumer UI + Admin Dashboard |
| Expo Mobile | Expo 54 + React Native | iOS + Android |
| PostgreSQL 17 | port 5433 | Primary relational store |
| Redis 7.4 | port 6379 | BullMQ broker, cooldown TTLs, stop signals |

---

## 3. Test Levels

### 3.1 Unit Tests (isolated, mocked dependencies)

| Target | Tool | Status |
|---|---|---|
| NestJS API services, guards, interceptors | Jest 29 + ts-jest | 65 specs exist; not run in CI |
| NestJS Worker processors | Jest 29 + ts-jest | BaseWorkerProcessor covered; gaps in AlertProcessor |
| Python forecast pipeline | pytest | `worker.py`, `writer.py` uncovered |
| Next.js components | Vitest + React Testing Library | Missing |
| Expo screens/hooks | Jest + @testing-library/react-native | Missing |

### 3.2 Integration / Slice Tests (real DB + real Redis)

Boot a single NestJS module against real PostgreSQL 17 and Redis 7.4 via Docker. No HTTP layer — service and repository chains only.

Critical slices:
- Price deduplication (`price_histories` unique index)
- Alert cooldown (24h Redis TTL, key naming, suppression)
- Auth OTP (Redis write → read → delete lifecycle)
- OpenDOSM import pipeline (parquet → fuzzy match → price write)
- BullMQ job lifecycle (`job_runs` state transitions)

**Isolation**: wrap each test in a PostgreSQL transaction and roll back in `afterEach`. For multi-request E2E, truncate and re-seed.

### 3.3 System / E2E Tests (full stack, HTTP boundary)

- **API E2E**: supertest + jest-e2e.json. Full NestJS app in-process. Firebase, MyKasih, SMTP, retailer sites stubbed via nock/WireMock/MailHog.
- **Web E2E**: Playwright headless against staging.
- **Mobile**: Maestro or Detox via EAS — manual devices in Phase 3, automated later.

---

## 4. Testing Approaches

### 4.1 Black-Box Testing
Treats components as opaque contracts. Applied to:

- **API contract tests** (E2E) — for every REST endpoint: HTTP method, path, status codes (200, 201, 400, 401, 403, 404, 422), response shape.
- **Boundary value analysis**:
  - `targetPrice`: 0, negative, >999999, non-numeric, 4-decimal precision edge
  - Pagination: `page=0`, `page=-1`, `limit=0`, `limit=1001`, non-integer
  - Date params: invalid ISO, future-where-past-required, swapped start/end
  - UUID path params: malformed, valid-format non-existent entity
  - String fields: empty, max length, Malay Unicode, SQL injection payload
- **RBAC matrix** — every `@Roles()` endpoint tested one tier below required → assert 403.
- **User flow tests** (Playwright/Maestro) — register → OTP → login → search → cart → alert.
- **Forecast tier boundaries** — 4 points (skip), 5 (sparse), 20 (moderate), 90 (rich).

### 4.2 White-Box Testing
Exploits implementation knowledge. Applied to:

- **Branch coverage** — Jest `--coverage` with thresholds (statements ≥80%, branches ≥75%, functions ≥80%, lines ≥80%) as CI gate.
- **Critical branches**:
  - `AuthService`: OTP-not-found, OTP-expired, reset-token-expired
  - `IngestionService`: adapter throws mid-batch, dedup=true, listing-not-found
  - `AlertProcessor`: cooldown absent vs. present, FCM failure
  - `BaseWorkerProcessor`: `stopStaleRuns` non-zero, `StopRequestedError` path
- **Path testing** — three distinct paths through `IngestionService.runIngestion` (write, skip, stage).
- **Mutation testing** (Phase 5) — Stryker on `alerts`, `auth`, `ingestion`. Target ≥70% killed.

### 4.3 Manual Testing
Covers areas where automation cost exceeds value:

1. **Live retailer scraping** — quarterly smoke test (anti-bot, DataDome for AEON)
2. **FCM push notification receipt** — physical device assertion
3. **MyKasih API integration** — verify `aid_supermarket_eligibility` against portal
4. **OpenDOSM human approval workflow** — visual inspection of fuzzy matches
5. **Admin dashboard usability** — queue stats panel, audit log filter, approval table
6. **Mobile geolocation** — store-locator on physical device
7. **Email delivery** — OTP, reset, approval emails to real mailbox on staging SMTP

### 4.4 Automated Testing

| Layer | Tool | Trigger |
|---|---|---|
| API unit | Jest 29 / ts-jest | Every PR, every push |
| API slice integration | Jest + Docker Compose test stack | Every PR |
| API E2E | Jest + supertest | Merge to staging/master |
| Python unit | pytest | Every PR |
| Python integration | pytest + real PostgreSQL | Every PR |
| Web component | Vitest + React Testing Library | Every PR |
| Web E2E | Playwright headless | Merge to staging/master |
| Mobile unit | Jest + @testing-library/react-native | Every PR |
| Performance | k6 | Nightly vs staging |
| Security SAST | Semgrep (`p/nodejs`, `p/owasp-top-ten`) | Every PR |
| Security DAST | OWASP ZAP active scan | Weekly vs staging |

---

## 5. Functional Testing — FR Coverage Map

| FR | Approach | Critical Tests |
|---|---|---|
| FR-01 Authentication | Unit + Integration (Redis) + E2E | OTP lifecycle, JWT refresh, RBAC 401/403 |
| FR-02 Product Catalog | Unit + E2E | CRUD with approval workflow, FK constraints |
| FR-03 Price Tracking | Unit + Integration (PG) | Dedup unique index across UTC day boundary |
| FR-04 Product Search | Unit + Integration (PG FTS) + k6 | Malay ranking, sort/filter, SQL injection |
| FR-05 Price Forecasting | Python Unit + Integration + benchmark | Tier boundaries, atomic writes, <2h SLA |
| FR-06 Price Alerts | Unit + Integration (Redis) + E2E | 24h cooldown TTL, FCM payload |
| FR-07 Shopping Cart | Unit + E2E | Cross-retailer comparison, geo recommendations |
| FR-08 Spending Analytics | Unit + Integration | Redis cache invalidation |
| FR-09 Government Aid/SARA | Unit + Integration + Manual | Basket filtering, MyKasih sync |
| FR-10 Web Scraping | Unit + Integration (fixture HTML) + Manual | Anti-bot, quarterly live smoke |
| FR-11 OpenDOSM Import | Unit + Integration (real parquet) | Streaming batches, fuzzy confidence |
| FR-12 Background Jobs | Unit + Integration (Redis+BullMQ) | Retry backoff, DLQ, stop signal |
| FR-13 System Admin | Unit + E2E | Health degradation, audit log completeness |

---

## 6. Quality Testing — QR Coverage Map

### QR-01 Performance (k6, nightly against staging)

| Endpoint | P95 | P99 | Users |
|---|---|---|---|
| `GET /products?limit=20` | <500ms | <750ms | 100 |
| `GET /search?q=beras` | <1s | <1.5s | 50 |
| `GET /carts/:id/compare` | <2s | <3s | 20 |
| `POST /alerts/rules` | <100ms | <150ms | 200 |
| `GET /health` | <50ms | <100ms | 500 |

Forecast <2h SLA: timed Python integration benchmark against 200-product seed.
DB plans: `EXPLAIN ANALYZE` on FTS and price-history queries after seeding 10k products — assert index scans.

### QR-02 Reliability
- **Retry backoff** — fail attempts 1+2, succeed on 3 → `job_runs` = `completed`
- **Idempotent ingestion** — replay scrape twice → one `current_prices`, one `price_histories` per day
- **Atomic forecast writes** — crash mid-write → no partial predictions (transaction rolled back)
- **Graceful shutdown** — SIGTERM during request → in-flight completes or 503; no `job_runs` left `running`
- **Chaos (manual/semi-auto)** — kill PostgreSQL mid-job; kill Redis; kill API mid-upload

### QR-03 Scalability
- **Dual-worker dedup** — two worker containers + same queue → 20 jobs processed exactly once each
- **Large product set** — 5,000 products + ingestion → measure Node.js RSS (no unbounded growth)
- **DB connection pool** — k6 at 200 users → no `too many connections`

### QR-04 Security
- **RBAC matrix** — programmatic test over all `@Roles()` routes
- **JWT attacks** — expired, tampered signature, `alg:none`, access-as-refresh, cross-user
- **Input validation** — `whitelist: true` strips extra fields; type coercion errors → 400
- **bcrypt rounds** — `bcrypt.getRounds(hash)` ≥ 12
- **SQL injection** — ZAP scanner + manual audit of `db.execute()` in `PostgresFtsEngine`
- **Rate limiting** — verify `@nestjs/throttler` on OTP send endpoint
- **SAST** — Semgrep on every PR
- **DAST** — OWASP ZAP authenticated scan weekly

### QR-05 Data Integrity
- Unique constraints — duplicate `(product_listing_id, DATE(observed_at))` gracefully handled
- FK constraints — delete supermarket with listings → blocked
- `NUMERIC(10,4)` precision — document rounding vs truncation
- Migration idempotency — run twice → no errors, no dup `drizzle_migrations`
- Fuzzy match confidence — threshold boundary tests

### QR-06 Maintainability
- **Module boundary fitness function** — `ts-morph` spec asserting no cross-module deep imports
- **DI completeness** — booting full app in E2E catches missing providers

### QR-07 Availability
- **Health degradation** — Redis down → `degraded`; DB down → `down`; never 500
- **Redis AOF recovery** (manual) — add key, restart container, key survives

### QR-08 Compliance
- **Audit log completeness matrix** — every `@Audited()` endpoint writes row with all required fields
- **Approval tracking** — `pending` → `approved` → `executed_at`/`executed_by` populated
- **Job lineage** — manual jobs have `userId`; scheduled have null

---

## 7. Test Environment Strategy

### 7.1 Environments

| Environment | Purpose | External services |
|---|---|---|
| Local ([docker-compose.yml](../../infrastructure/docker/docker-compose.yml)) | Developer unit + integration | Mocked |
| CI test (`docker-compose.test.yml` — new) | Gate 1 + Gate 2 | Firebase mocked, SMTP → MailHog, MyKasih → nock, retailers → fixture HTML |
| Staging | Gate 3, Playwright E2E, k6, ZAP | Firebase staging, staging SMTP, MyKasih staging, scrapers dry-run |
| Production | Post-deploy smoke only | Live |

### 7.2 `docker-compose.test.yml` Services
- `postgres-test` — PostgreSQL 17, port 5434, DB `valuetrack_test`
- `redis-test` — Redis 7.4, port 6380, no AOF persistence
- `mailhog` — SMTP capture on 1025, REST API on 8025

### 7.3 External Service Mocking

| Service | Integration | E2E |
|---|---|---|
| Firebase FCM | Jest mock | WireMock stub |
| SMTP | `nodemailer-mock` | MailHog (assert via REST API) |
| MyKasih | nock | WireMock + fixture JSON |
| Retailer sites | Existing `test/__mocks__/playwright.ts` | Static HTML fixture |
| OpenDOSM parquet | Real files from [apps/pricecatcher/](../../apps/pricecatcher/) | Same |

### 7.4 Database Isolation
- **Integration** — `db.transaction()` in `beforeEach`, rollback in `afterEach`
- **E2E** — dedicated `valuetrack_test` schema, migrations once, truncate + seed between runs

### 7.5 Required Seed Data
- 4 users (one per role: consumer, staff, manager, admin)
- 5 supermarkets (one per retailer)
- 10 product categories
- 50 products
- 90 days of price history for 20 products
- 5 active product listings
- 1 aid program (eBelia) with 5 eligible products

### 7.6 Test Data Factories
`apps/api/test/factories/` — `createMockUser(overrides?)`, `createMockProduct(overrides?)`, etc. Used in both unit mocks and seed scripts.

---

## 8. CI/CD Pipeline

### 8.1 Target Flow

```
PR / any branch push:
  → [GATE 1] unit + slice (parallel with lint, <5 min)

Merge to staging/master:
  → [GATE 1] unit + slice
  → [GATE 2] E2E + Playwright (needs lint + gate 1, <15 min)
  → build (needs lint + gate 1)
  → deploy
  → [GATE 3] smoke (4-point health check)

Nightly (new test-nightly.yml):
  → k6 performance
  → OWASP ZAP
  → Python forecast benchmark
```

### 8.2 Gate 1 — Unit + Slice
GitHub Actions job `test`. Services: `postgres-test`, `redis-test`. Steps: `pnpm install` → API unit + coverage → Python pytest → Vitest web → RNTL mobile → assert coverage thresholds. Blocks `build` via `needs: [lint, test]`.

### 8.3 Gate 2 — E2E
Job `e2e`. Services: `postgres-test`, `redis-test`, `mailhog`. Steps: `pnpm install` → Drizzle migrations → seed → API E2E (supertest) → Playwright web (headless). Triggers: merge to `staging` or `master`.

### 8.4 Gate 3 — Smoke
Extends existing post-deploy health check:
- `GET /health` → `status: ok`
- `GET /admin/queues` → 200 with admin JWT
- `POST /auth/send-verification-code` → 201
- `GET /products?limit=1` → 200 + non-empty array

---

## 9. Entry / Exit Criteria

### Entry Criteria
- Docker-compose test stack starts cleanly
- Drizzle migrations apply without error
- Seed script produces expected row counts
- Feature branch has no lint errors

### Exit Criteria (per release)
- Gate 1 passes (unit + slice, coverage thresholds met)
- Gate 2 passes (E2E, Playwright)
- Gate 3 passes (smoke)
- No P0 or P1 defects open
- Performance SLAs (QR-01) met in latest nightly run
- Security scans (Semgrep, ZAP) show no unacknowledged High/Critical findings

---

## 10. Defect Management
- **Tool**: GitHub Issues, labelled by severity (`P0-critical`, `P1-high`, `P2-medium`, `P3-low`) and area (`area:api`, `area:worker`, `area:forecast`, `area:web`, `area:mobile`)
- **P0**: production data loss, auth bypass, complete outage — blocks release
- **P1**: critical feature broken, major security finding — blocks release
- **P2**: feature degradation with workaround — fix next sprint
- **P3**: cosmetic / minor — backlog
- **Lifecycle**: `open → triaged → in-progress → resolved → verified → closed`

---

## 11. Roles
- **Dev**: writes unit + integration tests alongside code; fixes defects
- **QA lead (tech lead)**: reviews test coverage on PRs, owns E2E suite, writes test plan updates
- **Ops**: runs performance + chaos tests, maintains staging parity with prod
- **Product**: signs off on functional acceptance (manual UAT before release)

---

## 12. Implementation Phases

| Phase | Weeks | Focus |
|---|---|---|
| 1 | 1–2 | Unblock CI — wire existing 65 specs, coverage thresholds, missing specs, forecast Python tests, `docker-compose.test.yml` |
| 2 | 3–5 | Critical integration tests — dedup, cooldown, OTP, OpenDOSM, BullMQ lifecycle |
| 3 | 6–8 | API E2E — first 5 flows, Gate 2 wired, RBAC matrix |
| 4 | 9–12 | Web (Vitest), mobile (RNTL), k6 performance, Semgrep SAST |
| 5 | 13–16 | Playwright, Stryker mutation, ZAP weekly, chaos scenarios, forecast benchmark |

---

## 13. Risks & Mitigation

| Risk | Mitigation |
|---|---|
| Flaky E2E tests (async timing) | Explicit awaits on BullMQ job completion events, not fixed sleeps |
| Real-retailer scrape tests cannot run in CI | Manual quarterly smoke; fixture HTML for integration |
| Forecast benchmark flaky on slow CI runners | Run nightly on dedicated runner, not on every PR |
| Firebase sandbox quota during E2E | Mock in integration; stub in E2E; real only for manual |
| Redis cooldown assertions race | Use real TTLs in integration tests with generous windows (25h not 24h for timestamp drift) |

---

## 14. Deliverables
- [test-strategy.md](test-strategy.md) — this document
- [test-cases.md](test-cases.md) — comprehensive step-by-step test cases
- CI pipeline YAML updates in [.github/workflows/](../../.github/workflows/)
- New config files: `apps/api/jest.config.js` (coverage thresholds), `docker-compose.test.yml`, `apps/api/scripts/seed-test-db.ts`
- Nightly performance report (k6 output)
- Weekly security scan report (ZAP + Semgrep)

---

## 15. References
- [functional-requirements.md](functional-requirements.md) — 13 FR domains
- [quality-requirements.md](quality-requirements.md) — 8 QR attributes
- [use-case-descriptions.md](use-case-descriptions.md) — IEEE 829 format use cases
- [black-white-box-testing.md](black-white-box-testing.md) — approach context
- [manual-vs-automated-testing.md](manual-vs-automated-testing.md) — split rationale
- [test-plan.md](test-plan.md) — IEEE 829 template reference
