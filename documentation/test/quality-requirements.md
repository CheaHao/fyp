# Quality Requirements (Non-Functional Requirements) — ValueTrack

Derived from codebase analysis. Each requirement describes **how well the system must perform**.

---

## QR-01: Performance

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-01.1 | Paginated list endpoints must respond within 500 ms under normal load | Default page limit of 20 items; DB indexes on listing + observed_at |
| QR-01.2 | Product search must return results within 1 second | Postgres FTS with tsvector; planned Meilisearch upgrade for larger catalogs |
| QR-01.3 | Cart cross-retailer price comparison must complete within 2 seconds | In-memory aggregation across store rows fetched from indexed current_prices |
| QR-01.4 | Alert enqueue after a price write must complete in under 100 ms (non-blocking) | Two-stage design: lightweight AlertCheckerService → async AlertProcessor job |
| QR-01.5 | The forecast job must complete for all products within 2 hours | BullMQ lock duration set to 2 hours; typical run ~40 minutes |
| QR-01.6 | Each scraper adapter must complete a full product crawl (up to 50 pages) within 30 minutes | p-queue concurrency 1, 2000 ms base delay per request |
| QR-01.7 | OpenDOSM parquet import must process rows in batches of 1 000 to bound memory usage | Streaming batch design in OpendosmImportProcessor |
| QR-01.8 | Current prices may be cached with a TTL of 300 seconds to reduce repeated DB reads | PRICE_CACHE_TTL_SECONDS environment variable |

---

## QR-02: Reliability & Fault Tolerance

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-02.1 | All background jobs must be retried automatically up to 3 times on transient failure using exponential backoff (5 s → 25 s → 125 s) | BullMQ retry policy in queue configuration |
| QR-02.2 | Jobs that exhaust retries must be moved to a dead-letter queue and not silently discarded | DLQ configuration per queue |
| QR-02.3 | Price ingestion must be idempotent — re-running must not create duplicate price history records | Dedup logic: at most 1 price per listing per calendar day (source_batch_id guard) |
| QR-02.4 | The forecast job must not corrupt existing predictions on failure — writes must be atomic (DELETE-then-INSERT in a transaction) | Python worker uses single DB transaction per product |
| QR-02.5 | Alert notifications must not be sent twice within the cooldown window — cooldown must survive worker restarts | Cooldown enforced via Redis TTL key (survives process restart) |
| QR-02.6 | The API must remain available while workers are processing jobs | Workers run as independent processes; API and worker share only DB + Redis |
| QR-02.7 | Workers must drain active jobs before shutting down (graceful shutdown on SIGTERM) | SIGTERM handler in BaseWorkerProcessor |
| QR-02.8 | The system must implement liveness and readiness health checks at `/health` | Returns DB, Redis, queue, and uptime status |

---

## QR-03: Scalability

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-03.1 | The product catalog must support thousands of products without degrading search or list performance | Postgres indexes; Meilisearch planned for scale |
| QR-03.2 | The system must support thousands of concurrent user accounts with independent carts, alerts, and spending records | Row-scoped ownership; no shared mutable global state |
| QR-03.3 | Worker processes must be independently scalable (deploy more worker replicas without changing the API) | Separate Dockerfile per service; BullMQ pulls from shared Redis queue |
| QR-03.4 | The forecast worker must be limited to 1 concurrent job (concurrency: 1) to prevent CPU and memory exhaustion from Prophet MCMC | Configured in BullMQ worker options |
| QR-03.5 | Parquet import batching must allow the import to scale to arbitrarily large government datasets without running out of memory | 1 000-row streaming batch in OpendosmImportProcessor |

---

## QR-04: Security

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-04.1 | User passwords must be hashed using bcrypt with a minimum of 12 rounds | BCRYPT_ROUNDS environment variable; AuthService uses bcrypt |
| QR-04.2 | JWT access tokens must be signed with a 256-bit-equivalent secret and expire in 15 minutes | JWT_SECRET; expiry in JwtStrategy |
| QR-04.3 | JWT refresh tokens must use a separate signing secret and expire in 7 days | JWT_REFRESH_SECRET; type claim checked in refresh guard |
| QR-04.4 | All request bodies must be validated and sanitised using class-validator and class-transformer before reaching business logic | Global ValidationPipe in NestJS bootstrap |
| QR-04.5 | CORS origins must be explicitly configured and restricted (not open wildcard) | CORS_ORIGINS environment variable |
| QR-04.6 | All endpoints except public ones (health, auth) must require a valid JWT | JwtAuthGuard applied globally; public routes decorated with @Public() |
| QR-04.7 | Sensitive admin operations must be protected by the manager approval workflow before execution | ApprovalsService; staff-tier routes check approval status before proceeding |
| QR-04.8 | Scraper request caching must use SHA-256 keying to prevent cache poisoning via crafted URLs | ScraperHttpService uses SHA256(url) as cache key |
| QR-04.9 | Uploaded parquet files must be stored in a designated, isolated upload directory | UPLOAD_DIR environment variable; not served publicly |

---

## QR-05: Data Integrity

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-05.1 | All foreign key relationships must be enforced at the database level | Drizzle schema with FK constraints |
| QR-05.2 | Unique constraints must prevent duplicate product listings (product_id + supermarket_id), duplicate mappings (product_id + item_code), and duplicate discovered products (supermarket_id + retailer_sku) | Unique constraints in schema |
| QR-05.3 | Barcode columns must use partial indexes (WHERE barcode IS NOT NULL) to keep lookup performance constant as null-barcode rows grow | Drizzle schema partial index definition |
| QR-05.4 | Price history queries by time range must be served by a composite index on (product_listing_id, observed_at) | Schema index in price_histories table |
| QR-05.5 | Aid eligibility records must have unique constraints per (aid_program_id, product_id) and per (aid_program_id, supermarket_id) to prevent conflicting eligibility entries | Schema unique constraints |
| QR-05.6 | Every price record must carry a source label (scraper or opendosm) and a source batch ID for traceability | source enum and source_batch_id columns in price_histories |
| QR-05.7 | Product-to-government-item mappings must record confidence score and mapping method (auto_approved, fuzzy_matched, human_approved) | product_opendosm_mappings schema |

---

## QR-06: Maintainability

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-06.1 | Each feature domain must be encapsulated in its own NestJS module with explicit imports/exports | Module-per-domain architecture (auth, products, pricing, cart, alerts, spending, aid, imports, ingestion, forecast, jobs) |
| QR-06.2 | All services must be injectable via NestJS dependency injection to allow unit testing with mocks | @Injectable() throughout; no static singletons |
| QR-06.3 | Database schema changes must be managed through versioned migration files (Drizzle ORM) | `apps/api/src/database/migrations/` committed alongside schema |
| QR-06.4 | All environment-specific configuration must be externalised in environment variables; no secrets in code | .env.example documents all required variables |
| QR-06.5 | Application logs must use structured format (ISO timestamp, level, name) to support log aggregation and parsing | Structured logging config in NestJS bootstrap |
| QR-06.6 | Worker base class (BaseWorkerProcessor) must handle job lifecycle events uniformly — concrete workers implement only business logic | Abstract base class pattern |
| QR-06.7 | Search implementation must be hidden behind a SearchInterface façade to allow provider swap without changing callers | SearchInterface + PostgresFtsSearchService + planned MeilisearchSearchService |

---

## QR-07: Availability & Operability

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-07.1 | The system must expose a `/health` endpoint that reports the status of PostgreSQL, Redis, each BullMQ queue, and process uptime | HealthController |
| QR-07.2 | Queue statistics (waiting, active, completed, failed counts) must be accessible via `/admin/queues` without restarting services | AdminController reads BullMQ queue stats |
| QR-07.3 | All four queues (import, ingestion, alert, forecast) must have independent dead-letter queues visible to admins | Per-queue DLQ in BullMQ config |
| QR-07.4 | Completed job records must be automatically cleaned up after 7 days; failed records after 30 days | removeOnComplete / removeOnFail in BullMQ job options |
| QR-07.5 | Redis must use AOF persistence to avoid losing queue state on container restart | Redis service config in docker-compose.yml |
| QR-07.6 | PostgreSQL data must persist across container restarts via a named Docker volume | pg_data volume in docker-compose.yml |
| QR-07.7 | Uploaded parquet files must persist across container restarts via a named Docker volume | uploads_data volume in docker-compose.yml |

---

## QR-08: Compliance & Auditability

| ID | Requirement | Source / Evidence |
|---|---|---|
| QR-08.1 | All sensitive write operations (product changes, eligibility changes, data imports) must generate an audit log entry with before and after snapshots | AuditInterceptor + @Audited() decorator |
| QR-08.2 | Audit log writes must be non-blocking and must not affect request latency | Fire-and-forget pattern in AuditInterceptor |
| QR-08.3 | All approval requests must be persisted with requester identity, requested action, approval outcome, and approver identity | ApprovalsService + approval_requests records |
| QR-08.4 | Job runs must capture error summary and full error stack on failure for post-incident diagnosis | error_summary and error_stack columns in job_runs |
| QR-08.5 | Government price data must be traceable to its original import batch via source_batch_id | opendosm_imports → opendosm_prices → price_histories lineage |
| QR-08.6 | The system must record which user triggered each job (user_id FK on job_runs, nullable for scheduled jobs) | job_runs.user_id FK |
