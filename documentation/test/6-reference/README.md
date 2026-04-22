# Reference & Resources

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Active

---

## Overview

This folder contains testing standards, templates, naming conventions, and quick-reference material for the ValueTrack test suite.

**Folder layout** (documents are created here as needed; no runtime output):

```
6-reference/
├── README.md                        ← this file
├── templates/
│   ├── test-case-template.md        ← blank test case
│   ├── test-report-template.md      ← execution report template
│   └── test-summary-template.md     ← release / weekly summary
└── standards/
    └── test-naming-conventions.md   ← ID formats, file naming
```

---

## Test Framework Quick Reference

### NestJS API (`apps/api`)

| Purpose               | Tool          | Command                          |
|-----------------------|---------------|----------------------------------|
| Unit tests            | Jest + ts-jest | `cd apps/api && npm test`       |
| Unit tests + coverage | Jest          | `cd apps/api && npm run test:cov`|
| E2E tests             | Jest (e2e)    | `cd apps/api && npm run test:e2e`|
| Lint                  | ESLint        | `cd apps/api && npm run lint`    |
| DB migrations         | Drizzle       | `cd apps/api && npm run db:migrate` |
| DB studio (browser)   | Drizzle       | `cd apps/api && npm run db:studio`  |

**Jest config**: `apps/api/jest.config.js`
**E2E config**: `apps/api/test/jest-e2e.json`
**Unit test location**: `apps/api/src/**/*.spec.ts` (co-located with source)
**E2E test location**: `apps/api/test/**/*.e2e-spec.ts`
**Mocks**: `apps/api/test/__mocks__/` — stubs for `playwright`, `p-queue`, `hyparquet`

### Python Forecast (`apps/forecast`)

| Purpose               | Tool   | Command                                              |
|-----------------------|--------|------------------------------------------------------|
| All tests             | pytest | `cd apps/forecast && pytest tests/`                  |
| With coverage         | pytest | `pytest tests/ --cov=. --cov-report=term-missing`    |
| Specific file         | pytest | `pytest tests/test_models.py`                        |

**Test location**: `apps/forecast/tests/`

### Infrastructure

| Service       | Start command                                                                | Port |
|---------------|------------------------------------------------------------------------------|------|
| PostgreSQL 17 | `docker compose -f infrastructure/docker/docker-compose.yml up postgres -d`  | 5433 |
| Redis 7.4     | `docker compose -f infrastructure/docker/docker-compose.yml up redis -d`     | 6379 |
| pgAdmin 4     | `docker compose -f infrastructure/docker/docker-compose.yml up pgadmin -d`   | 5050 |
| RedisInsight  | `docker compose -f infrastructure/docker/docker-compose.yml up redisinsight -d` | 5540 |

---

## Test Naming Conventions

### Test Case IDs

```
TC-{MODULE}-{###}

Examples:
  TC-AUTH-001     Authentication — first test case
  TC-INGEST-036   Data Ingestion — 36th test case
  TC-FORECAST-002 Price Forecasting — 2nd test case
```

**Module codes**:

| Module                     | Code     |
|----------------------------|----------|
| Authentication & Authz     | AUTH     |
| Product Management         | PROD     |
| Price Tracking & History   | PRICE    |
| Shopping Cart              | CART     |
| Spending Analytics         | ANALY    |
| Price Alerts               | ALERT    |
| Recommendations            | REC      |
| Data Ingestion             | INGEST   |
| Price Forecasting          | FORECAST |
| Government Integration     | GOV      |
| Admin Workflows            | ADMIN    |
| Mobile & Notifications     | MOBILE   |
| Security                   | SEC      |
| Performance                | PERF     |
| Data Integrity / Edge Cases| EDGE     |

### Defect IDs

```
DEF-{MODULE}-{###}

Examples:
  DEF-AUTH-001    Authentication defect
  DEF-INGEST-003  Ingestion pipeline defect
```

### File Naming

| Artifact               | Convention                                    |
|------------------------|-----------------------------------------------|
| Test case documents    | `01-authentication-authorization.md`          |
| Defect reports         | `DEF-AUTH-001.md`                             |
| Execution reports      | `unit-2026-04-17T14-30.json`                  |
| Weekly quality reports | `2026-04-17.md`                               |
| Test spec files (code) | `alert-rules.service.spec.ts`                 |
| E2E spec files         | `auth.e2e-spec.ts`                            |

### Jest Test Naming

```typescript
// Describe: Service or endpoint
// It: should + behaviour in plain English

describe('AlertRulesService', () => {
  describe('evaluate()', () => {
    it('should queue FCM notification when price drops below threshold and cooldown is clear', () => {});
    it('should suppress notification and write suppressed event when cooldown is active', () => {});
    it('should not evaluate rules for inactive alerts', () => {});
  });
});

describe('POST /carts/items', () => {
  it('should return 201 and add item when product exists', () => {});
  it('should return 409 when product already in cart', () => {});
  it('should return 403 when request has no JWT', () => {});
});
```

---

## Test Case Template

```markdown
### TC-{MODULE}-{###}: {Feature} — {Scenario}

| Field       | Value                              |
|-------------|------------------------------------|
| Priority    | CRITICAL / HIGH / MEDIUM / LOW     |
| Type        | Unit / Integration / E2E           |
| Requirement | {FRS ID or QRS ID}                 |

**Pre-conditions**
- {Condition 1}
- {Condition 2}

**Test Steps**
1. {Action}
2. {Action}

**Expected Results**
- {Assertion}
- {Assertion}

**Test Data**
- {Key values or JSON block}
```

---

## Test Report Template

Saved to `4-test-execution/execution-reports/{type}/`.

```markdown
# Test Execution Report

**Suite**: {Unit | Integration | E2E | Performance}
**Date**: {YYYY-MM-DD}
**Executed by**: {QA Engineer}
**Environment**: {Local | CI | Staging}
**Branch / commit**: {git ref}

---

## Summary

| Metric             | Value      |
|--------------------|------------|
| Total tests        | {#}        |
| Passed             | {#} ({%})  |
| Failed             | {#} ({%})  |
| Skipped            | {#}        |
| Duration           | {min}      |
| Coverage (overall) | {%}        |

---

## Failed Tests

| Test ID      | Test name                        | Error summary             |
|--------------|----------------------------------|---------------------------|
| TC-{MOD}-{#} | {description}                    | {short error message}     |

---

## Defects Raised

| Defect ID       | Severity | Title                          |
|-----------------|----------|--------------------------------|
| DEF-{MOD}-{#}   | HIGH     | {brief title}                  |

---

## Coverage by Module

| Module            | Line % | Branch % | Status |
|-------------------|--------|----------|--------|
| Auth              | {%}    | {%}      | {🟢/🟡/🔴} |
| Pricing           | {%}    | {%}      | {🟢/🟡/🔴} |
| Ingestion         | {%}    | {%}      | {🟢/🟡/🔴} |

---

## Recommendations

- {Action needed, if any}

---

## Sign-off

- QA Engineer: __________________ Date: __________
- QA Lead: ______________________ Date: __________
```

---

## Release Summary Template

Saved to `4-test-execution/quality-metrics/release-reports/`.

```markdown
# Release Quality Summary — {version or date}

**Reporting period**: {YYYY-MM-DD} to {YYYY-MM-DD}
**Overall status**: ON TRACK | AT RISK | BLOCKED
**Quality signal**: 🟢 GREEN | 🟡 YELLOW | 🔴 RED

---

## Key Metrics

| Metric                  | Value    | Target   | Status |
|-------------------------|----------|----------|--------|
| Unit test pass rate     | {%}      | 100%     | {🟢/🔴} |
| Overall line coverage   | {%}      | ≥80%     | {🟢/🟡} |
| CRUD p95 latency        | {ms}     | <200ms   | {🟢/🔴} |
| Comparison p95 latency  | {ms}     | <500ms   | {🟢/🔴} |
| SAST critical findings  | {#}      | 0        | {🟢/🔴} |
| Open CRITICAL defects   | {#}      | 0        | {🟢/🔴} |
| Open HIGH defects       | {#}      | 0        | {🟢/🔴} |
| Ingestion match rate    | {%}      | ≥85%     | {🟢/🟡} |

---

## Test Results

| Suite       | Run     | Passed  | Failed | Duration |
|-------------|---------|---------|--------|----------|
| Unit        | {#}     | {#}     | {#}    | {min}    |
| Integration | {#}     | {#}     | {#}    | {min}    |
| E2E         | {#}     | {#}     | {#}    | {min}    |
| Python      | {#}     | {#}     | {#}    | {min}    |
| Performance | k6 pass | —       | —      | {min}    |

---

## Defects

| Severity | Found | Fixed | Open |
|----------|-------|-------|------|
| CRITICAL | {#}   | {#}   | {#}  |
| HIGH     | {#}   | {#}   | {#}  |
| MEDIUM   | {#}   | {#}   | {#}  |
| LOW      | {#}   | {#}   | {#}  |

---

## Known Issues Accepted for Release

| Defect ID | Severity | Description                         | Workaround         |
|-----------|----------|-------------------------------------|--------------------|
| {id}      | MEDIUM   | {description}                       | {workaround}       |

---

## Sign-off

- QA Lead: _________________________ Date: __________
- Tech Lead: _______________________ Date: __________
- Product Manager: _________________ Date: __________
```

---

## Glossary

| Term                  | Definition in ValueTrack context                                       |
|-----------------------|------------------------------------------------------------------------|
| `approval_requests`   | Table that holds pending/approved/rejected workflow actions             |
| `audit_logs`          | Append-only table capturing before/after JSONB for all mutations        |
| `discovered_products` | Scraped items with fuzzy match score <0.80; pending staff review        |
| `price_histories`     | Append-only time-series table; never updated or deleted                 |
| `current_prices`      | Materialized latest price per product_listing; upserted on ingestion   |
| `price_predictions`   | Prophet forecast outputs: yhat, yhat\_lower, yhat\_upper, pct\_change   |
| `source_batch_id`     | Field on price_histories enabling idempotent re-import of OpenDOSM files |
| `job_runs`            | Tracks every BullMQ job: status, progress, error                       |
| `job_logs`            | Append-only progress messages emitted by running jobs                  |
| Fuzzy match           | pg_trgm similarity search on product names; auto-link threshold ≥0.80  |
| Promise.allSettled    | Pattern ensuring one failing adapter/generator does not cancel others   |
| Prophet               | Python time-series forecasting library; only forecasting model used    |
| BullMQ                | Redis-backed job queue (ingestion, forecast, alert, import queues)     |
| Drizzle ORM           | TypeScript ORM used for all PostgreSQL queries; parameterised only     |
| p-queue               | Per-hostname rate limiter used by scrapers (2s default delay)          |
| Mock (test)           | Jest `jest.fn()` or module-level stub replacing a dependency           |
| Fixture               | Static JSON or TypeScript object used as test input data               |
| Spec file             | `*.spec.ts` unit test file co-located with source in `src/`           |
| E2E spec              | `*.e2e-spec.ts` file run via `test/jest-e2e.json` config              |
| Stale job             | Orphaned BullMQ job still marked "running" after a process crash; auto-recovered |
| SARA                  | Malaysian government subsidy programme; eligibility via MyKasih API    |
| OpenDOSM              | Malaysian government statistics agency; price data imported as parquet |

---

## Documentation Cross-References

| Document                                        | Purpose                                  |
|-------------------------------------------------|------------------------------------------|
| [1-requirements/functional-requirements-specification.md](../1-requirements/functional-requirements-specification.md) | What the system does |
| [1-requirements/quality-requirements-specification.md](../1-requirements/quality-requirements-specification.md) | Non-functional targets |
| [1-requirements/approval-workflows-and-business-rules.md](../1-requirements/approval-workflows-and-business-rules.md) | Approval action types and rules |
| [1-requirements/use-cases-and-user-stories.md](../1-requirements/use-cases-and-user-stories.md) | User workflow scenarios |
| [2-test-planning/master-test-plan.md](../2-test-planning/master-test-plan.md) | Scope, schedule, gates |
| [2-test-planning/test-strategy.md](../2-test-planning/test-strategy.md) | Testing levels, tools, CI pipeline |
| [2-test-planning/risk-and-mitigation-plan.md](../2-test-planning/risk-and-mitigation-plan.md) | Risk register and mitigations |
| [2-test-planning/test-environment-setup.md](../2-test-planning/test-environment-setup.md) | Local + CI setup instructions |
| [3-test-design/README.md](../3-test-design/README.md) | Test case index (864 cases, 15 modules) |
| [4-test-execution/README.md](../4-test-execution/README.md) | Execution reports, coverage, metrics |
| [5-defects/README.md](../5-defects/README.md) | Defect policy, templates, known risks    |

---

## FAQ

**Q: Where do unit test files live?**
A: Co-located with source — `apps/api/src/**/*.spec.ts`. Not in a separate test folder.

**Q: Why are Playwright and p-queue mocked?**
A: They cannot run in the standard Jest environment. Stubs live in `apps/api/test/__mocks__/`. Any new external library that can't run in Jest needs a stub there.

**Q: What is the fuzzy match auto-link threshold?**
A: ≥0.80 (pg_trgm similarity). Items below 0.80 go into `discovered_products`.

**Q: What happens if a scraper adapter fails?**
A: The ingestion job uses `Promise.allSettled`. Failing adapters are logged in `job_logs` but do not abort the job. Other adapters continue and their results are persisted.

**Q: Why is Prophet pinned to 1.2.1?**
A: `prophet==1.1.x` with `cmdstanpy>=1.2` causes an `AttributeError: 'Prophet' object has no attribute 'stan_backend'` at runtime. This was a real production incident. The pin must not be relaxed without testing.

**Q: What is the correct bcrypt cost for tests?**
A: Production uses cost 12 (set via `BCRYPT_ROUNDS=12`). Test environments may lower this to speed up tests — use `BCRYPT_ROUNDS=4` in `.env.test` only.

**Q: Do products go through an approval step before becoming visible?**
A: No. Products are `isActive = true` immediately on creation. The approval workflow applies to *deleting* products (and a few other sensitive actions). Creation itself does not require manager approval.

**Q: How does the recommendation cache get invalidated?**
A: When a user updates their cart or creates a spending transaction. The Redis key for that user's recommendations is deleted, forcing regeneration on the next request.
