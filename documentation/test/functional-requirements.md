# Functional Requirements — ValueTrack

Derived from codebase analysis. Each requirement describes **what the system must do**.

---

## FR-01: User Authentication & Account Management

| ID | Requirement |
|---|---|
| FR-01.1 | The system must allow users to register using email and a 6-digit OTP (expires in 10 minutes) |
| FR-01.2 | The system must authenticate users with email and password, returning a short-lived access token (15 min) and a refresh token (7 days) |
| FR-01.3 | The system must allow users to refresh their access token using a valid refresh token |
| FR-01.4 | The system must support password reset via a time-limited token sent to the user's email (expires in 1 hour) |
| FR-01.5 | The system must allow authenticated users to retrieve their own profile |
| FR-01.6 | The system must enforce role-based access control across four tiers: consumer, staff, manager, admin |
| FR-01.7 | The system must restrict sensitive staff actions (e.g. triggering ingestion, modifying product data) behind a manager approval workflow |
| FR-01.8 | The system must register and manage FCM device tokens per user account for push notification delivery |

---

## FR-02: Product Catalog

| ID | Requirement |
|---|---|
| FR-02.1 | The system must allow staff and above to create, update, and delete products |
| FR-02.2 | Each product must record name, brand, unit label, unit size, barcode, category, and active status |
| FR-02.3 | The system must support product categories with a parent–child hierarchy |
| FR-02.4 | The system must expose a paginated list of products filterable by category |
| FR-02.5 | The system must return a configurable list of popular products (default top 6) |
| FR-02.6 | The system must associate products with one or more supermarkets via product listings, each carrying a retailer SKU, source URL, barcode, pack size, and pack unit |

---

## FR-03: Price Tracking

| ID | Requirement |
|---|---|
| FR-03.1 | The system must store the current price per product listing (one record per product–supermarket pair), including observed timestamp |
| FR-03.2 | The system must maintain a time-series price history per product listing, tagged with source (scraper or opendosm) and source batch ID |
| FR-03.3 | The system must deduplicate price history to at most one entry per listing per calendar day |
| FR-03.4 | The system must allow price history to be queried by product, retailer, and date range |
| FR-03.5 | The system must support upsert of current prices (insert or update on conflict) |

---

## FR-04: Product Search

| ID | Requirement |
|---|---|
| FR-04.1 | The system must provide full-text product search across product name and brand |
| FR-04.2 | Search results must be filterable by category, supermarket, minimum price, and maximum price |
| FR-04.3 | Search results must support sorting (e.g. relevance, price ascending/descending) |
| FR-04.4 | Search results must be paginated |
| FR-04.5 | The search implementation must be swappable (currently Postgres FTS; Meilisearch planned) |

---

## FR-05: Price Forecasting

| ID | Requirement |
|---|---|
| FR-05.1 | The system must generate price forecasts for 7-day, 14-day, and 30-day horizons per product |
| FR-05.2 | Forecasts must include a point estimate (yhat) and an 80% confidence interval (yhat_lower, yhat_upper) |
| FR-05.3 | The system must classify each product's data quality into tiers (rich ≥90 pts, moderate ≥20, sparse ≥5, insufficient <5) and skip forecasting for insufficient-tier products |
| FR-05.4 | Forecasts must incorporate Malaysian public holiday seasonality |
| FR-05.5 | The system must record model name, model version, and dataset version alongside each prediction for reproducibility |
| FR-05.6 | The forecast job must replace previous predictions for a product atomically (DELETE-then-INSERT in a transaction) |
| FR-05.7 | Admins must be able to trigger forecast jobs manually or on a configurable cron schedule (default: weekly Sunday 02:00) |
| FR-05.8 | Admins must be able to stop a running forecast job gracefully via a stop-request mechanism |

---

## FR-06: Price Alerts

| ID | Requirement |
|---|---|
| FR-06.1 | Consumers must be able to create alert rules specifying a product, a threshold price, and a direction (above or below) |
| FR-06.2 | Each alert rule must support a configurable cooldown window (default 24 hours) to prevent repeated notifications for the same condition |
| FR-06.3 | The system must evaluate alert rules asynchronously after every price update without blocking the ingestion pipeline |
| FR-06.4 | When an alert rule is triggered, the system must send an FCM push notification to all registered devices of the rule owner |
| FR-06.5 | The system must log every alert event with its status: pending, sent, suppressed, or failed |
| FR-06.6 | Alert rules must be deactivatable without deletion |
| FR-06.7 | Alert rules must also be evaluated on a background polling schedule (default every 15 minutes) |

---

## FR-07: Shopping Cart & Price Comparison

| ID | Requirement |
|---|---|
| FR-07.1 | Consumers must be able to create, rename, and delete named shopping carts |
| FR-07.2 | Consumers must be able to add, update quantity of, and remove products from their cart |
| FR-07.3 | The system must calculate the total cart cost at each retailer and return a ranked cross-retailer comparison |
| FR-07.4 | The system must check real-time product availability across stores for all items in a cart |
| FR-07.5 | The system must recommend nearby stores within a user-specified radius using store latitude/longitude |
| FR-07.6 | Consumers must only be able to access their own carts; staff and above may access any cart |

---

## FR-08: Spending Analytics

| ID | Requirement |
|---|---|
| FR-08.1 | Consumers must be able to manually log spending transactions with store, date, and line items (product, quantity, unit price) |
| FR-08.2 | The system must calculate monthly spending totals per user |
| FR-08.3 | The system must provide spending breakdowns by product category and by store |
| FR-08.4 | The system must expose time-series spending trend data |
| FR-08.5 | The system must generate product purchase recommendations based on the user's spending history |
| FR-08.6 | Consumers must only see their own spending data |

---

## FR-09: Government Aid Program (SARA)

| ID | Requirement |
|---|---|
| FR-09.1 | The system must maintain a registry of government aid programs with associated eligible products and eligible supermarkets, each with effective date ranges |
| FR-09.2 | The system must sync product eligibility under SARA by querying the MyKasih API per product barcode (with 500 ms rate-limit delays) |
| FR-09.3 | The system must provide a filtered list of categories and products that are eligible under a given aid program |
| FR-09.4 | The system must generate budget-constrained basket recommendations for SARA-eligible products, supporting cooking-style filters (quick meals, raw ingredients, light meals, mixed) and dietary preferences |
| FR-09.5 | Basket recommendations must support three scoring priorities: cheapest, best value, and my habits (weighted by price, price trend, and user affinity) |

---

## FR-10: Web Scraping (Price Ingestion)

| ID | Requirement |
|---|---|
| FR-10.1 | The system must scrape product prices from Jaya Grocer, Lotus's, AEON, Mydin, and Pandan Midas on a configurable schedule (default every 6 hours) |
| FR-10.2 | Each scraper adapter must normalise raw retailer data into a standard schema (product name, price, unit, barcode, image URL) |
| FR-10.3 | The system must match scraped products to canonical products via SKU-based fast lookup first, then fuzzy similarity fallback |
| FR-10.4 | The system must stage unmatched scraped products in `discovered_products` for admin review before integration |
| FR-10.5 | The scraping infrastructure must implement anti-bot measures: request rate limiting (1 req at a time), randomised delays (±30%), user-agent rotation, and response caching (1-hour TTL) |
| FR-10.6 | After each successful price write, the system must notify the alert subsystem to evaluate relevant rules |
| FR-10.7 | Admins must be able to trigger, monitor, and stop scraping jobs from the admin dashboard |

---

## FR-11: OpenDOSM Government Data Import

| ID | Requirement |
|---|---|
| FR-11.1 | The system must accept parquet-format government price data uploads (lookup_item and pricecatcher datasets) |
| FR-11.2 | The system must parse parquet files using streaming batch processing (1 000 rows per batch) |
| FR-11.3 | The system must translate Malay government item names to English products using fuzzy pg_trgm similarity matching |
| FR-11.4 | Product-to-government-item mappings must be staged as `pending_review` until approved or rejected by an admin |
| FR-11.5 | Price history from government data must only be imported from approved mappings |
| FR-11.6 | Each import must track rows read, loaded, and rejected, and must be resumable on failure |
| FR-11.7 | Import operations must be idempotent (re-running does not create duplicate records; source_batch_id used for dedup) |

---

## FR-12: Background Job Management

| ID | Requirement |
|---|---|
| FR-12.1 | The system must queue all long-running operations (import, scraping, alerts, forecast) using BullMQ |
| FR-12.2 | Failed jobs must be automatically retried up to 3 times using exponential backoff (5s → 25s → 125s) |
| FR-12.3 | Jobs that exhaust retries must be moved to a dead-letter queue |
| FR-12.4 | Each job run must be tracked in the `job_runs` table (status, started_at, finished_at, duration_ms, error_summary, error_stack) |
| FR-12.5 | Jobs must report real-time progress (0–100%) visible to admins on the dashboard |
| FR-12.6 | Admins must be able to stop running jobs via a Redis-backed stop-request mechanism |
| FR-12.7 | Completed job records must be retained for 7 days; failed records for 30 days |

---

## FR-13: System Administration & Monitoring

| ID | Requirement |
|---|---|
| FR-13.1 | The system must expose a `/health` endpoint reporting database, Redis, queue, and uptime status |
| FR-13.2 | The system must expose a queue stats endpoint (`/admin/queues`) for all four BullMQ queues |
| FR-13.3 | The system must maintain an audit log of all sensitive actions (product changes, eligibility changes, data imports), capturing before/after snapshots |
| FR-13.4 | All audit log entries must be written asynchronously (fire-and-forget) and must not block the request lifecycle |
| FR-13.5 | The system must record all approval requests and their outcomes (approved/rejected, who approved, when) |
