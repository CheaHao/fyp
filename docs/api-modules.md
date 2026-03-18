# ValueTrack — API Modules Reference

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker

## Module Overview

| Module    | Status           | Description                                                               |
| --------- | ---------------- | ------------------------------------------------------------------------- |
| Health    | **Phase 1** ✅   | System health check (DB + Redis connectivity)                             |
| Auth      | **Phase 2** ✅   | Registration, login, JWT tokens, refresh                                  |
| Users     | **Phase 2** ✅   | User profile CRUD, admin user management                                  |
| Products  | **Phase 3** ✅   | Product and category CRUD                                                 |
| Retailers | **Phase 3** ✅   | Supermarket, store, product listing CRUD                                  |
| Pricing   | **Phase 4** ✅   | Current prices, price history, predictions                                |
| Cart      | **Phase 5** ✅   | Shopping cart CRUD, cross-retailer comparison                             |
| Search    | **Phase 6** ✅   | Full-text product search (PostgreSQL FTS)                                 |
| Spending  | **Phase 7** ✅   | Spending transaction tracking & analytics                                 |
| Aid       | **Phase 8** ✅   | Government aid program eligibility + SARA sync                            |
| Alerts    | **Phase 9** ✅   | Price alert rules CRUD, event history                                     |
| Jobs      | **Phase 10** ✅  | Admin-only job run tracking (read-only)                                   |
| Imports   | **Phase 10** ✅  | OpenDOSM imports, translation, matching, price pipeline                   |
| Ingestion | **Phase 11c** ✅ | Scraper infrastructure (5 adapters), discovered products, product seeding |
| Forecast  | **Phase 11e** ✅ | Price forecasting (Prophet + ETS via Python worker)                       |

## Base URL

```
http://localhost:3000/api/v1
```

## Global Response Format

All successful responses are wrapped in:

```json
{
  "data": { ... },
  "meta": {
    "timestamp": "2026-03-04T12:00:00.000Z"
  }
}
```

Paginated responses include:

```json
{
  "data": [ ... ],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "timestamp": "2026-03-04T12:00:00.000Z"
  }
}
```

Error responses:

```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "error": "Bad Request",
  "timestamp": "2026-03-04T12:00:00.000Z",
  "path": "/api/v1/products"
}
```

---

## Health Module (Phase 1)

### `GET /health`

Returns system health status.

**Auth**: None

**Response** `200 OK`:

```json
{
  "data": {
    "status": "ok",
    "db": true,
    "redis": true,
    "uptime": 3600
  },
  "meta": {
    "timestamp": "2026-03-04T12:00:00.000Z"
  }
}
```

---

## Alerts Module (Phase 9)

### `POST /alerts/rules`

Create a new price alert rule.

**Auth**: JWT (any authenticated user)

**Body**:

```json
{
  "productId": "uuid",
  "targetPrice": 5.5,
  "direction": "below",
  "cooldownMinutes": 1440
}
```

**Response** `201 Created`:

```json
{
  "alertRuleId": "uuid",
  "userId": "uuid",
  "productId": "uuid",
  "targetPrice": 5.5,
  "direction": "below",
  "cooldownMinutes": 1440,
  "isActive": true,
  "createdAt": "2026-03-05T10:00:00.000Z",
  "updatedAt": "2026-03-05T10:00:00.000Z"
}
```

**Errors**: `404` product not found, `422` max rules per user reached

---

### `GET /alerts/rules`

List alert rules. Consumers see their own rules; admins see all.

**Auth**: JWT (any authenticated user)

**Query**: `?page=1&limit=20`

**Response** `200 OK`: Paginated list of alert rules.

---

### `GET /alerts/rules/:id`

Get a single alert rule by ID.

**Auth**: JWT (owner or admin)

**Response** `200 OK`: Alert rule object.

**Errors**: `403` forbidden (not owner/admin), `404` not found

---

### `PATCH /alerts/rules/:id`

Update an alert rule.

**Auth**: JWT (owner or admin)

**Body** (all optional):

```json
{
  "targetPrice": 8.0,
  "direction": "above",
  "cooldownMinutes": 720,
  "isActive": false
}
```

**Response** `200 OK`: Updated alert rule.

**Errors**: `403` forbidden, `404` not found

---

### `DELETE /alerts/rules/:id`

Delete an alert rule.

**Auth**: JWT (owner or admin)

**Response** `204 No Content`

**Errors**: `403` forbidden, `404` not found

---

### `GET /alerts/rules/:ruleId/events`

List alert events (notifications) for a specific rule.

**Auth**: JWT (rule owner or admin)

**Query**: `?page=1&limit=20`

**Response** `200 OK`:

```json
{
  "data": [
    {
      "alertEventId": "uuid",
      "alertRuleId": "uuid",
      "observedPrice": 4.8,
      "triggeredAt": "2026-03-05T08:00:00.000Z",
      "status": "sent",
      "errorCode": null,
      "payloadRef": null
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

**Errors**: `403` forbidden (not rule owner/admin), `404` rule not found

---

## Aid Endpoints (Phase 8)

Admin-only writes (`@Roles('admin')`), authenticated reads. Programs are the top-level entity; product and supermarket eligibility are nested under a program. Eligibility reads are **cached in Redis** (TTL = `AID_CACHE_TTL_SECONDS`, default 300s). By default only currently-effective records are returned; pass `?includeExpired=true` to include all.

### SARA Eligibility Sync (Phase 11c-4)

`SaraEligibilitySyncService` batch-checks product eligibility against the MyKasih SARA API for all products with barcodes. POSTs each barcode to the `saraforall-GetProductEligible` endpoint, upserts results into `aid_product_eligibility` with `source: 'automated'`. Rate-limited to one request per 500 ms. Triggered manually (admin CLI or service call).

### `POST /aid/programs`

Create an aid program.

**Auth**: Bearer JWT (admin only)

**Body**:

```json
{
  "name": "eBelia",
  "description": "Youth e-wallet credit program"
}
```

- `name` (string, required, max 255)
- `description` (string, optional)

**Response** `201 Created`: `AidProgramResponseDto`.

---

### `GET /aid/programs`

List all aid programs (paginated).

**Auth**: Bearer JWT

**Query Parameters**:

| Parameter | Type   | Default | Description    |
| --------- | ------ | ------- | -------------- |
| `page`    | number | 1       | Page number    |
| `limit`   | number | 20      | Items per page |

**Response** `200 OK`: Paginated list of `AidProgramResponseDto`.

---

### `GET /aid/programs/:id`

Get a single aid program by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: `AidProgramResponseDto`.

**Errors**: `404 Not Found`.

---

### `PATCH /aid/programs/:id`

Update an aid program.

**Auth**: Bearer JWT (admin only)

**Body**: Partial `CreateAidProgramDto` (all fields optional).

**Response** `200 OK`: Updated `AidProgramResponseDto`.

**Errors**: `404 Not Found`.

---

### `DELETE /aid/programs/:id`

Delete an aid program (cascades to eligibility records).

**Auth**: Bearer JWT (admin only)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

### `POST /aid/programs/:programId/products`

Add product eligibility to a program.

**Auth**: Bearer JWT (admin only)

**Body**:

```json
{
  "productId": "550e8400-...",
  "eligible": true,
  "effectiveFrom": "2026-01-01",
  "effectiveTo": "2026-12-31",
  "source": "manual"
}
```

- `productId` (UUID, required): Must reference an existing product.
- `eligible` (boolean, optional, default: true)
- `effectiveFrom` / `effectiveTo` (date string, optional): Effective date range.
- `source` (enum, optional): `manual` | `automated`.

**Response** `201 Created`: `AidProductEligibilityResponseDto`.

**Errors**: `404 Not Found` (program or product), `409 Conflict` (duplicate).

---

### `GET /aid/programs/:programId/products`

List product eligibility for a program. By default returns only currently-effective records.

**Auth**: Bearer JWT

**Query Parameters**:

| Parameter        | Type   | Default | Description                        |
| ---------------- | ------ | ------- | ---------------------------------- |
| `includeExpired` | string | —       | Pass `true` to include all records |

**Response** `200 OK`: Array of `AidProductEligibilityResponseDto`.

**Errors**: `404 Not Found` (program).

---

### `PATCH /aid/programs/:programId/products/:eligibilityId`

Update a product eligibility record.

**Auth**: Bearer JWT (admin only)

**Body**: Partial update (eligible, effectiveFrom, effectiveTo, source — all optional).

**Response** `200 OK`: Updated `AidProductEligibilityResponseDto`.

**Errors**: `404 Not Found`.

---

### `DELETE /aid/programs/:programId/products/:eligibilityId`

Remove a product eligibility record.

**Auth**: Bearer JWT (admin only)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

### `POST /aid/programs/:programId/supermarkets`

Add supermarket eligibility to a program.

**Auth**: Bearer JWT (admin only)

**Body**:

```json
{
  "supermarketId": "550e8400-...",
  "eligible": true,
  "effectiveFrom": "2026-01-01",
  "effectiveTo": "2026-12-31",
  "source": "manual"
}
```

**Response** `201 Created`: `AidSupermarketEligibilityResponseDto`.

**Errors**: `404 Not Found` (program or supermarket), `409 Conflict` (duplicate).

---

### `GET /aid/programs/:programId/supermarkets`

List supermarket eligibility for a program. By default returns only currently-effective records.

**Auth**: Bearer JWT

**Query Parameters**:

| Parameter        | Type   | Default | Description                        |
| ---------------- | ------ | ------- | ---------------------------------- |
| `includeExpired` | string | —       | Pass `true` to include all records |

**Response** `200 OK`: Array of `AidSupermarketEligibilityResponseDto`.

**Errors**: `404 Not Found` (program).

---

### `PATCH /aid/programs/:programId/supermarkets/:eligibilityId`

Update a supermarket eligibility record.

**Auth**: Bearer JWT (admin only)

**Body**: Partial update (eligible, effectiveFrom, effectiveTo, source — all optional).

**Response** `200 OK`: Updated `AidSupermarketEligibilityResponseDto`.

**Errors**: `404 Not Found`.

---

### `DELETE /aid/programs/:programId/supermarkets/:eligibilityId`

Remove a supermarket eligibility record.

**Auth**: Bearer JWT (admin only)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Spending Endpoints (Phase 7)

All endpoints require JWT authentication. Transactions are user-scoped; admin can view/modify any user's data.

### `POST /spending`

Create a spending transaction with items.

**Auth**: Bearer JWT

**Body**:

```json
{
  "storeId": "550e8400-...",
  "occurredAt": "2026-03-15T10:00:00Z",
  "totalAmount": 45.5,
  "currency": "MYR",
  "source": "manual",
  "items": [
    {
      "productId": "550e8400-...",
      "quantity": 2,
      "unitPrice": 10.5,
      "lineTotal": 21.0
    }
  ]
}
```

**Response** `201 Created`: SpendingTransactionResponseDto with nested items.

### `GET /spending`

List current user's transactions (paginated, date-filterable).

**Auth**: Bearer JWT

**Query**: `startDate`, `endDate`, `page` (default 1), `limit` (default 20)

### `GET /spending/:id`

Get a single transaction with items. Admin can view any user's transaction.

**Auth**: Bearer JWT

### `PATCH /spending/:id`

Update transaction metadata (not items). Invalidates analytics cache.

**Auth**: Bearer JWT

**Body** (all optional):

```json
{
  "storeId": "550e8400-...",
  "occurredAt": "2026-03-16T10:00:00Z",
  "totalAmount": 50.0,
  "currency": "MYR",
  "source": "automated"
}
```

### `DELETE /spending/:id`

Delete a transaction (cascade deletes items). Invalidates analytics cache.

**Auth**: Bearer JWT | **Response**: `204 No Content`

---

## Spending Analytics Endpoints (Phase 7)

All analytics endpoints require JWT. Results are cached in Redis (TTL 300s). Admin users can pass `?userId=` to query another user's data.

### `GET /spending/analytics/monthly`

Monthly spending summary.

**Auth**: Bearer JWT

**Query**: `startDate`, `endDate`, `userId` (admin only)

**Response** `200 OK`:

```json
[
  { "month": "2026-03", "totalAmount": 450.5, "transactionCount": 5 },
  { "month": "2026-02", "totalAmount": 320.0, "transactionCount": 3 }
]
```

### `GET /spending/analytics/by-category`

Spending breakdown by product category.

**Auth**: Bearer JWT

**Query**: `startDate`, `endDate`, `userId` (admin only)

**Response** `200 OK`:

```json
[
  {
    "categoryId": "550e8400-...",
    "categoryName": "Dairy",
    "totalAmount": 120.5,
    "itemCount": 8,
    "percentage": 40.5
  }
]
```

### `GET /spending/analytics/by-store`

Spending breakdown by store.

**Auth**: Bearer JWT

**Query**: `startDate`, `endDate`, `userId` (admin only)

**Response** `200 OK`:

```json
[
  {
    "storeId": "550e8400-...",
    "storeName": "Tesco Ampang",
    "supermarketName": "Tesco",
    "totalAmount": 200.0,
    "transactionCount": 4,
    "percentage": 55.5
  }
]
```

### `GET /spending/analytics/trends`

Spending trends over time (monthly or weekly).

**Auth**: Bearer JWT

**Query**: `period` (`monthly` | `weekly`, default `monthly`), `startDate`, `endDate`, `userId` (admin only)

**Response** `200 OK`:

```json
[
  {
    "period": "2026-03",
    "totalAmount": 450.5,
    "transactionCount": 5,
    "averagePerTransaction": 90.1
  }
]
```

**Notes**:

- `source` enum accepts: `manual`, `automated`, `receipt_scan`
- Items are created with the transaction (nested); no separate items CRUD
- Analytics use raw SQL with CTEs for efficient aggregation
- Cache is keyed per-user and invalidated on transaction writes

---

## Current Prices Endpoints (Phase 4)

All write endpoints require JWT authentication with admin role.

### `POST /current-prices` (Admin only)

Upsert a current price for a product listing. Inserts or updates based on the UNIQUE constraint on `product_listing_id`.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "productListingId": "550e8400-...",
  "price": 12.5,
  "unitPrice": 12.5,
  "unitPriceUnit": "kg",
  "currency": "MYR",
  "observedAt": "2026-03-01T10:00:00Z"
}
```

**Validation**: `productListingId`, `price`, `observedAt` required. `currency` defaults to `MYR`.

**Response** `201 Created`: Current price object.

**Errors**: `404 Not Found` — product listing does not exist.

---

### `GET /current-prices`

List all current prices with pagination.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20`

**Response** `200 OK`: Paginated array of current price objects.

---

### `GET /current-prices/:id`

Get a current price by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single current price object.

**Errors**: `404 Not Found`.

---

### `GET /current-prices/listing/:listingId`

Get the current price for a specific product listing. **Uses Redis cache** (TTL = `PRICE_CACHE_TTL_SECONDS`, default 300s).

**Auth**: Bearer JWT

**Response** `200 OK`: Single current price object.

**Errors**: `404 Not Found`.

---

### `PATCH /current-prices/:id` (Admin only)

Update a current price.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "price": 15.0,
  "unitPrice": 15.0,
  "unitPriceUnit": "kg",
  "observedAt": "2026-03-02T10:00:00Z"
}
```

**Response** `200 OK`: Updated current price object. Invalidates Redis cache.

**Errors**: `404 Not Found`.

---

### `DELETE /current-prices/:id` (Admin only)

Delete a current price.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`. Invalidates Redis cache.

**Errors**: `404 Not Found`.

---

## Price Histories Endpoints (Phase 4)

All write endpoints require JWT authentication with admin role.

### `POST /price-histories` (Admin only)

Create a single price history record.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "productListingId": "550e8400-...",
  "price": 12.5,
  "unitPrice": 12.5,
  "unitPriceUnit": "kg",
  "currency": "MYR",
  "observedAt": "2026-03-01T10:00:00Z",
  "source": "scrape",
  "sourceBatchId": "batch-001"
}
```

**Validation**: `productListingId`, `price`, `observedAt`, `source` required. `source` must be one of: `scrape`, `opendosm`, `manual`.

**Response** `201 Created`: Price history object.

**Errors**: `404 Not Found` — product listing does not exist.

---

### `POST /price-histories/batch` (Admin only)

Create multiple price history records in a single batch.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "items": [
    {
      "productListingId": "550e8400-...",
      "price": 12.5,
      "observedAt": "2026-03-01T10:00:00Z",
      "source": "scrape"
    },
    {
      "productListingId": "550e8400-...",
      "price": 13.0,
      "observedAt": "2026-03-02T10:00:00Z",
      "source": "scrape"
    }
  ]
}
```

**Response** `201 Created`: Array of price history objects.

**Errors**: `404 Not Found` — any product listing does not exist.

---

### `GET /price-histories`

List price histories with optional filtering.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20&productListingId=UUID&startDate=2026-03-01&endDate=2026-03-31`

- Without filters: returns all price histories paginated.
- With `productListingId`: filters by listing.
- With `productListingId` + `startDate` + `endDate`: filters by listing and date range.

**Response** `200 OK`: Paginated array of price history objects.

---

### `GET /price-histories/:id`

Get a price history record by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single price history object.

**Errors**: `404 Not Found`.

---

### `DELETE /price-histories/:id` (Admin only)

Delete a price history record.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Price Predictions Endpoints (Phase 4)

Predictions are primarily written by the Forecast Worker (Phase 11). The API provides read access and admin write/delete.

### `POST /price-predictions` (Admin only)

Create a price prediction.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "productId": "550e8400-...",
  "horizonDays": 7,
  "predictedAt": "2026-03-01T00:00:00Z",
  "targetDate": "2026-03-08",
  "yhat": 13.5,
  "yhatLower": 12.0,
  "yhatUpper": 15.0,
  "modelName": "prophet-v1",
  "modelVersion": "1.0.0",
  "datasetVersion": "ds-2026-03-01"
}
```

**Validation**: `productId`, `horizonDays`, `predictedAt`, `targetDate`, `yhat`, `modelName`, `modelVersion` required.

**Response** `201 Created`: Price prediction object.

**Errors**: `404 Not Found` — product does not exist.

---

### `GET /price-predictions/:id`

Get a prediction by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single prediction object.

**Errors**: `404 Not Found`.

---

### `GET /price-predictions/product/:productId`

List predictions for a product with pagination.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20`

**Response** `200 OK`: Paginated array of prediction objects (ordered by `predictedAt` descending).

**Errors**: `404 Not Found` — product does not exist.

---

### `GET /price-predictions/product/:productId/latest`

Get the most recent prediction for a product.

**Auth**: Bearer JWT

**Response** `200 OK`: Single prediction object.

**Errors**: `404 Not Found` — product or prediction not found.

---

### `GET /price-predictions/product/:productId/horizon/:horizonDays`

Get predictions for a product filtered by forecast horizon (e.g., 7-day, 14-day, 30-day).

**Auth**: Bearer JWT

**Response** `200 OK`: Array of prediction objects.

**Errors**: `404 Not Found` — product does not exist.

---

### `DELETE /price-predictions/:id` (Admin only)

Delete a prediction.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Categories Endpoints (Phase 3)

All write endpoints require JWT authentication with admin role.

### `POST /categories` (Admin only)

Create a new category.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "categoryName": "Fresh Produce",
  "parentName": "Groceries"
}
```

**Validation**: `categoryName` is required. `parentName` is optional.

**Response** `201 Created`:

```json
{
  "data": {
    "categoryId": "550e8400-...",
    "categoryName": "Fresh Produce",
    "parentName": "Groceries",
    "createdAt": "2026-04-03T00:00:00.000Z",
    "updatedAt": "2026-04-03T00:00:00.000Z"
  }
}
```

**Errors**: `409 Conflict` — category name already exists.

---

### `GET /categories`

List all categories with pagination.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20`

**Response** `200 OK`: Paginated array of category objects.

---

### `GET /categories/:id`

Get a category by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single category object.

**Errors**: `404 Not Found`.

---

### `PATCH /categories/:id` (Admin only)

Update a category.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "categoryName": "Updated Name",
  "parentName": "New Parent"
}
```

**Response** `200 OK`: Updated category object.

**Errors**: `404 Not Found`, `409 Conflict` (name taken).

---

### `DELETE /categories/:id` (Admin only)

Delete a category.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Products Endpoints (Phase 3)

All write endpoints require JWT authentication with admin role.

### `POST /products` (Admin only)

Create a new product.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "categoryId": "550e8400-...",
  "brand": "Dutch Lady",
  "unitLabel": "L",
  "unitSize": "1"
}
```

**Validation**: All fields optional. `categoryId` must be a valid UUID if provided.

**Response** `201 Created`:

```json
{
  "data": {
    "productId": "550e8400-...",
    "categoryId": "550e8400-...",
    "brand": "Dutch Lady",
    "unitLabel": "L",
    "unitSize": "1",
    "isActive": true,
    "createdAt": "2026-04-03T00:00:00.000Z",
    "updatedAt": "2026-04-03T00:00:00.000Z"
  }
}
```

**Errors**: `404 Not Found` — category does not exist.

---

### `GET /products`

List all products with optional category filter.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20&categoryId=550e8400-...`

**Response** `200 OK`: Paginated array of product objects.

---

### `GET /products/:id`

Get a product by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single product object.

**Errors**: `404 Not Found`.

---

### `PATCH /products/:id` (Admin only)

Update a product.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "categoryId": "550e8400-...",
  "brand": "Updated Brand",
  "isActive": false
}
```

**Response** `200 OK`: Updated product object.

**Errors**: `404 Not Found`.

---

### `DELETE /products/:id` (Admin only)

Delete a product.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Supermarkets Endpoints (Phase 3)

All write endpoints require JWT authentication with admin role.

### `POST /supermarkets` (Admin only)

Create a new supermarket.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "name": "Tesco",
  "websiteUrl": "https://tesco.com.my"
}
```

**Validation**: `name` is required. `websiteUrl` is optional.

**Response** `201 Created`:

```json
{
  "data": {
    "supermarketId": "550e8400-...",
    "name": "Tesco",
    "websiteUrl": "https://tesco.com.my",
    "isActive": true,
    "createdAt": "2026-04-03T00:00:00.000Z",
    "updatedAt": "2026-04-03T00:00:00.000Z"
  }
}
```

**Errors**: `409 Conflict` — supermarket name already exists.

---

### `GET /supermarkets`

List all supermarkets with pagination.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20`

**Response** `200 OK`: Paginated array of supermarket objects.

---

### `GET /supermarkets/:id`

Get a supermarket by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single supermarket object.

**Errors**: `404 Not Found`.

---

### `PATCH /supermarkets/:id` (Admin only)

Update a supermarket.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "name": "Lotus (formerly Tesco)",
  "websiteUrl": "https://lotus.com.my",
  "isActive": false
}
```

**Response** `200 OK`: Updated supermarket object.

**Errors**: `404 Not Found`, `409 Conflict` (name taken).

---

### `DELETE /supermarkets/:id` (Admin only)

Delete a supermarket.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Stores Endpoints (Phase 3)

All write endpoints require JWT authentication with admin role.

### `POST /stores` (Admin only)

Create a new store.

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "supermarketId": "550e8400-...",
  "name": "Tesco Mutiara Damansara",
  "address": "1 Jalan PJU 7/2",
  "lat": 3.1569,
  "lon": 101.6148
}
```

**Validation**: `supermarketId` (UUID) and `name` are required. Others optional.

**Response** `201 Created`:

```json
{
  "data": {
    "storeId": "550e8400-...",
    "supermarketId": "550e8400-...",
    "name": "Tesco Mutiara Damansara",
    "address": "1 Jalan PJU 7/2",
    "lat": 3.1569,
    "lon": 101.6148,
    "isActive": true,
    "createdAt": "2026-04-03T00:00:00.000Z",
    "updatedAt": "2026-04-03T00:00:00.000Z"
  }
}
```

**Errors**: `404 Not Found` — supermarket does not exist.

---

### `GET /stores`

List all stores with optional supermarket filter.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20&supermarketId=550e8400-...`

**Response** `200 OK`: Paginated array of store objects.

---

### `GET /stores/:id`

Get a store by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single store object.

**Errors**: `404 Not Found`.

---

### `PATCH /stores/:id` (Admin only)

Update a store.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "name": "Updated Store Name",
  "address": "New Address",
  "isActive": false
}
```

**Response** `200 OK`: Updated store object.

**Errors**: `404 Not Found`.

---

### `DELETE /stores/:id` (Admin only)

Delete a store.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Product Listings Endpoints (Phase 3)

All write endpoints require JWT authentication with admin role.

### `POST /product-listings` (Admin only)

Create a new product listing (ties a product to a supermarket).

**Auth**: Bearer JWT (admin)

**Body**:

```json
{
  "productId": "550e8400-...",
  "supermarketId": "550e8400-...",
  "retailerSku": "SKU-001",
  "sourceUrl": "https://tesco.com.my/product/1",
  "packSize": "500",
  "packUnit": "g"
}
```

**Validation**: `productId` and `supermarketId` (UUIDs) are required. Others optional.

**Response** `201 Created`:

```json
{
  "data": {
    "productListingId": "550e8400-...",
    "productId": "550e8400-...",
    "supermarketId": "550e8400-...",
    "retailerSku": "SKU-001",
    "sourceUrl": "https://tesco.com.my/product/1",
    "packSize": "500",
    "packUnit": "g",
    "isActive": true,
    "createdAt": "2026-04-03T00:00:00.000Z",
    "updatedAt": "2026-04-03T00:00:00.000Z"
  }
}
```

**Errors**: `404 Not Found` — product or supermarket does not exist.

---

### `GET /product-listings`

List all product listings with optional filters.

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20&productId=550e8400-...&supermarketId=550e8400-...`

Note: `productId` takes priority over `supermarketId` if both are provided.

**Response** `200 OK`: Paginated array of product listing objects.

---

### `GET /product-listings/:id`

Get a product listing by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single product listing object.

**Errors**: `404 Not Found`.

---

### `PATCH /product-listings/:id` (Admin only)

Update a product listing.

**Auth**: Bearer JWT (admin)

**Body** (all fields optional):

```json
{
  "retailerSku": "SKU-002",
  "sourceUrl": "https://lotus.com.my/product/1",
  "packSize": "1000",
  "packUnit": "g",
  "isActive": false
}
```

**Response** `200 OK`: Updated product listing object.

**Errors**: `404 Not Found`.

---

### `DELETE /product-listings/:id` (Admin only)

Delete a product listing.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Auth Module (Phase 2)

### `POST /auth/register`

Register a new user account.

**Auth**: None

**Body**:

```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Validation**: `email` must be a valid email. `password` must be at least 8 characters.

**Response** `201 Created`:

```json
{
  "data": {
    "accessToken": "eyJhbGci...",
    "refreshToken": "eyJhbGci...",
    "expiresIn": 900,
    "user": {
      "userId": "550e8400-...",
      "email": "user@example.com",
      "role": "consumer"
    }
  }
}
```

**Errors**: `409 Conflict` — email already registered.

---

### `POST /auth/login`

Login with email and password.

**Auth**: None

**Body**:

```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Response** `200 OK`: Same shape as register response.

**Errors**: `401 Unauthorized` — invalid credentials.

---

### `POST /auth/refresh`

Exchange a refresh token for new access + refresh tokens.

**Auth**: None

**Body**:

```json
{
  "refreshToken": "eyJhbGci..."
}
```

**Response** `200 OK`: Same shape as register response.

**Errors**: `401 Unauthorized` — invalid or expired refresh token.

---

### `GET /auth/profile`

Get the currently authenticated user's profile.

**Auth**: Bearer JWT (access token)

**Response** `200 OK`:

```json
{
  "data": {
    "userId": "550e8400-...",
    "email": "user@example.com",
    "role": "consumer",
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

---

## Users Module (Phase 2)

All endpoints require JWT authentication. Admin-only endpoints require `role: admin`.

### `GET /users` (Admin only)

List all users with pagination.

**Auth**: Bearer JWT (admin)

**Query**: `?page=1&limit=20`

**Response** `200 OK`:

```json
{
  "data": [
    {
      "userId": "...",
      "email": "...",
      "role": "consumer",
      "createdAt": "...",
      "updatedAt": "..."
    }
  ],
  "total": 42,
  "page": 1,
  "limit": 20
}
```

---

### `GET /users/:id`

Get a single user by ID.

**Auth**: Bearer JWT

**Response** `200 OK`: Single user object.

**Errors**: `404 Not Found`.

---

### `PATCH /users/:id`

Update user email or password.

**Auth**: Bearer JWT

**Body** (all fields optional):

```json
{
  "email": "new@example.com",
  "password": "newSecurePassword"
}
```

**Response** `200 OK`: Updated user object.

**Errors**: `404 Not Found`, `409 Conflict` (email taken).

---

### `DELETE /users/:id` (Admin only)

Delete a user.

**Auth**: Bearer JWT (admin)

**Response** `204 No Content`.

**Errors**: `404 Not Found`.

---

## Cart Endpoints (Phase 5)

### `POST /carts`

Create a new shopping cart for the authenticated user.

**Auth**: Bearer JWT

**Body**:

```json
{
  "name": "Weekly Groceries",
  "status": "active"
}
```

- `name` (string, required): Cart name (max 255 chars).
- `status` (string, optional): `active` (default) or `archived`.

**Response** `201 Created`: `CartResponseDto`.

---

### `GET /carts`

List all carts for the authenticated user (paginated).

**Auth**: Bearer JWT

**Query**: `?page=1&limit=20`

**Response** `200 OK`: `{ data: CartResponseDto[], total, page, limit }`.

---

### `GET /carts/:id`

Get cart detail including all cart items.

**Auth**: Bearer JWT (owner only)

**Response** `200 OK`: `CartDetailResponseDto` (cart + items array).

**Errors**: `403 Forbidden` (not owner), `404 Not Found`.

---

### `GET /carts/:id/compare`

Compare prices across retailers for all items in the cart.

**Auth**: Bearer JWT (owner only)

**Response** `200 OK`: `CartComparisonResponseDto`.

```json
{
  "cartId": "uuid",
  "cartName": "Weekly Groceries",
  "retailers": [
    {
      "supermarketId": "uuid",
      "supermarketName": "99 Speedmart",
      "items": [
        {
          "productId": "uuid",
          "brand": "Gardenia",
          "unitLabel": "g",
          "unitSize": "400",
          "listingId": "uuid",
          "price": "3.50",
          "unitPrice": "0.88",
          "unitPriceUnit": "per 100g",
          "available": true
        }
      ],
      "totalCost": 45.5,
      "availableCount": 8,
      "totalItems": 10
    }
  ]
}
```

Retailers are sorted by `totalCost` ascending (cheapest first).

**Errors**: `403 Forbidden`, `404 Not Found`.

---

### `PATCH /carts/:id`

Update cart name or status.

**Auth**: Bearer JWT (owner only)

**Body**:

```json
{
  "name": "Updated Cart Name",
  "status": "archived"
}
```

**Response** `200 OK`: Updated `CartResponseDto`.

**Errors**: `403 Forbidden`, `404 Not Found`.

---

### `DELETE /carts/:id`

Delete a cart and all its items (cascade).

**Auth**: Bearer JWT (owner only)

**Response** `204 No Content`.

**Errors**: `403 Forbidden`, `404 Not Found`.

---

## Cart Items Endpoints (Phase 5)

### `POST /carts/:cartId/items`

Add a product to the cart. If the product already exists in the cart, the quantity is incremented (upsert via DB unique constraint).

**Auth**: Bearer JWT (cart owner only)

**Body**:

```json
{
  "productId": "uuid",
  "quantity": 2
}
```

- `productId` (UUID, required): Must reference an existing product.
- `quantity` (integer, optional, default: 1, min: 1).

**Response** `201 Created`: `CartItemResponseDto`.

**Errors**: `403 Forbidden`, `404 Not Found` (product not found).

---

### `PATCH /carts/:cartId/items/:itemId`

Update the quantity of a cart item.

**Auth**: Bearer JWT (cart owner only)

**Body**:

```json
{
  "quantity": 5
}
```

**Response** `200 OK`: Updated `CartItemResponseDto`.

**Errors**: `403 Forbidden`, `404 Not Found`.

---

### `DELETE /carts/:cartId/items/:itemId`

Remove a single item from the cart.

**Auth**: Bearer JWT (cart owner only)

**Response** `204 No Content`.

**Errors**: `403 Forbidden`, `404 Not Found`.

---

### `DELETE /carts/:cartId/items`

Clear all items from the cart.

**Auth**: Bearer JWT (cart owner only)

**Response** `204 No Content`.

**Errors**: `403 Forbidden`.

---

## Search Endpoints (Phase 6)

### `GET /search/products`

Full-text search across products with optional filters, sorting, and pagination. Results include the cheapest price and retailer count for each product. Uses **PostgreSQL FTS** with tsvector/GIN index (ADR-004). Results are **cached in Redis** (TTL = `SEARCH_CACHE_TTL_SECONDS`, default 60s).

**Auth**: Bearer JWT

**Query Parameters**:

| Parameter       | Type   | Required | Default     | Description                                                           |
| --------------- | ------ | -------- | ----------- | --------------------------------------------------------------------- |
| `q`             | string | Yes      | —           | Search query (min 1 char). Matched via `plainto_tsquery`              |
| `categoryId`    | UUID   | No       | —           | Filter by category                                                    |
| `supermarketId` | UUID   | No       | —           | Filter by supermarket (must have listing)                             |
| `minPrice`      | number | No       | —           | Minimum cheapest price filter                                         |
| `maxPrice`      | number | No       | —           | Maximum cheapest price filter                                         |
| `sort`          | enum   | No       | `relevance` | Sort: `relevance`, `price_asc`, `price_desc`, `name_asc`, `name_desc` |
| `page`          | number | No       | 1           | Page number (min 1)                                                   |
| `limit`         | number | No       | 20          | Items per page (1–100)                                                |

**Response** `200 OK`:

```json
{
  "data": [
    {
      "productId": "550e8400-...",
      "name": "Gardenia White Bread",
      "brand": "Gardenia",
      "unitLabel": "g",
      "unitSize": "400",
      "categoryId": "550e8400-...",
      "categoryName": "Bread & Bakery",
      "cheapestPrice": 3.5,
      "cheapestRetailer": "99 Speedmart",
      "retailerCount": 3,
      "isActive": true
    }
  ],
  "total": 42,
  "page": 1,
  "limit": 20
}
```

**Notes**:

- FTS uses weighted vectors: **A** (name), **B** (brand)
- Sort by `relevance` uses `ts_rank` descending
- Products without prices show `cheapestPrice: null`, `retailerCount: 0`
- The `ISearchEngine` interface allows swapping PostgreSQL FTS for Meilisearch (ADR-004)

---

## Jobs Module (Phase 10)

> **Admin-only, read-only** — Workers create/update job runs in Phase 11.

### `GET /jobs`

List all job runs with optional filters. Admin only.

**Query Parameters**:

| Param       | Type   | Required | Description                                                    |
| ----------- | ------ | -------- | -------------------------------------------------------------- |
| status      | string | No       | Filter by status: `pending`, `running`, `completed`, `failed`  |
| jobType     | string | No       | Filter by job type: `ingestion`, `forecast`, `alert`, `import` |
| triggerType | string | No       | Filter by trigger: `scheduled`, `manual`, `event`              |
| page        | number | No       | Page number (default: 1)                                       |
| limit       | number | No       | Items per page (default: 20)                                   |

**Response** `200 OK`:

```json
{
  "data": [
    {
      "jobRunId": "550e8400-...",
      "userId": "550e8400-...",
      "jobName": "ingest-opendosm",
      "jobType": "ingestion",
      "triggerType": "scheduled",
      "queueName": "ingestion",
      "attemptNumber": 1,
      "status": "completed",
      "startedAt": "2026-01-01T00:00:00.000Z",
      "finishedAt": "2026-01-01T00:05:00.000Z",
      "durationMs": 300000,
      "errorSummary": null,
      "createdAt": "2026-01-01T00:00:00.000Z"
    }
  ],
  "total": 50,
  "page": 1,
  "limit": 20
}
```

---

### `GET /jobs/:id`

Get a single job run by ID. Admin only.

**Response** `200 OK`: Single `JobRunResponseDto` object (same shape as list item above).

**Error** `404`: Job run not found.

---

## Imports Module (Phase 10 + 11b/11b+)

> **Admin-only** — Tracks OpenDOSM import records, handles parquet file uploads, and runs the 3-step OpenDOSM matching + price import pipeline.

### OpenDOSM Pipeline Services (Phase 11b+)

The full pipeline transforms raw OpenDOSM data into matched products with price histories:

| Step | Service                          | Purpose                                                                                                                                                                              |
| ---- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | `TranslationService`             | Translates Malay (BM) product names → English via Google Gemini (`gemini-2.5-flash-lite`). Batches of 50, graceful fallback to original text on failure. Requires `GEMINI_API_KEY`   |
| 2    | `PricecatcherMatchingService`    | Fuzzy-matches translated names against `products` via pg_trgm. ≥0.6 similarity → auto-approved, 0.3–0.6 → pending_review, <0.3 → skipped. Upserts `product_opendosm_mappings`        |
| 3    | `PricecatcherPriceImportService` | Reads monthly parquet files, looks up approved mappings, creates listings under a virtual "OpenDOSM (DOSM)" supermarket, and batch-inserts price observations into `price_histories` |

### `POST /imports/opendosm/lookup-item`

Upload a `lookup_item.parquet` file to upsert OpenDOSM item master data. **Synchronous** — returns when parsing and upsert completes.

**Request**: `multipart/form-data` with field `file` (max 50 MB, `.parquet` only).

**Response** `201 Created`:

```json
{
  "message": "Lookup items imported successfully",
  "count": 752
}
```

**Errors**: `400` invalid file type, `413` file too large.

---

### `POST /imports/opendosm/pricecatcher`

Upload a `pricecatcher_YYYY-MM.parquet` file to import OpenDOSM price data. **Asynchronous** — creates an import record, enqueues a BullMQ job, and returns immediately.

**Request**: `multipart/form-data` with field `file` (max 500 MB, `.parquet` only). Optional field `datasetVersion` (string, max 100 chars).

**Response** `201 Created`: `OpendosmImportResponseDto` (same shape as list item below, status = `pending`).

Worker processing: parses parquet via `hyparquet` → validates columns → streams 1000-row batches → bulk inserts into `opendosm_prices` → updates import record progress.

---

### `POST /imports`

Create a new import record manually. Admin only. Sets `userId` from JWT.

**Request Body**:

```json
{
  "filePath": "/data/opendosm/cpi-2026-01.parquet",
  "fileName": "cpi-2026-01.parquet",
  "datasetVersion": "2026-01"
}
```

| Field          | Type   | Required | Description             |
| -------------- | ------ | -------- | ----------------------- |
| filePath       | string | Yes      | Path to the file        |
| fileName       | string | Yes      | Original file name      |
| datasetVersion | string | No       | Version tag for dataset |

**Response** `201 Created`: `OpendosmImportResponseDto`.

---

### `GET /imports`

List all import records. Admin only.

**Query Parameters**:

| Param  | Type   | Required | Description                                            |
| ------ | ------ | -------- | ------------------------------------------------------ |
| status | string | No       | Filter: `pending`, `processing`, `completed`, `failed` |
| page   | number | No       | Page number (default: 1)                               |
| limit  | number | No       | Items per page (default: 20)                           |

**Response** `200 OK`:

```json
{
  "data": [
    {
      "opendosmImportId": "550e8400-...",
      "jobRunId": null,
      "userId": "550e8400-...",
      "filePath": "/data/opendosm/cpi-2026-01.parquet",
      "fileName": "cpi-2026-01.parquet",
      "datasetVersion": "2026-01",
      "status": "pending",
      "rowsRead": null,
      "rowsLoaded": null,
      "rowsRejected": null,
      "uploadedAt": "2026-01-15T10:00:00.000Z",
      "startedAt": null,
      "finishedAt": null,
      "errorSummary": null,
      "createdAt": "2026-01-15T10:00:00.000Z"
    }
  ],
  "total": 12,
  "page": 1,
  "limit": 20
}
```

---

### `GET /imports/:id`

Get a single import by ID. Admin only.

**Response** `200 OK`: Single `OpendosmImportResponseDto`.

**Error** `404`: Import not found.

---

### `PATCH /imports/:id`

Update an import record. Admin only.

**Request Body** (all optional):

```json
{
  "status": "completed",
  "rowsRead": 500,
  "rowsLoaded": 498,
  "rowsRejected": 2,
  "errorSummary": null
}
```

**Response** `200 OK`: Updated `OpendosmImportResponseDto`.

**Error** `404`: Import not found.

---

### `DELETE /imports/:id`

Delete an import record. Admin only.

**Response** `204 No Content`.

**Error** `404`: Import not found.

---

## Guards & Decorators (Phase 2)

| Name               | Type      | Description                                        |
| ------------------ | --------- | -------------------------------------------------- |
| `JwtAuthGuard`     | Guard     | Validates Bearer JWT access token via Passport     |
| `RolesGuard`       | Guard     | Checks `@Roles()` metadata against `req.user.role` |
| `@Roles(...roles)` | Decorator | Sets required roles on controller methods          |
| `@CurrentUser()`   | Decorator | Extracts authenticated user from request           |

---

## Ingestion Module (Phase 11c)

Scraper infrastructure with adapter pattern for 5 retailer-specific scrapers, discovered product management, product seeding pipeline, and category hint mapping.

### Adapters

| Adapter      | Strategy         | Barcode? | Notes                                                   |
| ------------ | ---------------- | -------- | ------------------------------------------------------- |
| Jaya Grocer  | HTTP (REST API)  | No       | JSON product API                                        |
| Lotus        | Playwright (SPA) | No       | Chromium headless                                       |
| AEON         | Playwright (SPA) | No       | Chromium headless                                       |
| Mydin        | Playwright (SPA) | No       | Chromium headless                                       |
| Pandan (new) | HTTP (OpenCart)  | Yes      | 2-pass: categories → detail pages, extracts EAN barcode |

### Internal Services

| Service                              | Purpose                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `CategoryHintMapService`             | Maps raw category hints from all adapters to canonical category UUIDs. In-memory lookup with ~200-entry mapping table |
| `DiscoveredProductConversionService` | Converts discovered products to canonical products (convert = new + listing + price, link = attach to existing)       |
| `ProductSeedingService`              | Orchestrates bulk import: Phase A (baseline) creates canonicals, Phase B (matching) fuzzy-matches via pg_trgm         |

### `POST /ingestion/trigger` (Admin only)

Manually trigger an ingestion scrape for a specific adapter (or all).

**Body**: `{ "supermarketId?": "uuid" }`

**Success (201)**:

```json
{
  "data": { "jobId": "abc-123" },
  "meta": { "timestamp": "..." }
}
```

### `GET /ingestion/adapters` (Admin only)

List all registered retailer adapters.

**Success (200)**: Array of adapter metadata.

### `POST /ingestion/seed` (Admin only)

Trigger the one-time product seeding pipeline (baseline creation + fuzzy matching across all adapters).

**Success (201)**: Seeding summary with created/matched/staged counts.

---

## Discovered Products Endpoints (Phase 11c)

Admin-only endpoints for managing discovered (unmatched) scraped products.

### `GET /discovered-products` (Admin only)

List discovered products with status filter and pagination.

**Query**: `?status=pending&page=1&limit=20`

**Success (200)**:

```json
{
  "data": [
    {
      "discoveredProductId": "uuid",
      "supermarketId": "uuid",
      "retailerSku": "DL-MILK-1L",
      "name": "Dutch Lady Milk 1L",
      "brand": "Dutch Lady",
      "price": "5.90",
      "sourceUrl": "https://jayagrocer.com/products/dutch-lady-milk-1l",
      "categoryHint": "Dairy",
      "status": "pending",
      "discoveredAt": "2026-03-07T..."
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 42, "timestamp": "..." }
}
```

### `GET /discovered-products/:id` (Admin only)

Get a single discovered product by ID.

**Success (200)**: Single discovered product object.

### `PATCH /discovered-products/:id/status` (Admin only)

Approve or dismiss a discovered product.

**Body**: `{ "status": "approved" | "dismissed" }`

**Success (200)**: Returns updated discovered product.

### `POST /discovered-products/:id/convert` (Admin only)

Convert a discovered product into a new canonical product (creates product + listing + current price).

**Success (201)**: Created canonical product.

### `POST /discovered-products/:id/link` (Admin only)

Link a discovered product to an existing canonical product (creates listing + current price only).

**Body**: `{ "productId": "uuid" }`

**Success (200)**: Linked product details.

### `POST /discovered-products/bulk-convert` (Admin only)

Batch convert multiple discovered products.

**Body**: `{ "ids": ["uuid", ...] }`

**Success (201)**: Array of conversion results.

### `POST /discovered-products/bulk-link` (Admin only)

Batch link multiple discovered products to existing canonicals.

**Body**: `{ "items": [{ "discoveredProductId": "uuid", "productId": "uuid" }, ...] }`

**Success (200)**: Array of linking results.

---

## Queue Admin Endpoints (Phase 11a)

Admin-only endpoint for monitoring BullMQ queue status.

### `GET /admin/queues` (Admin only)

Returns job counts for all 4 BullMQ queues.

**Auth**: Bearer JWT (admin)

**Response** `200 OK`:

```json
{
  "queues": [
    {
      "name": "import",
      "waiting": 0,
      "active": 0,
      "completed": 10,
      "failed": 1,
      "delayed": 0
    },
    {
      "name": "ingestion",
      "waiting": 5,
      "active": 2,
      "completed": 100,
      "failed": 3,
      "delayed": 1
    },
    {
      "name": "alert",
      "waiting": 0,
      "active": 0,
      "completed": 50,
      "failed": 0,
      "delayed": 0
    },
    {
      "name": "forecast",
      "waiting": 0,
      "active": 0,
      "completed": 4,
      "failed": 0,
      "delayed": 0
    }
  ]
}
```

**Errors**: `401 Unauthorized`, `403 Forbidden` (non-admin).

## JWT Token Details

| Property       | Access Token                   | Refresh Token                  |
| -------------- | ------------------------------ | ------------------------------ |
| Secret         | `JWT_SECRET` env var           | `JWT_REFRESH_SECRET` env var   |
| Expiry         | 900s (15 min)                  | 604800s (7 days)               |
| Payload `type` | `access`                       | `refresh`                      |
| Payload fields | `sub`, `email`, `role`, `type` | `sub`, `email`, `role`, `type` |
