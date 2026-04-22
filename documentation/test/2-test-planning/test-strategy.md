# Test Strategy

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved

---

## Testing Levels

### Unit Testing — <15 min feedback

**Scope**: Services, guards, BullMQ processors, and utilities tested in complete isolation

**Tools**: Jest + ts-jest (NestJS / TypeScript), pytest (Python forecast service)

**Coverage target**: >80% line coverage on core services; 100% on auth guards and RBAC logic

**What is mocked**:
- PostgreSQL (repository layer — use Jest mocks or in-memory fakes)
- Redis / BullMQ (queue calls stubbed)
- All external HTTP clients (AEON Playwright, Jaya/Lotus/Mydin HTTP, Firebase FCM, MyKasih API)
- Google Gemini LLM (translation in import pipeline)

**Modules covered**:

| Module                   | Key Units Under Test                                                    |
|--------------------------|-------------------------------------------------------------------------|
| Auth                     | JWT generation/validation, bcrypt hashing, email verification code logic, password reset token |
| Products / Categories    | CRUD validation, barcode normalisation, soft-delete, search vector update |
| Pricing                  | Price deduplication logic, unit price normalisation, comparison sort     |
| Cart                     | Add/remove/update item, quantity validation, total calculation           |
| Spending Analytics       | Monthly aggregation, category breakdown, YoY/MoM trend calculation      |
| Alert Rules / Events     | Cooldown enforcement, condition evaluation (above/below threshold)       |
| Recommendations          | All 6 generator functions independently; ranking/weight logic           |
| Ingestion processors     | Barcode match logic, fuzzy score threshold (0.80), dedup, partial-success pattern |
| Alert processor          | FCM payload construction, cooldown gate, notification record creation    |
| Import processors        | Parquet parsing, source_batch_id dedup, confidence bucket routing        |
| Python forecast          | Data tier classification (Rich/Moderate/Sparse), Prophet config, pct_change calculation |
| Approvals                | Action routing, cannot-self-approve rule, state transitions             |
| Audit                    | Before/after JSONB capture, append-only enforcement                     |

**CI integration**: Run on every commit; build fails if coverage drops below 80% or any test fails

---

### Integration Testing — <20 min feedback

**Scope**: API endpoints + real PostgreSQL 17 + real Redis 7.4; BullMQ processors end-to-end with real queue

**Tools**: Jest + Supertest; real services via Docker Compose (no Testcontainers — services are pre-started in CI)

**Coverage target**: All critical API paths tested with real DB; key constraint and consistency scenarios

**What remains mocked**:
- Firebase FCM (`FirebaseService.sendToUsers` stubbed — verify payload not delivery)
- MyKasih API (mock HTTP server or Jest stub)
- AEON Playwright scraper (HTML fixture served via local mock HTTP server)
- Jaya / Lotus / Mydin scrapers (mock HTTP server returning fixture JSON)
- Google Gemini LLM (stub returning pre-translated strings)

**Key integration slices**:

| Slice                                      | What is verified                                        |
|--------------------------------------------|---------------------------------------------------------|
| Auth login → JWT → protected endpoint      | Token issued; guard accepts; 401/403 on bad tokens      |
| Email verification code (Redis TTL)        | Code stored hashed; correct code activates account; expired code rejected |
| Product CRUD + barcode uniqueness          | Unique constraint enforced at DB; audit_log written     |
| Product soft delete → approval → execute   | approval_request created; manager approves; isActive flips |
| Price ingestion → current_prices upsert → price_histories append | Dedup works; no duplicate rows |
| Alert rule create → price update → evaluation → cooldown | Alert suppressed within cooldown window |
| Recommendation cache: miss → generate → Redis hit | Second call returns cached result; invalidated on cart update |
| BullMQ ingestion job: enqueue → processor → fuzzy match → discovered | Low-score items land in discovered_products |
| Import job: parquet → source_batch_id dedup → price_histories | Re-import same file creates no duplicates |
| Approval workflow: submit → manager approves → auto-execute | Action fires after approval; audit_log entry written |
| Concurrent cart update (race condition)    | Final state is consistent; no data corruption           |
| Job stop via Redis key                     | Job exits cleanly between batches; job_runs updated     |

**CI integration**: Run on every PR; any failure blocks merge

---

### E2E Testing — <30 min feedback

**Scope**: Complete user journeys over HTTP against a running API with a real database and queue; no service mocking except Firebase FCM (captured) and external scrapers

**Tools**: Supertest for API; Playwright for any web admin UI if applicable

**Environment**: Staging (seeded DB, real Redis, real BullMQ, FCM in test mode)

**Critical workflows**:

| Workflow                                        | Modules exercised                               |
|-------------------------------------------------|-------------------------------------------------|
| Register → verify email → login → access token | Auth                                            |
| Search product → view prices → set alert → update price → FCM captured | Products, Pricing, Alerts, Notifications |
| Add items to cart → calculate store comparison  | Cart, Pricing                                   |
| Record spending → view monthly analytics        | Spending                                        |
| Get recommendations (all 6 types)               | Recommendations, Cart, Spending, Aid            |
| Staff creates product → manager approves → product live | Products, Approvals, Audit              |
| Trigger ingestion (manual) → job runs → prices updated → alert fires | Jobs, Ingestion, Alerts           |
| Staff reviews discovered products → links → price live | Ingestion, Discovered, Products         |
| Import OpenDOSM parquet → prices ingested → subsidy badge | Imports, Government, Aid              |
| View audit log → filter by entity/user          | Audit                                           |

**CI integration**: Run on staging deploy; failure blocks production deploy

---

### Performance Testing — ~90 min

**Scope**: Load, stress, and spike testing against staging environment

**Tool**: k6

**Scripts location**: `infrastructure/load-tests/`

**Scenarios**:

| Scenario    | Configuration                               | Pass Criteria                                  |
|-------------|---------------------------------------------|------------------------------------------------|
| Baseline    | 1,000 VUs; 10 min steady                    | p95 <200ms; error rate <0.1%                   |
| Load        | Ramp 0→10K VUs over 10 min; hold 10 min    | p95 <200ms CRUD; <500ms comparison/recs; <1% errors |
| Stress      | Hold 10K VUs for 30 min                     | No degradation >10% vs baseline                |
| Spike       | 100 → 5,000 VUs instantly; recover          | Recovery to baseline latency within 2 min      |
| Ingestion   | Simulate 1,000 price events/s for 5 min     | All processed; DLQ count <5%                   |

**Endpoints under load**:
- `GET /products?q=rice` (full-text search)
- `GET /current-prices?productId=X` (price comparison)
- `GET /recommendations` (from Redis cache)
- `POST /carts/items` (write with constraint check)
- `GET /price-histories?productListingId=X&from=...&to=...` (time-series)

**CI integration**: Run before major releases; failure blocks production deploy

---

### Security Testing — Continuous

**SAST** — every commit via CI:
- Tool: Semgrep
- Checks: SQL injection (parameterised queries via Drizzle), XSS, sensitive data in logs, hardcoded secrets
- Fail build on any critical finding

**Dependency scanning** — weekly:
- Tools: `npm audit`, `pip-audit`
- Critical CVEs: patch within 24h; high CVEs: within 7 days

**DAST** — weekly against staging:
- Tool: OWASP ZAP
- Checks: broken auth, IDOR, CSRF, sensitive data exposure
- Results reviewed by QA Lead; critical findings block next release

---

## CI/CD Pipeline Gates

```
Commit pushed
  ↓
[Gate 1: Lint + Unit Tests + SAST]
  ESLint + Prettier — 0 warnings
  Jest unit tests — all pass, ≥80% coverage
  Semgrep SAST — 0 critical findings
  Fail → block merge
  ↓ pass

PR opened
  ↓
[Gate 2: Integration Tests + Code Review]
  Supertest integration suite — all pass
  Code review — ≥1 approval
  Fail → block merge
  ↓ pass

Merge to main
  ↓
[Gate 3: E2E + Performance Smoke]
  E2E happy paths on staging — all pass
  Performance smoke (1K VUs, 2 min) — p95 <200ms
  Fail → block staging deploy
  ↓ pass

Deploy to staging
  ↓
[Gate 4: Smoke Tests]
  GET /health — 200
  Login → product search → cart add — all 200
  ↓ pass

Deploy to production
  ↓
[Gate 5: Post-deploy Smoke]
  Health check — 200
  Error rate monitoring — <0.1% for 15 min
```

---

## Coverage Goals by Module

| Module                  | Target | Critical Paths (must be 100%)                   |
|-------------------------|--------|-------------------------------------------------|
| AuthService             | 85%    | Login, JWT validation, email verification, token refresh |
| ProductService          | 80%    | CRUD, barcode uniqueness, soft-delete           |
| PricingService          | 90%    | Dedup, comparison, unit price normalisation     |
| CartService             | 80%    | Add/remove/update, total calculation, constraint |
| SpendingAnalyticsService| 75%    | Monthly aggregation, category breakdown         |
| AlertService + Processor| 85%    | Cooldown gate, FCM payload, condition evaluation |
| RecommendationsService  | 75%    | All 6 generator functions, cache invalidation   |
| IngestionService        | 75%    | Fuzzy match routing, dedup, Promise.allSettled  |
| ApprovalsService        | 80%    | State transitions, self-approve prevention      |
| AuditService            | 80%    | Before/after capture, append-only writes        |
| Python forecast (pytest)| 70%    | Data tier logic, Prophet config, pct_change     |

---

## Tools Reference

| Tool          | Version    | Purpose                                         |
|---------------|------------|-------------------------------------------------|
| Jest          | 29.x       | Unit + integration tests (NestJS)               |
| ts-jest       | 29.x       | TypeScript support for Jest                     |
| Supertest     | 7.x        | HTTP integration + E2E testing                  |
| pytest        | 8.x        | Python forecast service unit tests              |
| k6            | latest     | Load and performance testing                    |
| Semgrep       | latest     | SAST static analysis                            |
| OWASP ZAP     | latest     | DAST dynamic analysis                           |
| npm audit     | built-in   | Node.js dependency CVE scanning                 |
| pip-audit     | latest     | Python dependency CVE scanning                  |
| Drizzle ORM   | 0.30.x     | All PostgreSQL queries (parameterised; no raw SQL) |

---

## Test Naming Conventions

```typescript
// Services
describe('AlertService', () => {
  describe('evaluate()', () => {
    it('should suppress notification when cooldown window has not expired', () => {});
    it('should send FCM when price drops below threshold and cooldown is clear', () => {});
    it('should write alert_events record with status=suppressed when cooldown active', () => {});
  });
});

// Integration (API)
describe('POST /carts/items', () => {
  it('should return 201 and add item when product exists', () => {});
  it('should return 409 when item already in cart (duplicate product_id)', () => {});
  it('should return 403 when request has no JWT', () => {});
});
```

---

## Known Issues and Workarounds

| Issue                                         | Workaround                                          |
|-----------------------------------------------|-----------------------------------------------------|
| AEON Playwright scraper cannot run in CI      | Use HTML fixture snapshots served by mock HTTP server |
| Firebase FCM not testable end-to-end in CI    | Stub `FirebaseService`; verify payload construction |
| MyKasih API rate-limited to 1 req/500ms       | Mock in CI; real calls only in scheduled staging sync |
| OpenDOSM parquet files large (~100MB)         | Use trimmed fixture parquet files (10–50 rows) in tests |
| Prophet model training slow in unit tests     | Use pre-serialised model fixtures; test prediction logic separately |
