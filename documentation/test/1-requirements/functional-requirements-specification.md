# Functional Requirements Specification (FRS)

**Document Type**: Requirements Specification
**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved
**Scope**: ValueTrack — Malaysian Price Tracking Platform

---

## Table of Contents

1. [Overview](#overview)
2. [Module 1: Authentication & Authorization](#module-1-authentication--authorization)
3. [Module 2: Product Management](#module-2-product-management)
4. [Module 3: Pricing & Price History](#module-3-pricing--price-history)
5. [Module 4: Shopping Cart](#module-4-shopping-cart)
6. [Module 5: Spending Tracker](#module-5-spending-tracker)
7. [Module 6: Price Alerts](#module-6-price-alerts)
8. [Module 7: Recommendations Engine](#module-7-recommendations-engine)
9. [Module 8: Data Ingestion](#module-8-data-ingestion)
10. [Module 9: Price Forecasting](#module-9-price-forecasting)
11. [Module 10: Government Integration](#module-10-government-integration)
12. [Module 11: Admin Workflows](#module-11-admin-workflows)
13. [Module 12: Mobile & Notifications](#module-12-mobile--notifications)

---

## Overview

ValueTrack is a consumer price-tracking platform for Malaysia. It enables users to:

- Compare prices across 4 live-scraped retailers (AEON, Jaya Grocer, Lotus, Mydin) and 1 government price database (OpenDOSM/Pricecatcher)
- Track personal spending and receive savings recommendations
- Receive price-drop push notifications via FCM
- Check SARA government subsidy eligibility for products

**Retailers with active scrapers**: AEON (Playwright), Jaya Grocer (Shopify API), Lotus (HTTP API), Mydin (GraphQL/Magento)
**Government data source**: OpenDOSM Pricecatcher parquet files (batch import)

**Audience**: QA engineers, developers, product managers

---

## Module 1: Authentication & Authorization

**Responsibility**: JWT-based access control, email verification, password reset, RBAC
**Priority**: CRITICAL

### Requirements

| ID       | Feature             | Description                                                              | Acceptance Criteria                                                           | Priority |
|----------|---------------------|--------------------------------------------------------------------------|-------------------------------------------------------------------------------|----------|
| AUTH-001 | User Login          | User authenticates with email and password                               | Returns JWT access token (15 min) + refresh token (7 days); bcrypt comparison | CRITICAL |
| AUTH-002 | Token Validation    | All protected API routes validate JWT via JwtAuthGuard                   | 401 returned for missing, invalid, or expired tokens                          | CRITICAL |
| AUTH-003 | Token Refresh       | Client exchanges refresh token for new access token                      | New access token issued; refresh token reused (not rotated)                   | CRITICAL |
| AUTH-004 | Password Hashing    | Passwords stored with bcrypt                                             | bcrypt cost factor = 12                                                       | CRITICAL |
| AUTH-005 | User Roles          | Four roles: consumer, staff, manager, admin                              | Role encoded in JWT; RolesGuard enforces per-endpoint restrictions            | HIGH     |
| AUTH-006 | RBAC Guards         | Endpoints protected by role-level decorators                             | Staff+ endpoints return 403 to consumers; Manager+ to staff; etc.             | HIGH     |
| AUTH-007 | Email Verification  | New accounts require email verification before login                     | 6-digit code sent via email; stored hashed in Redis with 10-min TTL           | HIGH     |
| AUTH-008 | Password Reset      | Users reset password via email link                                      | Reset token expires in 1 hour; one-time use                                   | HIGH     |
| AUTH-009 | Audit Logging       | Auth events (login, token refresh, access denied) written to audit_logs  | Immutable records with timestamp, user ID, action, IP                         | HIGH     |
| AUTH-010 | Fine-grained Perms  | Permission matrix enforced per operation type                            | STAFF_AND_ABOVE, MANAGER_AND_ABOVE, ADMIN_ONLY permission sets used           | HIGH     |

**Not implemented**: OAuth2 (Google/social login), MFA/TOTP, token blacklist on logout (relies on expiry), account lockout after failed attempts.

### Workflows

- **Login**: Email + password → bcrypt verify → issue JWT access + refresh tokens → return user profile
- **Protected endpoint**: Request with JWT → JwtAuthGuard validates → RolesGuard checks role → execute or 403
- **Token refresh**: Expired access token + refresh token → issue new access token
- **Email verification**: Register → 6-digit code emailed → user submits code → account activated

---

## Module 2: Product Management

**Responsibility**: Product catalog CRUD, categories, barcodes, dietary tags, search, approval workflow
**Priority**: CRITICAL

### Requirements

| ID       | Feature             | Description                                                                          | Acceptance Criteria                                                   | Priority |
|----------|---------------------|--------------------------------------------------------------------------------------|-----------------------------------------------------------------------|----------|
| PROD-001 | Create Product      | Staff creates product with name, brand, barcode, category, dietary tags              | Product stored; assigned unique ID; `isActive = true`                 | CRITICAL |
| PROD-002 | Product Fields      | Required: name, category. Optional: brand, barcode (EAN-13/UPC), description, tags  | Non-null constraint on name and category; all fields searchable       | CRITICAL |
| PROD-003 | Barcode Management  | Products may have one barcode (stored in `products.barcode`)                         | Unique constraint on barcode; indexed for fast lookup                 | CRITICAL |
| PROD-004 | Categories          | Products assigned to a category from a hierarchical tree (parent-child)              | Category must exist in `categories` table; orphan categories prevented | HIGH     |
| PROD-005 | Dietary Tags        | Products tagged from a predefined list (vegetarian, pescatarian, no_pork, no_beef)   | Array field; only allowed values accepted                             | HIGH     |
| PROD-006 | Search Products     | Full-text search by name, brand, barcode, category via PostgreSQL tsvector           | Response <200ms for 15K products                                      | CRITICAL |
| PROD-007 | Filter Products     | Filter by category; additional filters via query params                              | Filters combinable; pagination supported                              | HIGH     |
| PROD-008 | Update Product      | Staff and above can update product fields                                            | All mutations recorded in `audit_logs` with before/after JSONB values | HIGH     |
| PROD-009 | Soft Delete         | Products are soft-deleted via `isActive = false` (no hard deletion)                 | Deleted products hidden from consumer endpoints; visible to staff+    | HIGH     |
| PROD-010 | Delete Approval     | Product deletion requires Manager+ approval via `approval_requests` workflow         | Staff submits deletion request; manager approves/rejects              | HIGH     |
| PROD-011 | Bulk Import         | Staff uploads product data; seeding via ingestion pipeline                           | Validation errors logged; partial success acceptable                  | MEDIUM   |
| PROD-012 | Popular Products    | `GET /products/popular` returns frequently used products                             | Ranked by usage; cached                                               | MEDIUM   |

### Workflows

- **Create**: Staff submits product → stored with `isActive = true` → audit log entry
- **Update**: Staff edits → audit log records old/new values → search index updated
- **Delete**: Staff/Manager requests deletion → approval_request created → Manager approves → `isActive = false`

---

## Module 3: Pricing & Price History

**Responsibility**: Current prices, append-only history, deduplication, price predictions
**Priority**: CRITICAL

### Requirements

| ID        | Feature              | Description                                                                         | Acceptance Criteria                                                     | Priority |
|-----------|----------------------|-------------------------------------------------------------------------------------|-------------------------------------------------------------------------|----------|
| PRICE-001 | Current Price        | `current_prices` stores latest price per product_listing (product + supermarket)    | One row per listing; upserted on every ingestion run                    | CRITICAL |
| PRICE-002 | Price Deduplication  | Identical price observed again within same day is skipped                           | Dedup logic in ingestion pipeline; no duplicate history rows            | CRITICAL |
| PRICE-003 | Price History        | `price_histories` is append-only; records are never updated or deleted              | Indexed on `(product_listing_id, observed_at)` for range queries        | CRITICAL |
| PRICE-004 | Price Comparison     | API returns current prices for a product across all retailers                       | Response <500ms; sorted by price ascending                              | CRITICAL |
| PRICE-005 | Availability         | NULL price in `current_prices` indicates product unavailable at that store          | Historical data preserved; NULL displayed as "unavailable"              | HIGH     |
| PRICE-006 | Price Trends         | Historical data queryable by date range for charting                                | Supports daily/weekly aggregations                                      | HIGH     |
| PRICE-007 | Unit Price           | `unit_price` and `unit_price_unit` fields (e.g., "per kg") stored per history row  | Enables per-unit price comparison across different pack sizes           | HIGH     |
| PRICE-008 | Source Tracking      | `source` field records data origin (scrape, opendosm, manual)                       | Required for audit and OpenDOSM data separation                         | MEDIUM   |
| PRICE-009 | Price Validation     | Price must be ≥0 MYR; stored with 2 decimal places                                  | Invalid prices rejected with error; NULL is valid (unavailable)         | HIGH     |
| PRICE-010 | Batch Resume         | `source_batch_id` on `price_histories` enables resuming failed imports              | Re-running import with same batch ID is idempotent                      | MEDIUM   |
| PRICE-011 | Price Predictions    | `price_predictions` stores Prophet forecast output per product_listing              | Fields: yhat, yhat_lower, yhat_upper, pct_change, model_version        | HIGH     |
| PRICE-012 | Daily Sync           | Prices updated via nightly ingestion (4 retailer scrapers running in parallel)      | Nightly scheduled job; retry on failure; partial success acceptable     | CRITICAL |

### Workflows

- **Ingestion → Prices**: Scraper fetches product → matched to listing → upsert `current_prices` → append `price_histories`
- **Comparison**: `GET /current-prices?productId=X` → query all listings for product → return sorted by price
- **History chart**: `GET /price-histories?productListingId=X&from=Y&to=Z` → aggregated time-series data

---

## Module 4: Shopping Cart

**Responsibility**: Cart persistence, item management, store comparison
**Priority**: HIGH

### Requirements

| ID       | Feature            | Description                                                            | Acceptance Criteria                                           | Priority |
|----------|--------------------|------------------------------------------------------------------------|---------------------------------------------------------------|----------|
| CART-001 | User Cart          | One cart per user; created on first item addition                      | Unique constraint on `user_id` in `carts` table               | HIGH     |
| CART-002 | Add Item           | User adds product + quantity to cart                                   | Unique constraint on `(cart_id, product_id)` in `cart_items`  | HIGH     |
| CART-003 | Remove Item        | User removes a specific cart item                                      | Item deleted; cart remains                                    | HIGH     |
| CART-004 | Update Quantity    | User changes item quantity                                             | Quantity validated; must be ≥1                                | HIGH     |
| CART-005 | Cart Persistence   | Cart stored in PostgreSQL; survives logout/re-login                    | Cart retrieved by `user_id` on any subsequent session         | HIGH     |
| CART-006 | Get Cart           | `GET /carts` returns current user's cart with all items                | Includes product details and current prices                   | HIGH     |
| CART-007 | Store Comparison   | Cart total calculable across retailers using `current_prices`          | Cheapest retailer identifiable from cart contents             | CRITICAL |

**Not implemented**: Cart sharing, wishlist/save-for-later, cart expiry, cart history.

### Workflows

- **Build cart**: `POST /carts/items` → add items → `PATCH /carts/items/:id` → update quantities → `GET /carts`
- **Compare stores**: Fetch cart items → look up current_prices per product × retailer → calculate totals

---

## Module 5: Spending Tracker

**Responsibility**: Purchase transaction recording, analytics, recommendations
**Priority**: HIGH

### Requirements

| ID        | Feature              | Description                                                                | Acceptance Criteria                                          | Priority |
|-----------|----------------------|----------------------------------------------------------------------------|--------------------------------------------------------------|----------|
| SPEND-001 | Record Transaction   | User records a shopping trip (date, store, total, source)                  | Transaction stored in `spending_transactions`                | HIGH     |
| SPEND-002 | Line Items           | Each transaction has ≥1 line items (product, quantity, unit_price)         | Line items stored in `spending_items`; summed to total       | HIGH     |
| SPEND-003 | Transaction Date     | User specifies transaction date (not limited to today)                     | Date validation enforced at API                              | HIGH     |
| SPEND-004 | Store Association    | Transaction linked to a specific store (`store_id`)                        | Store must exist in `stores` table                           | HIGH     |
| SPEND-005 | Monthly Summary      | API returns spending aggregated by month (total, by store, by category)    | Aggregation query <500ms                                     | HIGH     |
| SPEND-006 | Category Breakdown   | API returns spending breakdown by product category                         | Pie/bar chart data format                                    | HIGH     |
| SPEND-007 | Store Comparison     | API shows spending split by retailer                                       | Cross-period comparison supported                            | HIGH     |
| SPEND-008 | Spending Trends      | SpendingAnalyticsService computes YoY/MoM trend                           | Returned with confidence metadata                            | MEDIUM   |
| SPEND-009 | Recommendations Link | SpendingAnalyticsService data feeds into RecommendationsService            | CHEAPER_STORE and BUDGET_INSIGHT recs use spending history   | MEDIUM   |

**Not implemented**: Receipt upload/OCR, data export (CSV/PDF), spending goals, multi-user sharing.

### Workflows

- **Record**: User enters store + items + prices → API validates total = sum(line items) → stores transaction
- **Analytics**: `GET /spending-analytics` → aggregates transactions by period → returns breakdown by category/store

---

## Module 6: Price Alerts

**Responsibility**: User-defined price thresholds, FCM notifications, cooldown management
**Priority**: HIGH

### Requirements

| ID        | Feature             | Description                                                                            | Acceptance Criteria                                                    | Priority |
|-----------|---------------------|----------------------------------------------------------------------------------------|------------------------------------------------------------------------|----------|
| ALERT-001 | Create Alert Rule   | User sets alert: product + direction (above/below) + target price                      | Rule stored in `alert_rules` with `status = active`                    | HIGH     |
| ALERT-002 | Alert Condition     | Directions supported: price drops below target OR rises above target                   | Two enum values: `below`, `above`                                      | HIGH     |
| ALERT-003 | FCM Notification    | When alert triggers, user receives FCM push notification                               | Push sent within one ingestion cycle of price change                   | CRITICAL |
| ALERT-004 | Cooldown            | Per-rule cooldown prevents re-notifying within configured window (default 1440 min/24h)| Cooldown checked against `alert_events.triggered_at` before sending    | HIGH     |
| ALERT-005 | In-app Notification | Alert also creates an entry in the `notifications` inbox                               | User can view alert history in-app                                     | HIGH     |
| ALERT-006 | Update Alert        | User updates target price or direction                                                 | Changes stored; applied to next evaluation cycle                       | HIGH     |
| ALERT-007 | Delete Alert        | User deletes alert rule                                                                | Rule removed; no future evaluations                                    | HIGH     |
| ALERT-008 | Alert Events Log    | `alert_events` records every evaluation (sent or suppressed due to cooldown)           | Searchable; status: sent / suppressed                                  | HIGH     |
| ALERT-009 | Event-driven Eval   | Alert evaluation triggered by ingestion after every price write (not only nightly)     | AlertCheckerService enqueues alert job per product on price update      | HIGH     |

**Not implemented**: Email/SMS alerts, smart alert suggestions, category-wide alerts, store-specific alerts.

### Workflows

- **Setup**: User creates alert rule → stored in DB → active immediately
- **Trigger**: Ingestion updates price → AlertCheckerService enqueues alert job → AlertProcessor evaluates all rules for product → checks cooldown → sends FCM + creates notification

---

## Module 7: Recommendations Engine

**Responsibility**: Six recommendation types, caching, personalization
**Priority**: HIGH

### Requirements

| ID      | Feature                | Description                                                             | Acceptance Criteria                                                 | Priority |
|---------|------------------------|-------------------------------------------------------------------------|---------------------------------------------------------------------|----------|
| REC-001 | Cheaper Store          | Recommends the retailer where user's regular purchases are cheapest     | Derives from spending history; shows potential savings              | HIGH     |
| REC-002 | Cheaper Alternative    | Suggests substitute product in same category at lower price             | Displays savings amount and percentage                              | HIGH     |
| REC-003 | Optimal Cart Store     | For current cart, recommends the cheapest store across all retailers    | Calculates totals at each active retailer; highlights lowest        | CRITICAL |
| REC-004 | Price Drop Timing      | Recommends waiting if Prophet forecast predicts price will drop         | Uses `price_predictions.pct_change`; confidence interval included   | HIGH     |
| REC-005 | Budget Insight         | Alerts if spending trend is significantly above average                 | Computes MoM deviation; suggests cheaper alternatives               | MEDIUM   |
| REC-006 | Aid Nudge              | Notifies user of SARA subsidy eligibility for products they buy        | Cross-references `aid_product_eligibility`; shows savings if eligible | HIGH     |
| REC-007 | Redis Caching          | Recommendations cached per user in Redis (TTL = 600s / 10 min)         | Cache hit rate goal >80%; invalidated on cart/spend updates         | CRITICAL |
| REC-008 | Resilience             | `Promise.allSettled` pattern: one failing generator does not block rest | All 6 types attempted independently; partial results returned       | HIGH     |
| REC-009 | Ranking                | Top 8 results per recommendation type, ranked by potential savings      | Sorted by relevance/savings; weights differ per type                | HIGH     |

### Workflows

- **Request**: User loads home → cache miss → `RecommendationsService` runs all 6 generators in parallel → cache result in Redis (10 min) → return top 8 per type
- **Invalidation**: User adds to cart or records spending → Redis cache invalidated → regenerated on next request

---

## Module 8: Data Ingestion

**Responsibility**: Four retail scrapers, fuzzy product matching, discovered product queue, job orchestration
**Priority**: CRITICAL

### Requirements

| ID         | Feature              | Description                                                                  | Acceptance Criteria                                               | Priority |
|------------|----------------------|------------------------------------------------------------------------------|-------------------------------------------------------------------|----------|
| INGEST-001 | AEON Scraper         | Scrapes AEON using Playwright (JS-rendered site with anti-bot measures)      | ≥100 products per run; completes in <20 min                       | CRITICAL |
| INGEST-002 | Jaya Grocer Scraper  | Fetches products via Shopify Storefront API (HTTP)                           | ≥100 products per run                                             | CRITICAL |
| INGEST-003 | Lotus Scraper        | Fetches products via Lotus HTTP BFF API                                      | ≥100 products per run                                             | CRITICAL |
| INGEST-004 | Mydin Scraper        | Fetches products via Mydin Magento GraphQL POST API                          | ≥100 products per run                                             | CRITICAL |
| INGEST-005 | Barcode Matching     | Matched scraped items to canonical products by retailer_sku + supermarket_id | Direct lookup in `product_listings` before fuzzy fallback         | CRITICAL |
| INGEST-006 | Fuzzy Matching       | Fallback fuzzy match using PostgreSQL pg_trgm similarity on product names    | Auto-link if similarity ≥0.80; staged for review if below         | HIGH     |
| INGEST-007 | Discovered Products  | Unmatched items (score <0.80) inserted into `discovered_products` for review | Staff reviews via admin UI; can link, create, or reject           | HIGH     |
| INGEST-008 | BullMQ Job Queue     | Each ingestion run is a BullMQ job (queue: `ingestion`); 4-hour lock         | Up to 4 retailer scrapers run in parallel per job                 | CRITICAL |
| INGEST-009 | Rate Limiting        | Per-hostname p-queue limits concurrent requests (default: 2s delay)          | Prevents IP bans; configurable per retailer                       | HIGH     |
| INGEST-010 | Retry Logic          | BullMQ handles retry on job failure with configured backoff                  | Max retries configurable; failed jobs visible in job_runs table    | HIGH     |
| INGEST-011 | Partial Success      | Promise.allSettled used; one adapter failure does not cancel others          | Other retailers continue; failed adapter logged in job_logs       | HIGH     |
| INGEST-012 | Stop Mechanism       | Admin can stop running ingestion job via Redis key                           | Job checks Redis key between batches; exits gracefully            | HIGH     |
| INGEST-013 | Job Scheduling       | Nightly scheduled ingestion via cron (default: configurable time)            | Auto-approved; no manual approval step                            | HIGH     |
| INGEST-014 | Manual Trigger       | Manager+ can trigger ingestion on demand via `POST /jobs`                    | Requires Manager role; subject to approval workflow if configured | HIGH     |
| INGEST-015 | Seed Products Job    | After ingestion, `seed-products` job auto-chained using cached scrape data   | Uses in-memory scrape cache; no re-scraping needed                | HIGH     |
| INGEST-016 | Audit Logging        | All ingestion job start/end/error events written to `job_runs` + `job_logs`  | Real-time progress queryable via `GET /jobs/:id/logs`             | MEDIUM   |

**Retailers NOT scraped by live scraper**: Pricecatcher (data imported via OpenDOSM parquet files, not live scraping).

### Workflows

- **Nightly**: Cron triggers ingestion job → AEON/Jaya/Lotus/Mydin scrapers run in parallel → barcode match → fuzzy match → upsert `current_prices` + append `price_histories` → enqueue alert checks → auto-chain seed-products job
- **Staff review**: Ingestion finds no match → item in `discovered_products` → staff links/creates/rejects in admin UI

---

## Module 9: Price Forecasting

**Responsibility**: Prophet ML forecasting, confidence intervals, nightly generation
**Priority**: HIGH

### Requirements

| ID           | Feature              | Description                                                                   | Acceptance Criteria                                               | Priority |
|--------------|----------------------|-------------------------------------------------------------------------------|-------------------------------------------------------------------|----------|
| FORECAST-001 | Prophet Model        | Facebook Prophet with Bayesian additive regression; only model implemented    | ETS is not implemented; Prophet selected for all products         | HIGH     |
| FORECAST-002 | Data Tiers           | Products tiered by data richness: Rich (≥90pts), Moderate (≥20), Sparse (≥5) | "Insufficient" returned for <5 data points                        | HIGH     |
| FORECAST-003 | Yearly Seasonality   | Enabled only for Rich-tier products (≥90 data points)                         | Prevents overfitting for sparse products                          | HIGH     |
| FORECAST-004 | Malaysian Holidays   | Holiday effects added via `add_country_holidays('MY')`                        | Covers Hari Raya, Chinese New Year, Deepavali, Merdeka, etc.     | HIGH     |
| FORECAST-005 | Confidence Intervals | 80% CI stored as yhat_lower / yhat_upper in `price_predictions`               | Note: docs previously stated 95% CI; actual implementation is 80% | HIGH     |
| FORECAST-006 | Multi-horizon        | Forecasts generated for 7, 14, and 30 days ahead (configurable)              | All horizons stored in `price_predictions`                        | HIGH     |
| FORECAST-007 | Percentage Change    | `pct_change` field computed relative to `base_price` (most recent price)      | Used by PRICE_DROP_TIMING recommendation type                     | HIGH     |
| FORECAST-008 | Parallelization      | ProcessPoolExecutor runs per-product model training in parallel               | Batch processing with configurable worker count                   | HIGH     |
| FORECAST-009 | Stop Mechanism       | Forecast job checks Redis key between batches; exits gracefully on stop        | Consistent with ingestion stop mechanism                          | HIGH     |
| FORECAST-010 | Progress Reporting   | Job reports 0–100% progress via `job.updateProgress()`                       | Visible in admin dashboard job monitor                            | MEDIUM   |
| FORECAST-011 | Accuracy Tracking    | `FORECAST-007` in old FRS — accuracy tracking not yet implemented             | Planned; not in current codebase                                  | MEDIUM   |
| FORECAST-012 | Nightly Schedule     | Forecast job runs on configurable cron (default: Sunday 2 AM)                 | Runs after ingestion completes; triggered via BullMQ              | HIGH     |

**Not implemented**: ETS model, model auto-selection, forecast caching layer, anomaly detection flag.

### Workflows

- **Generation**: Cron fires → forecast BullMQ job consumed by Python worker → `data.py` extracts price history (daily median) → `prophet_model.py` trains per product in parallel → `writer.py` batch-inserts to `price_predictions`
- **API access**: `GET /price-predictions?productListingId=X` → returns latest forecast rows

---

## Module 10: Government Integration

**Responsibility**: OpenDOSM batch import, MyKasih SARA eligibility, aid nudge recommendations
**Priority**: HIGH

### Requirements

| ID      | Feature                 | Description                                                                     | Acceptance Criteria                                                   | Priority |
|---------|-------------------------|---------------------------------------------------------------------------------|-----------------------------------------------------------------------|----------|
| GOV-001 | OpenDOSM Item Import    | Staff imports `lookup_item.parquet` (756 government-tracked items)              | Stored in `opendosm_items`; Malay names translated to English via LLM | HIGH     |
| GOV-002 | OpenDOSM Price Import   | Staff imports `pricecatcher_YYYY-MM.parquet` monthly price data                 | Stored in `opendosm_prices`; matched to canonical products            | HIGH     |
| GOV-003 | Product Mapping         | Fuzzy matching links OpenDOSM items to canonical `products` via name similarity  | Confidence ≥0.80: auto-approved; <0.80: staged for staff review       | HIGH     |
| GOV-004 | Price History Source    | Matched prices inserted into `price_histories` with `source = 'opendosm'`       | Historical data preserved; source field enables filtering             | MEDIUM   |
| GOV-005 | Resume Support          | `source_batch_id` on `price_histories` enables idempotent re-import             | Re-running same parquet file does not create duplicate rows           | MEDIUM   |
| GOV-006 | MyKasih Eligibility     | `POST /product/saraforall-GetProductEligible` batch-checks product eligibility  | Results stored in `aid_product_eligibility`; rate-limited to 1 req/500ms | HIGH  |
| GOV-007 | SARA Badge              | Product detail shows "Eligible for Government Subsidy" if in `aid_product_eligibility` | Badge visible to consumers; links to eligible stores             | HIGH     |
| GOV-008 | Aid Program Display     | `aid_programs` and `aid_supermarket_eligibility` track which stores offer aids  | Store-specific eligibility queryable                                  | MEDIUM   |
| GOV-009 | Aid Nudge               | RecommendationsService AID_NUDGE type cross-references eligibility for user's products | Recommendation generated for products user buys that have subsidy | HIGH   |
| GOV-010 | BullMQ Import Job       | OpenDOSM import queued as BullMQ job (queue: `import`)                          | Job resumable on crash; progress visible in job monitor               | MEDIUM   |

**Note**: MyKasih integration only functions for products that have a barcode in `products.barcode` (primarily products sourced from Mydin/Pandan scrapers).

### Workflows

- **Item import**: Staff uploads parquet → `imports` BullMQ job → parse → fuzzy match to products → store in `opendosm_items` + create `product_opendosm_mappings`
- **Price import**: Staff uploads monthly price parquet → match via mappings → insert `price_histories` with `source='opendosm'`
- **SARA sync**: `SaraEligibilitySyncService` calls MyKasih API per barcode → stores `aid_product_eligibility` → used in recommendations + product badges

---

## Module 11: Admin Workflows

**Responsibility**: Approval chains, job monitoring, audit logs, user management
**Priority**: HIGH

### Requirements

| ID        | Feature              | Description                                                                       | Acceptance Criteria                                                   | Priority |
|-----------|----------------------|-----------------------------------------------------------------------------------|-----------------------------------------------------------------------|----------|
| ADMIN-001 | Approval Workflow    | Sensitive operations require Manager+ approval via `approval_requests` table       | Actions: delete_product, delete_category, delete_user, trigger_ingestion, trigger_seed, edit_aid_program | CRITICAL |
| ADMIN-002 | Approve/Reject       | Manager+ can approve or reject pending approval requests                           | `status` transitions: pending → approved / rejected; reviewed_by tracked | HIGH   |
| ADMIN-003 | Discovered Products  | Staff reviews unmatched scraped items; can link, create, or reject                 | Batch review UI; actions update `discovered_products.status`          | HIGH     |
| ADMIN-004 | Job Monitoring       | `GET /jobs` returns all job runs with status, progress, and logs                  | Real-time progress from `job_logs`; status: pending/running/completed/failed/stopped | HIGH |
| ADMIN-005 | Job Stop             | Manager+ can stop a running job via `POST /jobs/:id/stop`                         | Stop request written to Redis key; job exits between batches          | HIGH     |
| ADMIN-006 | Audit Log            | All mutations captured in `audit_logs` (entity_type, entity_id, action, old/new)  | Indexed on entity_type, entity_id, user_id, created_at; viewable by manager+ | CRITICAL |
| ADMIN-007 | Audit Log Search     | Manager+ can filter audit logs by user, date, entity type                         | `GET /audit-logs` with query params; <1s response                    | HIGH     |
| ADMIN-008 | User Management      | Admin can view and manage user accounts                                            | Role assignment, account status management; changes logged to audit   | MEDIUM   |
| ADMIN-009 | Notification Trigger | Admin can send notifications to users via `POST /notifications`                   | Creates `notifications` record; optionally sends FCM                  | MEDIUM   |
| ADMIN-010 | Stale Job Recovery   | Orphaned `running` jobs automatically marked `stopped` on next job activation     | Prevents stuck jobs from blocking queue processing                    | HIGH     |
| ADMIN-011 | Health Check         | `GET /health` and readiness probe endpoints available                              | Returns 200 if API + DB + cache reachable                             | CRITICAL |

### Workflows

- **Approval**: Staff triggers action → `approval_request` created (status: pending) → Manager notified → Manager approves/rejects → action auto-executed if approved
- **Job monitor**: Manager opens jobs page → `GET /jobs` → sees all runs → clicks run → streams `job_logs` → can stop if running
- **Audit search**: `GET /audit-logs?userId=X&from=Y&to=Z&entityType=product` → paginated results

---

## Module 12: Mobile & Notifications

**Responsibility**: FCM device token management, in-app notification inbox, push delivery
**Priority**: HIGH

### Requirements

| ID         | Feature               | Description                                                               | Acceptance Criteria                                                   | Priority |
|------------|-----------------------|---------------------------------------------------------------------------|-----------------------------------------------------------------------|----------|
| MOBILE-001 | FCM Token Registration | App registers device token via `POST /device-tokens`                     | Stored in `device_tokens` with `(user_id, device_id)` unique constraint | CRITICAL |
| MOBILE-002 | FCM Push Delivery     | `FirebaseService.sendToUsers()` sends multicast FCM messages              | Sends to all active device tokens for user; invalid tokens deactivated | CRITICAL |
| MOBILE-003 | In-app Inbox          | `notifications` table stores all notifications (type, title, body, metadata) | `GET /notifications` returns unread + read; supports mark-as-read    | HIGH     |
| MOBILE-004 | Unread Count          | `GET /notifications/unread-count` returns unread notification count       | Used for badge display in mobile app                                  | HIGH     |
| MOBILE-005 | Mark Read             | `PATCH /notifications/:id/read` and `POST /notifications/read-all`        | `isRead` flag updated; unread count decrements                        | HIGH     |
| MOBILE-006 | Multi-platform        | Device token registration supports platform field (ios, android, web)     | Platform stored in `device_tokens`; used for platform-specific payloads | MEDIUM  |

**Not implemented**: Deep links from notifications, offline mode / background sync, GPS store locator, barcode scanner (mobile client features, not API features).

### Workflows

- **Registration**: App starts → obtains FCM token from Firebase SDK → `POST /device-tokens` to register
- **Alert delivery**: Alert triggers → `AlertProcessor` fetches all device tokens for user → `FirebaseService.sendToUsers()` → FCM delivered to device → also creates `notifications` record
- **Inbox**: User opens notifications tab → `GET /notifications` → list rendered → user taps → `PATCH /notifications/:id/read`

---

## Cross-Module Requirements

### Data Integrity

- ACID compliance enforced via PostgreSQL transactions
- Foreign key constraints enforced at DB level
- Unique constraints: `current_prices` (unique per listing), `carts` (unique per user), `cart_items` (unique per cart+product)
- `Promise.allSettled` pattern prevents one failing module from cascading failures

### Error Handling

- All API errors return `{ statusCode, message, error }` JSON
- 4xx for client errors (400, 401, 403, 404); 5xx for server errors (500, 503)
- BullMQ job failures logged to `job_runs.error`; retried per queue configuration

### Logging & Monitoring

- Structured request logging (method, path, status, latency, userId)
- Slow queries (>500ms) logged
- Job progress tracked in `job_runs` + `job_logs` tables
- `audit_logs` captures all mutations with before/after JSONB

---

## Summary

| Module                       | Tables                                              | Scrapers / External   | Priority |
|------------------------------|-----------------------------------------------------|-----------------------|----------|
| 1. Auth                      | users                                               | —                     | CRITICAL |
| 2. Products                  | products, categories                                | —                     | CRITICAL |
| 3. Pricing                   | current_prices, price_histories, price_predictions  | 4 retailer scrapers   | CRITICAL |
| 4. Cart                      | carts, cart_items                                   | —                     | HIGH     |
| 5. Spending                  | spending_transactions, spending_items               | —                     | HIGH     |
| 6. Alerts                    | alert_rules, alert_events, notifications            | FCM (Firebase)        | HIGH     |
| 7. Recommendations           | (uses data from all modules)                        | —                     | HIGH     |
| 8. Ingestion                 | product_listings, discovered_products, job_runs     | AEON/Jaya/Lotus/Mydin | CRITICAL |
| 9. Forecasting               | price_predictions                                   | Python/Prophet        | HIGH     |
| 10. Government Integration   | opendosm_items, opendosm_prices, aid_*              | MyKasih API           | HIGH     |
| 11. Admin                    | approval_requests, audit_logs, job_runs, job_logs   | —                     | HIGH     |
| 12. Mobile & Notifications   | device_tokens, notifications                        | FCM (Firebase)        | HIGH     |

**Total DB tables**: ~22 tables across 22 migrations
**Roles**: consumer (0), staff (1), manager (2), admin (3)
**External integrations**: 4 retail scrapers, OpenDOSM parquet, MyKasih API, Firebase FCM, Google Gemini (LLM translation)
