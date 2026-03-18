# ValueTrack — Phase Status Tracker

> **Last updated**: 2026-03-18
> **Current phase**: 11e — Forecast Worker (Python) (completed)

## Phase Overview

| Phase     | Name                                      | Status         | Started    | Completed  |
| --------- | ----------------------------------------- | -------------- | ---------- | ---------- |
| **1**     | Foundation & Infrastructure               | 🟢 Completed   | 2026-03-04 | 2026-04-03 |
| **2**     | Auth & Users Module                       | 🟢 Completed   | 2026-04-03 | 2026-04-03 |
| **3**     | Catalog (Products, Categories, Retailers) | 🟢 Completed   | 2026-04-03 | 2026-04-03 |
| **4**     | Pricing Module                            | 🟢 Completed   | 2026-05-03 | 2026-05-03 |
| **5**     | Cart Module                               | 🟢 Completed   | 2026-05-03 | 2026-05-03 |
| **6**     | Search Module                             | 🟢 Completed   | 2026-05-03 | 2026-05-03 |
| **7**     | Spending Module                           | 🟢 Completed   | 2026-05-03 | 2026-05-03 |
| **8**     | Aid Module                                | 🟢 Completed   | 2026-03-05 | 2026-03-05 |
| **9**     | Alerts Module                             | 🟢 Completed   | 2026-03-05 | 2026-03-05 |
| **10**    | Jobs & Imports Modules                    | 🟢 Completed   | 2026-03-05 | 2026-03-05 |
| **11a**   | BullMQ Worker Infrastructure              | 🟢 Completed   | 2026-03-06 | 2026-03-06 |
| **11b**   | OpenDOSM Parquet Import Worker            | 🟢 Completed   | 2026-03-06 | 2026-03-06 |
| **11c**   | Ingestion Worker (Scraper)                | 🟢 Completed   | 2026-03-07 | 2026-03-09 |
| **11c-3** | Pandan Midas Mart Adapter + Barcodes      | 🟢 Completed   | 2026-03-10 | 2026-03-12 |
| **11c-4** | SARA Eligibility Sync (MyKasih API)       | 🟢 Completed   | 2026-03-12 | 2026-03-14 |
| **11b+**  | OpenDOSM Pipeline (Matching + Import)     | 🟢 Completed   | 2026-03-14 | 2026-03-16 |
| **11e**   | Forecast Worker (Python)                  | 🟢 Completed   | 2026-03-16 | 2026-03-18 |
| **11d**   | Alert & Notification Worker               | ⚪ Not Started | —          | —          |
| **12**    | Web Client (Next.js)                      | ⚪ Not Started | —          | —          |
| **13**    | Mobile Client (Expo)                      | ⚪ Not Started | —          | —          |
| **14**    | Observability & Hardening                 | ⚪ Not Started | —          | —          |

## Phase 1: Foundation & Infrastructure

### Deliverables

| Task                                                             | Status       |
| ---------------------------------------------------------------- | ------------ |
| Root monorepo config (pnpm-workspace, turbo.json, tsconfig.base) | 🟢 Completed |
| Docker Compose (PostgreSQL 17 + Redis 7.4)                       | 🟢 Completed |
| Dockerfile.api (multi-stage)                                     | 🟢 Completed |
| .env.example                                                     | 🟢 Completed |
| NestJS API bootstrap (main.ts, app.module.ts)                    | 🟢 Completed |
| Drizzle ORM setup (database module, providers, config)           | 🟢 Completed |
| Shared packages (config, shared-types, eslint-config)            | 🟢 Completed |
| Health check endpoint                                            | 🟢 Completed |
| Init DB script                                                   | 🟢 Completed |
| Documentation (architecture.md, setup.md, etc.)                  | 🟢 Completed |
| Unit tests: health controller + service (10 tests passing)       | 🟢 Completed |
| Verification: Docker Compose files validated                     | 🟢 Completed |

### Test Results (Phase 1)

```
Test Suites: 2 passed, 2 total
Tests:       10 passed, 10 total
Time:        9.94 s
```

## Phase 2: Auth & Users Module

### Deliverables

| Task                                                 | Status       |
| ---------------------------------------------------- | ------------ |
| Drizzle schema: all 21 tables                        | 🟢 Completed |
| Schema relations (relations.ts)                      | 🟢 Completed |
| Users module (repository, service, controller, DTOs) | 🟢 Completed |
| Auth module (register, login, refresh, profile)      | 🟢 Completed |
| JWT strategy (passport-jwt)                          | 🟢 Completed |
| JWT + Role guards                                    | 🟢 Completed |
| @Roles and @CurrentUser decorators                   | 🟢 Completed |
| Unit tests (40 total, 7 suites — all passing)        | 🟢 Completed |
| Update documentation                                 | 🟢 Completed |

### Test Results (Phase 2)

```
Test Suites: 7 passed, 7 total
Tests:       40 passed, 40 total
Time:        51.77 s
```

### Schema Files Created

| File           | Tables                                                                   |
| -------------- | ------------------------------------------------------------------------ |
| `users.ts`     | `users`, `device_tokens`                                                 |
| `products.ts`  | `products`, `categories`                                                 |
| `retailers.ts` | `supermarkets`, `stores`, `product_listings`                             |
| `pricing.ts`   | `current_prices`, `price_histories`, `price_predictions`                 |
| `carts.ts`     | `carts`, `cart_items`                                                    |
| `alerts.ts`    | `alert_rules`, `alert_events`                                            |
| `spending.ts`  | `spending_transactions`, `spending_items`                                |
| `aid.ts`       | `aid_programs`, `aid_product_eligibility`, `aid_supermarket_eligibility` |
| `jobs.ts`      | `job_runs`, `opendosm_imports`                                           |
| `relations.ts` | All inter-table relations                                                |

---

## Phase 3: Catalog Module (Products & Retailers)

### Deliverables

| Task                                                                      | Status       |
| ------------------------------------------------------------------------- | ------------ |
| Products module: interfaces, DTOs, repositories, services, controllers    | 🟢 Completed |
| Categories CRUD (create, findById, findByName, findAll, update, delete)   | 🟢 Completed |
| Products CRUD (with optional categoryId filter)                           | 🟢 Completed |
| Retailers module: interfaces, DTOs, repositories, services, controllers   | 🟢 Completed |
| Supermarkets CRUD (with name uniqueness)                                  | 🟢 Completed |
| Stores CRUD (with supermarketId filter, supermarket existence validation) | 🟢 Completed |
| Product Listings CRUD (cross-module: validates product + supermarket)     | 🟢 Completed |
| Cross-module dependency: ProductListingsService → ProductsService         | 🟢 Completed |
| Module registration in AppModule                                          | 🟢 Completed |
| Unit tests: Products (4 files — services + controllers)                   | 🟢 Completed |
| Unit tests: Retailers (6 files — services + controllers)                  | 🟢 Completed |
| Documentation: api-modules.md updated with all Phase 3 endpoints          | 🟢 Completed |

### Test Results (Phase 3)

```
Test Suites: 17 passed, 17 total
Tests:       135 passed, 135 total
Time:        101.24 s
```

### Files Created

| Module    | Layer        | Files                                                                                  |
| --------- | ------------ | -------------------------------------------------------------------------------------- |
| Products  | Interfaces   | `product.interface.ts`                                                                 |
| Products  | DTOs         | `product.dto.ts` (Create/Update/Response for Category + Product)                       |
| Products  | Repositories | `categories.repository.ts`, `products.repository.ts`                                   |
| Products  | Services     | `categories.service.ts`, `products.service.ts`                                         |
| Products  | Controllers  | `categories.controller.ts`, `products.controller.ts`                                   |
| Products  | Tests        | `categories.service.spec.ts`, `products.service.spec.ts`, 2 controller specs           |
| Retailers | Interfaces   | `retailer.interface.ts`                                                                |
| Retailers | DTOs         | `retailer.dto.ts` (Create/Update/Response for Supermarket, Store, Listing)             |
| Retailers | Repositories | `supermarkets.repository.ts`, `stores.repository.ts`, `product-listings.repository.ts` |
| Retailers | Services     | `supermarkets.service.ts`, `stores.service.ts`, `product-listings.service.ts`          |
| Retailers | Controllers  | `supermarkets.controller.ts`, `stores.controller.ts`, `product-listings.controller.ts` |
| Retailers | Tests        | 3 service specs, 3 controller specs                                                    |

---

## Phase 4: Pricing Module

### Deliverables

| Task                                                                                      | Status       |
| ----------------------------------------------------------------------------------------- | ------------ |
| Pricing interfaces (CurrentPrice, PriceHistory, PricePrediction + New\* variants)         | 🟢 Completed |
| Pricing DTOs (10 classes: Create/Update/Response for each entity + Batch + Query)         | 🟢 Completed |
| CurrentPricesRepository (with upsert via onConflictDoUpdate)                              | 🟢 Completed |
| PriceHistoriesRepository (with createBatch, date-range query)                             | 🟢 Completed |
| PricePredictionsRepository (with findLatestByProductId, horizon filter)                   | 🟢 Completed |
| CurrentPricesService (Redis caching: TTL 300s, cache invalidation on write)               | 🟢 Completed |
| PriceHistoriesService (batch create with listing validation)                              | 🟢 Completed |
| PricePredictionsService (product validation, read-heavy for Forecast Worker)              | 🟢 Completed |
| CurrentPricesController (6 endpoints: upsert, list, get, getByListing, update, delete)    | 🟢 Completed |
| PriceHistoriesController (5 endpoints: create, batch, list with filters, get, delete)     | 🟢 Completed |
| PricePredictionsController (6 endpoints: create, get, byProduct, latest, horizon, delete) | 🟢 Completed |
| PricingModule (imports RetailersModule, ProductsModule; exports all 3 services)           | 🟢 Completed |
| Registered PricingModule in AppModule                                                     | 🟢 Completed |
| Unit tests: 6 spec files (3 service + 3 controller)                                       | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                                   | 🟢 Completed |

### Test Results (Phase 4)

```
Test Suites: 23 total (6 new pricing specs + 17 existing)
New Specs:   current-prices.service.spec.ts, price-histories.service.spec.ts,
             price-predictions.service.spec.ts, current-prices.controller.spec.ts,
             price-histories.controller.spec.ts, price-predictions.controller.spec.ts
```

### Files Created

| Module  | Layer        | Files                                                                                              |
| ------- | ------------ | -------------------------------------------------------------------------------------------------- |
| Pricing | Interfaces   | `pricing.interface.ts`                                                                             |
| Pricing | DTOs         | `pricing.dto.ts` (10 DTO classes)                                                                  |
| Pricing | Repositories | `current-prices.repository.ts`, `price-histories.repository.ts`, `price-predictions.repository.ts` |
| Pricing | Services     | `current-prices.service.ts`, `price-histories.service.ts`, `price-predictions.service.ts`          |
| Pricing | Controllers  | `current-prices.controller.ts`, `price-histories.controller.ts`, `price-predictions.controller.ts` |
| Pricing | Tests        | 3 service specs, 3 controller specs                                                                |
| Pricing | Module       | `pricing.module.ts`                                                                                |

---

## Completion Log

| Date       | Phase       | Notes                                                                                                                                                                                                                                                                                                                                                                        |
| ---------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-03-04 | Phase 1     | Documentation created: architecture.md, setup.md, database.md, api-modules.md, workers.md, testing.md, phase-status.md                                                                                                                                                                                                                                                       |
| 2026-04-03 | Phase 2     | All 21 Drizzle schema tables, Users + Auth modules, JWT guards/decorators, 40 unit tests passing                                                                                                                                                                                                                                                                             |
| 2026-04-03 | Phase 3     | Products + Retailers modules (Categories, Products, Supermarkets, Stores, ProductListings), 135 total unit tests passing across 17 suites                                                                                                                                                                                                                                    |
| 2026-04-03 | Phase 1     | Implementation complete: monorepo config, Docker infra, NestJS bootstrap, Drizzle ORM, shared packages, health module, 10 unit tests passing                                                                                                                                                                                                                                 |
| 2026-05-03 | Phase 4     | Pricing module: 3 repos (upsert, batch, date-range), 3 services (Redis caching, batch validation), 3 controllers (17 endpoints), 6 spec files, 23 total suites                                                                                                                                                                                                               |
| 2026-05-03 | Phase 5     | Cart module: DB unique constraint (cartId+productId), upsert repo, cross-retailer comparison, 10 endpoints, 4 spec files, 27 total suites, 229 tests                                                                                                                                                                                                                         |
| 2026-05-03 | Phase 6     | Search module: PostgreSQL FTS (tsvector + GIN index, trigger-based), ISearchEngine facade (ADR-004), Redis caching (60s TTL), 1 endpoint, 3 spec files, 30 total suites, 244 tests                                                                                                                                                                                           |
| 2026-05-03 | Phase 7     | Spending module: CRUD + full analytics (monthly, category, store, trends), nested items, user-scoped + admin override, Redis caching (300s TTL), raw SQL CTEs, 4 spec files, 34 total suites, 292 tests                                                                                                                                                                      |
| 2026-03-05 | Phase 8     | Aid module: AidSource enum, unique constraints + migration, CRUD + eligibility (products/supermarkets), Redis caching, 4 spec files, 38 total suites, 339 tests                                                                                                                                                                                                              |
| 2026-03-05 | Phase 9     | Alerts module: Alert rules CRUD (user-scoped + admin read-all), read-only alert events per rule, product validation, max 10 rules/user limit (422), ownership + admin bypass, 4 spec files, 42 total suites, 378 tests                                                                                                                                                       |
| 2026-03-05 | Phase 10    | Jobs & Imports modules: Admin-only read-only job runs (list/get with status/jobType/triggerType filters), OpenDOSM imports CRUD (admin-only), 4 spec files, 46 total suites, 409 tests                                                                                                                                                                                       |
| 2026-03-06 | Phase 11a   | BullMQ Worker Infrastructure: separate worker process (worker.ts), BaseWorkerProcessor with auto job_runs lifecycle tracking, QueueName enum, shared retry/DLQ constants, QueueAdminController (GET /admin/queues stats), health check queue integration, Dockerfile.worker + docker-compose worker service, 2 new spec files, 48 total suites, 432 tests                    |
| 2026-03-06 | Phase 11b   | OpenDOSM Parquet Import Worker: 3 new tables (opendosm_items/prices/mappings), hyparquet parser with 1000-row batch streaming, Multer upload endpoints (lookup-item sync + pricecatcher async via BullMQ), OpendosmImportProcessor, 4 new/extended spec files, 52 total suites, 471 tests                                                                                    |
| 2026-03-07 | Phase 11c-1 | Ingestion Worker Infrastructure + Jaya Grocer: ScraperHttpService (p-queue, user-agents, caching, dry-run), IRetailerAdapter pattern, JayaGrocerAdapter (Shopify JSON), IngestionService pipeline (SKU match → fuzzy match → dedup → price upsert → discovery staging), discovered_products table + pg_trgm, admin endpoints, 7 new spec files, 59 total suites, 515 tests   |
| 2026-03-09 | Phase 11c-2 | Playwright Adapters: ScraperPlaywrightService (lazy Chromium, stealth, viewport randomization, auto-scroll), LotusAdapter (lotuss.com.my SPA), AeonAdapter (myaeon2go.com), MydinAdapter (mydin.com.my), configurable CSS selectors + categories via env vars, Dockerfile.worker → Playwright base image, Jest playwright mock, 4 new spec files, 63 total suites, 547 tests |
| 2026-03-12 | Phase 11c-3 | Pandan Midas Mart Adapter: 2-pass OpenCart scraper (category crawl → detail pages), barcode extraction from product-ean elements, barcode column added to products/product_listings/discovered_products (migration 0009), partial indexes                                                                                                                                    |
| 2026-03-14 | Phase 11c-4 | SARA Eligibility Sync: SaraEligibilitySyncService batch-checks product barcodes against MyKasih government API (wms.dialogasia.com), upserts into aid_product_eligibility, rate-limited (500ms between requests)                                                                                                                                                             |
| 2026-03-16 | Phase 11b+  | OpenDOSM Pipeline Extension: PricecatcherMatchingService (Gemini LLM Malay→English translation + pg_trgm fuzzy matching → product_opendosm_mappings), PricecatcherPriceImportService (parquet → price_histories via approved mappings), TranslationService (Gemini 2.5 Flash Lite, batched 50 items, retry with backoff)                                                     |
| 2026-03-18 | Phase 11e   | Forecast Worker (Python): Prophet + ETS dual-model strategy, tiered by data quality (rich/moderate/sparse), 3 horizons (7/14/30 days), BullMQ consumer, daily median price extraction, percentage change predictions, migration 0008 (base_price + pct_change columns on price_predictions), Dockerfile.forecast, 2 Python test files                                        |

---

## Phase 11a: BullMQ Worker Infrastructure

### Deliverables

| Task                                                                                         | Status       |
| -------------------------------------------------------------------------------------------- | ------------ |
| QueueName enum in shared-types (IMPORT, INGESTION, ALERT, FORECAST)                          | 🟢 Completed |
| Worker constants (retry policy, DLQ suffix, remove-on-complete/fail TTL)                     | 🟢 Completed |
| JobRunsRepository enhanced with create() and update() methods                                | 🟢 Completed |
| JobsService enhanced with createRun(), completeRun(), failRun() lifecycle methods            | 🟢 Completed |
| BaseWorkerProcessor abstract class (extends WorkerHost, auto job_runs tracking)              | 🟢 Completed |
| WorkerModule (registers 4 BullMQ queues with shared default job options)                     | 🟢 Completed |
| WorkerAppModule (standalone root module for worker process)                                  | 🟢 Completed |
| worker.ts entrypoint (standalone NestJS app, no HTTP, graceful shutdown)                     | 🟢 Completed |
| QueueAdminController (GET /admin/queues — stats for all 4 queues, admin-only)                | 🟢 Completed |
| QueueAdminModule (API-side queue registration + admin controller)                            | 🟢 Completed |
| HealthService extended with queue health (waiting/active/failed counts)                      | 🟢 Completed |
| HealthStatus type extended with optional queues array in shared-types                        | 🟢 Completed |
| Dockerfile.worker (multi-stage, CMD node dist/worker.js)                                     | 🟢 Completed |
| docker-compose.yml worker service (headless, depends on postgres + redis)                    | 🟢 Completed |
| nest-cli.json worker project + build scripts (build, build:worker)                           | 🟢 Completed |
| Unit tests: 2 new spec files (base-worker.processor.spec.ts, queue-admin.controller.spec.ts) | 🟢 Completed |
| Updated jobs.service.spec.ts + health.service.spec.ts with new test cases                    | 🟢 Completed |
| Documentation: workers.md, api-modules.md, phase-status.md updated                           | 🟢 Completed |

### Test Results (Phase 11a)

```
Test Suites: 48 passed, 48 total
Tests:       432 passed, 432 total
New Specs:   base-worker.processor.spec.ts, queue-admin.controller.spec.ts
Updated:     jobs.service.spec.ts (+3 tests), health.service.spec.ts (+2 tests)
```

### Files Created

| Area       | Files                                                                        |
| ---------- | ---------------------------------------------------------------------------- |
| Workers    | `constants.ts` (QueueName refs, DEFAULT_JOB_OPTIONS, DLQ_SUFFIX)             |
| Workers    | `base-worker.processor.ts` (abstract, extends WorkerHost)                    |
| Workers    | `worker.module.ts` (registers 4 queues, imports DatabaseModule + JobsModule) |
| Workers    | `queue-admin.module.ts` (API-side queue registration + admin controller)     |
| Workers    | `controllers/queue-admin.controller.ts` (GET /admin/queues)                  |
| Workers    | `index.ts` (barrel export for constants)                                     |
| Entrypoint | `worker.ts` (standalone NestJS app, graceful shutdown)                       |
| Entrypoint | `worker-app.module.ts` (root module for worker process)                      |
| Docker     | `Dockerfile.worker` (multi-stage build, CMD node dist/worker.js)             |
| Tests      | `base-worker.processor.spec.ts`, `queue-admin.controller.spec.ts`            |

### Files Modified

| File                                       | Changes                                                 |
| ------------------------------------------ | ------------------------------------------------------- |
| `shared-types/src/index.ts`                | Added QueueName enum, extended HealthStatus with queues |
| `jobs/repositories/job-runs.repository.ts` | Added create(), update() methods                        |
| `jobs/services/jobs.service.ts`            | Added createRun(), completeRun(), failRun()             |
| `app.module.ts`                            | Imported QueueAdminModule                               |
| `health/health.service.ts`                 | Added queue health check via @InjectQueue               |
| `health/health.module.ts`                  | Imported BullModule.registerQueue for 4 queues          |
| `docker-compose.yml`                       | Added worker service                                    |
| `nest-cli.json`                            | Added worker project entry                              |
| `package.json`                             | Added build:worker script                               |

### Key Design Decisions

- **Separate process model**: Workers run via dedicated `worker.ts` entrypoint (not in-process with API) for independent scaling and process isolation
- **Abstract base processor**: `BaseWorkerProcessor` provides automatic `job_runs` lifecycle tracking — concrete workers only implement `process(job)`
- **Job lifecycle tracking**: `@OnWorkerEvent('active'|'completed'|'failed')` hooks create/update `job_runs` records automatically
- **Shared retry policy**: 3 attempts, exponential backoff (5s base), configurable via constants
- **Admin stats only**: `GET /admin/queues` provides queue counts (no pause/resume/retry in this phase)
- **Health check integration**: `/health` endpoint now reports queue health alongside db/redis
- **Cron scheduling deferred**: Each sub-phase (11b-11e) registers its own repeat jobs

---

## Phase 11b: OpenDOSM Parquet Import Worker

### Deliverables

| Task                                                                                          | Status       |
| --------------------------------------------------------------------------------------------- | ------------ |
| `opendosm.ts` schema: `opendosm_items`, `opendosm_prices`, `product_opendosm_mappings`        | 🟢 Completed |
| `OpenDosmFileType` enum in shared-types                                                       | 🟢 Completed |
| `hyparquet` dependency (pure JS parquet reader, zero deps, Alpine-safe)                       | 🟢 Completed |
| `ParquetParserService` — async generator, 1000-row batch chunking, column validation          | 🟢 Completed |
| `OpendosmItemsRepository` — upsertBatch with ON CONFLICT                                      | 🟢 Completed |
| `OpendosmPricesRepository` — createBatch, deleteByBatchId                                     | 🟢 Completed |
| `UploadOpendosmFileDto` — optional datasetVersion                                             | 🟢 Completed |
| `ImportsService` — uploadLookupItem (sync), uploadPricecatcher (async), processImportJob      | 🟢 Completed |
| `ImportsController` — POST /imports/opendosm/lookup-item (50MB), /pricecatcher (500MB)        | 🟢 Completed |
| `OpendosmImportProcessor` — extends BaseWorkerProcessor, processes pricecatcher queue jobs    | 🟢 Completed |
| Module wiring: ImportsModule + WorkerModule updated                                           | 🟢 Completed |
| Migration `0004_damp_yellowjacket.sql` — 3 tables, indexes, FKs                               | 🟢 Completed |
| Drizzle relations for opendosm tables                                                         | 🟢 Completed |
| Unit tests: 4 new/extended spec files (parquet-parser, imports controller/service, processor) | 🟢 Completed |
| Jest hyparquet mock (`__mocks__/hyparquet.ts`) + moduleNameMapper                             | 🟢 Completed |
| Documentation: phase-status.md, database.md, workers.md, api-modules.md updated               | 🟢 Completed |

### Test Results (Phase 11b)

```
Test Suites: 52 passed, 52 total
Tests:       471 passed, 471 total
New Specs:   parquet-parser.service.spec.ts, opendosm-import.processor.spec.ts
Extended:    imports.service.spec.ts, imports.controller.spec.ts
```

### Files Created

| Area         | Files                                                                                      |
| ------------ | ------------------------------------------------------------------------------------------ |
| Schema       | `database/schema/opendosm.ts` (opendosm_items, opendosm_prices, product_opendosm_mappings) |
| Migration    | `database/migrations/0004_damp_yellowjacket.sql`                                           |
| Services     | `imports/services/parquet-parser.service.ts` (hyparquet reader + batch chunking)           |
| Repositories | `imports/repositories/opendosm-items.repository.ts` (upsertBatch, ON CONFLICT)             |
| Repositories | `imports/repositories/opendosm-prices.repository.ts` (createBatch, deleteByBatchId)        |
| DTOs         | `imports/dto/upload.dto.ts` (UploadOpendosmFileDto)                                        |
| Workers      | `workers/processors/opendosm-import.processor.ts` (extends BaseWorkerProcessor)            |
| Mocks        | `__mocks__/hyparquet.ts` (Jest mock for ESM-only package)                                  |
| Tests        | `parquet-parser.service.spec.ts`, `opendosm-import.processor.spec.ts`                      |

### Files Modified

| File                                        | Changes                                                        |
| ------------------------------------------- | -------------------------------------------------------------- |
| `shared-types/src/index.ts`                 | Added OpenDosmFileType enum                                    |
| `database/schema/index.ts`                  | Re-exports opendosm                                            |
| `database/schema/relations.ts`              | Added opendosm relations (items↔prices, items↔mappings)        |
| `imports/imports.module.ts`                 | BullMQ queue, ParquetParserService, new repositories           |
| `imports/controllers/imports.controller.ts` | Upload endpoints with Multer diskStorage                       |
| `imports/services/imports.service.ts`       | uploadLookupItem, uploadPricecatcher, processImportJob         |
| `workers/worker.module.ts`                  | Registered OpendosmImportProcessor + ImportsModule             |
| `api/package.json`                          | hyparquet ^1.25.1, @types/multer ^2.0.0, Jest moduleNameMapper |
| Barrel exports                              | Updated index.ts for repos, DTOs, services                     |

### Key Design Decisions

- **hyparquet over parquetjs**: Pure JS, zero native dependencies — safe for Alpine Docker without python/gcc build tools
- **Streaming batch model**: AsyncGenerator yields 1000-row chunks — constant memory regardless of file size
- **Two upload flows**: Lookup items (small, sync) vs pricecatcher (large, async via BullMQ) — different UX for different file sizes
- **Multer diskStorage**: Files saved to `uploads/opendosm/` with UUID filenames — persistent volume in Docker
- **ON CONFLICT upsert**: `opendosm_items.item_code` unique constraint enables idempotent re-imports
- **Separate OpenDOSM tables**: Not merged into products — Malay-language government data stays distinct from English supermarket products, linked via `product_opendosm_mappings`
- **inline asyncBufferFromFile**: hyparquet's `hyparquet/node` subpath export not resolvable under `moduleResolution: "node"` — inlined equivalent helper

---

## Phase 11c-1: Ingestion Worker Infrastructure + Jaya Grocer

### Deliverables

| Task                                                                                               | Status       |
| -------------------------------------------------------------------------------------------------- | ------------ |
| `discovered-products.ts` schema: `discovered_products` table (UUID PK, unique supermarket+SKU)     | 🟢 Completed |
| `DiscoveredProductStatus` enum in shared-types                                                     | 🟢 Completed |
| Migration `0005_sudden_marvel_apes.sql` — discovered_products + pg_trgm + GIN trigram index        | 🟢 Completed |
| Drizzle relations for discovered_products ↔ supermarkets                                           | 🟢 Completed |
| `IRetailerAdapter` interface + `ScrapeResult` / `ScrapedProduct` types                             | 🟢 Completed |
| `ScraperHttpService` — p-queue rate-limiting, user-agents rotation, file caching, dry-run mode     | 🟢 Completed |
| `JayaGrocerAdapter` — Shopify /products.json API, multi-variant product mapping                    | 🟢 Completed |
| `DiscoveredProductsRepository` — upsert (ON CONFLICT), findByStatus, updateStatus                  | 🟢 Completed |
| `IngestionService` — pipeline: scrape → SKU match → fuzzy match → dedup → price upsert → staging   | 🟢 Completed |
| `IngestionProcessor` — extends BaseWorkerProcessor, cron schedule (production-only)                | 🟢 Completed |
| `IngestionController` — POST /ingestion/trigger (manual), admin-only                               | 🟢 Completed |
| `DiscoveredProductsController` — GET/PATCH/DELETE /ingestion/discovered, admin-only                | 🟢 Completed |
| `IngestionModule` — wired into AppModule + WorkerModule                                            | 🟢 Completed |
| Repository enhancements: findByRetailerSkuAndSupermarket, existsForListingToday, findBySimilarName | 🟢 Completed |
| Dependencies: `user-agents`, `p-queue` + Jest mocks for ESM packages                               | 🟢 Completed |
| Unit tests: 7 new spec files (44 tests)                                                            | 🟢 Completed |
| Documentation: phase-status.md, database.md, workers.md, api-modules.md updated                    | 🟢 Completed |

### Test Results (Phase 11c-1)

```
Test Suites: 59 passed, 59 total
Tests:       515 passed, 515 total
New Specs:   scraper-http.service.spec.ts, jaya-grocer.adapter.spec.ts,
             discovered-products.repository.spec.ts, ingestion.service.spec.ts,
             ingestion.processor.spec.ts, ingestion.controller.spec.ts,
             discovered-products.controller.spec.ts
```

### Files Created

| Area         | Files                                                                               |
| ------------ | ----------------------------------------------------------------------------------- |
| Schema       | `database/schema/discovered-products.ts` (discovered_products table)                |
| Migration    | `database/migrations/0005_sudden_marvel_apes.sql`                                   |
| Interfaces   | `ingestion/interfaces/ingestion.interface.ts` (IRetailerAdapter, ScrapeResult, etc) |
| Services     | `ingestion/services/scraper-http.service.ts` (HTTP client with anti-bot)            |
| Services     | `ingestion/services/ingestion.service.ts` (pipeline orchestrator)                   |
| Adapters     | `ingestion/adapters/jaya-grocer.adapter.ts` (Shopify JSON adapter)                  |
| Repositories | `ingestion/repositories/discovered-products.repository.ts`                          |
| Controllers  | `ingestion/controllers/ingestion.controller.ts` (trigger endpoint)                  |
| Controllers  | `ingestion/controllers/discovered-products.controller.ts` (CRUD)                    |
| DTOs         | `ingestion/dto/ingestion.dto.ts` (trigger + update status DTOs)                     |
| Workers      | `workers/processors/ingestion.processor.ts` (extends BaseWorkerProcessor)           |
| Module       | `ingestion/ingestion.module.ts`                                                     |
| Mocks        | `__mocks__/p-queue.ts` (Jest mock for ESM-only package)                             |
| Tests        | 7 spec files (44 tests)                                                             |

### Files Modified

| File                                                    | Changes                                                   |
| ------------------------------------------------------- | --------------------------------------------------------- |
| `shared-types/src/index.ts`                             | Added DiscoveredProductStatus enum                        |
| `database/schema/index.ts`                              | Re-exports discovered-products                            |
| `database/schema/relations.ts`                          | discoveredProducts relations + supermarkets many relation |
| `retailers/repositories/product-listings.repository.ts` | Added findByRetailerSkuAndSupermarket                     |
| `retailers/services/product-listings.service.ts`        | Added findByRetailerSkuAndSupermarket wrapper             |
| `products/repositories/products.repository.ts`          | Added findBySimilarName (pg_trgm similarity)              |
| `pricing/repositories/price-histories.repository.ts`    | Added existsForListingToday                               |
| `pricing/services/price-histories.service.ts`           | Added existsForListingToday wrapper                       |
| `app.module.ts`                                         | Added IngestionModule import                              |
| `workers/worker.module.ts`                              | Added IngestionProcessor + IngestionModule                |
| `api/package.json`                                      | user-agents, p-queue, Jest p-queue mock                   |

### Key Design Decisions

- **Adapter pattern**: `IRetailerAdapter` interface allows adding new retailers without modifying core pipeline. Each adapter owns scraping logic.
- **HTTP-first for Jaya Grocer**: Shopify `/products.json` is a public REST API — no need for Playwright. Playwright reserved for Phase 11c-2 (DOM-based retailers).
- **Anti-bot by design**: Rate-limiting, UA rotation, caching, dry-run mode, page cap — all built into ScraperHttpService to prevent bans during development and production.
- **p-queue (ESM)**: Dynamic import pattern + Jest mock (same approach as hyparquet in 11b).
- **pg_trgm fuzzy matching**: GIN trigram index on `products.name` enables fast similarity search as fallback when SKU match fails.
- **Discovery staging**: Unmatched products go to `discovered_products` (pending admin review) rather than auto-creating product records — maintains data quality.
- **Dedup**: One price observation per listing per day — existsForListingToday check prevents duplicate history entries.
- **Production-only cron**: Ingestion cron schedule only registered when `NODE_ENV === 'production'` — prevents accidental scraping in development.

---

## Phase 11c-2: Playwright Adapters (Lotus's, AEON, Mydin)

### Deliverables

| Task                                                                                            | Status       |
| ----------------------------------------------------------------------------------------------- | ------------ |
| `ScraperPlaywrightService` — lazy Chromium launch, stealth, viewport randomization, auto-scroll | 🟢 Completed |
| `LotusAdapter` — lotuss.com.my SPA, category-based crawl, configurable CSS selectors            | 🟢 Completed |
| `AeonAdapter` — myaeon2go.com, API-style JSON extraction from script tags + DOM fallback        | 🟢 Completed |
| `MydinAdapter` — mydin.com.my, pagination via next-page selector, configurable categories       | 🟢 Completed |
| Jest mock for `playwright` module                                                               | 🟢 Completed |
| `IngestionModule` updated — all 4 adapters registered                                           | 🟢 Completed |
| `Dockerfile.worker` — switched to `mcr.microsoft.com/playwright` base image                     | 🟢 Completed |
| `docker-compose.yml` — added Playwright env vars for worker service                             | 🟢 Completed |
| Barrel exports updated (adapters/index.ts, services/index.ts)                                   | 🟢 Completed |
| Unit tests: 4 new spec files (32 tests)                                                         | 🟢 Completed |

### Test Results (Phase 11c-2)

```
Test Suites: 63 passed, 63 total
Tests:       547 passed, 547 total
New Specs:   scraper-playwright.service.spec.ts, lotus.adapter.spec.ts,
             aeon.adapter.spec.ts, mydin.adapter.spec.ts
```

### Files Created

| Area     | Files                                                                          |
| -------- | ------------------------------------------------------------------------------ |
| Services | `ingestion/services/scraper-playwright.service.ts` (browser lifecycle+stealth) |
| Adapters | `ingestion/adapters/lotus.adapter.ts` (Lotus's SPA scraper)                    |
| Adapters | `ingestion/adapters/aeon.adapter.ts` (AEON/myaeon2go scraper)                  |
| Adapters | `ingestion/adapters/mydin.adapter.ts` (Mydin scraper)                          |
| Mocks    | `__mocks__/playwright.ts` (Jest mock for Playwright)                           |
| Tests    | 4 spec files (32 tests)                                                        |

### Files Modified

| File                                       | Changes                                               |
| ------------------------------------------ | ----------------------------------------------------- |
| `ingestion/adapters/index.ts`              | Added LotusAdapter, AeonAdapter, MydinAdapter exports |
| `ingestion/services/index.ts`              | Added ScraperPlaywrightService export                 |
| `ingestion/ingestion.module.ts`            | Registered all 4 adapters + ScraperPlaywrightService  |
| `api/package.json`                         | Added `playwright` dependency                         |
| `api/jest.config.js`                       | Added playwright mock mapping                         |
| `infrastructure/docker/Dockerfile.worker`  | Switched base images to mcr.microsoft.com/playwright  |
| `infrastructure/docker/docker-compose.yml` | Added Playwright env vars for worker service          |

### Key Design Decisions

- **Shared browser instance**: `ScraperPlaywrightService` manages a single Chromium instance (lazy-launched) with isolated `BrowserContext` per adapter run — prevents resource waste from spawning multiple browsers.
- **Stealth by default**: webdriver flag removal, randomized viewport (1280-1480 × 800-1000), Malaysian locale/timezone, `--disable-blink-features=AutomationControlled`.
- **Configurable selectors**: Each adapter reads CSS selectors from env vars (e.g., `LOTUS_SEL_CARD`, `AEON_SEL_NAME`) with sensible defaults. Selectors must be verified against live sites on first deployment.
- **Category-based crawling**: Each adapter crawls a configurable list of category URLs (JSON arrays via env vars). Default categories cover major grocery sections.
- **Auto-scroll**: Built into ScraperPlaywrightService for SPA infinite-scroll pages. Scrolls in 400px increments until no new content or maxScrolls reached.
- **Playwright Docker image**: Worker Dockerfile switched from `node:22-alpine` to `mcr.microsoft.com/playwright:v1.50.0-noble` — includes Chromium + system dependencies pre-installed.
- **Graceful cleanup**: OnModuleDestroy closes browser. Per-run context/page cleanup via try/finally.

---

## Phase 11c-3: Pandan Midas Mart Adapter + Barcodes

### Deliverables

| Task                                                                                                       | Status       |
| ---------------------------------------------------------------------------------------------------------- | ------------ |
| `PandanAdapter` — 2-pass OpenCart scraper (category crawl → detail page barcode extraction)                | 🟢 Completed |
| `barcode` column added to `products`, `product_listings`, `discovered_products` tables                     | 🟢 Completed |
| Migration `0009_add_barcode_columns.sql` — barcode columns + partial indexes                               | 🟢 Completed |
| Partial indexes: `idx_products_barcode`, `idx_product_listings_barcode`, `idx_discovered_products_barcode` | 🟢 Completed |
| `IngestionModule` updated — PandanAdapter registered as 5th retailer adapter                               | 🟢 Completed |

### Key Details

- **Pandan adapter strategy**: 2-pass HTTP-based (no Playwright needed). Pass 1: crawl category listing pages for product stubs (id, name, price, image, categoryHint). Pass 2: fetch detail pages to extract **barcodes** from `<li class="product-ean">` elements + JSON-LD structured data
- **Barcode field**: `varchar(50)` nullable with partial indexes (WHERE barcode IS NOT NULL) on all three tables
- **Environment variables**: `PANDAN_SUPERMARKET_ID`, `PANDAN_BASE_URL`

---

## Phase 11c-4: SARA Eligibility Sync (MyKasih API)

### Deliverables

| Task                                                                                 | Status       |
| ------------------------------------------------------------------------------------ | ------------ |
| `SaraEligibilitySyncService` — batch barcode checking against MyKasih government API | 🟢 Completed |
| Integration with `aid_product_eligibility` table (upsert eligible/ineligible status) | 🟢 Completed |
| Rate limiting: 1 request per 500ms (configurable via `MYKASIH_REQUEST_DELAY_MS`)     | 🟢 Completed |
| Registered in AidModule                                                              | 🟢 Completed |

### Key Details

- **API**: POST to `wms.dialogasia.com/api/mobile-svc/product/saraforall-GetProductEligible` with `{ productBarcode, merchantID, programID }` — public endpoint discovered via reverse engineering (see [mykasih-reverse-engineering.md](mykasih-reverse-engineering.md))
- **Scope**: Queries all products with non-null barcodes, upserts eligibility into `aid_product_eligibility`
- **Environment variables**: `MYKASIH_API_BASE_URL`, `MYKASIH_PROGRAM_ID`, `MYKASIH_MERCHANT_ID`, `SARA_AID_PROGRAM_ID`, `MYKASIH_REQUEST_DELAY_MS`

---

## Phase 11b+: OpenDOSM Pipeline Extension (Matching + Translation + Price Import)

### Deliverables

| Task                                                                                              | Status       |
| ------------------------------------------------------------------------------------------------- | ------------ |
| `TranslationService` — Gemini 2.5 Flash Lite LLM for Malay → English product name translation     | 🟢 Completed |
| `PricecatcherMatchingService` — fuzzy matching of OpenDOSM items to canonical products (pg_trgm)  | 🟢 Completed |
| `PricecatcherPriceImportService` — parquet → price_histories via approved mappings                | 🟢 Completed |
| Two-tier confidence: auto-approved (≥0.6 similarity, confidence 0.80) vs pending_review (0.3–0.6) | 🟢 Completed |
| Resume support: `sourceBatchId` ("opendosm-YYYY-MM") detects already-imported files               | 🟢 Completed |
| Registered in ImportsModule                                                                       | 🟢 Completed |

### Key Details

- **Translation**: Gemini 2.5 Flash Lite REST API, 50 items per batch, 5s delay between chunks, exponential backoff on 429. Graceful degradation: returns original Malay text on failure
- **Matching pipeline**: Translate Malay names → English → pg_trgm `similarity()` against `products.name` → auto-approve (≥0.6), pending_review (0.3–0.6), skip (<0.3) → upsert `product_opendosm_mappings`
- **Price import**: Reads parquet files from `apps/pricecatcher/` (51 files: 2022-01 through 2026-02), maps via approved `product_opendosm_mappings`, inserts into `price_histories` with "OpenDOSM (DOSM)" as virtual supermarket
- **Environment variables**: `GEMINI_API_KEY`
- **New services in ImportsModule**: `TranslationService`, `PricecatcherMatchingService`, `PricecatcherPriceImportService`

---

## Phase 11e: Forecast Worker (Python)

### Deliverables

| Task                                                                                                                            | Status       |
| ------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Python forecast worker (`apps/forecast/`) — full BullMQ consumer with Prophet + ETS dual-model strategy                         | 🟢 Completed |
| `data.py` — price extraction: daily median across retailers via SQL joins + PERCENTILE_CONT                                     | 🟢 Completed |
| `models/prophet_model.py` — Primary Bayesian model with Malaysian holidays, tier-aware seasonality                              | 🟢 Completed |
| `models/ets_model.py` — ETS baseline (Holt-Winters), complexity scaled by data points                                           | 🟢 Completed |
| `writer.py` — DELETE-then-INSERT batch writer for `price_predictions` table                                                     | 🟢 Completed |
| `worker.py` — BullMQ consumer with tiered model selection (rich/moderate/sparse/insufficient)                                   | 🟢 Completed |
| `config.py` — centralized env-var config (DB, Redis, horizons, tier thresholds)                                                 | 🟢 Completed |
| NestJS `ForecastProcessor` stub — lifecycle tracking via BaseWorkerProcessor                                                    | 🟢 Completed |
| Migration `0008_material_shape.sql` — `base_price`, `pct_change`, `pct_change_lower`, `pct_change_upper` on `price_predictions` | 🟢 Completed |
| `Dockerfile.forecast` + docker-compose forecast service                                                                         | 🟢 Completed |
| Python tests: `test_data.py`, `test_models.py`                                                                                  | 🟢 Completed |

### Model Selection by Data Tier

| Tier         | Threshold | Models        | Rows per Product |
| ------------ | --------- | ------------- | ---------------- |
| **Rich**     | ≥ 90 pts  | Prophet + ETS | 6                |
| **Moderate** | ≥ 20 pts  | Prophet + ETS | 6                |
| **Sparse**   | ≥ 10 pts  | ETS only      | 3                |
| Insufficient | < 10 pts  | Skipped       | 0                |

### Prediction Output

Each prediction row includes: `product_id`, `horizon_days`, `predicted_at`, `target_date`, `yhat`, `yhat_lower`, `yhat_upper`, `model_name`, `model_version`, `dataset_version`, `base_price`, `pct_change`, `pct_change_lower`, `pct_change_upper`.

### Key Design Decisions

- **Split-worker pattern**: Both NestJS (lifecycle tracking) and Python (actual work) consume from `QueueName.FORECAST` queue. NestJS records `job_runs`, Python does the ML
- **Tiered model selection**: Data-point count determines model complexity — prevents overfitting on sparse data
- **Prophet fallback**: If Prophet fails, ETS still runs. Only counted as "failed" if both models error
- **Daily median prices**: SQL uses `PERCENTILE_CONT(0.5)` to aggregate across retailers, avoiding retailer-specific noise
- **Malaysian holidays**: Added as Prophet regressors for accurate seasonal adjustment
- **Horizons**: 7, 14, 30 days (configurable via `config.HORIZONS`)
- **Percentage change**: `pct_change = (yhat - base_price) / base_price * 100` for user-friendly display
- **BullMQ concurrency**: 1 — Prophet MCMC is CPU-intensive
- **Cron schedule**: `FORECAST_CRON` (default: "0 2 \* \* 0" = Sunday 2 AM)

### Files Created

| Area      | Files                                                                  |
| --------- | ---------------------------------------------------------------------- |
| Python    | `main.py`, `worker.py`, `data.py`, `writer.py`, `config.py`            |
| Models    | `models/prophet_model.py`, `models/ets_model.py`, `models/__init__.py` |
| Tests     | `tests/test_data.py`, `tests/test_models.py`, `tests/__init__.py`      |
| Config    | `requirements.txt`                                                     |
| NestJS    | `workers/processors/forecast.processor.ts`                             |
| Docker    | `Dockerfile.forecast`, docker-compose `forecast` service               |
| Migration | `0008_material_shape.sql` (4 new columns on `price_predictions`)       |

### Environment Variables

| Variable        | Description                     | Default                         |
| --------------- | ------------------------------- | ------------------------------- |
| `DATABASE_URL`  | PostgreSQL connection string    | (from root .env)                |
| `DB_HOST`       | PostgreSQL host (alternative)   | `localhost`                     |
| `DB_PORT`       | PostgreSQL port                 | `5432`                          |
| `DB_USER`       | PostgreSQL user                 | `valuetrack`                    |
| `DB_PASSWORD`   | PostgreSQL password             | `valuetrack`                    |
| `DB_NAME`       | PostgreSQL database             | `valuetrack`                    |
| `REDIS_HOST`    | Redis host for BullMQ           | `localhost`                     |
| `REDIS_PORT`    | Redis port                      | `6379`                          |
| `FORECAST_CRON` | Forecast schedule (NestJS side) | `0 2 * * 0` (weekly Sunday 2am) |

### Python Dependencies

```
prophet==1.2.1, cmdstanpy>=1.2, pandas>=2.1, numpy>=1.24,
statsmodels>=0.14, psycopg2-binary>=2.9, redis>=5.0,
bullmq>=2.0, python-dotenv>=1.0
```

---

## Phase 10: Jobs & Imports Modules

### Deliverables

| Task                                                                                  | Status       |
| ------------------------------------------------------------------------------------- | ------------ |
| Job interfaces (JobRun, NewJobRun from Drizzle schema)                                | 🟢 Completed |
| Import interfaces (OpendosmImport, NewOpendosmImport from Drizzle schema)             | 🟢 Completed |
| Job DTOs (JobRunResponseDto, JobRunsQueryDto with status/jobType/triggerType filters) | 🟢 Completed |
| Import DTOs (Create/Update/Response + ImportsQueryDto with status filter)             | 🟢 Completed |
| JobRunsRepository (findById, findAll with dynamic WHERE + pagination)                 | 🟢 Completed |
| OpendosmImportsRepository (full CRUD with status filter + pagination)                 | 🟢 Completed |
| JobsService (read-only: findAll, findById with NotFoundException)                     | 🟢 Completed |
| ImportsService (full CRUD: create, findAll, findById, update, delete)                 | 🟢 Completed |
| JobsController (2 endpoints: GET /jobs, GET /jobs/:id — admin-only)                   | 🟢 Completed |
| ImportsController (5 endpoints: POST/GET/GET/:id/PATCH/:id/DELETE/:id — admin-only)   | 🟢 Completed |
| JobsModule + ImportsModule registered in AppModule                                    | 🟢 Completed |
| Unit tests: 4 spec files (2 service + 2 controller)                                   | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                               | 🟢 Completed |

### Test Results (Phase 10)

```
Test Suites: 46 total (4 new specs + 42 existing)
Tests:       409 passed
New Specs:   jobs.service.spec.ts, jobs.controller.spec.ts,
             imports.service.spec.ts, imports.controller.spec.ts
```

### Files Created

| Module  | Layer        | Files                                                     |
| ------- | ------------ | --------------------------------------------------------- |
| Jobs    | Interfaces   | `job.interface.ts` (JobRun, NewJobRun)                    |
| Jobs    | DTOs         | `job.dto.ts` (JobRunResponseDto, JobRunsQueryDto)         |
| Jobs    | Repositories | `job-runs.repository.ts`                                  |
| Jobs    | Services     | `jobs.service.ts`                                         |
| Jobs    | Controllers  | `jobs.controller.ts`                                      |
| Jobs    | Tests        | 1 service spec, 1 controller spec                         |
| Jobs    | Module       | `jobs.module.ts`                                          |
| Imports | Interfaces   | `import.interface.ts` (OpendosmImport, NewOpendosmImport) |
| Imports | DTOs         | `import.dto.ts` (4 DTO classes)                           |
| Imports | Repositories | `opendosm-imports.repository.ts`                          |
| Imports | Services     | `imports.service.ts`                                      |
| Imports | Controllers  | `imports.controller.ts`                                   |
| Imports | Tests        | 1 service spec, 1 controller spec                         |
| Imports | Module       | `imports.module.ts`                                       |

### Key Design Decisions

- **Access model**: Admin-only for both jobs and imports (no consumer access)
- **Jobs**: Read-only — workers create/update job runs in Phase 11
- **Imports**: Track import records CRUD + OpenDOSM parquet upload (Phase 11b)
- **File storage**: Local disk planned for when upload arrives
- **No errorStack in response**: Excluded from JobRunResponseDto for security

---

## Phase 9: Alerts Module

### Deliverables

| Task                                                                                       | Status       |
| ------------------------------------------------------------------------------------------ | ------------ |
| Alert interfaces (AlertRule, AlertEvent, NewAlertRule, NewAlertEvent, AlertRuleWithEvents) | 🟢 Completed |
| Alert DTOs (7 classes: Create/Update/Response for Rule + EventResponse + EventsQuery)      | 🟢 Completed |
| AlertRulesRepository (CRUD, findByUserId, findAll, countActiveByUserId with pagination)    | 🟢 Completed |
| AlertEventsRepository (read-only findByRuleId with pagination)                             | 🟢 Completed |
| AlertRulesService (CRUD, ownership validation, product validation, max 10 rule limit)      | 🟢 Completed |
| AlertEventsService (read-only listing, ownership check via rule ownership)                 | 🟢 Completed |
| AlertRulesController (5 endpoints: create, list, get, update, delete)                      | 🟢 Completed |
| AlertEventsController (1 endpoint: list events per rule)                                   | 🟢 Completed |
| AlertsModule registered in AppModule (imports ProductsModule)                              | 🟢 Completed |
| Unit tests: 4 spec files (2 service + 2 controller)                                        | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                                    | 🟢 Completed |

### Test Results (Phase 9)

```
Test Suites: 42 total (4 new alerts specs + 38 existing)
Tests:       378 passed
New Specs:   alert-rules.service.spec.ts, alert-events.service.spec.ts,
             alert-rules.controller.spec.ts, alert-events.controller.spec.ts
```

### Files Created

| Module | Layer        | Files                                                     |
| ------ | ------------ | --------------------------------------------------------- |
| Alerts | Interfaces   | `alert.interface.ts` (4 types + 1 composite)              |
| Alerts | DTOs         | `alert.dto.ts` (7 DTO classes)                            |
| Alerts | Repositories | `alert-rules.repository.ts`, `alert-events.repository.ts` |
| Alerts | Services     | `alert-rules.service.ts`, `alert-events.service.ts`       |
| Alerts | Controllers  | `alert-rules.controller.ts`, `alert-events.controller.ts` |
| Alerts | Tests        | 2 service specs, 2 controller specs                       |
| Alerts | Module       | `alerts.module.ts`                                        |

### Key Design Decisions

- **Access model**: Users see only their own rules; admin can list/view all
- **Rule limit**: Max 10 active rules per user (`ALERT_MAX_RULES_PER_USER` env var), returns 422 on exceed
- **Events**: Read-only per-rule listing (worker writes events in Phase 11d)
- **No Redis caching**: Simple DB reads for CRUD operations
- **Product validation**: ProductsService.findById validates product exists before rule creation

---

## Phase 8: Aid Module

### Deliverables

| Task                                                                                                                       | Status       |
| -------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `AidSource` enum added to `@valuetrack/shared-types` (`MANUAL`, `AUTOMATED`)                                               | 🟢 Completed |
| Unique constraints on `aid_product_eligibility(program, product)` + `aid_supermarket_eligibility(program, supermarket)`    | 🟢 Completed |
| Migration `0003_add_aid_unique_constraints.sql` generated and applied                                                      | 🟢 Completed |
| Aid interfaces (AidProgram, AidProductEligibility, AidSupermarketEligibility + composites)                                 | 🟢 Completed |
| Aid DTOs (13 classes: Create/Update/Response for Program + ProductEligibility + SupermarketEligibility + EligibilityQuery) | 🟢 Completed |
| AidProgramsRepository (CRUD with pagination)                                                                               | 🟢 Completed |
| AidProductEligibilityRepository (CRUD, effective-date filtering, uniqueness check)                                         | 🟢 Completed |
| AidSupermarketEligibilityRepository (CRUD, effective-date filtering, uniqueness check)                                     | 🟢 Completed |
| AidProgramsService (CRUD, NotFoundException on missing)                                                                    | 🟢 Completed |
| AidEligibilityService (product/supermarket validation, Redis caching 300s TTL, conflict detection)                         | 🟢 Completed |
| AidProgramsController (5 endpoints: create, list, get, update, delete)                                                     | 🟢 Completed |
| AidEligibilityController (8 endpoints: CRUD for product + supermarket eligibility)                                         | 🟢 Completed |
| AidModule registered in AppModule (imports ProductsModule, RetailersModule)                                                | 🟢 Completed |
| Unit tests: 4 spec files (2 service + 2 controller)                                                                        | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                                                                    | 🟢 Completed |

### Test Results (Phase 8)

```
Test Suites: 38 total (4 new aid specs + 34 existing)
Tests:       339 passed
New Specs:   aid-programs.service.spec.ts, aid-eligibility.service.spec.ts,
             aid-programs.controller.spec.ts, aid-eligibility.controller.spec.ts
```

### Files Created

| Module | Layer        | Files                                                                                                              |
| ------ | ------------ | ------------------------------------------------------------------------------------------------------------------ |
| Aid    | Interfaces   | `aid.interface.ts` (6 types + 1 composite)                                                                         |
| Aid    | DTOs         | `aid.dto.ts` (13 DTO classes)                                                                                      |
| Aid    | Repositories | `aid-programs.repository.ts`, `aid-product-eligibility.repository.ts`, `aid-supermarket-eligibility.repository.ts` |
| Aid    | Services     | `aid-programs.service.ts`, `aid-eligibility.service.ts`                                                            |
| Aid    | Controllers  | `aid-programs.controller.ts`, `aid-eligibility.controller.ts`                                                      |
| Aid    | Tests        | 2 service specs, 2 controller specs                                                                                |
| Aid    | Module       | `aid.module.ts`                                                                                                    |
| Schema | Migration    | `0003_add_aid_unique_constraints.sql`                                                                              |

---

## Phase 7: Spending Module

### Deliverables

| Task                                                                                   | Status       |
| -------------------------------------------------------------------------------------- | ------------ |
| `TransactionSource` enum updated: `MANUAL`, `AUTOMATED`, `RECEIPT_SCAN`                | 🟢 Completed |
| Spending interfaces (Transaction, Item, TransactionWithItems + 4 analytics interfaces) | 🟢 Completed |
| Spending DTOs (12 classes: Create/Update/Response for Transaction + Item + Analytics)  | 🟢 Completed |
| SpendingTransactionsRepository (CRUD, date-range filters, paginated findByUserId)      | 🟢 Completed |
| SpendingItemsRepository (createBatch, findByTransactionId, deleteByTransactionId)      | 🟢 Completed |
| SpendingService (CRUD with nested items, ownership validation, admin bypass)           | 🟢 Completed |
| SpendingAnalyticsService (4 raw SQL analytics, Redis caching, cache invalidation)      | 🟢 Completed |
| SpendingController (5 endpoints: create, list, get, update, delete)                    | 🟢 Completed |
| SpendingAnalyticsController (4 endpoints: monthly, by-category, by-store, trends)      | 🟢 Completed |
| SpendingModule registered in AppModule                                                 | 🟢 Completed |
| Unit tests: 4 spec files (2 service + 2 controller)                                    | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                                | 🟢 Completed |

### Test Results (Phase 7)

```
Test Suites: 34 total (4 new spending specs + 30 existing)
Tests:       292 passed
New Specs:   spending.service.spec.ts, spending-analytics.service.spec.ts,
             spending.controller.spec.ts, spending-analytics.controller.spec.ts
```

### Files Created

| Module   | Layer        | Files                                                                 |
| -------- | ------------ | --------------------------------------------------------------------- |
| Spending | Interfaces   | `spending.interface.ts` (6 types + 4 analytics interfaces)            |
| Spending | DTOs         | `spending.dto.ts` (12 DTO classes)                                    |
| Spending | Repositories | `spending-transactions.repository.ts`, `spending-items.repository.ts` |
| Spending | Services     | `spending.service.ts`, `spending-analytics.service.ts`                |
| Spending | Controllers  | `spending.controller.ts`, `spending-analytics.controller.ts`          |
| Spending | Tests        | 2 service specs, 2 controller specs                                   |
| Spending | Module       | `spending.module.ts`                                                  |

---

## Phase 6: Search Module

### Deliverables

| Task                                                                                      | Status       |
| ----------------------------------------------------------------------------------------- | ------------ |
| `name` column added to products table (varchar 255, NOT NULL)                             | 🟢 Completed |
| `search_vector` tsvector column with GIN index on products                                | 🟢 Completed |
| Drizzle custom type for tsvector (`custom-types.ts`)                                      | 🟢 Completed |
| Migration `0002_chunky_shinko_yamashiro.sql` (column, index, trigger, backfill)           | 🟢 Completed |
| DB trigger: auto-update search_vector on INSERT/UPDATE of name/brand                      | 🟢 Completed |
| `SearchSortBy` enum in `@valuetrack/shared-types`                                         | 🟢 Completed |
| Product DTOs updated with `name` field (Create, Update, Response)                         | 🟢 Completed |
| `ISearchEngine` interface + `SEARCH_ENGINE` injection token (ADR-004 facade)              | 🟢 Completed |
| Search DTOs (SearchQueryDto, SearchProductResponseDto, SearchResultResponseDto)           | 🟢 Completed |
| PostgresFtsEngine (CTE-based raw SQL, FTS match, price aggregation, all filters/sorts)    | 🟢 Completed |
| SearchService (Redis caching with SHA256 hash keys, configurable TTL, cache invalidation) | 🟢 Completed |
| SearchController (`GET /search/products` with query params)                               | 🟢 Completed |
| SearchModule registered in AppModule                                                      | 🟢 Completed |
| ProductsService updated: `create()`, `update()`, `toResponseDto()` include `name`         | 🟢 Completed |
| Unit tests: 3 spec files (engine, service, controller) + existing specs fixed             | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                                   | 🟢 Completed |

### Test Results (Phase 6)

```
Test Suites: 30 total (3 new search specs + 27 existing)
Tests:       244 passed
New Specs:   postgres-fts.engine.spec.ts, search.service.spec.ts,
             search.controller.spec.ts
```

### Files Created

| Module | Layer        | Files                                                      |
| ------ | ------------ | ---------------------------------------------------------- |
| Search | Interfaces   | `search.interface.ts` (ISearchEngine, SearchOptions, etc.) |
| Search | DTOs         | `search.dto.ts` (3 DTO classes)                            |
| Search | Repositories | `postgres-fts.engine.ts` (ISearchEngine implementation)    |
| Search | Services     | `search.service.ts` (Redis caching layer)                  |
| Search | Controllers  | `search.controller.ts` (1 endpoint)                        |
| Search | Tests        | 1 engine spec, 1 service spec, 1 controller spec           |
| Search | Module       | `search.module.ts`                                         |
| Schema | Custom Types | `custom-types.ts` (tsvector Drizzle custom type)           |
| Schema | Migration    | `0002_chunky_shinko_yamashiro.sql`                         |

---

## Phase 5: Cart Module

### Deliverables

| Task                                                                                | Status       |
| ----------------------------------------------------------------------------------- | ------------ |
| Composite unique constraint on `cart_items (cart_id, product_id)`                   | 🟢 Completed |
| Migration `0001_dapper_wild_pack.sql` generated and applied                         | 🟢 Completed |
| Cart interfaces (Cart, CartItem, ComparisonItem, RetailerPriceComparison)           | 🟢 Completed |
| Cart DTOs (11 classes: Create/Update/Response for Cart + CartItem + Comparison)     | 🟢 Completed |
| CartsRepository (CRUD with pagination)                                              | 🟢 Completed |
| CartItemsRepository (upsert via onConflictDoUpdate, quantity increment on conflict) | 🟢 Completed |
| CartsService (CRUD, findDetail, ownership validation)                               | 🟢 Completed |
| CartItemsService (addItem with product validation, compare across retailers)        | 🟢 Completed |
| CartsController (6 endpoints: create, list, detail, compare, update, delete)        | 🟢 Completed |
| CartItemsController (4 endpoints: add, update, remove, clear)                       | 🟢 Completed |
| CartModule registered in AppModule (imports Products, Retailers, Pricing)           | 🟢 Completed |
| Unit tests: 4 spec files (2 service + 2 controller)                                 | 🟢 Completed |
| Documentation: api-modules.md + phase-status.md updated                             | 🟢 Completed |
| Fix: users.service.spec.ts bcrypt mock (pre-existing timeout)                       | 🟢 Completed |

### Test Results (Phase 5)

```
Test Suites: 27 total (4 new cart specs + 23 existing)
Tests:       229 passed
New Specs:   carts.service.spec.ts, cart-items.service.spec.ts,
             carts.controller.spec.ts, cart-items.controller.spec.ts
```

### Files Created

| Module | Layer        | Files                                             |
| ------ | ------------ | ------------------------------------------------- |
| Cart   | Interfaces   | `cart.interface.ts`                               |
| Cart   | DTOs         | `cart.dto.ts` (11 DTO classes)                    |
| Cart   | Repositories | `carts.repository.ts`, `cart-items.repository.ts` |
| Cart   | Services     | `carts.service.ts`, `cart-items.service.ts`       |
| Cart   | Controllers  | `carts.controller.ts`, `cart-items.controller.ts` |
| Cart   | Tests        | 2 service specs, 2 controller specs               |
| Cart   | Module       | `cart.module.ts`                                  |
