# Risk & Mitigation Plan

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved

---

## Risk Register

### Risk 1: External API Failures

**Probability**: High (70%)
**Impact**: Critical
**Risk Level**: CRITICAL

| Field       | Detail                                                                                |
|-------------|---------------------------------------------------------------------------------------|
| Description | Retailer scrapers (AEON Playwright, Jaya/Lotus/Mydin HTTP/GraphQL), Firebase FCM, and MyKasih API may be unavailable, rate-limited, or return unexpected responses |
| Root Cause  | Network outages, retailer website structure changes, 3rd-party service downtime       |
| Consequence | Ingestion fails; FCM alerts not delivered; SARA eligibility unavailable               |
| Detection   | `job_runs.status = failed`; error count in `job_logs`; alert if failure rate >5%     |

**Mitigation**:

1. **Mock in all automated tests** — no automated test depends on live external services
2. **`Promise.allSettled` pattern** — one failing retailer adapter does not cancel the ingestion job for others
3. **BullMQ retry** — configurable exponential backoff on job failure; failed jobs visible in `job_runs`
4. **FCM fallback** — if FCM delivery fails, in-app `notifications` record still created; user sees alert in inbox on next app open
5. **MyKasih graceful degradation** — if API unavailable, SARA badge not shown (vs. showing wrong eligibility)
6. **Job monitoring alerts** — alert dispatched if ingestion failure rate exceeds threshold

**Contingency**:
- AEON scraper broken >2h → inform users prices may be stale; other retailers continue
- FCM down >1h → in-app inbox as fallback; retry when FCM recovers
- MyKasih down → suppress eligibility display; do not show stale data

**Owner**: QA Engineer (Workers) + DevOps
**SLA**: Investigate within 1h of alert

---

### Risk 2: Database Performance Degradation at Scale

**Probability**: Medium (40%)
**Impact**: Critical
**Risk Level**: HIGH

| Field       | Detail                                                                       |
|-------------|------------------------------------------------------------------------------|
| Description | Query latency exceeds SLA as `price_histories` grows beyond 50M rows         |
| Root Cause  | Missing indexes, N+1 query patterns, lock contention under concurrent load    |
| Consequence | p95 API latency >200ms; ingestion backlog; user-facing timeouts              |
| Detection   | Slow query log (>500ms threshold); load test results; API error rate spike   |

**Mitigation**:

1. **Index strategy enforced** — indexes on `(product_listing_id, observed_at)` for price history; `barcode` for product lookup; `user_id` on carts/alerts
2. **N+1 eliminated at code review** — Drizzle ORM queries reviewed; no lazy-loading anti-patterns
3. **PostgreSQL connection pool** — max 50 connections; tuned per API instance count
4. **Read replicas** — analytics aggregation queries routed to read-only replicas
5. **Redis caching** — recommendations (10 min TTL), product details (5 min) reduce DB read pressure
6. **Load testing** — performance tests run at 50K products before each major release

**Contingency**:
- Query >500ms sustained → investigate slow query log; add missing index or rewrite query
- Connection pool exhausted → scale API horizontally (add pods)
- CPU bottleneck on DB → scale vertically or add read replica

**Owner**: QA Engineer + Database Admin
**SLA**: Investigate within 4h of detection

---

### Risk 3: Race Conditions in Concurrent Operations

**Probability**: Medium (35%)
**Impact**: High
**Risk Level**: HIGH

| Field       | Detail                                                                           |
|-------------|----------------------------------------------------------------------------------|
| Description | Concurrent writes causing data corruption: two managers approving the same request; concurrent cart updates; simultaneous price dedup inserts |
| Root Cause  | Missing database-level locks; transaction isolation gaps                          |
| Consequence | Duplicate approvals; inconsistent cart totals; duplicate price history rows      |
| Detection   | Integration tests with concurrent threads; data consistency audits               |

**Mitigation**:

1. **ACID transactions** — all multi-step write operations wrapped in PostgreSQL transactions
2. **Unique constraints** — `current_prices` unique per listing; `carts` unique per user; `cart_items` unique per `(cart_id, product_id)`; approval reviewed state enforced at DB level
3. **`source_batch_id` on `price_histories`** — prevents duplicate rows from re-importing the same OpenDOSM parquet file
4. **Integration tests with concurrent requests** — explicit tests fire 2 simultaneous requests to verify constraint enforcement and correct winner

**Contingency**:
- Concurrent approval detected → second request returns 409/422; requester re-triages
- Concurrent price insert → unique constraint rejects duplicate; idempotent upsert for `current_prices`

**Owner**: QA Engineer + Developers
**SLA**: Fix before release

---

### Risk 4: Security Vulnerabilities

**Probability**: Medium (30%)
**Impact**: Critical
**Risk Level**: CRITICAL

| Field       | Detail                                                                 |
|-------------|------------------------------------------------------------------------|
| Description | SQL injection, XSS, broken auth, IDOR, or sensitive data exposure      |
| Root Cause  | Insecure code patterns, missing input validation, improper RBAC        |
| Consequence | User data compromised; unauthorised admin access; regulatory penalties |
| Detection   | Semgrep SAST on every commit; OWASP ZAP DAST weekly; npm/pip-audit     |

**Mitigation**:

1. **Drizzle ORM** — all queries parameterised; no raw SQL string concatenation
2. **class-validator** — all request bodies validated against DTOs before reaching service layer
3. **JwtAuthGuard + RolesGuard** — every protected endpoint requires valid JWT and correct role
4. **No PII in logs** — structured logging explicitly excludes passwords, tokens, and user PII
5. **Semgrep** — runs on every commit in CI; critical findings block merge
6. **npm audit + pip-audit** — weekly scan; critical CVEs patched within 24h
7. **OWASP ZAP** — weekly DAST against staging; findings reviewed by QA Lead
8. **RBAC integration tests** — each endpoint tested with Consumer, Staff, Manager, Admin tokens; 403 enforced at correct boundaries

**Contingency**:
- Critical vuln found in SAST → emergency fix branch; deploy hotfix; notify affected users if data at risk
- CVE in dependency → pin to patched version; deploy within 24h

**Owner**: QA Engineer + Security Lead
**SLA**: Critical findings fixed within 24h

---

### Risk 5: Ingestion Data Quality Issues

**Probability**: High (60%)
**Impact**: Medium
**Risk Level**: HIGH

| Field       | Detail                                                                           |
|-------------|----------------------------------------------------------------------------------|
| Description | Scraped data has errors: missing prices, wrong barcodes, products mismatched to wrong canonical product |
| Root Cause  | Retailer website structure changes; scraper parsing bugs; fuzzy match edge cases |
| Consequence | Users see incorrect prices; unmatched items accumulate in `discovered_products`  |
| Detection   | `job_logs` error counts; fuzzy match rate metric; staff review queue depth       |

**Mitigation**:

1. **Field validation in parsers** — scraped items rejected if name or price is null/invalid
2. **Fuzzy match threshold** — auto-link only if pg_trgm similarity ≥0.80; below that, item goes to `discovered_products` for staff review
3. **`discovered_products` review workflow** — staff reviews unmatched items in admin UI; can link, create, or reject
4. **Dedup logic** — same price observed within same day is skipped; `listing_key` dedup prevents re-processing same item in one run
5. **Job monitoring** — alert if scraper error rate >5% or fuzzy match rate <75%
6. **Unit tests on parsers** — each scraper adapter tested with fixture HTML/JSON snapshots covering edge cases (missing fields, malformed prices)

**Contingency**:
- High error rate on one retailer → pause that adapter; fix parser; re-run job
- Widespread mismatches → reset `discovered_products` queue; run batch staff review

**Owner**: QA Engineer (Workers) + Developers
**SLA**: Investigate high error rates within 4h

---

### Risk 6: Approval Workflow State Bugs

**Probability**: Medium (35%)
**Impact**: High
**Risk Level**: HIGH

| Field       | Detail                                                                          |
|-------------|---------------------------------------------------------------------------------|
| Description | Approval workflow bugs: wrong role can approve; state transitions skipped; self-approval allowed; action executes before approval |
| Root Cause  | Complex state machine; RBAC guard misconfiguration; transaction ordering issues |
| Consequence | Products live without review; unauthorized deletions; audit log gaps            |
| Detection   | Integration tests on all 6 action types × 3 outcomes; E2E workflow tests       |

**Mitigation**:

1. **Integration tests for all action types** — all 6 `APPROVAL_REQUIRED_ACTIONS` tested: `delete_product`, `delete_category`, `delete_user`, `edit_aid_program`, `trigger_ingestion`, `trigger_seed`
2. **Self-approve prevention** — tested explicitly: requester and approver same user → 403
3. **State machine tests** — pending → approved and pending → rejected transitions tested; double-approve rejected
4. **RBAC on approval endpoints** — Consumer and Staff cannot call `PATCH /approvals/:id/approve`; 403 verified in tests
5. **Audit log verification** — integration tests assert `audit_logs` entry written on every approval decision

**Contingency**:
- Incorrect approval granted → Admin can reverse via direct DB correction + audit note
- Workflow stuck in pending → Admin can force-reject and requester resubmits

**Owner**: QA Engineer + Developers
**SLA**: Fix before release

---

### Risk 7: Test Coverage Gaps

**Probability**: Medium (40%)
**Impact**: Medium
**Risk Level**: MEDIUM

| Field       | Detail                                                              |
|-------------|---------------------------------------------------------------------|
| Description | Edge cases and error paths not covered by automated tests           |
| Root Cause  | Time constraints; complex async processor logic; LLM-dependent code |
| Consequence | Bugs escape to production; user-facing incidents                    |
| Detection   | Coverage report <80%; post-release incidents                        |

**Mitigation**:

1. **CI gate** — build fails if coverage drops below 80% on core services
2. **Risk-based prioritisation** — highest-risk modules (Auth, Pricing, Ingestion, Approvals) targeted for >85%
3. **Edge case test list maintained** — known edge cases documented in test case files and tracked
4. **Code review includes test review** — PR approval requires reviewer to confirm edge cases covered
5. **LLM-dependent code stubbed** — Gemini translation stubbed; test input/output contract only

**Contingency**:
- Defect found in uncovered code → root-cause why it was untested; add tests before closing defect

**Owner**: QA Lead + Developers
**SLA**: Coverage gaps addressed before release; defect-triggered gaps within sprint

---

### Risk 8: Prophet Forecast Service Failures

**Probability**: Low (20%)
**Impact**: Medium
**Risk Level**: MEDIUM

| Field       | Detail                                                                           |
|-------------|----------------------------------------------------------------------------------|
| Description | Python Prophet worker crashes, produces incorrect forecasts, or runs too slowly  |
| Root Cause  | Insufficient training data; Prophet dependency version incompatibility; memory pressure during parallel training |
| Consequence | `price_predictions` not updated; PRICE_DROP_TIMING recommendations unavailable  |
| Detection   | `job_runs.status = failed`; forecast job not completing within SLA              |

**Mitigation**:

1. **Prophet version pinned** — `prophet==1.2.1` with `cmdstanpy>=1.2,<2` to prevent `stan_backend` incompatibility (previously a production incident)
2. **Data tier guards** — products with <5 data points return "insufficient data"; no model trained; prevents bad forecasts
3. **`ProcessPoolExecutor` with error isolation** — one product failing to train does not fail the entire batch
4. **Redis stop key** — forecast job exits gracefully between batches if stop requested; prevents runaway memory use
5. **Separate BullMQ queue** — `forecast` queue consumed only by Python worker; failure does not affect ingestion or alert queues

**Contingency**:
- Forecast job fails → PRICE_DROP_TIMING recommendations fall back to cached/empty; rest of recommendations unaffected
- `stan_backend` error → check Prophet version pin has not drifted; reinstall with pinned requirements

**Owner**: Data Scientist + QA Engineer (Workers)
**SLA**: Investigate within 4h; recommendations degrade gracefully

---

## Risk Monitoring

| Risk Level   | Check Frequency | Metric / Signal                                |
|--------------|-----------------|------------------------------------------------|
| CRITICAL     | Daily           | Job failure rate; SAST findings; API error rate|
| HIGH         | 3× per week     | Ingestion match rate; approval audit logs; DB latency |
| MEDIUM       | Weekly          | Coverage report; forecast job SLA; test flakiness |

## Escalation Path

```
Test/monitoring alert fires
  ↓
QA Engineer triages — is it a known risk?
  ↓ Yes (known)
Apply documented contingency
  ↓ No (unknown)
QA Lead notified within 1h
  ↓
QA Lead + Dev Lead assess severity
  ↓ Critical
Emergency fix branch opened; deploy hotfix
  ↓ High
Fix prioritised in current sprint
  ↓ Medium/Low
Backlog; fix before next release gate
```

## Risk Acceptance

**Accepted (no further mitigation)**:
- Minor price staleness for AEON if scraper has a brief outage (<2h) — users informed via stale data indicator
- OpenDOSM data lag of up to 1 month (government publishes monthly parquet files) — expected and documented
- Recommendations empty for new users with no cart or spending history — cold-start state is expected

**Not accepted (must be mitigated before release)**:
- Any data corruption (race conditions)
- Any critical security finding (SAST/DAST/CVE)
- Prophet version incompatibility causing forecast service crash
- Auth bypass or RBAC escalation vulnerability

---

**Last Updated**: April 17, 2026
**Status**: Approved
