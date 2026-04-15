# ValueTrack Test Cases

> **Companion to** [test-strategy.md](test-strategy.md). This document contains detailed test cases covering functional requirements (FR-01 through FR-13), quality requirements (QR-01 through QR-08), and black-box/white-box/manual/automated dimensions.
>
> Each test case includes: ID, title, type, level, approach, preconditions, steps, expected result, and where to implement it.

---

## Table of Contents

- [Execution Guide](#execution-guide)
- [Test Case Format](#test-case-format)
- [Functional Test Cases](#functional-test-cases)
  - [FR-01 Authentication](#fr-01-authentication)
  - [FR-02 Product Catalog](#fr-02-product-catalog)
  - [FR-03 Price Tracking](#fr-03-price-tracking)
  - [FR-04 Product Search](#fr-04-product-search)
  - [FR-05 Price Forecasting](#fr-05-price-forecasting)
  - [FR-06 Price Alerts](#fr-06-price-alerts)
  - [FR-07 Shopping Cart](#fr-07-shopping-cart)
  - [FR-08 Spending Analytics](#fr-08-spending-analytics)
  - [FR-09 Government Aid (SARA)](#fr-09-government-aid-sara)
  - [FR-10 Web Scraping](#fr-10-web-scraping)
  - [FR-11 OpenDOSM Import](#fr-11-opendosm-import)
  - [FR-12 Background Jobs](#fr-12-background-jobs)
  - [FR-13 System Administration](#fr-13-system-administration)
- [Quality Test Cases](#quality-test-cases)
  - [QR-01 Performance](#qr-01-performance)
  - [QR-02 Reliability](#qr-02-reliability)
  - [QR-03 Scalability](#qr-03-scalability)
  - [QR-04 Security](#qr-04-security)
  - [QR-05 Data Integrity](#qr-05-data-integrity)
  - [QR-06 Maintainability](#qr-06-maintainability)
  - [QR-07 Availability](#qr-07-availability)
  - [QR-08 Compliance](#qr-08-compliance)
- [Manual Test Cases](#manual-test-cases)
- [Cross-Cutting Test Cases](#cross-cutting-test-cases)

---

## Execution Guide

### One-Time Setup

```bash
# From repo root
pnpm install
cp .env.example .env

# Start local Docker stack (PostgreSQL + Redis)
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis

# Apply Drizzle migrations
cd apps/api && pnpm drizzle:migrate

# Start CI test stack (after Phase 1 creates the file)
docker compose -f infrastructure/docker/docker-compose.test.yml up -d

# Seed test data (after Phase 1 creates the script)
cd apps/api && pnpm ts-node scripts/seed-test-db.ts
```

### Running Tests

| Test Layer | Command | Working Directory |
|---|---|---|
| API unit | `pnpm test` | [apps/api/](../../apps/api/) |
| API unit + coverage | `pnpm test -- --coverage` | [apps/api/](../../apps/api/) |
| API slice integration | `pnpm test:integration` (new script) | [apps/api/](../../apps/api/) |
| API E2E (supertest) | `pnpm test:e2e` | [apps/api/](../../apps/api/) |
| Single spec file | `pnpm test -- alert-rules.service.spec.ts` | [apps/api/](../../apps/api/) |
| Python unit | `pytest tests/` | [apps/forecast/](../../apps/forecast/) |
| Python integration | `pytest tests/integration/` | [apps/forecast/](../../apps/forecast/) |
| Web component | `pnpm test` (Vitest, after Phase 4) | [apps/web/](../../apps/web/) |
| Web E2E | `pnpm test:e2e` (Playwright, after Phase 5) | [apps/web/](../../apps/web/) |
| Mobile unit | `pnpm test` (after Phase 4) | [apps/mobile/](../../apps/mobile/) |
| k6 performance | `k6 run scripts/products-list.js` | [tests/performance/](../../tests/performance/) (new) |
| Semgrep SAST | `semgrep --config=p/nodejs --config=p/owasp-top-ten` | repo root |
| ZAP DAST | `docker run -t owasp/zap2docker-stable zap-full-scan.py -t <staging-url>` | manual |

### Execution Flow for a Full Release Validation

1. Run Gate 1 locally: `pnpm turbo test lint` from repo root
2. Wait for GitHub Actions Gate 1 to pass on PR
3. Merge to `staging` — Gate 2 runs automatically
4. Deploy to staging — Gate 3 smoke runs automatically
5. Inspect nightly performance report
6. Execute manual test checklist ([Manual Test Cases](#manual-test-cases))
7. Product sign-off
8. Merge `staging` → `master`

### Interpreting Failures

- **Unit test fails** — bug in logic or outdated mock. Fix code or update spec.
- **Integration test fails** — real DB/Redis behavior diverges from mock assumption. Usually a real bug surfaced.
- **E2E test fails** — wiring issue (DI, guards, interceptors, DTO validation). Check full stack.
- **Coverage threshold fails** — new uncovered branch. Add a test, don't lower the threshold.
- **Flaky test** — mark with `test.skip` + GitHub issue; fix within one sprint.

---

## Test Case Format

Every test case uses this structure:

```
### TC-<FR|QR|M>-<NN> — Title
- Type: [Positive | Negative | Boundary | Security | Performance]
- Level: [Unit | Integration | E2E | Manual]
- Approach: [Black-box | White-box | Both]
- Priority: [P0 | P1 | P2 | P3]
- Automated: [Yes | No | Planned-Phase-N]
- File: <path where test is or will be implemented>

Preconditions:
- <state required before test>

Steps:
1. <action>
2. <action>

Expected Result:
- <observable outcome>
```

---

# Functional Test Cases

## FR-01 Authentication

### TC-FR01-01 — Send OTP to valid email
- Type: Positive · Level: E2E · Approach: Black-box · Priority: P0 · Automated: Planned-Phase-3
- File: `apps/api/test/auth.e2e-spec.ts` (new)

Preconditions: API running, `postgres-test` + `redis-test` up, MailHog running

Steps:
1. `POST /api/v1/auth/send-verification-code` with body `{ "email": "test@valuetrack.my" }`
2. Query MailHog REST API `GET http://localhost:8025/api/v2/messages`
3. Query Redis for key `otp:test@valuetrack.my`

Expected:
- HTTP 201
- MailHog receives 1 message with 6-digit numeric code
- Redis key exists with TTL between 590 and 600 seconds
- OTP is stored hashed (not plaintext)

### TC-FR01-02 — Send OTP to invalid email format
- Type: Negative · Level: E2E · Approach: Black-box · Priority: P1 · Automated: Planned-Phase-3

Steps:
1. `POST /api/v1/auth/send-verification-code` with body `{ "email": "not-an-email" }`

Expected:
- HTTP 400
- Response body contains `email must be an email`
- No Redis key created
- No email sent

### TC-FR01-03 — Register with correct OTP
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Preconditions: TC-FR01-01 completed; retrieved OTP from MailHog

Steps:
1. `POST /api/v1/auth/register` with `{ email, password: "Passw0rd!2345", otp: <from MailHog>, fullName: "Test User" }`
2. Query `users` table for `email = 'test@valuetrack.my'`

Expected:
- HTTP 201 with `{ accessToken, refreshToken, user: { id, email, role: "CONSUMER" } }`
- User row exists with `role = 'CONSUMER'`, `status = 'ACTIVE'`
- `password_hash` starts with `$2b$12$` (bcrypt, 12 rounds)
- Redis OTP key is deleted after successful registration

### TC-FR01-04 — Register with expired OTP
- Type: Negative · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/auth-otp.integration.spec.ts` (new)

Steps:
1. `POST /auth/send-verification-code`
2. Manually `DEL` Redis key `otp:<email>` via `redis-cli`
3. `POST /auth/register` with the OTP from MailHog

Expected: HTTP 401 with message `OTP expired or invalid`; no user created.

### TC-FR01-05 — Register with wrong OTP
- Type: Negative · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Send OTP, attempt register with `otp: "000000"`

Expected: HTTP 401; no user created; OTP Redis key still exists (not consumed).

### TC-FR01-06 — Login with correct credentials
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Preconditions: User seeded via `seed-test-db.ts`

Steps: `POST /api/v1/auth/login` with `{ email, password }`

Expected:
- HTTP 200 with `{ accessToken (JWT 15min expiry), refreshToken (7 day expiry), user }`
- Access token `exp - iat` ≈ 900 seconds
- Refresh token `exp - iat` ≈ 604800 seconds

### TC-FR01-07 — Login with wrong password
- Type: Negative · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Expected: HTTP 401; generic message (no user enumeration — same response whether user exists or not).

### TC-FR01-08 — Refresh access token
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: `POST /api/v1/auth/refresh` with `Authorization: Bearer <refreshToken>`

Expected: HTTP 200 with new access token; new token has `jti` different from old.

### TC-FR01-09 — Use access token as refresh token (type confusion)
- Type: Security · Level: Unit + E2E · Priority: P0 · Automated: Yes (unit covered)
- File: [apps/api/src/modules/users/services/auth.service.spec.ts](../../apps/api/src/modules/users/services/auth.service.spec.ts)

Expected: HTTP 401 `invalid token type` — access token has `type: 'access'` claim, refresh endpoint requires `type: 'refresh'`.

### TC-FR01-10 — JWT with tampered signature
- Type: Security · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Take valid access token, modify last character of signature, call `GET /api/v1/users/me` with modified token

Expected: HTTP 401; no stack trace leaked.

### TC-FR01-11 — JWT with `alg: none`
- Type: Security · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Craft JWT with header `{ "alg": "none" }` and valid payload claims. Call protected endpoint.

Expected: HTTP 401.

### TC-FR01-12 — Password reset token lifecycle
- Type: Positive · Level: E2E · Priority: P1 · Automated: Planned-Phase-3

Steps:
1. `POST /auth/forgot-password` with email
2. Retrieve reset token from MailHog
3. `POST /auth/reset-password` with `{ token, newPassword }`
4. Attempt to reuse the same token

Expected: Reset succeeds on first use; second use returns HTTP 401 (token single-use); old password no longer works for login.

### TC-FR01-13 — Reset token expired after 1 hour
- Type: Negative · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Generate reset token, advance Redis TTL expiry (`EXPIRE <key> 0`), attempt reset.

Expected: HTTP 401 `reset token expired or invalid`.

### TC-FR01-14 — Register FCM device token
- Type: Positive · Level: E2E · Priority: P1 · Automated: Planned-Phase-3

Steps: Authenticated `POST /api/v1/users/me/device-tokens` with `{ token: "<fcm-token>", platform: "ios" }`

Expected: HTTP 201; row in `user_device_tokens` linked to user.

### TC-FR01-15 — Duplicate FCM device token replaces user association
- Type: Positive · Level: Integration · Priority: P2 · Automated: Planned-Phase-2

Steps: User A registers token `X` → User B registers same token `X` → Query DB.

Expected: Token `X` is associated with User B only (upsert on token, not composite key).

### TC-FR01-16 — RBAC: Consumer cannot create product
- Type: Security (Black-box boundary) · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Login as consumer → `POST /api/v1/products` with valid body.

Expected: HTTP 403.

### TC-FR01-17 — RBAC: Staff can create product
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Expected: HTTP 201.

### TC-FR01-18 — RBAC matrix (all roles × all protected endpoints)
- Type: Security · Level: E2E · Priority: P0 · Automated: Planned-Phase-3
- File: `apps/api/test/rbac-matrix.e2e-spec.ts` (new)

Approach: programmatically reflect on every controller method decorated with `@Roles()`. For each (role, endpoint) combination, issue a request with a JWT for that role; assert 200/201 for allowed, 403 for denied.

---

## FR-02 Product Catalog

### TC-FR02-01 — Staff creates product
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Login as staff → `POST /api/v1/products` with `{ name, brand, unit, categoryId, barcode }`

Expected: HTTP 201; product row in DB; audit log entry created.

### TC-FR02-02 — Create product with duplicate barcode
- Type: Negative · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Expected: HTTP 409 conflict; PostgreSQL unique constraint on `barcode WHERE barcode IS NOT NULL` enforces it.

### TC-FR02-03 — Create product without barcode (allowed)
- Type: Positive · Level: Integration · Priority: P2 · Automated: Planned-Phase-2

Expected: HTTP 201; multiple products with NULL barcode coexist (partial index `WHERE NOT NULL`).

### TC-FR02-04 — Get product by ID
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes
- File: [apps/api/src/modules/products/services/products.service.spec.ts](../../apps/api/src/modules/products/services/products.service.spec.ts)

### TC-FR02-05 — Get non-existent product
- Type: Negative · Level: E2E · Priority: P1

Steps: `GET /api/v1/products/00000000-0000-0000-0000-000000000000`

Expected: HTTP 404.

### TC-FR02-06 — Get product with malformed UUID
- Type: Negative (Boundary) · Level: E2E · Priority: P2

Steps: `GET /api/v1/products/not-a-uuid`

Expected: HTTP 400 `id must be a UUID`.

### TC-FR02-07 — List products with pagination
- Type: Positive · Level: E2E · Priority: P1

Steps: `GET /api/v1/products?page=1&limit=20`

Expected: HTTP 200; max 20 items; `total` and `page` in response.

### TC-FR02-08 — Pagination limit=0
- Type: Boundary · Level: E2E · Priority: P2

Expected: HTTP 400 `limit must be a positive integer ≥ 1`.

### TC-FR02-09 — Pagination limit=1001
- Type: Boundary · Level: E2E · Priority: P2

Expected: HTTP 400 `limit must be ≤ 1000`.

### TC-FR02-10 — Staff delete triggers approval workflow
- Type: Positive · Level: E2E · Priority: P0

Steps: Login as staff → `DELETE /api/v1/products/:id`

Expected: HTTP 202; `approval_requests` row created with `status=pending`, `action=DELETE_PRODUCT`; email sent to managers.

### TC-FR02-11 — Manager approves deletion
- Type: Positive · Level: E2E · Priority: P0

Steps: Login as manager → `POST /api/v1/approvals/:id/approve`

Expected: HTTP 200; product deleted; approval row `status=executed`, `executed_by=<manager.id>`, `executed_at` set.

### TC-FR02-12 — Manager directly deletes product (bypass approval)
- Type: Positive · Level: E2E · Priority: P1

Steps: Login as manager → `DELETE /api/v1/products/:id`

Expected: HTTP 200; product deleted immediately; no approval row created; audit log entry exists.

### TC-FR02-13 — FK constraint on category deletion
- Type: Data integrity · Level: Integration · Priority: P1

Steps: Create category → create product under it → attempt `DELETE category`

Expected: Either blocked with 409, or products cascaded to NULL category — behavior must match schema intent (document and enforce).

### TC-FR02-14 — Popular products endpoint
- Type: Positive · Level: Unit + E2E · Priority: P2

Steps: `GET /api/v1/products/popular?limit=6`

Expected: 6 products sorted by a popularity metric (views, cart adds, alerts).

### TC-FR02-15 — Product listing creation (product → supermarket link)
- Type: Positive · Level: Integration · Priority: P1

Steps: Authenticated as staff → `POST /api/v1/listings` with `{ productId, supermarketId, retailerSku }`

Expected: HTTP 201; duplicate `(productId, supermarketId)` returns 409.

---

## FR-03 Price Tracking

### TC-FR03-01 — Create current price
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: [apps/api/src/modules/pricing/services/current-prices.service.spec.ts](../../apps/api/src/modules/pricing/services/current-prices.service.spec.ts)

### TC-FR03-02 — Upsert current price (same listing)
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/current-prices.integration.spec.ts` (new)

Steps: Upsert price 5.99 for listing X → upsert 6.49 for listing X → query `current_prices`

Expected: One row with `price = 6.49`; `updated_at` newer than `created_at`.

### TC-FR03-03 — Price history dedup — same UTC day
- Type: Boundary · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/price-dedup.integration.spec.ts` (new)

Steps:
1. Insert price history: listing X, observed_at = `2026-04-15 09:00:00 UTC`, price 5.99
2. Insert again: listing X, observed_at = `2026-04-15 18:00:00 UTC`, price 6.49
3. Query `SELECT COUNT(*) FROM price_histories WHERE product_listing_id = X AND DATE(observed_at) = '2026-04-15'`

Expected: Count = 1 (unique index `(product_listing_id, DATE(observed_at))` rejects second insert or upserts).

### TC-FR03-04 — Price history across UTC midnight
- Type: Boundary · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps:
1. Insert: listing X, `2026-04-15 23:59:00 UTC`, price 5.99
2. Insert: listing X, `2026-04-16 00:01:00 UTC`, price 6.49
3. Query

Expected: Two rows exist (different calendar days).

### TC-FR03-05 — Zero price insert
- Type: Boundary · Level: Integration · Priority: P2

Steps: Insert `price = 0.00`

Expected: Rejected with CHECK constraint or documented as allowed (document the decision).

### TC-FR03-06 — Negative price insert
- Type: Negative · Level: Integration · Priority: P1

Steps: Insert `price = -1.00`

Expected: Rejected by DB CHECK or DTO validation.

### TC-FR03-07 — Price precision (6 decimal input)
- Type: Boundary · Level: Integration · Priority: P2

Steps: Insert `price = 3.141592`

Expected: Stored as `3.1416` (NUMERIC(10,4) rounds half-even) OR truncated to `3.1415` — document the actual behavior.

### TC-FR03-08 — Non-MYR currency
- Type: Negative · Level: Integration · Priority: P2

Steps: Insert `currency = 'USD'`

Expected: Rejected by enum constraint.

### TC-FR03-09 — Price history query by date range
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes
- File: [apps/api/src/modules/pricing/services/price-histories.service.spec.ts](../../apps/api/src/modules/pricing/services/price-histories.service.spec.ts)

### TC-FR03-10 — Price history swapped start/end dates
- Type: Boundary · Level: E2E · Priority: P2

Steps: `GET /api/v1/prices/history?start=2026-04-15&end=2026-04-01`

Expected: HTTP 400 `end must be after start`.

### TC-FR03-11 — Source labeling on price history
- Type: Data integrity · Level: Unit · Priority: P1 · Automated: Yes

Expected: Every price history row has `source` ∈ {`scraper`, `opendosm`} and non-null `source_batch_id`.

---

## FR-04 Product Search

### TC-FR04-01 — Search by English name
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes
- File: [apps/api/src/modules/search/services/postgres-fts.engine.spec.ts](../../apps/api/src/modules/search/services/postgres-fts.engine.spec.ts)

### TC-FR04-02 — Search by Malay name
- Type: Positive · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Seed products `["Beras Jati 5kg", "Mee Goreng Maggi", "Roti Gardenia"]` → search `"beras"`

Expected: "Beras Jati 5kg" ranks first; HTTP 200.

### TC-FR04-03 — Search empty query
- Type: Boundary · Level: E2E · Priority: P2

Steps: `GET /api/v1/search?q=`

Expected: HTTP 400 or returns full paginated list (document the decision).

### TC-FR04-04 — Search with category filter
- Type: Positive · Level: Integration · Priority: P1

Steps: `GET /api/v1/search?q=beras&categoryId=<uuid>`

Expected: Only products in that category returned.

### TC-FR04-05 — Search with supermarket filter
- Type: Positive · Level: Integration · Priority: P1

Expected: Only products with active listings at that supermarket.

### TC-FR04-06 — Search with min/max price filter
- Type: Boundary · Level: Integration · Priority: P2

Steps: `?minPrice=5&maxPrice=15` → verify all results fall within range.

### TC-FR04-07 — Sort by price ascending
- Type: Positive · Level: Integration · Priority: P2

Steps: `?sortBy=price_asc` → verify monotonic ordering.

### TC-FR04-08 — Sort by relevance (default)
- Type: Positive · Level: Integration · Priority: P2

### TC-FR04-09 — SQL injection in query param
- Type: Security · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps: `GET /api/v1/search?q='; DROP TABLE users; --`

Expected: HTTP 200 with empty/normal results; `users` table intact; PostgreSQL log shows parameterized query, not interpolated SQL.

### TC-FR04-10 — Search performance at scale
- Type: Performance · Level: k6 · Priority: P1 · Automated: Planned-Phase-4
- File: `tests/performance/search.js` (new)

Preconditions: 10,000 seeded products

Expected: P95 < 1s at 50 concurrent VUs sustained for 5 minutes.

---

## FR-05 Price Forecasting

### TC-FR05-01 — Classify tier: 4 points → insufficient
- Type: Boundary · Level: Unit · Priority: P0 · Automated: Yes
- File: [apps/forecast/tests/test_data.py](../../apps/forecast/tests/test_data.py)

### TC-FR05-02 — Classify tier: 5 points → sparse
- Type: Boundary · Level: Unit · Priority: P0 · Automated: Yes

### TC-FR05-03 — Classify tier: 20 points → moderate
- Type: Boundary · Level: Unit · Priority: P0 · Automated: Yes

### TC-FR05-04 — Classify tier: 90 points → rich
- Type: Boundary · Level: Unit · Priority: P0 · Automated: Yes

### TC-FR05-05 — Prophet training produces 3 horizons
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: [apps/forecast/tests/test_models.py](../../apps/forecast/tests/test_models.py)

Expected: Rows for `horizon_days ∈ {7, 14, 30}` with `yhat`, `yhat_lower`, `yhat_upper` non-null.

### TC-FR05-06 — Full forecast pipeline integration
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/forecast/tests/integration/test_full_pipeline.py` (new)

Steps:
1. Seed 90 days of price history for a product
2. Run `python worker.py --once`
3. Query `SELECT * FROM price_predictions WHERE product_id = <id>`

Expected: 3 rows (one per horizon), non-null yhat, prediction_date matches run date.

### TC-FR05-07 — Atomic forecast write — mid-write crash
- Type: Reliability · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps:
1. Seed data
2. Monkey-patch `writer.write_predictions` to raise after 1 of 3 horizons inserted
3. Run worker
4. Query `price_predictions`

Expected: Zero rows for that product (transaction rolled back); error logged.

### TC-FR05-08 — Forecast skips insufficient data
- Type: Positive · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Seed 4 days of prices → run worker

Expected: No `price_predictions` rows written; log entry `skipped: insufficient data`.

### TC-FR05-09 — Malaysian holiday seasonality
- Type: Positive · Level: Unit · Priority: P2 · Automated: Yes

Expected: Prophet model receives Malaysian public holidays DataFrame; verify via mock assertion.

### TC-FR05-10 — Reproducibility — same data produces same prediction
- Type: Positive · Level: Integration · Priority: P2 · Automated: Planned-Phase-2

Steps: Run forecast twice on same data (seed Prophet with fixed random state).

Expected: `yhat` identical to 4 decimal places.

### TC-FR05-11 — Forecast job <2h SLA benchmark
- Type: Performance · Level: Integration · Priority: P1 · Automated: Planned-Phase-5

Preconditions: 200 seeded products with 90+ days each

Steps: Run full forecast job, time end-to-end.

Expected: Completes in <7200 seconds.

### TC-FR05-12 — Stop signal mid-forecast
- Type: Reliability · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Start forecast, set Redis key `job:stop:<jobRunId>` mid-run.

Expected: Job exits gracefully at next checkpoint; `job_runs.status = 'stopped'`; no partial `price_predictions` writes for in-flight products (atomic per product).

---

## FR-06 Price Alerts

### TC-FR06-01 — Create alert rule (below threshold)
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: [apps/api/src/modules/alerts/services/alert-rules.service.spec.ts](../../apps/api/src/modules/alerts/services/alert-rules.service.spec.ts)

### TC-FR06-02 — Alert rule limit per user
- Type: Boundary · Level: Unit · Priority: P1 · Automated: Yes

Expected: User can create up to N rules; N+1 returns HTTP 400.

### TC-FR06-03 — Consumer sees only own rules
- Type: Security · Level: Unit · Priority: P0 · Automated: Yes

### TC-FR06-04 — Admin sees any rule
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR06-05 — Alert cooldown prevents duplicate fire
- Type: Reliability · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/alert-cooldown.integration.spec.ts` (new)

Steps:
1. Create rule: product X below 5.00
2. Price update to 4.99 → assert Redis key `alerts:cooldown:<ruleId>` exists with TTL ≈ 86400s
3. Immediately trigger again → assert no new `alert_events` row, no FCM call
4. Delete Redis key
5. Trigger third time → assert new `alert_events` row and FCM call

### TC-FR06-06 — Cooldown survives worker restart
- Type: Reliability · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Set cooldown → restart worker container → trigger alert within window

Expected: Still suppressed (Redis persists via AOF).

### TC-FR06-07 — FCM failure logs event
- Type: Negative · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Mock Firebase to throw; trigger alert.

Expected: `alert_events` row with `status = 'failed'`, error message stored.

### TC-FR06-08 — Inactive rule not evaluated
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR06-09 — Rule deactivation (soft delete)
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR06-10 — Alert event history query
- Type: Positive · Level: Unit · Priority: P2 · Automated: Yes

### TC-FR06-11 — Price rise alert (direction = above)
- Type: Positive · Level: Integration · Priority: P1

### TC-FR06-12 — Consumer cannot read another user's rules
- Type: Security · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: Login as User A, `GET /api/v1/alerts/rules/<ruleOfUserB>` → HTTP 403 or 404.

---

## FR-07 Shopping Cart

### TC-FR07-01 — Create named cart
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes
- File: [apps/api/src/modules/cart/services/carts.service.spec.ts](../../apps/api/src/modules/cart/services/carts.service.spec.ts)

### TC-FR07-02 — Add product to cart
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR07-03 — Add with quantity 0
- Type: Boundary · Level: E2E · Priority: P2

Expected: HTTP 400 or 422.

### TC-FR07-04 — Add same product twice
- Type: Boundary · Level: Integration · Priority: P2

Expected: Quantity aggregated OR second line added (document and enforce).

### TC-FR07-05 — Cross-retailer cart comparison
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps: Add 3 products; each has listings at 2 retailers with different prices; call compare endpoint.

Expected: Response includes per-retailer total cost + cheapest retailer recommendation.

### TC-FR07-06 — Cart compare with unavailable product at one retailer
- Type: Boundary · Level: Integration · Priority: P1

Expected: That retailer's total reflects partial cart; response flags missing items.

### TC-FR07-07 — Geo-radius store recommendation
- Type: Positive · Level: Integration · Priority: P1

Preconditions: User has `preferred_location` (lat, lng) set.

Expected: Stores within 10km returned, sorted by distance.

### TC-FR07-08 — Access another user's cart
- Type: Security · Level: Unit · Priority: P0 · Automated: Yes (via `validateOwnership`)

Expected: `ForbiddenException`.

### TC-FR07-09 — Staff accesses any cart
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR07-10 — Delete cart
- Type: Positive · Level: E2E · Priority: P2

---

## FR-08 Spending Analytics

### TC-FR08-01 — Log spending transaction
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR08-02 — Monthly total calculation
- Type: Positive · Level: Integration · Priority: P1 · Automated: Planned-Phase-2
- File: [apps/api/src/modules/spending/services/spending-analytics.service.spec.ts](../../apps/api/src/modules/spending/services/spending-analytics.service.spec.ts)

Steps: Seed 3 months of transactions; call `GET /api/v1/spending/summary?month=2026-04`

Expected: Sum matches `SELECT SUM(amount) FROM transactions WHERE ...` result.

### TC-FR08-03 — Redis cache hit on second call
- Type: Performance · Level: Integration · Priority: P2 · Automated: Planned-Phase-2

Steps: First call (cache miss) → measure DB query count via spy. Second call (cache hit) → spy shows 0 DB queries.

### TC-FR08-04 — Cache invalidation on new transaction
- Type: Positive · Level: Integration · Priority: P2

Steps: Get summary (cached) → log new transaction → get summary again.

Expected: Updated total; Redis key was deleted or replaced.

### TC-FR08-05 — Category breakdown
- Type: Positive · Level: Integration · Priority: P2

Expected: Per-category totals sum to monthly total.

### TC-FR08-06 — Privacy — consumer sees only own spending
- Type: Security · Level: E2E · Priority: P0

---

## FR-09 Government Aid (SARA)

### TC-FR09-01 — Sync MyKasih eligibility
- Type: Positive · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

Steps: Stub MyKasih with nock returning `{ barcode: "X", eligible: true }`. Trigger sync. Query `aid_supermarket_eligibility`.

Expected: Row created with `eligible = true`.

### TC-FR09-02 — MyKasih rate limit (500ms between calls)
- Type: Reliability · Level: Integration · Priority: P2

Expected: Sync for 10 products takes ≥4500ms (9 gaps × 500ms).

### TC-FR09-03 — Basket recommendation under budget
- Type: Positive · Level: Integration · Priority: P1

Preconditions: 20 eligible products seeded with known prices

Steps: `POST /api/v1/aid/basket-recommendation` with `{ budget: 50, cookingStyle: "quick" }`

Expected: Total cost ≤ 50; only `quick` cooking-style products; HTTP 200.

### TC-FR09-04 — Scoring: cheapest priority
- Type: Positive · Level: Unit · Priority: P1

Expected: Recommendations ordered by ascending price.

### TC-FR09-05 — Scoring: best value priority (price-trend weighted)
- Type: Positive · Level: Unit · Priority: P2

### TC-FR09-06 — Scoring: my habits (affinity weighted)
- Type: Positive · Level: Integration · Priority: P2

Preconditions: User has past transactions with certain products.

Expected: Higher-affinity products rank first.

### TC-FR09-07 — Dietary preference filter
- Type: Positive · Level: Integration · Priority: P2

Steps: `?dietary=halal,no-pork`

### TC-FR09-08 — Program outside effective date range
- Type: Boundary · Level: Integration · Priority: P1

Preconditions: Program has `start_date=2025-01-01, end_date=2025-12-31`; current date 2026-04-15.

Expected: Program excluded from active programs list.

---

## FR-10 Web Scraping

### TC-FR10-01 — Jaya Grocer adapter parses products
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: `apps/api/src/modules/ingestion/adapters/*.spec.ts`

### TC-FR10-02 — Lotus adapter filters zero prices
- Type: Boundary · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR10-03 — AEON adapter uses Playwright
- Type: Positive · Level: Unit · Priority: P1 · Automated: Yes (mocked playwright)

### TC-FR10-04 — Adapter fallback SKU when missing
- Type: Boundary · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR10-05 — Adapter error containment
- Type: Negative · Level: Unit · Priority: P1 · Automated: Yes

Expected: Adapter throwing does not fail other adapters in the batch.

### TC-FR10-06 — `maxPages` limit enforced
- Type: Boundary · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR10-07 — Dedup skips same-day price
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: [apps/api/src/modules/ingestion/services/ingestion.service.spec.ts](../../apps/api/src/modules/ingestion/services/ingestion.service.spec.ts)

### TC-FR10-08 — Unmatched product stages to discovered_products
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps: Scrape mock returns product with unknown SKU → run ingestion → query `discovered_products`.

Expected: Row exists with `supermarket_id`, `retailer_sku`, raw data.

### TC-FR10-09 — Scraper response caching
- Type: Performance · Level: Unit · Priority: P2 · Automated: Yes

Expected: Second call within 1h TTL uses cache (no HTTP fetch).

### TC-FR10-10 — Rate limiting between requests
- Type: Reliability · Level: Unit · Priority: P2 · Automated: Yes

Expected: p-queue enforces concurrency=1 and delay between requests.

### TC-FR10-11 — Live retailer smoke (manual, quarterly)
- Type: Positive · Level: Manual · Priority: P1 · Automated: No
- See [Manual Test Cases](#manual-test-cases).

---

## FR-11 OpenDOSM Import

### TC-FR11-01 — Parse parquet file
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: `apps/api/src/modules/imports/services/parquet-parser.service.spec.ts`

### TC-FR11-02 — Full import pipeline with real fixture
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/opendosm-import.integration.spec.ts` (new)

Preconditions: `pricecatcher_2022-01.parquet` in [apps/pricecatcher/](../../apps/pricecatcher/)

Steps: `POST /api/v1/imports/opendosm` with multipart file → wait for job completion → query `opendosm_items`, `opendosm_prices`.

Expected: Rows created; `imports` table shows `status=completed`, `rows_read > 0`, `rows_loaded > 0`.

### TC-FR11-03 — Fuzzy matching (Malay → English)
- Type: Positive · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Preconditions: Product "Rice 5kg" in catalog; OpenDOSM item "Beras 5kg"

Expected: Fuzzy match creates `pending_review` mapping with confidence ≥ 0.7.

### TC-FR11-04 — Approved mapping creates price history
- Type: Positive · Level: Integration · Priority: P0

Steps: After TC-FR11-03, manager approves mapping → query `price_histories`.

Expected: Price history rows written referencing the approved mapping.

### TC-FR11-05 — Malformed parquet
- Type: Negative · Level: Integration · Priority: P1

Steps: Upload a `.txt` renamed to `.parquet`.

Expected: Import status = `failed`; `error_summary` populated; no rows loaded.

### TC-FR11-06 — Empty parquet
- Type: Boundary · Level: Integration · Priority: P2

Expected: Status = `completed`, `rows_loaded = 0`, no error.

### TC-FR11-07 — Streaming batches (memory bound)
- Type: Performance · Level: Integration · Priority: P1

Steps: Import 100k-row parquet; measure Node RSS before and during.

Expected: Memory growth < 200 MB (streaming 1k-row batches, not buffering full file).

### TC-FR11-08 — Idempotent import (same source_batch_id)
- Type: Reliability · Level: Integration · Priority: P0

Steps: Import file X twice.

Expected: Second run is a no-op (detected via `source_batch_id` dedup); no duplicate price history rows.

### TC-FR11-09 — Resume import on failure
- Type: Reliability · Level: Integration · Priority: P1

Steps: Start import → kill worker mid-run → restart worker.

Expected: Import resumes from last committed batch (checkpointed offset).

### TC-FR11-10 — Confidence threshold at boundary
- Type: Boundary · Level: Unit · Priority: P1

Steps: Fuzzy-match score 0.69 vs 0.70 vs 0.71

Expected: Below threshold → manual review; at/above → auto-mapped to `pending_review` or `auto_approved` per config.

---

## FR-12 Background Jobs

### TC-FR12-01 — Job lifecycle: active → completed
- Type: Positive · Level: Unit · Priority: P0 · Automated: Yes
- File: `apps/api/src/workers/base-worker.processor.spec.ts`

### TC-FR12-02 — Job lifecycle: active → failed
- Type: Negative · Level: Unit · Priority: P0 · Automated: Yes

### TC-FR12-03 — Retry with exponential backoff
- Type: Reliability · Level: Integration · Priority: P0 · Automated: Planned-Phase-2
- File: `apps/api/test/integration/bullmq-retry.integration.spec.ts` (new)

Steps: Configure job to throw on attempts 1+2, succeed on 3. Enqueue. Wait for completion.

Expected: `job_runs` has `status=completed`, `attempts=3`; delays observed ≈ 5s, 25s.

### TC-FR12-04 — Dead-letter queue (3 failures)
- Type: Reliability · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps: Job throws on all 3 attempts.

Expected: Final `job_runs.status=failed`; BullMQ failed set contains job ID.

### TC-FR12-05 — Stop signal mid-job
- Type: Reliability · Level: Unit · Priority: P0 · Automated: Yes
- File: `apps/api/src/workers/base-worker.processor.spec.ts`

### TC-FR12-06 — Stop signal integration (real Redis)
- Type: Reliability · Level: Integration · Priority: P1 · Automated: Planned-Phase-2

### TC-FR12-07 — Stale run cleanup on startup
- Type: Reliability · Level: Unit · Priority: P1 · Automated: Yes

### TC-FR12-08 — Progress reporting (0-100)
- Type: Positive · Level: Unit · Priority: P2 · Automated: Yes

### TC-FR12-09 — Dual worker: exactly-once processing
- Type: Scalability · Level: Integration · Priority: P1 · Automated: Planned-Phase-5

Steps: Start 2 worker containers → enqueue 20 jobs → count `job_runs`.

Expected: Exactly 20 completed rows, no duplicates (BullMQ lock guarantees).

### TC-FR12-10 — Retention: completed jobs cleaned after 7 days
- Type: Positive · Level: Manual · Priority: P3 · Automated: No

### TC-FR12-11 — Idempotency on double-completion signal
- Type: Reliability · Level: Unit · Priority: P1 · Automated: Yes

---

## FR-13 System Administration

### TC-FR13-01 — Health endpoint when all services up
- Type: Positive · Level: E2E · Priority: P0 · Automated: Planned-Phase-3

Steps: `GET /api/v1/health`

Expected: `{ status: "ok", db: true, redis: true, uptime: <seconds> }`; HTTP 200.

### TC-FR13-02 — Health endpoint when Redis down
- Type: Reliability · Level: Integration · Priority: P0 · Automated: Planned-Phase-2

Steps: `docker stop redis-test` → `GET /health`

Expected: `{ status: "degraded", redis: false, db: true }`; HTTP 200 (not 500).

### TC-FR13-03 — Health endpoint when DB down
- Type: Reliability · Level: Integration · Priority: P0

Steps: `docker stop postgres-test` → `GET /health`

Expected: `{ status: "down", db: false }`; HTTP 503.

### TC-FR13-04 — Queue stats endpoint
- Type: Positive · Level: E2E · Priority: P1 · Automated: Planned-Phase-3

Steps: Enqueue 5 jobs in `import` queue → `GET /api/v1/admin/queues` as admin.

Expected: `{ import: { waiting: 5, active: 0, completed: 0, failed: 0 }, ... }`.

### TC-FR13-05 — Audit log on sensitive action
- Type: Compliance · Level: E2E · Priority: P0

Steps: Manager `PATCH /api/v1/products/:id` → query `audit_logs`.

Expected: Row with `userId`, `action=UPDATE_PRODUCT`, `entityType=product`, `entityId=<id>`, `oldValue` and `newValue` JSON diff.

### TC-FR13-06 — Password field redacted in audit log
- Type: Security · Level: Integration · Priority: P0

Steps: Admin updates user password → check audit log `requestBody`.

Expected: `password: "[REDACTED]"`.

### TC-FR13-07 — Approval workflow state machine
- Type: Compliance · Level: E2E · Priority: P0

Steps: Staff delete → approval `pending` → manager approve → `approved` → execute → `executed`.

### TC-FR13-08 — Approval rejected path
- Type: Negative · Level: E2E · Priority: P1

Expected: `status=rejected`; entity not deleted; requester notified.

### TC-FR13-09 — Audit log fire-and-forget (non-blocking)
- Type: Performance · Level: Unit · Priority: P1

Expected: Audit writes do not block main response; request returns before audit row committed.

---

# Quality Test Cases

## QR-01 Performance

### TC-QR01-01 — Products list < 500ms P95 at 100 VUs
- File: `tests/performance/products-list.js` (new)

```js
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  stages: [
    { duration: '1m', target: 100 },
    { duration: '5m', target: 100 },
    { duration: '1m', target: 0 },
  ],
  thresholds: { http_req_duration: ['p(95)<500', 'p(99)<750'] },
};
export default function () {
  const res = http.get('http://staging/api/v1/products?page=1&limit=20');
  check(res, { 'status 200': (r) => r.status === 200 });
}
```

Execute: `k6 run tests/performance/products-list.js`

### TC-QR01-02 — Search < 1s P95 at 50 VUs
### TC-QR01-03 — Cart compare < 2s P95 at 20 VUs
### TC-QR01-04 — Alert enqueue < 100ms P95 at 200 VUs
### TC-QR01-05 — Health < 50ms P95 at 500 VUs
### TC-QR01-06 — Forecast job < 2h benchmark (see TC-FR05-11)
### TC-QR01-07 — EXPLAIN ANALYZE FTS search uses index
- Steps: Seed 10k products → `EXPLAIN ANALYZE SELECT ...` from application log.
- Expected: Plan shows `Bitmap Index Scan` on `tsv_gin_idx`, not `Seq Scan`.

### TC-QR01-08 — EXPLAIN ANALYZE price history query uses composite index
- Expected: Index scan on `(product_listing_id, observed_at)`.

---

## QR-02 Reliability

### TC-QR02-01 — Retry backoff delays (see TC-FR12-03)
### TC-QR02-02 — Idempotent ingestion replay (see TC-FR10-07, TC-FR11-08)
### TC-QR02-03 — Atomic forecast write (see TC-FR05-07)
### TC-QR02-04 — SIGTERM graceful shutdown
- Level: Manual / semi-auto · Priority: P1

Steps:
1. Start API
2. Start long-running request (e.g., `GET /admin/queues` with artificial delay)
3. Send `SIGTERM` via `docker kill --signal=SIGTERM`
4. Observe

Expected: In-flight request completes OR 503; new requests rejected; no `job_runs` left in `running`.

### TC-QR02-05 — Chaos: PostgreSQL kill mid-job
- Steps: Start ingestion job → `docker kill postgres` → `docker start postgres`
- Expected: Worker retries; job eventually completes; or fails with clear error in `job_runs`.

### TC-QR02-06 — Chaos: Redis kill during cooldown
- Expected: Cooldown lost (fail-open); alert fires again on next trigger; documented as acceptable.

### TC-QR02-07 — Chaos: API kill during upload
- Expected: `opendosm_imports` row remains `pending`, not corrupted. Retry possible.

---

## QR-03 Scalability

### TC-QR03-01 — 5k products ingestion memory bound
- Steps: Seed 5k products → trigger single-retailer ingestion → measure Node RSS
- Expected: Peak RSS < 500 MB; no unbounded growth.

### TC-QR03-02 — Dual worker exactly-once (see TC-FR12-09)

### TC-QR03-03 — DB connection pool under load
- Steps: k6 at 200 VUs for 10 min
- Expected: No `too many connections` errors; pool size holds.

### TC-QR03-04 — Forecast worker concurrency=1
- Steps: Enqueue 5 forecast jobs
- Expected: Processed sequentially; no OOM on 4GB container.

---

## QR-04 Security

### TC-QR04-01 — RBAC matrix (see TC-FR01-18)

### TC-QR04-02 — bcrypt rounds ≥ 12
- Level: Integration · Priority: P0
- Steps: Register user → `SELECT password_hash FROM users` → `bcrypt.getRounds(hash)`
- Expected: ≥ 12.

### TC-QR04-03 — SQL injection in all text inputs
- Tool: OWASP ZAP active scan
- Scope: every `query`, `name`, `email`, `search` input.

### TC-QR04-04 — XSS in product name
- Steps: Create product with `name = "<script>alert(1)</script>"` → render in web app.
- Expected: Escaped to `&lt;script&gt;` in HTML; not executed.

### TC-QR04-05 — CORS configuration
- Steps: `OPTIONS /api/v1/products` with `Origin: https://evil.com`
- Expected: No `Access-Control-Allow-Origin: *`; only allowlisted origins return.

### TC-QR04-06 — Rate limiting on OTP send
- Steps: `POST /auth/send-verification-code` 20 times in 1 min from same IP
- Expected: After N requests, HTTP 429. If not present — document as gap requiring `@nestjs/throttler`.

### TC-QR04-07 — Input validation strips extra fields
- Steps: `POST /auth/register` with extra field `isAdmin: true`
- Expected: Extra field ignored; user created as CONSUMER (never ADMIN).

### TC-QR04-08 — Semgrep SAST findings
- Tool: `semgrep --config=p/nodejs --config=p/owasp-top-ten --severity=ERROR apps/`
- Expected: Zero Error-severity findings; Warning-severity triaged.

### TC-QR04-09 — OWASP ZAP authenticated scan
- Tool: ZAP full scan against staging with admin JWT
- Expected: Zero High/Critical findings.

### TC-QR04-10 — JWT `alg:none` rejected (see TC-FR01-11)
### TC-QR04-11 — JWT tampered signature (see TC-FR01-10)
### TC-QR04-12 — Cross-user resource access (see TC-FR06-12, TC-FR07-08)

### TC-QR04-13 — Scraper cache key is SHA-256 (not user-controlled)
- Level: Unit · Priority: P2
- Expected: Cache key is hash of URL + params; not raw URL (prevents cache poisoning via canonicalization).

### TC-QR04-14 — Parquet upload directory is not publicly served
- Steps: `curl http://staging/uploads/some-file.parquet`
- Expected: HTTP 403 or 404; directory is not in Express static-serve config.

---

## QR-05 Data Integrity

### TC-QR05-01 — Unique index on price_histories (see TC-FR03-03)
### TC-QR05-02 — Unique index on product_listings (product_id + supermarket_id)
- Expected: Duplicate insert → 409.

### TC-QR05-03 — FK blocks supermarket deletion with listings
### TC-QR05-04 — NUMERIC(10,4) precision (see TC-FR03-07)
### TC-QR05-05 — Migration idempotency
- Steps: `pnpm drizzle:migrate` twice
- Expected: Second run no-op; `drizzle_migrations` unchanged.

### TC-QR05-06 — Confidence score recorded on mapping
- Expected: Every `opendosm_mappings` row has `confidence` (0-1) and `method` ∈ {`auto_approved`, `fuzzy_matched`, `human_approved`}.

### TC-QR05-07 — Source batch ID on every imported price
- Expected: `price_histories.source_batch_id` non-null for every row with `source='opendosm'`.

---

## QR-06 Maintainability

### TC-QR06-01 — No cross-module deep imports
- Tool: `ts-morph`
- File: `apps/api/test/architecture/module-boundaries.spec.ts` (new)
- Expected: No import from `@modules/X/internal/...` in module Y; only `@modules/X` re-exports used.

### TC-QR06-02 — DI completeness — full app boots
- Level: E2E (implicit) · Priority: P0
- Expected: `Test.createTestingModule({ imports: [AppModule] }).compile()` succeeds without `Nest can't resolve dependencies` errors.

### TC-QR06-03 — Every migration has matching schema change
- Tool: custom CI check
- Expected: New `.sql` file in `migrations/` has corresponding change in `drizzle/schema.ts`.

### TC-QR06-04 — Structured logging format
- Expected: Every log line is JSON with `timestamp`, `level`, `context`, `message`.

---

## QR-07 Availability

### TC-QR07-01 — Health endpoint latency < 100ms at 500 RPS (see TC-QR01-05)
### TC-QR07-02 — Graceful degradation Redis (see TC-FR13-02)
### TC-QR07-03 — Graceful degradation DB (see TC-FR13-03)
### TC-QR07-04 — Redis AOF persistence
- Level: Manual · Priority: P1
- Steps: `SET mykey myvalue` → `docker restart redis` → `GET mykey`
- Expected: `myvalue` returned.

### TC-QR07-05 — PostgreSQL volume persistence
- Steps: Insert row → `docker compose down` (not `down -v`) → `docker compose up` → query
- Expected: Row still present.

### TC-QR07-06 — Parquet upload volume persistence
- Expected: `uploads_data` volume survives container restart.

---

## QR-08 Compliance

### TC-QR08-01 — Audit log on every @Audited() endpoint
- Level: Integration · Priority: P0
- Approach: programmatic — reflect on `@Audited()` decorated methods, call each one, assert audit row exists.

### TC-QR08-02 — Approval record lineage
- Expected: Every approval request persists `requester`, `action`, `outcome`, `approver`, `executed_at`.

### TC-QR08-03 — Job run lineage
- Expected: `job_runs` has `userId` (null for scheduled) and `triggerType` ∈ {`manual`, `scheduled`}.

### TC-QR08-04 — OpenDOSM source batch traceability
- Expected: Every `price_histories` row with `source='opendosm'` has `source_batch_id` that links to an `opendosm_imports` row.

### TC-QR08-05 — Audit log includes before/after snapshots
- Expected: UPDATE operations store both `oldValue` and `newValue` as JSON.

---

# Manual Test Cases

## M-01 Live Retailer Scraping Smoke (Quarterly)

Priority: P1 · Frequency: Quarterly

Checklist — for each of Jaya Grocer, Lotus's, AEON, Mydin, Pandan Midas:

1. Trigger manual scrape via `POST /api/v1/admin/ingestion/:retailer/trigger` on staging
2. Wait for job completion (watch `job_runs` table)
3. Verify product count is within ±10% of last quarter's count
4. Pick 5 random products; verify name, price, image URL, SKU visually against retailer website
5. Verify `price_histories` has new rows dated today
6. For AEON: confirm DataDome challenge was passed (check Playwright logs for CAPTCHA screenshots)
7. Report findings in quarterly scraper-health issue

## M-02 FCM Push Notification Receipt

Priority: P0 · Frequency: Per release

1. Install staging mobile app on physical iOS + Android device
2. Register, login, register FCM device token
3. Create alert rule: product X below current price − 0.10
4. On staging, manually update price of X via `POST /api/v1/prices` to trigger rule
5. Observe push notification on both devices within 30 seconds
6. Verify notification title, body, data payload (product ID, rule ID)
7. Tap notification → app opens to product detail screen

## M-03 MyKasih API Integration

Priority: P1 · Frequency: Monthly

1. Log in to MyKasih admin portal; note 10 eligible barcodes
2. On staging, trigger `POST /api/v1/admin/aid/sync`
3. Query `aid_supermarket_eligibility` for those barcodes
4. Compare: all 10 should match portal state (eligible/ineligible, supermarkets)
5. Verify rate limit: check logs for ≥500ms gaps between MyKasih calls

## M-04 OpenDOSM Import Human Approval Workflow

Priority: P0 · Frequency: Per release

1. Admin dashboard → Imports → Upload latest `pricecatcher_YYYY-MM.parquet`
2. Wait for job completion
3. Navigate to "Pending Mappings"
4. Review 10 fuzzy-matched entries; confirm semantic correctness
5. Approve 5, reject 5
6. Verify: approved mappings produce `price_histories` rows; rejected mappings do not
7. Verify audit log entries for approver actions

## M-05 Admin Dashboard Usability

Priority: P2 · Frequency: Per release

Pages to manually exercise:
- [ ] Login / logout
- [ ] Product list pagination (forward, back, jump to page)
- [ ] Product detail edit + save
- [ ] Category tree expand/collapse
- [ ] Queue stats panel (all 4 queues display counts)
- [ ] Audit log filter by user, date, action
- [ ] Approval requests list — filter by pending/approved/rejected
- [ ] Discovered products approval table — bulk approve
- [ ] User management — role change
- [ ] Trigger ingestion / forecast / import buttons
- [ ] Responsive layout on 1920×1080, 1366×768, tablet portrait

## M-06 Mobile Geolocation Store Locator

Priority: P1 · Frequency: Per release

1. On physical device with location services enabled
2. Login as consumer; set location preference "auto-detect"
3. Open cart → select "Compare stores nearby"
4. Verify: stores sorted by distance ascending
5. Disable location services → expect graceful fallback to manual address entry

## M-07 Email Delivery

Priority: P1 · Frequency: Per release

Trigger each email type on staging, verify receipt in real Gmail/Outlook inbox within 60 seconds:
- [ ] OTP registration email (code visible, 10-min expiry message)
- [ ] Password reset email (link works, 1-hour expiry)
- [ ] Approval request notification to managers (includes entity link)
- [ ] Approval outcome notification to staff (approved or rejected)
- [ ] Rendering check: Gmail + Outlook + mobile Gmail app

## M-08 Redis AOF Recovery

Priority: P1 · Frequency: Per release

1. On staging Redis, `SET test-key test-value`
2. `redis-cli BGREWRITEAOF`
3. `docker restart valuetrack-redis`
4. `GET test-key` → expect `test-value`

## M-09 Forecast Visual Sanity Check

Priority: P2 · Frequency: After every forecast model change

1. Trigger forecast job on staging
2. For 5 random products, view forecast chart in web UI
3. Confirm: predicted line continues trend plausibly; 80% CI band is reasonable width; holiday bumps visible for periods near Malaysian public holidays

---

# Cross-Cutting Test Cases

## CC-01 Module Boundary Architecture Fitness (see TC-QR06-01)

## CC-02 End-to-End User Journey (Consumer)

Level: Playwright E2E · Priority: P0 · Phase 5

1. Visit staging web app
2. Click "Register" → enter email → receive OTP (MailHog) → enter OTP → set password → register
3. Login
4. Search for "Beras"
5. Click result → view product detail with price history chart + forecast
6. Add to cart "Grocery Run April" (create if needed)
7. Create alert rule: below 5.00
8. Log out, log back in, verify rule persists
9. View cart → compare prices → see cheapest retailer
10. Log spending transaction from cart
11. View spending summary for April 2026

## CC-03 End-to-End Admin Journey

Level: Playwright E2E · Priority: P0 · Phase 5

1. Login as staff
2. Create product "Test Product XYZ"
3. Request delete → see "pending approval" status
4. Logout, login as manager
5. Approve the request
6. Verify product deleted
7. Navigate to queue stats; trigger manual ingestion for Jaya Grocer (dry-run mode)
8. Watch progress reach 100%
9. View audit log → see all actions from both users

## CC-04 Full Regression Suite Execution (Pre-Release)

Priority: P0 · Frequency: Per release

Execute in order:
1. Gate 1 unit + slice (CI)
2. Gate 2 E2E (CI)
3. Playwright web E2E (CI nightly)
4. Manual test cases M-01 through M-09
5. k6 performance (overnight run)
6. OWASP ZAP scan
7. Inspect Semgrep report
8. Product UAT sign-off
9. Merge staging → master

---

# Coverage Summary

| Area | Test Cases | Automated | Manual | Existing | New |
|---|---|---|---|---|---|
| FR-01 Authentication | 18 | 18 | 0 | 4 | 14 |
| FR-02 Product Catalog | 15 | 15 | 0 | 3 | 12 |
| FR-03 Price Tracking | 11 | 11 | 0 | 3 | 8 |
| FR-04 Product Search | 10 | 10 | 0 | 1 | 9 |
| FR-05 Price Forecasting | 12 | 11 | 1 | 4 | 8 |
| FR-06 Price Alerts | 12 | 11 | 1 | 5 | 7 |
| FR-07 Shopping Cart | 10 | 10 | 0 | 4 | 6 |
| FR-08 Spending Analytics | 6 | 6 | 0 | 1 | 5 |
| FR-09 Government Aid | 8 | 7 | 1 | 0 | 8 |
| FR-10 Web Scraping | 11 | 10 | 1 | 6 | 5 |
| FR-11 OpenDOSM Import | 10 | 10 | 0 | 1 | 9 |
| FR-12 Background Jobs | 11 | 10 | 1 | 6 | 5 |
| FR-13 System Admin | 9 | 9 | 0 | 2 | 7 |
| QR-01 Performance | 8 | 8 | 0 | 0 | 8 |
| QR-02 Reliability | 7 | 4 | 3 | 0 | 7 |
| QR-03 Scalability | 4 | 4 | 0 | 0 | 4 |
| QR-04 Security | 14 | 13 | 1 | 0 | 14 |
| QR-05 Data Integrity | 7 | 7 | 0 | 0 | 7 |
| QR-06 Maintainability | 4 | 4 | 0 | 0 | 4 |
| QR-07 Availability | 6 | 3 | 3 | 0 | 6 |
| QR-08 Compliance | 5 | 5 | 0 | 0 | 5 |
| Manual | 9 | 0 | 9 | 0 | 9 |
| Cross-cutting | 4 | 3 | 1 | 0 | 4 |
| **Total** | **211** | **187** | **24** | **40** | **171** |

---

# Appendix A — Test Case Priority Legend

| Priority | Meaning |
|---|---|
| P0 | Critical path; blocks release if failing |
| P1 | Important; must pass before stable release |
| P2 | Nice to have; can ship with known failures with workaround |
| P3 | Low priority; cosmetic or edge case |

# Appendix B — New Files Created by This Plan

```
apps/api/test/
├── factories/                                # Entity factory functions
├── integration/                              # Slice tests (real DB+Redis)
│   ├── auth-otp.integration.spec.ts
│   ├── price-dedup.integration.spec.ts
│   ├── alert-cooldown.integration.spec.ts
│   ├── opendosm-import.integration.spec.ts
│   ├── bullmq-retry.integration.spec.ts
│   └── current-prices.integration.spec.ts
├── e2e/                                      # Supertest E2E
│   ├── auth.e2e-spec.ts
│   ├── products.e2e-spec.ts
│   ├── search.e2e-spec.ts
│   ├── alerts.e2e-spec.ts
│   ├── cart.e2e-spec.ts
│   └── rbac-matrix.e2e-spec.ts
├── architecture/
│   └── module-boundaries.spec.ts
apps/api/scripts/
└── seed-test-db.ts
apps/forecast/tests/integration/
├── test_full_pipeline.py
└── test_atomic_writes.py
apps/web/
├── vitest.config.ts                          # New
├── src/**/*.test.tsx                         # Component tests
└── e2e/*.spec.ts                             # Playwright
apps/mobile/
├── jest.config.js                            # New
└── src/**/*.test.tsx                         # RNTL tests
tests/performance/                            # New directory
├── products-list.js
├── search.js
├── cart-compare.js
├── alerts-enqueue.js
└── health.js
infrastructure/docker/
└── docker-compose.test.yml                   # New
.github/workflows/
├── deploy-backend.yml                        # Modified — add test + e2e jobs
└── test-nightly.yml                          # New — k6, ZAP, forecast benchmark
```
