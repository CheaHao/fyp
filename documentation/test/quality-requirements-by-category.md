# 1.5 Quality Requirements

Quality (non-functional) requirements are grouped by ISO/IEC 25010 quality characteristics. Each requirement reflects a constraint or target that is already enforced in the ValueTrack codebase.

**Priority legend**: Critical — breach causes data loss, outage, or security incident; High — user-visible degradation; Medium — supporting quality attribute; Low — nice-to-have.

## Table of Contents

| Section | Category | ID Range | Count |
| --- | --- | --- | --- |
| [1.5.1](#151-performance-efficiency) | Performance Efficiency | QR-PE-01 … QR-PE-06 | 6 |
| [1.5.2](#152-security) | Security | QR-SE-01 … QR-SE-10 | 10 |
| [1.5.3](#153-reliability) | Reliability | QR-RE-01 … QR-RE-06 | 6 |
| [1.5.4](#154-scalability) | Scalability | QR-SC-01 … QR-SC-04 | 4 |
| [1.5.5](#155-usability) | Usability | QR-US-01 … QR-US-03 | 3 |
| [1.5.6](#156-maintainability) | Maintainability | QR-MA-01 … QR-MA-04 | 4 |
| [1.5.7](#157-observability) | Observability | QR-OB-01 … QR-OB-04 | 4 |
| [1.5.8](#158-compatibility) | Compatibility | QR-CO-01 … QR-CO-04 | 4 |
| [1.5.9](#159-data-integrity) | Data Integrity | QR-DI-01 … QR-DI-05 | 5 |
| **Total** | — | — | **46** |

---

## 1.5.1 Performance Efficiency

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-PE-01 | Performance Efficiency | The API shall paginate list endpoints to bound response payload size | Default page size is 20 records; caller may override up to the documented maximum | High |
| QR-PE-02 | Performance Efficiency | The API shall cache spending analytics responses in Redis to reduce database load | Analytics results served from cache within a 5-minute TTL; cache invalidated on writes | High |
| QR-PE-03 | Performance Efficiency | The API shall cache spending recommendations in Redis to absorb repeated requests | Recommendations served from cache within a 10-minute TTL | Medium |
| QR-PE-04 | Performance Efficiency | The database shall use a bounded connection pool to prevent resource exhaustion | Pool size capped at 20 connections; idle timeout 30 s; connection timeout 5 s | High |
| QR-PE-05 | Performance Efficiency | The scraping worker shall enforce a navigation timeout on external retailer pages | Navigation timeout set to 45 s; jobs abort and retry on timeout | Medium |
| QR-PE-06 | Performance Efficiency | The worker shall operate with a heap allocation large enough for full-catalogue ingestion | Node.js `--max-old-space-size=8192` is configured for the worker process | High |

---

## 1.5.2 Security

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-SE-01 | Security | The system shall hash user passwords with bcrypt using a cost factor of at least 12 | `BCRYPT_ROUNDS` defaults to 12 and is configurable via environment; plaintext passwords are never stored | Critical |
| QR-SE-02 | Security | The system shall enforce a minimum password policy on registration and reset | Password must be at least 8 characters and contain lowercase, uppercase, and digit | Critical |
| QR-SE-03 | Security | The system shall issue short-lived access tokens and longer-lived refresh tokens | Access token expires after 15 minutes (900 s); refresh token expires after 7 days (604 800 s) | Critical |
| QR-SE-04 | Security | The system shall hash email verification codes before persisting them to Redis | Codes are stored as hashed values with a 10-minute TTL and consumed after successful verification | High |
| QR-SE-05 | Security | The system shall hash password-reset tokens before persisting them to the database | Reset tokens are SHA-256 hashed; plaintext tokens exist only in the outbound email | Critical |
| QR-SE-06 | Security | The system shall prevent email enumeration on the forgot-password flow | A generic success response is returned regardless of whether the email exists | High |
| QR-SE-07 | Security | The system shall enforce a CORS origin allow-list on all API responses | Only whitelisted origins receive `Access-Control-Allow-*` headers; credentials are enabled | Critical |
| QR-SE-08 | Security | The system shall validate all request payloads against typed DTO schemas | class-validator decorators (and Zod where applicable) reject malformed requests with 400 Bad Request | High |
| QR-SE-09 | Security | The system shall enforce role-based access control on protected endpoints | Consumer, staff, manager, and admin roles are checked by guards; unauthorised requests return 403 Forbidden | Critical |
| QR-SE-10 | Security | The system shall require manager approval for destructive or high-impact staff actions | Staff requests for forecast runs, aid eligibility changes, and store deletions return 202 Accepted and create an approval record | High |

---

## 1.5.3 Reliability

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-RE-01 | Reliability | The system shall expose a health endpoint suitable for external monitoring | `GET /health` returns `ok`, `degraded`, or `down` based on database, Redis, and queue checks; no authentication required | High |
| QR-RE-02 | Reliability | BullMQ jobs shall be retried on transient failure with exponential backoff | Default 3 attempts with 5 s → 25 s → 125 s exponential backoff | High |
| QR-RE-03 | Reliability | Long-running ingestion jobs shall hold a worker lock sufficient to avoid false stall detection | Ingestion job lock duration is 4 hours (14.4 M ms) | Medium |
| QR-RE-04 | Reliability | The worker shall recover orphaned `running` jobs on restart | `job_runs` rows in `running` state are reconciled by the base worker processor on startup | High |
| QR-RE-05 | Reliability | The Redis client shall retry transient connection failures | ioredis is configured with `maxRetriesPerRequest: 3` and exponential backoff up to 2 s | Medium |
| QR-RE-06 | Reliability | Completed and failed job records shall be retained for post-mortem analysis | Completed jobs retained for 7 days; failed jobs retained for 30 days | Medium |

---

## 1.5.4 Scalability

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-SC-01 | Scalability | The system shall decouple background work into dedicated BullMQ queues | Separate queues exist for IMPORT, INGESTION, ALERT, and FORECAST workloads | High |
| QR-SC-02 | Scalability | The forecast workload shall be isolated in a separate Python service | `apps/forecast` consumes the `forecast` queue independently of the Node API | High |
| QR-SC-03 | Scalability | Price ingestion shall use progressive cache eviction to bound memory growth during full runs | Ingestion cache is evicted progressively so long runs do not exhaust the heap | High |
| QR-SC-04 | Scalability | The API shall be horizontally scalable behind a shared Redis and PostgreSQL | No in-memory session state; all shared state lives in Redis or PostgreSQL | High |

---

## 1.5.5 Usability

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-US-01 | Usability | The mobile application shall request location permissions with a descriptive usage string | `NSLocationWhenInUseUsageDescription` and Android `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` are declared with user-facing copy | Medium |
| QR-US-02 | Usability | The web application shall support dark and light themes | `next-themes` is integrated and theme toggle is available on the web interface | Low |
| QR-US-03 | Usability | Data tables and charts shall render responsively across common viewport sizes | Tailwind responsive utilities are applied to dashboard components | Medium |

---

## 1.5.6 Maintainability

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-MA-01 | Maintainability | All TypeScript code shall compile under strict mode | `strict`, `strictNullChecks`, and `noImplicitAny` are enabled in `tsconfig.base.json` | High |
| QR-MA-02 | Maintainability | All workspaces shall share a common linting configuration | `@valuetrack/eslint-config` is consumed by every app; CI fails on lint errors | High |
| QR-MA-03 | Maintainability | All code shall be formatted consistently by Prettier | 2-space indentation, single quotes, trailing commas, 100-character line width | Medium |
| QR-MA-04 | Maintainability | Shared types shall live in a dedicated workspace package | `@valuetrack/shared-types` is the single source of truth for cross-app types | Medium |

---

## 1.5.7 Observability

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-OB-01 | Observability | All services shall emit structured logs via the NestJS Logger | Service, controller, and processor classes log lifecycle, error, and audit events | High |
| QR-OB-02 | Observability | The system shall record an audit trail for administrative actions | `audit_logs` table captures `userId`, `action`, `entityType`, `oldValue`, `newValue`, `metadata`, and timestamps | Critical |
| QR-OB-03 | Observability | Job execution shall be traceable through the `job_runs` table | Each job transition (`pending` → `running` → `completed` / `failed`) is persisted with timestamps and context | High |
| QR-OB-04 | Observability | The health endpoint shall expose per-queue job counts | `GET /health` includes waiting, active, completed, failed, and delayed counts for each BullMQ queue | Medium |

---

## 1.5.8 Compatibility

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-CO-01 | Compatibility | The project shall require a supported Node.js runtime | `engines.node >= 22.0.0` is declared in the root `package.json` | High |
| QR-CO-02 | Compatibility | The project shall require a supported package manager | `engines.pnpm >= 9.0.0` is declared in the root `package.json` | Medium |
| QR-CO-03 | Compatibility | The mobile application shall support both iOS and Android via Expo managed workflow | `apps/mobile` builds on Expo 54 / React Native 0.81 for both platforms | High |
| QR-CO-04 | Compatibility | The web application shall target evergreen browsers | Next.js 15 default browserslist targets modern Chromium, Firefox, and Safari releases | Medium |

---

## 1.5.9 Data Integrity

| ID | Category | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- |
| QR-DI-01 | Data Integrity | The database shall enforce unique constraints on natural keys | `users.email` is unique; device token `(userId, deviceId)` pair is unique | Critical |
| QR-DI-02 | Data Integrity | The database shall enforce referential integrity through foreign keys | Cascade deletion for user → device tokens; set-null for category → products; cascade for user → approval requests | Critical |
| QR-DI-03 | Data Integrity | Aid eligibility records shall be unique per (program, product) and (program, supermarket) pair | Duplicate eligibility inserts are rejected with a conflict error | High |
| QR-DI-04 | Data Integrity | Role-protected enums shall be enforced at the database layer | `user_role` enum (`consumer`/`staff`/`manager`/`admin`) and `approval_status` enum (`pending`/`approved`/`rejected`) are declared in schema | High |
| QR-DI-05 | Data Integrity | Batch inserts shall execute within a single transaction | `POST /price-histories/batch` persists all rows atomically or rolls back on failure | High |
