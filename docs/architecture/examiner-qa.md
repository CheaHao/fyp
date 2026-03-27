# Examiner Q&A — Architecture Clarifications

This document addresses reviewer questions raised during the GUI presentation, covering the "complete cart" process, time-series data management, and geolocation design.

---

## 1. "Complete Cart" Process — Does It Link to Purchase History?

### Overview

ValueTrack does **not** have a single "complete cart" API endpoint. Instead, completing a cart is a **two-step client-orchestrated flow** that converts the cart into a spending (purchase history) record and then deletes the cart.

### Full Cart Lifecycle

| Step                | User Action                                    | API Calls                                                                       |
| ------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| **Create**          | Tap "New Cart", enter name                     | `POST /carts` → status = `active`                                               |
| **Add Items**       | Search products, add to cart                   | `POST /carts/:id/items` (upserts — adding the same product increments quantity) |
| **Adjust**          | Change quantity or remove items                | `PATCH /carts/:id/items/:itemId` or `DELETE /carts/:id/items/:itemId`           |
| **Compare**         | Navigate to price comparison                   | `GET /carts/:id/compare` → returns cost breakdown across supermarket chains     |
| **Record Spending** | Select a retailer, review/edit prices, confirm | `POST /spending` (creates transaction + line items)                             |
| **Remove Cart**     | Automatic after recording                      | `DELETE /carts/:id`                                                             |

Cart statuses are intentionally simple — only `ACTIVE` and `ARCHIVED` exist. There is no explicit `COMPLETED` status because the cart is hard-deleted once spending is recorded.

### How Cart Converts to Purchase History

When the user presses "Record Spending" on the comparison screen (or the dedicated log-purchase screen), the mobile app:

1. **Builds a spending payload** from the cart items plus the selected retailer's prices:
   - Each `CartItem` (productId, quantity) becomes a `SpendingItem` (productId, quantity, unitPrice, lineTotal)
   - Prices are pre-filled from the comparison engine but **user-editable** before submission
   - `storeId` is set from the selected retailer
   - `occurredAt` defaults to today's date
   - `source` is always `manual`

2. **Creates the spending transaction** via `POST /spending`

3. **Deletes the cart** via `DELETE /carts/:id`

### Architectural Note

The cart and spending modules are **fully decoupled** on the backend — there is no foreign key from `spending_transactions` to `carts`. The conversion is purely client-side. This means:

- Spending records created from a cart are indistinguishable from manually entered spending
- Cart history is not preserved after recording (the cart is deleted, not archived)
- The shared link is the `productId` — the same canonical product IDs appear in both cart items and spending items

---

## 2. Time-Series Data — Frequency, Freshness & User Obligations

### Data Ingestion Frequencies

| Data Source                                             | Frequency                               | Mechanism                             | Current Status                                                                     |
| ------------------------------------------------------- | --------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------- |
| **Retailer scraping** (Jaya Grocer, Lotus, AEON, Mydin) | Target: every 6 hours (`0 */6 * * *`)   | BullMQ job + adapters per retailer    | Manual trigger only (cron env var configured but `@nestjs/schedule` not wired yet) |
| **OpenDOSM government data**                            | Monthly (~150K–200K observations/month) | Admin uploads Parquet file via web UI | On-demand; resume-safe via `sourceBatchId`                                         |
| **Price predictions** (Prophet + ETS)                   | Weekly: Sunday 2:00 AM (`0 2 * * 0`)    | Python forecast worker via BullMQ     | Automated via cron; also manually triggerable                                      |

### Time-Series Storage: Price Histories

Price history is stored as an **append-only time-series** in the `price_histories` table (~8.97M+ records):

- One row = one price observation (product listing + price + date + source)
- **No updates or deletes** — purely additive
- **Deduplication:** Max one observation per listing per day (checked via `existsForListingToday()`)
- **Sources:** `scrape` (retailers), `opendosm` (government), `manual` (admin)
- Indexed on `(product_listing_id, observed_at)` for efficient range queries

The `current_prices` table maintains a **single-row-per-listing** view via upsert, representing the latest known price.

### Prediction Horizons

Each forecast run produces predictions at **7-day, 14-day, and 30-day** horizons using up to two models:

| Data Tier    | Condition            | Models Applied                 |
| ------------ | -------------------- | ------------------------------ |
| Rich         | ≥ 90 days of history | Prophet + ETS (6 rows/product) |
| Moderate     | ≥ 20 days            | Prophet + ETS (6 rows/product) |
| Sparse       | ≥ 2 days             | ETS only (3 rows/product)      |
| Insufficient | < 2 days             | Skipped                        |

### Cache TTLs (Data Freshness at Read Time)

| Data Type          | Cache TTL      | Rationale                                              |
| ------------------ | -------------- | ------------------------------------------------------ |
| Search results     | 60 s           | Frequently changing queries                            |
| Current prices     | 300 s (5 min)  | Prices updated at most daily                           |
| Spending analytics | 300 s (5 min)  | User's own data; moderate staleness acceptable         |
| Aid eligibility    | 300 s (5 min)  | Government data; changes infrequently                  |
| Recommendations    | 600 s (10 min) | Computationally expensive; result stable within window |
| Scraper HTTP cache | 3,600 s (1 hr) | Avoid re-fetching same retailer page within an hour    |

### How Mandatory Are User Purchase Records?

**Not mandatory at all.** Spending records are entirely voluntary and user-initiated:

- There is **no enforcement, nudging, reminders, or staleness detection** for purchase records
- Users can use ValueTrack purely for price comparison and never record any spending
- The recommendation engine degrades gracefully — if no spending data exists, spending-dependent recommendations (CHEAPER_STORE, BUDGET_INSIGHT, AID_NUDGE) simply return empty results
- Recommendations query the last **60 days** of spending data; beyond that window, older records no longer influence active recommendations

**Trade-off:** The system's personalisation quality scales with user engagement. Users who actively log purchases get richer recommendations (cheaper alternatives, budget insights, subsidy nudges). Users who don't still benefit from price comparison, predictions, and store-level features — but miss out on personalised insights.

---

## 3. Geolocation — Radius Boundaries, Limitations & Constraints

### Current Implementation

Store locations are stored as optional `lat` / `lon` columns (PostgreSQL `doublePrecision`, nullable) in the `stores` table. The mobile app provides two geolocation features:

1. **Store Locator Map** (`stores/map.tsx`) — Full-screen map showing all stores as markers, with a text input for distance-based filtering
2. **Nearby Stores** (`stores/[id].tsx`) — When viewing a store detail page, shows other stores within a **15 km radius**

| Component            | Technology                                                         |
| -------------------- | ------------------------------------------------------------------ |
| Map rendering        | `react-native-maps` (MapView, Marker, Region)                      |
| Device GPS           | `expo-location` (foreground permission, `getCurrentPositionAsync`) |
| Distance calculation | Custom Haversine formula (`calculateDistanceKm` in `lib/utils.ts`) |
| Distance display     | `formatDistanceKm` — e.g., "800 m away", "5.2 km away"             |

### Radius Boundary

The nearby-store feature uses a **hardcoded 15 km radius**. The store locator map screen provides a **user-configurable distance filter** via text input. Both are **client-side filters** — the API returns all stores (up to 1000) and the mobile app filters by Haversine distance in memory.

### Limitations & Constraints

| Limitation                           | Impact                                                                                                              | Potential Mitigation                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **No server-side spatial queries**   | All stores fetched to the client, filtered in JS. Does not scale beyond ~1000 stores.                               | Add PostGIS with `ST_DWithin` or `earth_distance` extension for server-side radius queries            |
| **No PostGIS / spatial indexes**     | `lat`/`lon` are plain float columns. No geographic indexing for efficient proximity search.                         | Migrate to `geography` type with GiST index                                                           |
| **Nullable coordinates**             | Stores missing `lat`/`lon` are invisible on the map. No fallback.                                                   | Add geocoding from store address, or flag incomplete records in admin                                 |
| **No geocoding service**             | Coordinates must be manually entered per store. No address-to-coordinate conversion.                                | Integrate Google Geocoding API or Nominatim                                                           |
| **Straight-line distances only**     | Haversine gives great-circle distance, not road/driving distance. 5 km straight-line may be 12 km by road.          | Integrate routing API (Google Directions, OSRM) for real travel estimates                             |
| **No geofencing**                    | No background location tracking, no entry/exit triggers, no proximity-based push notifications.                     | Add `expo-task-manager` + `expo-location` background tasks for geofence events                        |
| **Static 15 km radius**              | The nearby-store threshold is hardcoded, not user-adjustable on the detail screen.                                  | Make radius a user preference or derive from urban/rural context                                      |
| **Cart comparison ignores location** | Price comparison ranks supermarket chains by total cost but does not factor in which branch is nearest to the user. | Add a "nearest branch of cheapest chain" feature by combining comparison results with store proximity |

### Cart Comparison × Geolocation Gap

The cart price comparison (`GET /carts/:id/compare`) groups prices by **supermarket chain** (e.g., "Jaya Grocer: RM 45.20") without considering **which branch** is closest to the user. A user must separately use the store locator to find their nearest branch. Bridging this gap — surfacing the nearest branch of the cheapest chain — would improve the end-to-end shopping experience.
