# Master Test Plan

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved
**Scope**: ValueTrack — Complete Testing Strategy

---

## 1. Introduction

### 1.1 Purpose

This Master Test Plan defines the testing strategy, scope, objectives, approach, schedule, and deliverables for the ValueTrack platform. It is the authoritative reference for all testing activities from unit tests through production validation.

### 1.2 Document Scope

This plan covers:

- All application components: NestJS API (`apps/api`), NestJS Worker (processors inside `apps/api`), Python Forecast service (`apps/forecast`)
- All integration points: 4 live retailer scrapers (AEON, Jaya Grocer, Lotus, Mydin), Firebase FCM, MyKasih API, OpenDOSM parquet import
- All test levels: Unit, Integration, E2E, Performance, Security
- All user roles: Consumer, Staff, Manager, Admin
- Functional and non-functional requirements

**Out of scope**:

- Third-party library internals (vendor responsibility)
- Cloud infrastructure reliability (DevOps/cloud provider responsibility)
- Retailer website anti-scraping behaviour (external; mitigated by mocking in tests)

### 1.3 Test Team

| Role                   | Responsibility                                       |
|------------------------|------------------------------------------------------|
| QA Lead                | Test strategy, coverage targets, release sign-off    |
| QA Engineer (API)      | API test cases, integration testing                  |
| QA Engineer (Workers)  | Ingestion, alert, forecast processor test cases      |
| QA Automation Engineer | Test automation, CI/CD pipeline, fixtures            |
| Dev Leads              | Unit test development, test infrastructure           |

---

## 2. Test Objectives

### 2.1 Primary Objectives

1. **Verify requirements**: Confirm all functional requirements from FRS v2.0 are satisfied
2. **Detect defects**: Surface bugs before production release
3. **Achieve coverage**: >80% line coverage on core API services and BullMQ processors
4. **Validate workflows**: Confirm all user and admin workflows function end-to-end
5. **Performance validation**: Verify API meets <200ms (CRUD) / <500ms (comparison/recs) SLAs

### 2.2 Quality Goals

| Goal                  | Target                                | Measurement                   |
|-----------------------|---------------------------------------|-------------------------------|
| Code coverage         | >80% (core services + processors)     | Line coverage; critical paths 100% |
| Test pass rate        | 100% on release branch                | CI/CD gate                    |
| Defect escape rate    | <1% critical bugs to production       | Post-release incident tracker |
| API latency           | <200ms CRUD; <500ms comparison/recs   | p95 under load                |
| Security              | 0 critical vulnerabilities            | SAST/DAST scan results        |
| Ingestion match rate  | >85% auto-linked (fuzzy ≥0.80)        | Job run metrics               |

---

## 3. Test Scope

### 3.1 In Scope

**Functional testing** — 12 modules:

| # | Module                    | API Namespace         | Priority |
|---|---------------------------|-----------------------|----------|
| 1 | Authentication & Auth     | `/auth`, `/users`     | CRITICAL |
| 2 | Product Management        | `/products`, `/categories` | CRITICAL |
| 3 | Pricing & Price History   | `/current-prices`, `/price-histories`, `/price-predictions` | CRITICAL |
| 4 | Shopping Cart             | `/carts`, `/carts/items` | HIGH  |
| 5 | Spending Analytics        | `/spending`, `/spending-analytics` | HIGH |
| 6 | Price Alerts              | `/alert-rules`, `/alert-events` | HIGH |
| 7 | Recommendations Engine    | `/recommendations`    | HIGH     |
| 8 | Data Ingestion            | `/jobs`, `/discovered-products`, `/ingestion` | CRITICAL |
| 9 | Price Forecasting         | `/price-predictions` (Python worker) | HIGH |
| 10| Government Integration    | `/imports`, `/aid-programs`, `/aid-eligibility` | HIGH |
| 11| Admin Workflows           | `/approvals`, `/audit-logs`, `/jobs` | HIGH |
| 12| Mobile & Notifications    | `/device-tokens`, `/notifications` | HIGH |

**Approval workflow coverage** — 6 action types: `delete_product`, `delete_category`, `delete_user`, `edit_aid_program`, `trigger_ingestion`, `trigger_seed`

**Non-functional testing**:

- Performance (latency, throughput, cache hit rates)
- Security (RBAC, input validation, SAST/DAST, dependency scanning)
- Reliability (retry logic, stale job recovery, partial-success patterns)
- Scalability (10K concurrent users, 50M price history rows)
- Data integrity (ACID, unique constraints, append-only logs)

**Integration boundary testing**:

- NestJS API ↔ PostgreSQL 17
- NestJS API ↔ Redis 7.4 + BullMQ queues
- BullMQ processors (ingestion, alert, import) with full stack
- Python Prophet worker ↔ BullMQ `forecast` queue
- External APIs mocked: AEON (Playwright), Jaya/Lotus/Mydin (HTTP), Firebase FCM, MyKasih, OpenDOSM

### 3.2 Out of Scope

- Mobile client internals (React Native/Expo): GPS, barcode scanner, offline sync are client-side features; the API surface is tested, not the mobile app itself
- Retailer website scraping resilience against anti-bot changes (external)
- Firebase FCM delivery guarantees beyond the API call (Google responsibility)
- MyKasih API data accuracy (government responsibility)
- Kubernetes infrastructure reliability (DevOps responsibility)

---

## 4. Test Approach

### 4.1 Testing Levels

| Level             | Feedback Target | Scope                                                      | Frequency          |
|-------------------|-----------------|------------------------------------------------------------|--------------------|
| **Unit**          | <15 min         | Services, guards, processors in isolation; all deps mocked | Every commit       |
| **Integration**   | <20 min         | API + real PostgreSQL + real Redis; external APIs mocked   | Every PR           |
| **E2E**           | <30 min         | Full user journeys via HTTP; real DB + queue               | Pre-release        |
| **Performance**   | ~90 min         | Load, stress, spike at scale                               | Pre-major-release  |
| **Security**      | Continuous       | SAST every commit; DAST weekly                            | Continuous         |
| **Smoke**         | <5 min          | Health check + 2–3 critical flows post-deployment          | After every deploy |

### 4.2 Test Types and Tools

| Type            | Purpose                        | Tools                                       |
|-----------------|--------------------------------|---------------------------------------------|
| Unit            | Isolated code logic            | Jest + ts-jest (NestJS), pytest (Python)    |
| Integration     | Component interaction          | Jest + Supertest + real DB/Redis            |
| E2E             | Full workflow validation       | Supertest (API); Playwright (if web UI)     |
| Performance     | Load, stress, spike            | k6                                          |
| Security (SAST) | Static vulnerability scanning  | Semgrep                                     |
| Security (DAST) | Dynamic vulnerability scanning | OWASP ZAP                                   |
| Dependency scan | CVE detection                  | npm audit, pip-audit                        |
| Smoke           | Post-deploy sanity             | Health check endpoint + critical API calls  |

### 4.3 Automation Priority

| Phase | Content                                      | Target      |
|-------|----------------------------------------------|-------------|
| 1     | Unit tests — all 12 modules                  | Week 1      |
| 2     | Integration tests — critical API paths       | Weeks 2–3   |
| 3     | E2E tests — happy paths for all workflows    | Weeks 4–5   |
| 4     | Performance tests — baseline + load          | Week 6      |
| 5     | Security (SAST/DAST) — continuous pipeline   | Ongoing     |

**Manual testing** remains necessary for:
- Exploratory testing of edge cases in ingestion/approval flows
- Government data import (OpenDOSM parquet) verification
- FCM notification end-to-end validation with real devices

---

## 5. Test Environment

### 5.1 Local Development

**Stack**: Node.js 22 LTS, Python 3.12, PostgreSQL 17, Redis 7.4 (all via Docker Compose)

See [test-environment-setup.md](test-environment-setup.md) for full setup instructions.

### 5.2 CI/CD (GitHub Actions)

- PostgreSQL 17 and Redis 7.4 provided as GitHub Actions services
- Unit tests: <15 min target
- Integration tests: <20 min target
- E2E tests: <30 min target (run on staging branch)
- Full suite: <1 hour

### 5.3 Staging Environment

- Kubernetes deployment (multi-pod)
- PostgreSQL 17 with read replicas
- Redis cluster
- Sample data: ~50K products, ~1M price history records
- Real Firebase FCM integration (test project credentials)
- Real MyKasih API calls use test barcodes

### 5.4 Test Data

| Data Type              | Unit Tests  | Integration | E2E (Staging) |
|------------------------|-------------|-------------|---------------|
| Products               | Mocked      | 100         | 500           |
| Users (per role)       | Mocked      | 10          | 50            |
| Price history records  | Mocked      | 90 days     | 30 days       |
| Spending transactions  | Mocked      | 500         | 2,000         |
| Alert rules            | Mocked      | 50          | 200           |

Fixtures: `documentation/test/3-test-design/fixtures/` (users.json, products.json, listings.json)

---

## 6. Test Schedule

### 6.1 Phases

| Phase          | Duration  | Activities                                           | Entry Criteria             | Exit Criteria                 |
|----------------|-----------|------------------------------------------------------|----------------------------|-------------------------------|
| Unit Testing   | Week 1    | All 12 modules; services, guards, processors         | Code committed             | >80% coverage; all pass       |
| Integration    | Weeks 2–3 | API + DB, BullMQ processors, external mock APIs      | Unit tests pass            | Integration suite passes      |
| E2E            | Weeks 4–5 | Consumer workflows, admin workflows, alert/FCM flows | Integration passes         | All happy paths pass          |
| Performance    | Week 6    | Load (10K users), stress, spike, ingestion throughput| E2E passes                 | <200ms CRUD target met        |
| Regression     | Week 7    | Full suite re-run; no new failures                   | All prior phases pass      | QA sign-off; ready for release|

### 6.2 Milestones

| Day | Milestone                          | Target                       |
|-----|------------------------------------|------------------------------|
| 1   | Environment ready; fixtures loaded | Local + CI running           |
| 5   | Unit tests ≥80% coverage           | Core services tested         |
| 14  | Integration tests complete         | API + DB + queue verified    |
| 28  | E2E tests complete                 | All workflows pass           |
| 35  | Performance baseline passed        | SLA targets confirmed        |
| 42  | Release ready                      | QA sign-off obtained         |

---

## 7. Entry and Exit Criteria

### Unit Testing

**Entry**: Code committed; build artifact created

**Exit**: All unit tests pass; coverage ≥80% on modified files; no console errors; code review approved

### Integration Testing

**Entry**: Unit tests passing; PR created; external API mocks configured

**Exit**: All integration tests pass; no new failures vs baseline; DB consistency verified; PR approved and merged

### E2E Testing

**Entry**: Staging branch deployed and healthy; test data seeded

**Exit**: All happy path workflows pass; no critical open defects; performance baseline established; QA sign-off

### Production Release

**Entry**: All test phases complete; security scans clear; defect triage done

**Exit**: Code deployed; smoke tests pass; monitoring active; rollback plan documented

---

## 8. Test Deliverables

| Deliverable                 | Owner                 | Timing          |
|-----------------------------|-----------------------|-----------------|
| This Test Plan              | QA Lead               | Before testing  |
| Test Strategy               | QA Lead               | Before testing  |
| Test Cases (864 cases, 15 modules) | QA Engineers   | Before execution|
| Test Data Fixtures          | QA Automation         | Before testing  |
| Environment Setup Guide     | QA Automation         | Before testing  |
| Unit Test Coverage Report   | QA + Dev Leads        | Weekly          |
| Integration Test Report     | QA Engineer           | Weekly          |
| E2E Test Report             | QA Engineer           | Pre-release     |
| Performance Test Report     | QA Engineer           | Pre-release     |
| Defect Summary Report       | QA Lead               | Weekly + release|
| Release Sign-off Report     | QA Lead               | At release      |

---

## 9. Roles and Responsibilities

### QA Lead
- Owns overall test strategy, coverage gates, release sign-off
- Defines scope, reviews test cases, triages defects

### QA Engineer (API)
- Writes and executes test cases for Auth, Products, Pricing, Cart, Spending, Alerts, Recommendations, Admin
- Owns integration test suite

### QA Engineer (Workers)
- Writes and executes test cases for Ingestion, Forecast, Import, Alert processors
- Owns BullMQ job testing

### QA Automation Engineer
- Maintains CI/CD pipeline integration
- Manages test fixtures, seed scripts, Docker Compose test environments
- Owns k6 performance test scripts

### Development Leads
- Write and maintain unit tests for their modules
- Provide mock implementations for external dependencies
- Support integration test infrastructure

---

## 10. Risk Summary

| Risk                             | Level    | Primary Mitigation                               |
|----------------------------------|----------|--------------------------------------------------|
| External API failures (scrapers, FCM, MyKasih) | CRITICAL | Mock in all automated tests; real APIs only in E2E staging |
| Database performance at scale    | HIGH     | Load test at 50K products; index strategy enforced |
| Race conditions (concurrent jobs, approvals) | HIGH | Integration tests with concurrent threads; ACID transactions |
| Ingestion data quality           | HIGH     | Fuzzy threshold 0.80; discovered_products review flow |
| Security vulnerabilities         | CRITICAL | SAST on every commit; DAST weekly; dependency scan |
| Test coverage gaps               | MEDIUM   | CI gate at 80%; risk-based test prioritisation  |
| Approval workflow state bugs     | HIGH     | Test all 6 action types × 3 outcomes in integration tests |

See [risk-and-mitigation-plan.md](risk-and-mitigation-plan.md) for full risk register.

---

## 11. Defect Management

### Severity Levels

| Severity     | Definition                                          | Example                                    | Resolution SLA |
|--------------|-----------------------------------------------------|--------------------------------------------|----------------|
| **Critical** | System broken, data loss, security breach           | Login fails; price history corrupted       | Immediate      |
| **High**     | Feature not working; workaround may exist           | Alert notifications not delivered          | Within 24h     |
| **Medium**   | Feature partially working; workflow degraded        | Recommendation cache not invalidating      | Within 48h     |
| **Low**      | Minor issue; cosmetic; edge case                    | Typo in error message                      | Next sprint    |

### Defect Lifecycle

`Found → Logged → Triaged → In Progress → Ready for Test → Verified → Closed`

Critical bugs block release. High bugs must be resolved or formally acknowledged as known issues before release.

---

## 12. Quality Gates

| Gate              | Owner         | Criteria                                          | Blocks            |
|-------------------|---------------|---------------------------------------------------|-------------------|
| Unit Test Gate    | Dev Lead      | Coverage ≥80%; all tests pass                     | Merge to staging  |
| Integration Gate  | QA Lead       | All integration tests pass                        | Merge to staging  |
| E2E Gate          | QA Lead       | Happy paths pass; 0 critical open bugs            | Production deploy |
| Performance Gate  | QA Engineer   | <200ms CRUD; <500ms recs/comparison; <1% errors at 10K users | Production deploy |
| Security Gate     | QA Engineer   | 0 critical SAST/DAST findings; 0 critical CVEs    | Production deploy |

---

## Appendix A: Glossary

| Term          | Definition                                             |
|---------------|--------------------------------------------------------|
| BullMQ        | Redis-backed job queue used for ingestion, alert, forecast, import jobs |
| Drizzle ORM   | TypeScript ORM used for all PostgreSQL queries         |
| tsvector      | PostgreSQL full-text search column type used for product search |
| pg_trgm       | PostgreSQL trigram extension used for fuzzy product name matching |
| Prophet       | Facebook open-source time-series forecasting library (Python) |
| discovered_products | Table holding unmatched scraped items pending staff review |
| Promise.allSettled | Pattern used so one failing adapter/generator does not cancel others |
| source_batch_id | Field enabling idempotent re-import of OpenDOSM parquet files |

---

## Appendix B: References

- [1-requirements/functional-requirements-specification.md](../1-requirements/functional-requirements-specification.md)
- [1-requirements/quality-requirements-specification.md](../1-requirements/quality-requirements-specification.md)
- [1-requirements/approval-workflows-and-business-rules.md](../1-requirements/approval-workflows-and-business-rules.md)
- [test-strategy.md](test-strategy.md)
- [test-environment-setup.md](test-environment-setup.md)
- [risk-and-mitigation-plan.md](risk-and-mitigation-plan.md)
- [3-test-design/README.md](../3-test-design/README.md)

---

**Document Version**: 2.0
**Last Updated**: April 17, 2026
**Status**: Approved
