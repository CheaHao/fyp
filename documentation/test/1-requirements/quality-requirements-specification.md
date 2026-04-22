# Quality Requirements Specification (QRS)

**Document Type**: Non-Functional Requirements
**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved
**Scope**: ValueTrack — Performance, Security, Reliability, Scalability, Maintainability

---

## Executive Summary

This document specifies non-functional (quality) requirements for ValueTrack across five attributes:

- **Performance** — API response times, worker throughput, caching targets
- **Security** — Authentication, encryption, RBAC, vulnerability scanning
- **Reliability** — Uptime, job retry, error handling, data consistency
- **Scalability** — Concurrent users, data volume, horizontal scaling
- **Maintainability** — Code coverage, observability, code quality

All requirements reflect what is actually implemented or directly achievable from the current codebase architecture.

---

## 1. Performance Requirements

### API Response Times

| Endpoint Type                       | Target   | Measurement     | Priority |
|-------------------------------------|----------|-----------------|----------|
| CRUD operations (GET/POST/PUT/PATCH)| <200ms   | p95             | CRITICAL |
| Product search (tsvector, 15K prods)| <200ms   | p95             | CRITICAL |
| Price comparison (multi-retailer)   | <500ms   | p95             | CRITICAL |
| Recommendations (6 types, cached)   | <500ms   | p95             | HIGH     |
| Analytics / trend aggregations      | <1,000ms | p95             | HIGH     |
| Bulk operations (100+ items)        | <5,000ms | Total           | MEDIUM   |

### Database Query Performance

| Query Type                          | Target  | Notes                                       | Priority |
|-------------------------------------|---------|---------------------------------------------|----------|
| Product lookup by ID                | <10ms   | Primary key index                           | CRITICAL |
| Product lookup by barcode           | <10ms   | Index on `products.barcode`                 | CRITICAL |
| Current prices for product          | <50ms   | 1–4 rows from active retailers              | CRITICAL |
| Price history range query           | <100ms  | Index on `(product_listing_id, observed_at)`| HIGH     |
| Spending analytics (monthly)        | <300ms  | Aggregation over `spending_items`           | HIGH     |
| Full-text search                    | <200ms  | PostgreSQL tsvector + GIN index             | CRITICAL |

### Worker / Job Performance

| Job Type                    | Target Duration | Scale                     | Priority |
|-----------------------------|-----------------|---------------------------|----------|
| AEON Scraper (Playwright)   | <20 min         | ≥100 items per run        | CRITICAL |
| Jaya Grocer Scraper (HTTP)  | <5 min          | ≥100 items per run        | CRITICAL |
| Lotus Scraper (HTTP)        | <5 min          | ≥100 items per run        | CRITICAL |
| Mydin Scraper (GraphQL)     | <10 min         | ≥100 items per run        | CRITICAL |
| All scrapers (parallel)     | <30 min         | All 4 running together    | CRITICAL |
| Prophet forecast generation | <60 min         | All active products       | HIGH     |
| Alert evaluation job        | <5 min          | All active alert_rules    | CRITICAL |
| Recommendation generation   | <500ms          | Per user (cached 10 min)  | HIGH     |
| OpenDOSM price import       | <20 min         | ~756 items per parquet    | MEDIUM   |

### Caching Targets

| Cache Entry                  | TTL     | Hit Rate Goal | Implementation         | Priority |
|------------------------------|---------|---------------|------------------------|----------|
| Recommendations (per user)   | 10 min  | >80%          | Redis                  | HIGH     |
| Prophet forecasts (per prod) | 24h     | >90%          | Stored in DB; not Redis| MEDIUM   |
| Alert cooldown tracking      | Per rule| N/A           | `alert_events` table   | HIGH     |
| Session / JWT                | 15 min  | N/A           | Stateless; no cache    | CRITICAL |

### QRS-PERF Requirements

| ID       | Requirement          | Target                          | Priority |
|----------|----------------------|---------------------------------|----------|
| PERF-001 | API cold load        | <3s to first response           | CRITICAL |
| PERF-002 | Database connections | Max 50 pooled connections       | HIGH     |
| PERF-003 | N+1 queries          | Zero N+1 patterns in codebase   | CRITICAL |
| PERF-004 | Index coverage       | All frequently filtered columns indexed | HIGH |
| PERF-005 | Job queue throughput | ≥1,000 jobs/hour via BullMQ    | HIGH     |
| PERF-006 | Memory per instance  | <2 GB per NestJS API instance   | MEDIUM   |
| PERF-007 | Rate limiting        | 100 req/min per user (API throttle) | MEDIUM |
| PERF-008 | Scraper rate limit   | 1 request per 2s per hostname (p-queue) | HIGH |

---

## 2. Security Requirements

### Authentication & Authorization

| Requirement              | Implementation Detail                                            | Priority |
|--------------------------|------------------------------------------------------------------|----------|
| JWT authentication       | All protected routes use JwtAuthGuard (Passport JWT strategy)   | CRITICAL |
| Access token TTL         | 15 minutes (900s); configurable via env                         | CRITICAL |
| Refresh token TTL        | 7 days (604800s); configurable via env                          | CRITICAL |
| Password hashing         | bcrypt with cost factor 12                                       | CRITICAL |
| Password strength        | Enforced at registration (min length + character classes)        | HIGH     |
| Role-based access control| 4 roles: consumer (0), staff (1), manager (2), admin (3)        | CRITICAL |
| Permission enforcement   | `@Roles()` decorator + `RolesGuard` on all sensitive endpoints  | CRITICAL |
| Email verification       | 6-digit code, Redis-stored hash, 10-min TTL                     | HIGH     |

**Not implemented**: Token blacklist on logout (reliant on expiry), account lockout after failed attempts, OAuth2, MFA.

### Data Protection

| Requirement          | Implementation Detail                                            | Priority |
|----------------------|------------------------------------------------------------------|----------|
| HTTPS / TLS          | All traffic over TLS 1.2+ (enforced at infra layer)             | CRITICAL |
| Secret management    | DB passwords, API keys, JWT secret via environment variables / Kubernetes secrets | CRITICAL |
| API key protection   | API keys stored hashed; never logged                            | CRITICAL |
| PII logging          | No passwords, tokens, or PII in application logs                | HIGH     |

### Vulnerability Prevention

| Threat                      | Prevention                                               | Priority |
|-----------------------------|----------------------------------------------------------|----------|
| SQL injection               | Parameterized queries via Drizzle ORM                    | CRITICAL |
| XSS                         | Input validation on all user-supplied fields             | CRITICAL |
| CSRF                        | Stateless JWT (not cookie-based); CORS origin whitelist  | HIGH     |
| Dependency vulnerabilities  | `npm audit` + Snyk scanning in CI/CD pipeline            | HIGH     |
| Broken authentication       | JWT validated on every request via guard                 | CRITICAL |

### QRS-SEC Requirements

| ID      | Requirement          | Detail                                                        | Priority |
|---------|----------------------|---------------------------------------------------------------|----------|
| SEC-001 | SAST scanning        | Semgrep on every PR/commit                                    | HIGH     |
| SEC-002 | DAST scanning        | OWASP ZAP against staging monthly                            | MEDIUM   |
| SEC-003 | Dependency audit     | npm audit weekly; critical CVEs patched within 24h            | HIGH     |
| SEC-004 | Secret scanning      | No secrets committed to Git                                   | CRITICAL |
| SEC-005 | Input validation     | All user inputs validated against schema (class-validator)    | CRITICAL |
| SEC-006 | HTTPS enforcement    | HTTP → HTTPS redirect at load balancer                        | CRITICAL |
| SEC-007 | Rate limiting        | Throttle guard at API layer (100 req/min)                    | HIGH     |

---

## 3. Reliability Requirements

### Uptime & Availability

| Component          | Target | Measurement                             | Priority |
|--------------------|--------|-----------------------------------------|----------|
| NestJS API         | 99.5%  | Monthly                                 | CRITICAL |
| PostgreSQL          | 99.9%  | With replication + failover             | CRITICAL |
| Redis              | 99%    | With persistence; fallback to DB if miss| HIGH     |

### Error Handling

| Scenario              | Behaviour                                                          | Priority |
|-----------------------|--------------------------------------------------------------------|----------|
| Database unavailable  | API returns 503; BullMQ jobs queued for retry                      | CRITICAL |
| External API timeout  | 30s timeout enforced; BullMQ retries with backoff                  | HIGH     |
| Cache miss            | Fetch from DB; populate cache; no error exposed to user            | HIGH     |
| Invalid input         | 400 Bad Request with structured validation error                   | CRITICAL |
| Unauthorized          | 401 Unauthorized                                                   | CRITICAL |
| Forbidden             | 403 Forbidden                                                      | CRITICAL |
| Not found             | 404 Not Found                                                      | CRITICAL |
| Rate limited          | 429 Too Many Requests with Retry-After header                      | HIGH     |
| Unhandled exception   | 500 Internal Server Error; stack trace logged server-side only     | CRITICAL |

### Job Reliability

| Requirement      | Detail                                                             | Priority |
|------------------|--------------------------------------------------------------------|----------|
| Retry logic      | BullMQ configurable retry with exponential backoff                 | HIGH     |
| Max retries      | Configurable per queue; failed jobs visible in `job_runs`          | HIGH     |
| Partial success  | `Promise.allSettled` on scraper adapters; one failure ≠ abort all | HIGH     |
| Job idempotency  | `source_batch_id` prevents duplicate price history inserts         | CRITICAL |
| Stale job recovery| Orphaned `running` jobs marked `stopped` on next job activation  | HIGH     |
| Stop mechanism   | Admin/manager can stop any running job via Redis key               | HIGH     |

### Data Consistency

| Requirement           | Detail                                                             | Priority |
|-----------------------|--------------------------------------------------------------------|----------|
| ACID transactions     | PostgreSQL transactions for all write operations                   | CRITICAL |
| Foreign key constraints| Enforced at DB level across all tables                            | CRITICAL |
| Unique constraints    | `current_prices` unique per listing; `carts` unique per user       | CRITICAL |
| Append-only logs      | `price_histories` and `audit_logs` are never updated or deleted    | CRITICAL |

### QRS-REL Requirements

| ID      | Requirement           | Detail                                                    | Priority |
|---------|-----------------------|-----------------------------------------------------------|----------|
| REL-001 | Health check          | `GET /health` returns 200; checks API + DB + Redis        | CRITICAL |
| REL-002 | Graceful shutdown     | NestJS waits for in-flight requests before shutdown       | HIGH     |
| REL-003 | Readiness probe       | `/health` checks database + cache connectivity            | CRITICAL |
| REL-004 | Timeouts              | All external HTTP calls have explicit timeout (<30s)      | CRITICAL |
| REL-005 | Error monitoring      | Errors surfaced via structured logs; Sentry/equivalent    | HIGH     |
| REL-006 | Alert thresholds      | Alert if error rate >1% or p95 latency >1s               | HIGH     |

---

## 4. Scalability Requirements

### Concurrent User Support

| Scenario              | Target    | Priority |
|-----------------------|-----------|----------|
| Concurrent active users| 10,000   | HIGH     |
| Daily active users    | 100,000   | HIGH     |
| Total registered users| 1,000,000 | MEDIUM   |

### Data Volume

| Data Type               | Current          | Year 1 Target | Priority |
|-------------------------|------------------|---------------|----------|
| Products                | ~15,000          | 50,000        | MEDIUM   |
| Price history records   | ~8.97M (OpenDOSM)| 50M+          | HIGH     |
| Spending transactions   | —                | 1M            | MEDIUM   |
| Users                   | —                | 500K          | MEDIUM   |

### Horizontal Scalability

| Component     | Strategy                                              | Priority |
|---------------|-------------------------------------------------------|----------|
| NestJS API    | Stateless (JWT); load-balanced across multiple instances | CRITICAL |
| PostgreSQL    | Read replicas for analytics; write to primary         | HIGH     |
| Redis         | Cluster mode for horizontal scaling                   | HIGH     |
| BullMQ workers| Worker instances scale independently                  | HIGH     |
| Python forecast| Horizontal scaling via multiple consumer instances   | MEDIUM   |

### QRS-SCALE Requirements

| ID        | Requirement        | Detail                                                    | Priority |
|-----------|--------------------|-----------------------------------------------------------|----------|
| SCALE-001 | Auto-scaling       | Kubernetes HPA on CPU/memory (target 70%)                 | HIGH     |
| SCALE-002 | Pod disruption     | Min 2 API replicas available during rolling updates        | HIGH     |
| SCALE-003 | DB read replicas   | PostgreSQL replicas for read-heavy analytics queries       | HIGH     |
| SCALE-004 | Load testing       | System load-tested at 10K concurrent users pre-release     | HIGH     |

---

## 5. Maintainability Requirements

### Code Coverage Targets

| Module                    | Target | Priority |
|---------------------------|--------|----------|
| API services (core logic) | >80%   | CRITICAL |
| Repositories / ORM layer  | >85%   | HIGH     |
| Guards & interceptors     | >90%   | CRITICAL |
| BullMQ processors (workers)| >75%  | HIGH     |
| Python forecast service   | >70%   | HIGH     |
| Utilities & helpers       | >80%   | MEDIUM   |

### Test Suite Performance

| Suite               | Target   | Priority |
|---------------------|----------|----------|
| Unit tests          | <15 min  | HIGH     |
| Integration tests   | <20 min  | HIGH     |
| E2E tests           | <30 min  | HIGH     |
| Full suite (all)    | <1 hour  | MEDIUM   |

### Logging & Observability

| Requirement             | Detail                                                               | Priority |
|-------------------------|----------------------------------------------------------------------|----------|
| Structured logging      | All logs in JSON format with timestamp, level, service, message      | HIGH     |
| Request logging         | Every API request logged: method, path, status, latency, userId      | CRITICAL |
| Error logging           | Full stack trace logged server-side; never exposed to client         | CRITICAL |
| Job progress            | `job_runs` + `job_logs` tables capture all BullMQ job lifecycle      | HIGH     |
| Slow query logging      | DB queries >500ms logged                                             | HIGH     |
| No PII in logs          | Passwords, tokens, and user PII masked/excluded from logs            | CRITICAL |
| Log retention           | Logs retained ≥90 days in centralized system                         | MEDIUM   |

### Code Quality

| Requirement     | Detail                                              | Priority |
|-----------------|-----------------------------------------------------|----------|
| Linting         | ESLint + Prettier; zero warnings policy             | HIGH     |
| Type safety     | TypeScript strict mode enabled (NestJS); Python typed | CRITICAL |
| API docs        | OpenAPI/Swagger auto-generated from NestJS decorators| HIGH    |
| Code review     | All changes reviewed by ≥1 engineer before merge    | CRITICAL |

### QRS-MAINT Requirements

| ID        | Requirement        | Detail                                                    | Priority |
|-----------|--------------------|-----------------------------------------------------------|----------|
| MAINT-001 | Code review        | ≥1 reviewer approval required on all PRs                  | CRITICAL |
| MAINT-002 | Dependency updates | Monthly updates; security patches within 24h              | HIGH     |
| MAINT-003 | Runbooks           | Documented procedures for ingestion failures, forecast failures, job recovery | HIGH |
| MAINT-004 | Metrics dashboard  | Real-time metrics visible in admin job monitor            | MEDIUM   |

---

## Quality Metrics & Thresholds

| Metric                | Green      | Yellow       | Red         | Action               |
|-----------------------|------------|--------------|-------------|----------------------|
| API error rate        | <0.1%      | 0.1–1%       | >1%         | Page on-call         |
| API latency (p95)     | <200ms     | 200–500ms    | >500ms      | Investigate          |
| Test coverage         | >80%       | 70–80%       | <70%        | Fail CI/CD           |
| Test pass rate        | 100%       | 95–100%      | <95%        | Fail CI/CD           |
| Security issues (SAST)| 0 critical | 1–5 critical | >5 critical | Fail CI/CD           |
| DB uptime             | 99.9%      | 99–99.9%     | <99%        | Incident postmortem  |
| Job success rate      | >99%       | 98–99%       | <98%        | Investigate failures |
| Ingestion match rate  | >85%       | 75–85%       | <75%        | Review fuzzy matcher |

---

## Non-Functional Acceptance Criteria

All must be satisfied before production release:

- **Performance**: CRUD <200ms, comparison <500ms at p95; scrapers complete in <30 min total
- **Security**: SAST/DAST pass with zero critical findings; no secrets committed; bcrypt cost ≥12
- **Reliability**: Stale job recovery working; job retry proven; 99.5% API uptime target
- **Scalability**: Load test passes at 10K concurrent users; horizontal scaling verified
- **Maintainability**: Code coverage >80% on core modules; all tests pass in CI/CD

---

**Document Version**: 2.0
**Last Updated**: April 17, 2026
**Status**: Approved
