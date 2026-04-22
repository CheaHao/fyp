I'll research the actual codebase to understand the system, then create a comprehensive plan for the test documentation. Let me explore the codebase structure.

Understand ValueTrack system architecture and features

Read [](file:///d%3A/dev/valuetrack/README.md)

Read [](file:///d%3A/dev/valuetrack/docs/architecture.md#1-1), lines 1 to 150

Read memory

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-data-models-complete.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-api-architecture.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-auth-system.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-scraping.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-web-admin-app.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-comparison-logic.md)

Read memory [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/repo/valuetrack-analytics-apis.md)

Created memory file [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/NDEyNDNlZDctNjc1MC00N2M0LTk1MDgtMjRkNjU0NzZhN2Jk/comprehensive-system-summary.md)

Read [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/chat-session-resources/41243ed7-6750-47c4-9508-24d65476a7bd/toolu_01Paj27CUb87f4jfAQ4o2L3y__vscode-1776315076588/content.txt)

Updated memory file [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/NDEyNDNlZDctNjc1MC00N2M0LTk1MDgtMjRkNjU0NzZhN2Jk/plan.md)

Now I'll create a comprehensive plan for industry-standard test documentation:

Updated memory file [](file:///c%3A/Users/cch/AppData/Roaming/Code/User/workspaceStorage/2a0e256c15a799b30e364cbc6215d8b2/GitHub.copilot-chat/memory-tool/memories/NDEyNDNlZDctNjc1MC00N2M0LTk1MDgtMjRkNjU0NzZhN2Jk/plan.md)

---

## Plan: Comprehensive Test Documentation for ValueTrack

**TL;DR**: Create industry-standard test documentation (IEEE 829 + ISO/IEC standards) covering 12 modules, 500+ test cases, functional/non-functional requirements, and organized into 6 main categories by testing phase. Structure mirrors the testing lifecycle: Requirements → Planning → Design → Execution → Defect tracking.

---

## **Folder Structure**

```
documentation/test/
├── 1-requirements/
│   ├── README.md
│   ├── functional-requirements-specification.md      (FRS — IEEE 829)
│   ├── quality-requirements-specification.md         (QRS — Performance, Security, Reliability)
│   ├── use-cases-and-user-stories.md
│   └── approval-workflows-and-business-rules.md
│
├── 2-test-planning/
│   ├── README.md
│   ├── master-test-plan.md                          (Scope, objectives, schedule, entry/exit criteria)
│   ├── test-strategy.md                             (Unit, Integration, E2E, Performance, Contract)
│   ├── test-environment-setup.md                    (Local, CI/CD, Docker, test data)
│   └── risk-and-mitigation.md
│
├── 3-test-design/
│   ├── README.md
│   ├── test-cases-by-module/                        (500+ test cases organized by feature)
│   │   ├── 1-authentication-authorization.md        (25-30 cases)
│   │   ├── 2-product-management-crud.md             (40-50 cases)
│   │   ├── 3-pricing-and-history.md                 (35-45 cases)
│   │   ├── 4-shopping-cart.md                       (30-40 cases)
│   │   ├── 5-spending-tracker.md                    (25-35 cases)
│   │   ├── 6-price-alerts.md                        (40-50 cases)
│   │   ├── 7-recommendations-engine.md              (50-60 cases)
│   │   ├── 8-data-ingestion-scraping.md             (60-80 cases)
│   │   ├── 9-forecast-ml-predictions.md             (25-30 cases)
│   │   ├── 10-government-integration.md             (20-25 cases)
│   │   ├── 11-admin-workflows-approvals.md          (30-40 cases)
│   │   ├── 12-mobile-specific-features.md           (30-40 cases)
│   │   ├── 13-security-testing.md                   (30-40 cases)
│   │   ├── 14-performance-load-testing.md           (20-30 cases)
│   │   └── 15-data-integrity-edge-cases.md          (30-40 cases)
│   ├── test-scenarios-happy-paths/
│   │   ├── user-shopping-flow.md
│   │   ├── admin-product-approval-flow.md
│   │   ├── price-alert-notification-flow.md
│   │   ├── ingestion-daily-cycle.md
│   │   └── recommendation-generation-flow.md
│   ├── approval-workflow-test-matrix.md             (Decision matrix for all approvals)
│   ├── test-data-strategy.md
│   └── test-fixtures/
│       ├── sample-products.json
│       ├── sample-users.json
│       ├── sample-prices.json
│       └── sample-retailers.json
│
├── 4-test-execution/
│   ├── README.md
│   ├── test-execution-reports/
│   │   ├── 2026-04-unit-tests.md
│   │   ├── 2026-04-integration-tests.md
│   │   ├── 2026-04-e2e-tests.md
│   │   └── [by date/phase/component]
│   ├── coverage-reports/
│   │   ├── coverage-summary.md
│   │   ├── coverage-by-module.md
│   │   └── [coverage data by component]
│   └── quality-metrics/
│       ├── test-metrics-dashboard.md
│       └── [metric trends by sprint]
│
├── 5-defects/
│   ├── README.md
│   ├── defect-management-policy.md
│   ├── defect-reports/
│   │   ├── 2026-04-defects.md
│   │   └── [defect reports by date/phase]
│   └── defect-trends.md
│
├── 6-reference/
│   ├── README.md
│   ├── testing-tools-guide.md                       (Jest, Supertest, Vitest, Playwright, pytest, k6)
│   ├── testing-glossary-and-terminology.md
│   ├── templates/
│   │   ├── test-case-template.md
│   │   ├── defect-report-template.md
│   │   ├── test-execution-report-template.md
│   │   └── requirements-document-template.md
│   ├── setup-guides/
│   │   ├── local-dev-test-setup.md
│   │   ├── ci-cd-test-integration.md
│   │   └── docker-test-environment.md
│   └── best-practices.md
│
└── README.md                                        (Main navigation & quick start)
```

---

## **Functional Requirements Specification (FRS) — 12 Modules**

| Module                                | Test Cases     | Key Features                                                                      |
| ------------------------------------- | -------------- | --------------------------------------------------------------------------------- |
| **1. Authentication & Authorization** | 25-30          | Login, JWT, 4 roles, approval guards, token expiration                            |
| **2. Product Management**             | 40-50          | CRUD, barcodes, categories, dietary tags, search, bulk ops                        |
| **3. Pricing & Price History**        | 35-45          | Current price tracking, unique constraints, deduplication, comparison             |
| **4. Shopping Cart**                  | 30-40          | Add/remove items, quantity, persistence, store comparison                         |
| **5. Spending Tracker**               | 25-35          | Record txns, line items, analytics, trends, exports                               |
| **6. Price Alerts**                   | 40-50          | Rules (above/below), 24h cooldown, FCM delivery, history                          |
| **7. Recommendations**                | 50-60          | 6 types (cheaper store, alt, optimal cart, drop timing, budget, aid), cache 10min |
| **8. Data Ingestion**                 | 60-80          | 5 retailer scrapers, barcode+fuzzy match, approval workflow, error retry          |
| **9. Forecast (ML)**                  | 25-30          | Prophet/ETS models, 7/14/30-day forecasts, confidence intervals                   |
| **10. Government Integration**        | 20-25          | MyKasih eligibility, aid programs, OpenDOSM CSV/Parquet import                    |
| **11. Admin Workflows**               | 30-40          | Approval chains, job monitoring, bulk ops, audit logs                             |
| **12. Mobile-Specific**               | 30-40          | GPS locator, FCM notifications, offline support, distance filtering               |
| **13. Security**                      | 30-40          | JWT validation, bcrypt, RBAC enforcement, SQL injection, rate limiting            |
| **14. Performance/Load**              | 20-30          | API response times, job throughput, cache efficiency, concurrent users            |
| **15. Data Integrity**                | 30-40          | FK constraints, unique constraints, append-only logs, atomicity, race conditions  |
|                                       | **~600 total** |                                                                                   |

---

## **Quality Requirements Specification (QRS) — Non-Functional Attributes**

| Attribute           | Target                                                                          | Test Approach                                                   |
| ------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **Performance**     | API: <200ms (CRUD), <500ms (recommendations); Ingestion: 5-30min/retailer       | Load testing, query optimization verification                   |
| **Scalability**     | Support 10K+ concurrent users, 50K+ products                                    | Load testing, connection pooling, queue throughput              |
| **Reliability**     | 99.5% uptime, graceful degradation, exponential backoff retries                 | Chaos testing, failure injection, retry verification            |
| **Security**        | JWT validation, bcrypt hashing, RBAC enforcement, zero PII leaks, rate limiting | SAST/DAST, vulnerability scans, penetration testing             |
| **Data Integrity**  | ACID compliance, unique constraints (current_prices), append-only logs          | Transaction testing, concurrency testing, constraint validation |
| **Maintainability** | >80% code coverage (core logic), <15min unit test suite                         | Coverage reports, test execution time tracking                  |

---

## **Test Suite Breakdown** (by Level)

```
├── Unit Tests (200-300 specs)
│   ├── API services: product, pricing, cart, alert, recommendation, auth
│   ├── Guards & interceptors
│   ├── Worker processors (NestJS)
│   └── Python forecast logic
│
├── Integration Tests (150-200 specs)
│   ├── API + PostgreSQL (real DB, mocked externals)
│   ├── API + Redis (queue operations)
│   ├── Worker + Database + Queue
│   └── External APIs mocked (Firebase, MyKasih, retailers)
│
├── E2E Tests (80-120 specs)
│   ├── User workflows: login → cart → compare → spend
│   ├── Admin workflows: product upload → approval → scrape
│   ├── Notification flows: alert trigger → FCM
│   └── Mobile flows: GPS, notifications
│
├── Performance Tests (20-30 specs)
│   ├── Price comparison (10K+ products)
│   ├── Recommendation generation (cache efficiency)
│   ├── Ingestion cycle (5 retailers in parallel)
│   └── Concurrent user load
│
└── Contract Tests (10-15 specs)
    ├── Retailer API schemas
    ├── Firebase FCM schema
    └── MyKasih API contract
```

---

## **Key Documents by Category**

**1-requirements/**

- **FRS**: 12 modules × 40-50 requirements = ~600 functional requirements
  - Format: Requirement ID | Feature | Description | Acceptance Criteria | Traceability
- **QRS**: Performance, scalability, security, reliability, maintainability targets
- **Use Cases**: 20-30 user/admin workflows
- **Approval Workflows**: Decision matrix for Staff → Manager → Admin sign-offs

**2-test-planning/**

- **Master Test Plan**: Scope, objectives, approach, schedule (phases: Unit → Integration → E2E → Perf), entry/exit criteria, risks
- **Test Strategy**: Which tests run where (CI/CD gates per level)
- **Test Environment**: PostgreSQL 17, Redis 7.4, Docker Compose, test database setup
- **Risk Plan**: Identify blockers (e.g., retailer API breakage) + mitigations

**3-test-design/**

- **Test Cases**: 600 cases organized in 15 markdown files (authentication, products, pricing, etc.)
  - Format: ID | Title | Module | Priority | Pre-conditions | Steps | Expected Results | Test Data
  - Example: `AUTH-001 | Invalid login should return 401 | Auth | Critical | User exists | POST /login with wrong password | 401 + error message`
- **Happy Path Scenarios**: 5-10 end-to-end user/admin flows
- **Approval Test Matrix**: All possible approval chains with expected outcomes
- **Test Data Strategy**: Sample products, users, prices, retailers + fixture generation
- **Test Fixtures**: JSON files for database seeding

**4-test-execution/**

- **Execution Reports**: By date, by phase (unit/integration/E2E), pass/fail/skip counts
- **Coverage Reports**: Line/branch coverage by module, trending over time
- **Quality Metrics**: Test pass rate, defect density, cycle time

**5-defects/**

- **Defect Policy**: Severity (Critical/High/Medium/Low), lifecycle, escalation
- **Defect Reports**: Per bug (ID, title, severity, steps to reproduce, actual vs. expected, status)
- **Trends**: Defect density, escape rate (bugs found in prod vs. test)

**6-reference/**

- **Testing Tools**: Jest/ts-jest config, Supertest usage, Vitest, Playwright, pytest, k6 load testing
- **Glossary**: Unit, Integration, E2E, SAST, DAST, coverage %, etc.
- **Templates**: Reusable markdown for test cases, defects, execution reports
- **Setup Guides**: How to run tests locally, in Docker, in CI/CD
- **Best Practices**: Code coverage targets, test naming, DRY principles

---

## **Test Case Example (from 8-data-ingestion-scraping.md)**

```
## INGESTION-001: AEON Scrape Successfully Matches Product by Barcode

**Priority**: Critical
**Module**: Data Ingestion
**Type**: Integration

**Pre-conditions**:
- AEON scraper is configured
- Product "Coca Cola 330ml" exists in DB with barcode "1234567890"
- Redis queue is running
- PostgreSQL test database seeded

**Steps**:
1. Admin triggers "Scrape AEON" via web UI
2. Worker fetches AEON website via Playwright
3. Extracts 100 items with barcodes
4. For item "Coca Cola", barcode match finds existing product
5. Upsert current_price: AEON store, RM 3.50
6. Append price_history record
7. Update search index

**Expected Results**:
- ✅ Job marked as SUCCESS
- ✅ current_prices has entry: listing_id=AEON-coca-cola, price=3.50
- ✅ price_histories has new record (date=today, price=3.50)
- ✅ Search index updated (queryable by barcode)
- ✅ Audit log has entry: source=AEON, timestamp=now

**Test Data**:
- See fixtures/sample-products.json (Coca Cola entry)
- See fixtures/sample-retailers.json (AEON entry)

**Related Requirements**: FRS-8.2, FRS-8.3 (barcode matching)
```

---

## **Test Coverage Estimates**

| Component       | Unit     | Integration | E2E     | Performance | Total    |
| --------------- | -------- | ----------- | ------- | ----------- | -------- |
| Authentication  | 15       | 8           | 3       | -           | 26       |
| Products        | 25       | 15          | 5       | 2           | 47       |
| Pricing         | 20       | 15          | 4       | 3           | 42       |
| Carts           | 18       | 12          | 5       | 2           | 37       |
| Spending        | 15       | 10          | 3       | 1           | 29       |
| Alerts          | 25       | 18          | 6       | 2           | 51       |
| Recommendations | 30       | 20          | 8       | 4           | 62       |
| Ingestion       | 35       | 28          | 10      | 3           | 76       |
| Forecast        | 15       | 10          | 3       | 2           | 30       |
| Government APIs | 12       | 8           | 2       | -           | 22       |
| Admin Workflows | 20       | 15          | 8       | 1           | 44       |
| Mobile          | 15       | 10          | 8       | 2           | 35       |
| Security        | 18       | 12          | 5       | -           | 35       |
| Data Integrity  | 20       | 20          | -       | -           | 40       |
| **Total**       | **~278** | **~181**    | **~69** | **~22**     | **~550** |

---

## **Approval Workflow Test Matrix** (Admin-specific)

| Operation                  | Requester Role             | Approver Role   | Expected Outcome       | Test Cases         |
| -------------------------- | -------------------------- | --------------- | ---------------------- | ------------------ |
| Create Product             | Staff                      | Manager         | Pending approval shown | 2 (approve/reject) |
| Delete Product             | Staff                      | Admin           | Pending approval shown | 2                  |
| Trigger Scrape             | Staff                      | Manager         | Job queued             | 2                  |
| Import OpenDOSM            | Staff                      | Manager         | Batch created          | 2                  |
| Block Retailer Scrape      | Manager                    | N/A (immediate) | Queue cancelled        | 1                  |
| Approve Discovered Product | Staff discovers via scrape | Manager         | Product created        | 3                  |

---

## **Relevant Files to Modify/Create**

- `documentation/test/README.md` — Main navigation
- `documentation/test/1-requirements/functional-requirements-specification.md` — Core FRS document
- `documentation/test/1-requirements/quality-requirements-specification.md` — Core QRS document
- `documentation/test/2-test-planning/master-test-plan.md` — IEEE 829 test plan
- `documentation/test/3-test-design/test-cases-by-module/` — 15 markdown files with ~600 test cases
- `documentation/test/3-test-design/approval-workflow-test-matrix.md` — Admin approval test decisions
- `documentation/test/6-reference/testing-tools-guide.md` — Tools configuration guide
- `documentation/test/6-reference/templates/test-case-template.md` — Reusable template

---

## **Verification**

Once documentation is complete:

1. **Completeness**: All 12 modules have 40+ test cases defined; total ≥550 test cases across all levels
2. **Traceability**: Every test case references ≥1 functional requirement (FRS-X.Y)
3. **Cross-reference**: Every approval workflow decision in admin workflows has a test case in approval matrix
4. **Coverage alignment**: Test metrics in execution reports show coverage ≥80% for core services
5. **Searchability**: All documents use consistent ID schemes (AUTH-001, PROD-025, etc.) for cross-linking

---

## **Further Considerations**

1. **Test Data Volume**: Should test fixtures include edge cases (50K products, 1M price histories) for performance tests, or separate performance test data? → **Recommendation**: Keep functional fixtures small; create separate performance datasets for load testing

2. **Test Automation Priority**: Which test cases should be automated first (Unit → Integration → E2E)? → **Recommendation**: Automation in phases: Phase 1 (Unit + Integration for core auth/products), Phase 2 (E2E + Ingestion), Phase 3 (Performance + Security)

3. **Mobile Testing Scope**: Should mobile tests be automated (Detox/Maestro) or manual smoke tests? → **Recommendation**: Start with manual + critical path E2E (Expo Testing Library), add device testing later with Detox

---

**Ready to proceed with creating the actual documentation files, or would you like to adjust the structure/scope first?**
