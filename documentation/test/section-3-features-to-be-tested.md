# 3.0 Features to be Tested

The following features are within the scope of this test plan and will be exercised across unit, integration, and system test levels. Features are grouped by the six modules defined in Figure 1 and mapped to the functional requirements defined in section 1.4.

**Priority legend**: Critical — must pass before release; High — primary user value; Medium — supporting capability; Low — optional enhancement.

**Test level legend**: Unit — isolated service or pure function with all collaborators mocked; Integration — service plus its real collaborators (database, Redis, queues) within a single process; System — end-to-end flow spanning the web or mobile client, API, workers, and external services.

### Why a single feature can have more than one test level

Test levels are not mutually exclusive — each one answers a different question about the same feature and catches a different class of bug. A feature can pass every unit test and still break in production because the database column was renamed; it can pass unit and integration tests and still break because the mobile client sends a field as a string rather than a number. Assigning multiple levels plugs each of these gaps.

Using "Add item to cart" as an illustration:

| Level | Question it answers | Class of bug it catches |
| --- | --- | --- |
| Unit | Does the service produce the right output for given inputs, in isolation? | Logic errors — negative quantity accepted, wrong field copied, off-by-one |
| Integration | Do the service, controller, database, and auth guard work together correctly? | Schema mismatch, missing foreign key, guard not wired, transaction scope wrong |
| System | Does a real user on the web or mobile app see the item appear after tapping "Add"? | Client not calling the right endpoint, optimistic UI desync, token expiry breaking the flow |

The **test pyramid** principle applies: many fast unit tests, fewer integration tests, and even fewer system tests — each level costs more to run and maintain but catches a different class of bug. Most features are verified at unit plus one higher level; system coverage is reserved for critical user journeys.

A feature may warrant only one level when that level is the only one that is meaningful:

- **Unit only** — pure algorithmic logic with no external dependencies (e.g. multi-tag labelling over an in-memory list).
- **Integration only** — behaviours that exist purely at a boundary (e.g. a duplicate-email rejection enforced by a database unique constraint — nothing useful remains to unit test).
- **System only** — behaviours that manifest only end-to-end (e.g. browser or device compatibility).

---

## 3.1 Profile Management

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Email verification code generation and delivery | FR-PM-UR-01 | Web, Mobile | Unit, Integration, System | Critical |
| Email verification code validation | FR-PM-UR-02 | Web, Mobile | Unit, Integration | Critical |
| New account creation with hashed password | FR-PM-UR-03 | Web, Mobile | Unit, Integration, System | Critical |
| Duplicate email rejection on registration | FR-PM-UR-04 | Web, Mobile | Integration | Critical |
| Access and refresh token issuance on login | FR-PM-UR-05 | Web, Mobile | Unit, Integration, System | Critical |
| Password-reset token generation and delivery | FR-PM-AR-01 | Web, Mobile | Unit, Integration, System | Critical |
| Email enumeration protection on forgot-password | FR-PM-AR-02 | Web, Mobile | Integration | High |
| Password reset with valid token | FR-PM-AR-03 | Web, Mobile | Unit, Integration, System | Critical |
| Expired and mismatched reset token rejection | FR-PM-AR-04 | Web, Mobile | Unit, Integration | Critical |

## 3.2 Price Management

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Cart price comparison across nearby supermarkets | FR-PR-PC-01 | Web, Mobile | Unit, Integration, System | Critical |
| Geolocation filtering via haversine distance | FR-PR-PC-02 | Web, Mobile | Unit, Integration | High |
| Supermarket subset fulfilment evaluation | FR-PR-PC-03 | Web, Mobile | Unit, Integration | High |
| Per-item unit price and line total computation | FR-PR-PC-04 | Web, Mobile | Unit, Integration | High |
| Price history retrieval by product and date range | FR-PR-PH-01 | Web, Mobile | Integration, System | High |
| Daily-aggregated price retrieval | FR-PR-PH-02 | Web, Mobile | Integration, System | High |
| Bulk price history ingestion | FR-PR-PH-03 | API only | Integration | Medium |
| Role-restricted price history writes | FR-PR-PH-04 | API only | Integration | High |
| Forecast job enqueue and execution | FR-PR-PP-01 | Web, Mobile | Integration, System | Critical |
| Manager approval workflow for staff-triggered forecasts | FR-PR-PP-02 | Web only | Integration, System | High |
| Latest prediction retrieval per product | FR-PR-PP-03 | Web, Mobile | Integration, System | High |
| Horizon-specific prediction retrieval | FR-PR-PP-04 | Web, Mobile | Integration, System | High |
| Graceful forecast job stop | FR-PR-PP-05 | Web only | Integration | Medium |
| Alert rule creation with direction and threshold | FR-PR-PA-01 | Web, Mobile | Unit, Integration, System | High |
| Active alert rule limit enforcement | FR-PR-PA-02 | Web, Mobile | Integration | Medium |
| Automatic rule evaluation on price ingestion | FR-PR-PA-03 | Backend | Integration, System | Critical |
| Cooldown window suppression | FR-PR-PA-04 | Backend | Unit, Integration | High |
| Push and in-app alert delivery | FR-PR-PA-05 | Web, Mobile | Integration, System | High |
| Alert event history retrieval | FR-PR-PA-06 | Web, Mobile | Integration, System | Medium |

## 3.3 Cart Management

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Get-or-create cart per user | FR-CM-VC-01 | Web, Mobile | Integration, System | High |
| Add item to cart | FR-CM-VC-02 | Web, Mobile | Unit, Integration, System | High |
| Update cart item quantity | FR-CM-VC-03 | Web, Mobile | Unit, Integration, System | High |
| Remove single cart item | FR-CM-VC-04 | Web, Mobile | Integration, System | High |
| Clear all cart items | FR-CM-VC-05 | Web, Mobile | Integration | Medium |
| Cart ownership enforcement | FR-CM-VC-06 | Web, Mobile | Integration | Critical |
| Multi-store total cart cost computation | FR-CM-TC-01 | Web, Mobile | Unit, Integration, System | Critical |
| Cheapest option ranking and tie-break logic | FR-CM-TC-02 | Web, Mobile | Unit, Integration | High |
| Fewest-stops option ranking and tie-break logic | FR-CM-TC-03 | Web, Mobile | Unit, Integration | High |
| Multi-tag labelling for equally optimal options | FR-CM-TC-04 | Web, Mobile | Unit | Low |
| Radius-based store discovery | FR-CM-GD-01 | Web, Mobile | Unit, Integration, System | High |
| Nearest option ranking by total travel distance | FR-CM-GD-02 | Web, Mobile | Unit, Integration | High |
| Branch collapsing per supermarket | FR-CM-GD-03 | Web, Mobile | Unit | Medium |

## 3.4 Financial Aid Management

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Aid-eligible product listing by program | FR-FA-EI-01 | Web, Mobile | Integration, System | High |
| Eligible category retrieval | FR-FA-EI-02 | Web, Mobile | Integration | Medium |
| Unique eligibility enforcement per (program, product) | FR-FA-EI-03 | API only | Integration | Medium |
| Budget-constrained product recommendations | FR-FA-SG-01 | Web, Mobile | Unit, Integration, System | High |
| Ineligible product exclusion in guidance output | FR-FA-SG-02 | Web, Mobile | Unit, Integration | Critical |
| Reasoning string per recommendation | FR-FA-SG-03 | Web, Mobile | Unit, Integration | Medium |
| Aid-eligible supermarket listing by program | FR-FA-SL-01 | Web, Mobile | Integration, System | High |
| Unique eligibility enforcement per (program, supermarket) | FR-FA-SL-02 | API only | Integration | Medium |
| Optional expiry dates on supermarket eligibility | FR-FA-SL-03 | Web only | Integration | Medium |

## 3.5 Spendings Analytic Dashboard

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Monthly spending total retrieval | FR-SA-SV-01 | Web, Mobile | Integration, System | High |
| Cached analytics responses | FR-SA-SV-02 | Backend | Integration | Medium |
| Cache invalidation on spending writes | FR-SA-SV-03 | Backend | Integration | Medium |
| Spending breakdown by product category | FR-SA-SN-01 | Web, Mobile | Integration, System | High |
| Spending breakdown by store | FR-SA-SN-02 | Web, Mobile | Integration, System | High |
| Weekly and monthly spending trends | FR-SA-SN-03 | Web, Mobile | Integration, System | High |
| Consumer-scoped data access enforcement | FR-SA-SN-04 | Web, Mobile | Integration | Critical |
| Personalised recommendation generation (up to 8) | FR-SA-SR-01 | Web, Mobile | Unit, Integration, System | High |
| 30-day spending window constraint | FR-SA-SR-02 | Backend | Unit, Integration | Medium |
| Recommendation result cache | FR-SA-SR-03 | Backend | Integration | Low |
| Graceful generator failure handling | FR-SA-SR-04 | Backend | Unit, Integration | Medium |

## 3.6 Administrative Management

| Feature | Related Requirement(s) | Interface | Test Level | Priority |
| --- | --- | --- | --- | --- |
| Unauthenticated health endpoint reachability | FR-AM-HM-01 | Web only | Integration, System | High |
| Dependency status reporting (database, cache, queues) | FR-AM-HM-02 | Web only | Integration | High |
| Overall status classification (ok / degraded / down) | FR-AM-HM-03 | Web only | Unit, Integration | High |
| API uptime reporting | FR-AM-HM-04 | Web only | Integration | Low |
| Role-restricted product eligibility CRUD | FR-AM-IE-01 | Web only | Integration, System | Critical |
| Manager approval for staff eligibility changes | FR-AM-IE-02 | Web only | Integration, System | Critical |
| Batch eligibility sync with external aid registry | FR-AM-IE-03 | Web only | Integration, System | High |
| Sync summary payload reporting | FR-AM-IE-04 | Web only | Integration | Medium |
| Audit trail for product eligibility changes | FR-AM-IE-05 | Backend | Integration | High |
| Role-restricted supermarket eligibility CRUD | FR-AM-SE-01 | Web only | Integration, System | Critical |
| Manager approval for staff supermarket eligibility changes | FR-AM-SE-02 | Web only | Integration, System | Critical |
| Optional expiry on supermarket eligibility | FR-AM-SE-03 | Web only | Integration | Medium |
| Audit trail for supermarket eligibility changes | FR-AM-SE-04 | Backend | Integration | High |

---

## 3.7 Quality Attributes

The quality (non-functional) requirements defined in section 1.5 are also in scope. The following attribute groups will be verified:

| Quality Attribute | Scope | Test Level | Priority |
| --- | --- | --- | --- |
| Performance Efficiency | Pagination, caching TTLs, database pool limits, scraping timeouts | Integration, System | High |
| Security | Password hashing, token lifecycles, role guards, CORS, input validation, approval workflow | Unit, Integration, System | Critical |
| Reliability | Health endpoint, job retries and backoff, orphaned job recovery | Integration, System | High |
| Scalability | Queue isolation, forecast worker separation, horizontal scalability | Integration, System | High |
| Observability | Structured logging, audit logs, job lifecycle tracking | Integration | High |
| Compatibility | Node.js runtime, iOS and Android platforms, evergreen browsers | System | High |
| Data Integrity | Unique constraints, foreign keys, enum enforcement, transactional batch writes | Integration | Critical |
