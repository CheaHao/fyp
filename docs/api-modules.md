# ValueTrack — API Modules Reference

> **Last updated**: 2026-04-03 | **Phase**: 3 — Catalog Module

## Module Overview

| Module    | Status         | Description                                   |
| --------- | -------------- | --------------------------------------------- |
| Health    | **Phase 1** ✅ | System health check (DB + Redis connectivity) |
| Auth      | **Phase 2** ✅ | Registration, login, JWT tokens, refresh      |
| Users     | **Phase 2** ✅ | User profile CRUD, admin user management      |
| Products  | **Phase 3** ✅ | Product and category CRUD                     |
| Retailers | **Phase 3** ✅ | Supermarket, store, product listing CRUD      |
| Pricing   | Phase 4        | Current prices, price history                 |
| Cart      | Phase 5        | Shopping cart CRUD, cross-retailer comparison |
| Search    | Phase 6        | Full-text product search                      |
| Spending  | Phase 7        | Spending transaction tracking, analytics      |
| Aid       | Phase 8        | Government aid program eligibility            |
| Alerts    | Phase 9        | Price alert rules CRUD, event history         |
| Jobs      | Phase 10       | Job run tracking, admin operations            |
| Imports   | Phase 10       | OpenDOSM CSV upload and import                |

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

_Modules for Phases 4-10 will be documented as they are implemented._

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

## Guards & Decorators (Phase 2)

| Name               | Type      | Description                                        |
| ------------------ | --------- | -------------------------------------------------- |
| `JwtAuthGuard`     | Guard     | Validates Bearer JWT access token via Passport     |
| `RolesGuard`       | Guard     | Checks `@Roles()` metadata against `req.user.role` |
| `@Roles(...roles)` | Decorator | Sets required roles on controller methods          |
| `@CurrentUser()`   | Decorator | Extracts authenticated user from request           |

## JWT Token Details

| Property       | Access Token                   | Refresh Token                  |
| -------------- | ------------------------------ | ------------------------------ |
| Secret         | `JWT_SECRET` env var           | `JWT_REFRESH_SECRET` env var   |
| Expiry         | 900s (15 min)                  | 604800s (7 days)               |
| Payload `type` | `access`                       | `refresh`                      |
| Payload fields | `sub`, `email`, `role`, `type` | `sub`, `email`, `role`, `type` |
