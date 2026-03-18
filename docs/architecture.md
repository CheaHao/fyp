# ValueTrack — System Architecture

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker (Python)

## 1. Overview

ValueTrack is a **Malaysian consumer price tracking platform** that helps users monitor grocery and household product prices across multiple retailers. The system ingests price data from retailer websites (scraping) and OpenDOSM government statistics (CSV import), tracks price history, forecasts future prices, sends price-drop/spike alerts, and provides spending analytics and government aid eligibility information.

## 2. System Context (C4 Level 1)

**Actors**:

- **Consumer User** — browses products, searches prices, manages carts, sets alerts, tracks spending
- **Admin User** — manages catalog data, uploads OpenDOSM CSV files, monitors system health

**External Systems**:

- **Retailer / Supermarket Websites** — price data sources (scraped)
- **OpenDOSM (Department of Statistics Malaysia)** — government open data CSV files (manually downloaded and uploaded by admin)
- **Firebase Cloud Messaging (FCM)** — push notification transport
- **Maps / Geocoding API** — store locator, nearby eligible stores

Reference: [docs/C4/C4L1.png](C4/C4L1.png)

## 3. Container Diagram (C4 Level 2)

| Container                  | Technology                                     | Responsibility                                 |
| -------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| **Web Client**             | Next.js 15 (App Router)                        | SSR/SPA consumer + admin UI                    |
| **Mobile Client**          | React Native / Expo SDK 52                     | Consumer mobile app with push notifications    |
| **Backend API**            | NestJS 11 (Modular Monolith)                   | REST BFF — all business logic, auth, CRUD      |
| **PostgreSQL**             | PostgreSQL 17                                  | System of record — all persistent data         |
| **Redis**                  | Redis 7.4                                      | Cache, rate limiting, BullMQ job queues        |
| **Search Engine**          | PostgreSQL FTS (Phase 1) → Meilisearch (later) | Product search                                 |
| **Job Scheduler**          | BullMQ repeat jobs                             | Schedules recurring worker jobs                |
| **Ingestion Worker**       | Node.js (Playwright + Cheerio)                 | Scrapes retailer sites for prices (5 adapters) |
| **Forecast Worker**        | Python 3.12 (Prophet + ETS)                    | Batch price predictions (tiered models)        |
| **Alert Worker**           | Node.js (BullMQ consumer)                      | Evaluates alert rules, sends FCM push          |
| **OpenDOSM Import Worker** | Node.js (BullMQ consumer)                      | Parses parquet, matches, loads price history   |
| **File Storage**           | Local uploads directory (configurable)         | Stores uploaded CSV files                      |
| **Observability**          | OpenTelemetry + Prometheus + Grafana           | Traces, metrics, logs                          |

Reference: [docs/C4/C4L2.png](C4/C4L2.png)

## 4. Component Diagrams (C4 Level 3)

### 4.1 Backend API Components

| Component               | Responsibility                              |
| ----------------------- | ------------------------------------------- |
| BFF Layer (Controllers) | DTO validation, response shaping            |
| Auth & RBAC             | Register, login, reset, JWT refresh tokens  |
| User Profile            | Preferences, settings                       |
| Catalog                 | Products, categories, brands                |
| Search Facade           | Postgres FTS now, Meilisearch later         |
| Pricing                 | Current prices, history reads               |
| Cart                    | Cart CRUD, totals, cross-retailer compare   |
| Aid Eligibility         | Eligible items, stores, SARA sync           |
| Analytics               | Spending dashboard, recommendations         |
| Alerts                  | Rules CRUD, alert status                    |
| Admin Ops               | Health, job status, eligibility admin       |
| CSV Upload API          | Admin uploads OpenDOSM parquet              |
| OpenDOSM Pipeline       | Translation, fuzzy matching, price import   |
| Ingestion               | Scraper adapters, product discovery/seeding |
| Rate Limiter            | Redis-backed                                |
| Audit Logger            | Admin actions, security events              |
| Telemetry Adapter       | OpenTelemetry                               |

Reference: [docs/C4/C4L3_BackendAPI.png](C4/C4L3_BackendAPI.png)

### 4.2 Workers

- **Ingestion Worker**: Retailer adapters → fetch → parse → normalize → entity match → dedup → persist prices + update search index. Reference: [docs/C4/C4L3_IngestionWorker.png](C4/C4L3_IngestionWorker.png)
- **Alert Worker**: Job consumer → trigger → fetch rules + prices → evaluate → cooldown check → build notification → send FCM push → record events. Reference: [docs/C4/C4L3_AlertWorker.png](C4/C4L3_AlertWorker.png)
- **Forecast Worker**: Job runner → extract history → clean → feature engineering → train model → forecast → write predictions. Reference: [docs/C4/C4L3_ForecastWorker.png](C4/C4L3_ForecastWorker.png)
- **OpenDOSM Import Worker**: Job consumer → locate CSV → parse → validate schema → normalize → entity map → merge policy → bulk load → reindex. Reference: [docs/C4/C4L3_OpenDOSM.png](C4/C4L3_OpenDOSM.png)

### 4.3 Web Client

Routes → Feature Modules (Search, Cart, Alerts, Aid, Analytics, Admin) → UI Components → State/Data Fetching (TanStack Query) → Backend API.

Reference: [docs/C4/C4L3_WebClient.png](C4/C4L3_WebClient.png)

## 5. Tech Stack

| Layer              | Technology                                             | Version                   |
| ------------------ | ------------------------------------------------------ | ------------------------- |
| Runtime            | Node.js                                                | 22 LTS                    |
| Monorepo           | pnpm workspaces + Turborepo                            | pnpm 9                    |
| Language           | TypeScript                                             | 5.7+                      |
| Backend API        | NestJS                                                 | 11                        |
| ORM                | Drizzle ORM + drizzle-kit                              | latest stable             |
| Database           | PostgreSQL                                             | 17                        |
| Cache / Queues     | Redis + BullMQ                                         | Redis 7.4, BullMQ 5       |
| Search             | PostgreSQL FTS → Meilisearch                           | —                         |
| Auth               | JWT (access + refresh), bcrypt, RBAC                   | @nestjs/jwt, passport-jwt |
| Validation         | class-validator + class-transformer                    | latest                    |
| Forecast Worker    | Python (Prophet + ETS)                                 | 3.12+                     |
| Web Client         | Next.js (App Router)                                   | 15                        |
| UI Styling         | Tailwind CSS                                           | 4                         |
| Data Fetching      | TanStack Query                                         | 5                         |
| Mobile Client      | React Native / Expo                                    | SDK 52                    |
| Push Notifications | Firebase Admin SDK (FCM)                               | latest                    |
| Containerization   | Docker + Docker Compose                                | latest                    |
| Testing            | Jest (unit), Supertest (integration), Playwright (e2e) | latest                    |
| Linting            | ESLint 9 (flat config) + Prettier                      | latest                    |
| Observability      | OpenTelemetry, Prometheus, Grafana                     | latest                    |

## 6. Architectural Decisions

### ADR-001: Drizzle ORM over TypeORM

- **Decision**: Use Drizzle ORM for database access
- **Rationale**: Type-safe SQL-like queries, lighter runtime, faster migrations via `drizzle-kit`, no decorator magic, better TypeScript inference
- **Consequence**: Schema defined functionally (`pgTable()`), centralized in `database/schema/` to avoid circular imports in relations

### ADR-002: Centralized Schema Directory

- **Decision**: All Drizzle table definitions live in `apps/api/src/database/schema/`, not inside each module's `entities/` folder
- **Rationale**: Drizzle `relations()` require importing both sides of a relationship; co-locating in modules causes circular dependencies
- **Consequence**: Each module's repository imports schema types from `@database/schema`

### ADR-003: Repository Pattern

- **Decision**: Each module has a repository class wrapping Drizzle queries
- **Rationale**: Keeps business logic in services, enables unit testing with mock repositories, abstracts ORM details
- **Consequence**: Repositories inject `DRIZZLE` token, services inject repositories

### ADR-004: PostgreSQL FTS First, Meilisearch Later

- **Decision**: Start with PostgreSQL full-text search behind a `ISearchEngine` interface
- **Rationale**: Zero extra infrastructure in Phase 1. Meilisearch swappable via facade pattern when needed
- **Consequence**: Search module depends on interface, concrete implementation can be swapped without controller changes

### ADR-005: BullMQ for All Background Jobs

- **Decision**: Use BullMQ (Redis-backed) for all worker queues
- **Rationale**: Mature, supports repeat/cron jobs, rate limiting, retry/DLQ, concurrency control. Already using Redis for caching
- **Consequence**: All workers are BullMQ consumers. Python forecast worker triggered via Redis or HTTP callback

### ADR-006: Single DATABASE_URL Connection String

- **Decision**: Use a single `DATABASE_URL` env var instead of separate host/port/user/password/db vars
- **Rationale**: Standard convention, works with Drizzle, node-postgres, and drizzle-kit. Simpler configuration
- **Consequence**: All database configuration derived from one URL

## 7. Project Structure

```
valuetrack/
├── apps/
│   ├── api/                          ← NestJS backend
│   │   ├── src/
│   │   │   ├── main.ts
│   │   │   ├── app.module.ts
│   │   │   ├── common/              ← Cross-cutting concerns
│   │   │   │   ├── decorators/
│   │   │   │   ├── filters/
│   │   │   │   ├── guards/
│   │   │   │   ├── interceptors/
│   │   │   │   └── utils/
│   │   │   ├── database/            ← Drizzle ORM setup
│   │   │   │   ├── schema/          ← All table definitions
│   │   │   │   │   ├── index.ts     ← Barrel export
│   │   │   │   │   ├── users.ts
│   │   │   │   │   ├── products.ts
│   │   │   │   │   ├── retailers.ts
│   │   │   │   │   ├── pricing.ts
│   │   │   │   │   ├── carts.ts
│   │   │   │   │   ├── alerts.ts
│   │   │   │   │   ├── spending.ts
│   │   │   │   │   ├── aid.ts
│   │   │   │   │   ├── jobs.ts
│   │   │   │   │   ├── opendosm.ts
│   │   │   │   │   ├── discovered-products.ts
│   │   │   │   │   ├── custom-types.ts
│   │   │   │   │   └── relations.ts
│   │   │   │   ├── migrations/      ← Generated SQL migrations
│   │   │   │   ├── database.module.ts
│   │   │   │   ├── database.providers.ts
│   │   │   │   ├── drizzle.config.ts
│   │   │   │   └── migrate.ts
│   │   │   ├── modules/
│   │   │   │   ├── users/
│   │   │   │   ├── products/
│   │   │   │   ├── retailers/
│   │   │   │   ├── pricing/
│   │   │   │   ├── search/
│   │   │   │   ├── spending/
│   │   │   │   ├── alerts/
│   │   │   │   ├── aid/
│   │   │   │   ├── jobs/
│   │   │   │   ├── imports/
│   │   │   │   └── ingestion/
│   │   │   └── workers/
│   │   ├── test/                    ← E2E / integration tests
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── nest-cli.json
│   ├── web/                         ← Next.js 15 frontend
│   ├── mobile/                      ← React Native / Expo
│   └── forecast/                    ← Python forecast worker
├── packages/
│   ├── config/                      ← Shared env validation (Zod)
│   ├── shared-types/                ← Enums, DTOs shared across apps
│   └── eslint-config/               ← Shared ESLint 9 + Prettier
├── infrastructure/
│   ├── docker/
│   │   ├── docker-compose.yml
│   │   ├── Dockerfile.api
│   │   ├── Dockerfile.worker
│   │   └── Dockerfile.forecast
│   ├── migrations/                  ← DB-level setup scripts
│   └── scripts/                     ← Seed, init scripts
├── docs/                            ← Architecture, setup, module docs
├── package.json                     ← Root workspace config
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
└── .env.example
```
