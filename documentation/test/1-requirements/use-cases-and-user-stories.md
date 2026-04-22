# Use Cases & User Stories

**Document Type**: Use Case Specification
**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved
**Scope**: ValueTrack — Consumer and Admin/Staff workflows

---

## Table of Contents

1. [Consumer Use Cases](#consumer-use-cases)
2. [Admin / Staff Use Cases](#admin--staff-use-cases)
3. [Cross-Functional Workflows](#cross-functional-workflows)

---

## Consumer Use Cases

### UC-1: User Registration & Login

**Actors**: New / Existing User
**Preconditions**: User has an email address
**Postconditions**: User authenticated; JWT access + refresh tokens issued

**Main Flow**:

1. User opens the app or web client
2. If new account: enters email + password → system sends 6-digit verification code via email → user submits code → account activated
3. If existing account: enters email + password
4. System verifies password against bcrypt hash
5. System issues JWT access token (15 min) + refresh token (7 days)
6. User redirected to home screen; auth event written to `audit_logs`

**Alternate Flows**:

- Token expired → client sends refresh token → system issues new access token
- Forgot password → user requests reset → system emails one-time reset link (1h TTL) → user sets new password

**Not supported**: Google/social login, MFA, account lockout after failed attempts.

---

### UC-2: Browse Products & Compare Prices

**Actors**: Consumer
**Preconditions**: Authenticated; network available
**Postconditions**: User views price comparison across retailers

**Main Flow**:

1. User opens "Products" section
2. User searches by name or browses by category
3. System returns matching products via PostgreSQL full-text search (tsvector, <200ms)
4. User taps a product
5. System returns: product details, current prices at all retailers (sorted ascending), price history for charting, and Prophet forecast (if available)
6. User can "Add to Cart" or "Set Alert"

**Alternate Flows**:

- No search results → display empty state
- Product has no current prices (all NULL) → show "Currently unavailable at all stores"
- Forecast shows price drop predicted → PRICE_DROP_TIMING recommendation shown

---

### UC-3: Build Shopping Cart & Compare Stores

**Actors**: Consumer
**Preconditions**: User has added items to cart
**Postconditions**: User sees cost breakdown per retailer

**Main Flow**:

1. User opens cart (`GET /carts`)
2. System returns all cart items with quantities and current prices
3. User can add items (`POST /carts/items`), update quantities (`PATCH /carts/items/:id`), or remove items (`DELETE /carts/items/:id`)
4. User requests store comparison — system calculates total at each active retailer using `current_prices`
5. Cheapest retailer highlighted
6. User saves selection or proceeds to checkout

**Alternate Flows**:

- Product unavailable at a retailer (NULL price) → shown as "Not available here"
- Cart is empty → empty state displayed

**Not supported**: Cart sharing, wishlist/save-for-later, cart expiry.

---

### UC-4: Record Spending & View Analytics

**Actors**: Consumer
**Preconditions**: User has completed a shopping trip
**Postconditions**: Transaction stored; analytics dashboard updated

**Main Flow**:

1. User opens "Spending" section
2. User creates a transaction: date, store, line items (product, quantity, unit price)
3. System validates total = sum of line items
4. Transaction stored in `spending_transactions` + `spending_items`
5. Analytics dashboard reflects updated data:
   - Monthly spending summary
   - Category breakdown
   - Retailer distribution
   - YoY / MoM trend comparison

**Alternate Flows**:

- Validation failure (total mismatch) → 400 error with details

**Not supported**: Receipt photo upload/OCR, data export, spending goals.

---

### UC-5: Set Price Alert & Receive Notification

**Actors**: Consumer + FCM (Firebase Cloud Messaging)
**Preconditions**: User has viewed a product
**Postconditions**: User receives push notification when price condition met

**Main Flow**:

1. User opens product detail
2. User taps "Set Alert"; selects condition: price drops below RM X or rises above RM X
3. System stores alert rule in `alert_rules` (status: active)
4. **[On every ingestion price update]**: `AlertCheckerService` enqueues alert evaluation job
5. `AlertProcessor` evaluates all active alert rules for the product:
   - Checks if new price meets condition
   - Checks cooldown: has this rule triggered within `cooldown_minutes` (default 24h)?
6. If triggered and cooldown clear:
   - FCM push sent to all user's registered device tokens
   - Notification record created in `notifications` inbox

**Alternate Flows**:

- Cooldown active → evaluation occurs but notification suppressed; `alert_events` record written with `status = suppressed`
- FCM token invalid → token deactivated in `device_tokens`; other tokens still receive

---

### UC-6: Get Personalized Recommendations

**Actors**: Consumer
**Preconditions**: User has cart or spending history
**Postconditions**: Six recommendation types returned (or available subset)

**Main Flow**:

1. User loads home or recommendations screen
2. System checks Redis cache (key: user ID, TTL: 10 min)
3. Cache miss → `RecommendationsService` runs all 6 generators in parallel (`Promise.allSettled`):
   - **CHEAPER_STORE** — retailer where user's regular items cost less
   - **CHEAPER_ALTERNATIVE** — substitute product at lower price in same category
   - **OPTIMAL_CART_STORE** — cheapest retailer for current cart contents
   - **PRICE_DROP_TIMING** — wait: Prophet forecast predicts price drop
   - **BUDGET_INSIGHT** — spending trending above average; consider alternatives
   - **AID_NUDGE** — product user buys is eligible for SARA government subsidy
4. Results cached in Redis (10 min TTL)
5. Top 8 results per type returned, ranked by savings / relevance weight

**Alternate Flows**:

- Insufficient data for a type (e.g., no cart items for OPTIMAL_CART_STORE) → that type omitted; others returned normally
- One generator fails → `Promise.allSettled` continues; remaining types returned
- Cache hit → cached result returned immediately

---

### UC-7: Check SARA Subsidy Eligibility

**Actors**: Consumer
**Preconditions**: User views a product
**Postconditions**: Subsidy badge and eligibility shown (if applicable)

**Main Flow**:

1. User opens product detail page
2. If product is in `aid_product_eligibility` → "Government Subsidised" badge shown
3. User taps badge → system displays which aid programs apply and at which stores
4. `aid_supermarket_eligibility` used to show store-specific eligibility

**Alternate Flows**:

- Product not in any aid program → no badge shown
- Product has no barcode (required for MyKasih API) → eligibility data may not be available

**Note**: SARA eligibility is synced via `SaraEligibilitySyncService` calling the MyKasih API. Data is only available for products with barcodes in `products.barcode`.

---

### UC-8: Manage Notifications Inbox

**Actors**: Consumer
**Preconditions**: User has received at least one notification
**Postconditions**: User reads notifications; unread count updated

**Main Flow**:

1. User opens notifications tab
2. `GET /notifications` returns all notification records (newest first)
3. User taps a notification → `PATCH /notifications/:id/read` marks it read
4. User can mark all read via `POST /notifications/read-all`
5. Unread count badge updated via `GET /notifications/unread-count`

---

## Admin / Staff Use Cases

### UC-9: Create New Product

**Actors**: Staff
**Preconditions**: Staff authenticated; has Staff+ role
**Postconditions**: Product created with `isActive = true`; audit log entry created

**Main Flow**:

1. Staff opens catalog admin section
2. Staff submits `POST /products` with name, category, optional barcode, brand, dietary tags, description
3. System validates: name required (3–100 chars), category exists in DB, barcode unique if provided
4. Product stored with `isActive = true`
5. `audit_logs` entry created (action: create, new values captured)

**Alternate Flows**:

- Validation failure → 400 with field-level errors
- Duplicate barcode → 409 Conflict

---

### UC-10: Review Discovered Products

**Actors**: Staff
**Preconditions**: Ingestion has run; `discovered_products` has pending items
**Postconditions**: Item linked, new product created, or rejected

**Main Flow**:

1. Staff opens "Discovered Products" admin section
2. System returns paginated list of items with `status = pending_review`
3. Each item shows: scraped name, retailer, fuzzy match suggestions sorted by pg_trgm score
4. Staff selects action:
   - **Link**: selects existing product → `product_listings` entry created → price live immediately
   - **Create**: submits new product form → product created (UC-9 flow)
   - **Reject**: `discovered_products.status = rejected`; item hidden from queue

---

### UC-11: Trigger Data Ingestion

**Actors**: Manager
**Preconditions**: Manager authenticated; no ingestion currently running
**Postconditions**: BullMQ ingestion job queued

**Main Flow**:

1. Manager opens job monitor in admin UI
2. Manager initiates ingestion via `POST /jobs` (type: ingestion)
3. System creates `approval_request`; Manager self-approves (manager+ can self-approve this action)
4. BullMQ job enqueued in `ingestion` queue (4-hour lock)
5. System creates `job_runs` record; status: `running`
6. AEON, Jaya, Lotus, Mydin scrapers run in parallel via `Promise.allSettled`
7. Results: `current_prices` upserted, `price_histories` appended, `discovered_products` populated
8. Alert check jobs enqueued per updated price
9. `seed-products` job auto-chained using cached scrape results

**Alternate Flows**:

- Ingestion already running → request rejected (check `job_runs` for `running` status)
- Single adapter fails → logged in `job_logs`; other adapters continue
- Job stops mid-run (Redis stop key set) → job exits gracefully; partial results preserved

**Nightly scheduled**: Cron fires automatically; no manual approval step required.

---

### UC-12: Monitor Jobs & System Health

**Actors**: Manager / Admin
**Preconditions**: Manager authenticated
**Postconditions**: Real-time job status and logs visible

**Main Flow**:

1. Manager opens "Jobs" section in admin UI
2. `GET /jobs` returns all `job_runs` with status, start time, progress
3. Manager clicks a job → `GET /jobs/:id/logs` streams `job_logs` entries
4. If job is `running`, Manager can stop it via `POST /jobs/:id/stop`
5. Stop request written to Redis key; job checks between batches and exits cleanly

**Alternate Flows**:

- Orphaned `running` job (process crashed) → next job activation auto-marks it as `stopped`

---

### UC-13: Review & Action Approval Requests

**Actors**: Manager
**Preconditions**: A pending `approval_request` exists
**Postconditions**: Request approved (action executed) or rejected (no change)

**Main Flow**:

1. Manager opens "Approvals" section
2. `GET /approvals` returns all pending requests with type, requester, payload
3. Manager clicks request → reviews details
4. Manager approves (`PATCH /approvals/:id/approve`) or rejects (`PATCH /approvals/:id/reject` with `review_note`)
5. On approve: action auto-executed (e.g., product soft-deleted, job queued)
6. On reject: no state change; requester can resubmit
7. `audit_logs` entry created for the approval decision

**Constraint**: Manager cannot approve their own submitted requests.

---

### UC-14: View Audit Logs

**Actors**: Manager / Admin
**Preconditions**: Manager authenticated
**Postconditions**: Filtered audit log displayed

**Main Flow**:

1. Manager opens "Audit Logs" section
2. `GET /audit-logs` with optional filters: `userId`, `entityType`, `from`, `to`
3. System returns paginated log entries (<1s for typical query)
4. Each entry shows: timestamp, actor, action, entity type, entity ID, before/after JSONB diff
5. Logs are read-only; no modification endpoints exist

---

### UC-15: Import Government Price Data (OpenDOSM)

**Actors**: Staff
**Preconditions**: Staff has parquet file from government portal
**Postconditions**: BullMQ import job queued; prices imported

**Main Flow**:

1. Staff uploads parquet file via `POST /imports`
2. System validates file format and schema
3. Import BullMQ job queued (`import` queue)
4. **[Item import]**: Parses `lookup_item.parquet` → stores in `opendosm_items` → translates Malay names via LLM → creates `product_opendosm_mappings` via fuzzy match
5. **[Price import]**: Parses `pricecatcher_YYYY-MM.parquet` → matches via mappings → inserts `price_histories` with `source = 'opendosm'` and `source_batch_id`
6. Progress visible in job monitor (`GET /jobs/:id/logs`)
7. Job summary: matched, discovered, errors

**Alternate Flows**:

- Invalid file format → 400 error returned
- Job crashes mid-run → resume by re-uploading same file; `source_batch_id` prevents duplicates
- Match score <0.80 → item staged in `discovered_products` for staff review

---

### UC-16: Manage User Roles

**Actors**: Admin
**Preconditions**: Admin authenticated
**Postconditions**: User role updated; audit log entry created

**Main Flow**:

1. Admin opens "User Management"
2. Admin searches for user by email
3. Admin updates user role via API
4. System updates role in `users` table
5. `audit_logs` entry created with old and new role values
6. User's next token refresh picks up new role from DB

---

## Cross-Functional Workflows

### WF-1: Complete Shopping Experience

Combines UC-2 + UC-3 + UC-4:

1. User searches "Rice 10kg" → browses products → views price comparison
2. Adds to cart; reviews store comparison → selects Lotus (cheapest)
3. Records spending transaction after shopping
4. App shows updated monthly analytics and recommendations

### WF-2: Price Drop Notification to Cart

Combines UC-5 + UC-2 + UC-3:

1. User sets a price alert on ABC Rice 5kg at RM 8 threshold
2. Nightly ingestion runs; Lotus price updates to RM 7.50
3. AlertProcessor evaluates → cooldown clear → FCM push sent
4. User taps notification → product detail opens → "Add to Cart" tapped
5. User proceeds to cart → compare stores → checks out

### WF-3: New Product via Ingestion

Combines UC-11 + UC-10 + UC-9:

1. Manager triggers ingestion job
2. Ingestion scrapes AEON; finds "New Organic Brand X Rice" with no matching product (score 0.62)
3. Item staged in `discovered_products`
4. Staff reviews; decides to create new product
5. Staff submits product creation form → product created, `isActive = true`
6. Next ingestion run matches new item to newly created product automatically

---

## Use Case Summary

| Use Case                        | Actor            | Steps | Priority |
|---------------------------------|------------------|-------|----------|
| UC-1: Register & Login          | Consumer         | 6     | CRITICAL |
| UC-2: Browse & Compare Prices   | Consumer         | 6     | CRITICAL |
| UC-3: Build Cart & Compare      | Consumer         | 6     | CRITICAL |
| UC-4: Record Spending           | Consumer         | 5     | HIGH     |
| UC-5: Price Alert & FCM         | Consumer         | 6     | HIGH     |
| UC-6: Recommendations           | Consumer         | 5     | HIGH     |
| UC-7: SARA Subsidy Check        | Consumer         | 4     | MEDIUM   |
| UC-8: Notification Inbox        | Consumer         | 5     | HIGH     |
| UC-9: Create Product            | Staff            | 5     | HIGH     |
| UC-10: Review Discovered        | Staff            | 4     | HIGH     |
| UC-11: Trigger Ingestion        | Manager          | 9     | CRITICAL |
| UC-12: Monitor Jobs             | Manager          | 5     | HIGH     |
| UC-13: Approval Requests        | Manager          | 7     | HIGH     |
| UC-14: Audit Logs               | Manager / Admin  | 5     | MEDIUM   |
| UC-15: Import OpenDOSM Data     | Staff            | 7     | MEDIUM   |
| UC-16: Manage User Roles        | Admin            | 6     | MEDIUM   |

---

**Document Version**: 2.0
**Last Updated**: April 17, 2026
**Status**: Approved
