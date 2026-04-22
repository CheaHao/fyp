# ValueTrack Test Documentation

**Last Updated**: April 16, 2026  
**Status**: Active  
**Test Suite Scope**: 600+ test cases across 12 modules  
**Documentation Standard**: IEEE 829, ISO/IEC 29148

---

## Quick Navigation

### 📋 Planning & Requirements

- **[Implementation Plan](00-IMPLEMENTATION-PLAN.md)** — Overview of this documentation structure
- **[1-requirements/](1-requirements/README.md)** — What needs to be tested?
  - Functional Requirements Specification (FRS) — 600+ requirements across 12 modules
  - Quality Requirements Specification (QRS) — Performance, Security, Reliability, Scalability
  - Use Cases & User Stories
  - Approval Workflow Rules
- **[2-test-planning/](2-test-planning/README.md)** — How will we test?
  - Master Test Plan (IEEE 829)
  - Test Strategy & Approach
  - Test Environment Setup
  - Risk & Mitigation Plan

### 🧪 Test Design & Execution

- **[3-test-design/](3-test-design/README.md)** — Detailed test cases & scenarios
  - 600+ Test Cases organized by module (15 files)
  - Happy Path Scenarios (5 end-to-end workflows)
  - Approval Workflow Test Matrix
  - Test Data Strategy & Fixtures
- **[4-test-execution/](4-test-execution/README.md)** — Test results & metrics
  - Test Execution Reports (by date, phase, component)
  - Coverage Reports (line/branch coverage, trending)
  - Quality Metrics (pass rate, defect density)

### 🐛 Defect Management

- **[5-defects/](5-defects/README.md)** — Bug tracking & reporting
  - Defect Management Policy
  - Defect Report Template
  - Defect Reports (by date/phase)
  - Defect Trends & Analytics

### 📚 Reference & Tools

- **[6-reference/](6-reference/README.md)** — Templates, tools, guides
  - Testing Tools Guide (Jest, Supertest, Vitest, pytest, k6)
  - Testing Glossary & Terminology
  - Reusable Templates (test case, defect, execution report)
  - Setup Guides (local, CI/CD, Docker)
  - Best Practices & Principles

---

## System Overview

**ValueTrack** is a Malaysian price-tracking platform that helps consumers:

- Compare grocery/household product prices across 5 major retailers
- Track spending and receive price drop alerts
- Get personalized savings recommendations
- Check government subsidy eligibility

### Technology Stack

| Layer             | Technology                                        |
| ----------------- | ------------------------------------------------- |
| **API**           | NestJS 11, Drizzle ORM, PostgreSQL 17, Redis 7.4  |
| **Web**           | Next.js 15, React 19, TailwindCSS 4               |
| **Mobile**        | React Native / Expo SDK 52                        |
| **Forecast**      | Python 3.12, Prophet + ETS                        |
| **Data**          | PostgreSQL (15K+ products, 8.97M price histories) |
| **Queuing**       | BullMQ 5, Redis 7.4                               |
| **Notifications** | Firebase Cloud Messaging (FCM)                    |

---

## Test Coverage Summary

### By Module (600+ Test Cases)

| #   | Module                         | Cases    | Levels                              |
| --- | ------------------------------ | -------- | ----------------------------------- |
| 1   | Authentication & Authorization | 25-30    | Unit, Integration, E2E              |
| 2   | Product Management CRUD        | 40-50    | Unit, Integration, E2E, Performance |
| 3   | Pricing & History              | 35-45    | Unit, Integration, E2E, Performance |
| 4   | Shopping Cart                  | 30-40    | Unit, Integration, E2E              |
| 5   | Spending Tracker               | 25-35    | Unit, Integration, E2E              |
| 6   | Price Alerts                   | 40-50    | Unit, Integration, E2E, Performance |
| 7   | Recommendations Engine         | 50-60    | Unit, Integration, E2E, Performance |
| 8   | Data Ingestion                 | 60-80    | Unit, Integration, E2E, Performance |
| 9   | Forecast (ML)                  | 25-30    | Unit, Integration, E2E              |
| 10  | Government Integration         | 20-25    | Unit, Integration, E2E              |
| 11  | Admin Workflows                | 30-40    | Unit, Integration, E2E              |
| 12  | Mobile Features                | 30-40    | Unit, Integration, E2E              |
| 13  | Security Testing               | 30-40    | Unit, Integration, SAST/DAST        |
| 14  | Performance/Load               | 20-30    | Performance, Load testing           |
| 15  | Data Integrity                 | 30-40    | Integration, E2E                    |
|     | **TOTAL**                      | **~600** | **Multi-level**                     |

### By Test Level

- **Unit Tests**: 200-300 specs (services, guards, utilities)
- **Integration Tests**: 150-200 specs (API + DB, API + Redis, worker processes)
- **E2E Tests**: 80-120 specs (user workflows, admin workflows, notifications)
- **Performance Tests**: 20-30 specs (load testing, cache efficiency, query optimization)
- **Contract Tests**: 10-15 specs (retailer APIs, Firebase FCM, MyKasih)

---

## Key Features Tested

### Consumer Features

- ✅ Product browsing & search
- ✅ Price comparison across retailers
- ✅ Shopping cart management
- ✅ Spending tracking & analytics
- ✅ Price alerts & notifications
- ✅ Personalized recommendations (6 types)
- ✅ Government subsidy eligibility checking
- ✅ Mobile GPS store locator

### Admin/Staff Features

- ✅ Product catalog management (CRUD)
- ✅ Data ingestion workflows (5 retailers)
- ✅ Approval chains (Staff → Manager → Admin)
- ✅ Job monitoring & cancellation
- ✅ Discovered product review & approval
- ✅ Aid program management
- ✅ Audit logging & compliance

### Integrations Tested

- ✅ AEON Spresso (Playwright scraping)
- ✅ Jaya Grocer (Shopify API)
- ✅ Lotus (HTTP API)
- ✅ Mydin (GraphQL API)
- ✅ Firebase Cloud Messaging (FCM)
- ✅ MyKasih API (subsidy verification)
- ✅ OpenDOSM (government price data)

---

## Non-Functional Requirements

| Attribute           | Target                                                | Status                                    |
| ------------------- | ----------------------------------------------------- | ----------------------------------------- |
| **Performance**     | API: <200ms CRUD, <500ms recommendations              | Documented in QRS                         |
| **Scalability**     | 10K+ concurrent users, 50K+ products                  | Documented in QRS                         |
| **Reliability**     | 99.5% uptime, graceful degradation                    | Documented in QRS                         |
| **Security**        | JWT + RBAC, bcrypt hashing, SAST/DAST                 | Documented in QRS & Security module       |
| **Data Integrity**  | ACID compliance, unique constraints, append-only logs | Documented in QRS & Data Integrity module |
| **Maintainability** | >80% code coverage (core logic)                       | Coverage tracking in 4-test-execution/    |

---

## Document Standards & Format

All documents follow industry best practices:

- **[IEEE 829](https://ieeexplore.ieee.org/document/8327799)** — Test planning, design, and execution reporting
- **[ISO/IEC 29148](https://www.iso.org/standard/72089.html)** — Requirements specification framework
- **[ISTQB](https://www.istqb.org/)** — Testing terminology and best practices
- **Markdown** — All documents use consistent Markdown formatting for version control & collaboration

---

## Using This Documentation

### For QA/Testers

1. Start with [**Requirements**](1-requirements/README.md) to understand what to test
2. Review [**Test Strategy**](2-test-planning/test-strategy.md) to understand how to test
3. Use [**Test Cases**](3-test-design/README.md) to execute specific scenarios
4. Record results in [**Test Execution Reports**](4-test-execution/README.md)
5. Report defects in [**Defects folder**](5-defects/README.md)

### For Developers

1. Review [**Test Cases**](3-test-design/README.md) related to your module
2. Check [**Test Data Strategy**](3-test-design/test-data-strategy.md) for fixture setup
3. Follow [**Setup Guides**](6-reference/setup-guides/) to run tests locally
4. Review [**Best Practices**](6-reference/best-practices.md) before writing tests

### For Managers/Leads

1. Review [**Master Test Plan**](2-test-planning/master-test-plan.md) for schedule & milestones
2. Track [**Quality Metrics**](4-test-execution/README.md) for progress
3. Monitor [**Defect Trends**](5-defects/README.md) for quality signals
4. Review [**Risk & Mitigation**](2-test-planning/risk-and-mitigation-plan.md) for planning

---

## Folder Structure

```
documentation/test/
├── 00-IMPLEMENTATION-PLAN.md              Plan overview
├── README.md                              This file
│
├── 1-requirements/                        What needs to be tested?
│   ├── README.md
│   ├── functional-requirements-specification.md
│   ├── quality-requirements-specification.md
│   ├── use-cases-and-user-stories.md
│   └── approval-workflows-and-business-rules.md
│
├── 2-test-planning/                       How will we test?
│   ├── README.md
│   ├── master-test-plan.md
│   ├── test-strategy.md
│   ├── test-environment-setup.md
│   └── risk-and-mitigation-plan.md
│
├── 3-test-design/                         Test cases & scenarios
│   ├── README.md
│   ├── test-cases-by-module/              (15 files, 600+ cases)
│   ├── test-scenarios-happy-paths/        (5 end-to-end workflows)
│   ├── approval-workflow-test-matrix.md
│   ├── test-data-strategy.md
│   └── test-fixtures/                     (JSON sample data)
│
├── 4-test-execution/                      Test results
│   ├── README.md
│   ├── test-execution-reports/
│   ├── coverage-reports/
│   └── quality-metrics/
│
├── 5-defects/                             Bug tracking
│   ├── README.md
│   ├── defect-management-policy.md
│   └── defect-reports/
│
└── 6-reference/                           Tools & templates
    ├── README.md
    ├── testing-tools-guide.md
    ├── testing-glossary-and-terminology.md
    ├── best-practices.md
    ├── templates/                         (Reusable templates)
    └── setup-guides/                      (How-to guides)
```

---

## Quick Links

| Need                    | Link                                                            |
| ----------------------- | --------------------------------------------------------------- |
| Understand what to test | [FRS](1-requirements/functional-requirements-specification.md)  |
| Understand how to test  | [Test Strategy](2-test-planning/test-strategy.md)               |
| See all test cases      | [Test Cases](3-test-design/README.md)                           |
| Run tests locally       | [Setup Guide](6-reference/setup-guides/local-dev-test-setup.md) |
| Report a bug            | [Defect Template](5-defects/README.md)                          |
| Understand terminology  | [Glossary](6-reference/testing-glossary-and-terminology.md)     |
| Check test results      | [Execution Reports](4-test-execution/README.md)                 |

---

## Testing Phases

### Phase 1: Unit Testing

- Test individual services, guards, utilities in isolation
- Target coverage: >80% for core logic
- Duration: Continuous (every commit)

### Phase 2: Integration Testing

- Test services with real database and queue
- Verify data consistency and workflows
- Duration: On every PR

### Phase 3: E2E Testing

- Test complete user workflows (login → action → result)
- Test admin approval workflows
- Duration: Before release to staging

### Phase 4: Performance Testing

- Load testing with 10K+ products
- Concurrent user simulation
- Query optimization verification
- Duration: Before major releases

---

## Version Control

| Version | Date       | Changes                                       |
| ------- | ---------- | --------------------------------------------- |
| 1.0     | 2026-04-16 | Initial comprehensive documentation structure |

---

## Contact & Questions

- **Test Documentation Owner**: QA Lead
- **Questions about requirements?** → See [1-requirements/](1-requirements/README.md)
- **Questions about test cases?** → See [3-test-design/](3-test-design/README.md)
- **Questions about tools/setup?** → See [6-reference/](6-reference/README.md)

---

**Last Updated**: April 16, 2026 | **Status**: ✅ Active & Current
