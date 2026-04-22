# TC-CART: Shopping Cart

**Document ID**: TD-004
**Version**: 1.0
**Module Code**: CART
**Coverage Target**: 80% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 25     | CART-001              |
| Integration | 15     | CART-001, ORDER-001   |
| E2E         | 10     | USE-CASE-UC-5         |
| **Total**   | **50** |                       |

Covers: add/remove/update items, quantity limits, cart totals across multiple retailers, persistence, price sync, checkout initiation, and cart sharing.

---

## Unit Tests

### TC-CART-001: Add Item — Valid Product

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | CART-001 |

**Test Steps**
1. Call `cartService.addItem(cartId, { productId, quantity: 2, retailerId })`

**Expected Results**
- Item added with correct `lineTotal = price × quantity`
- Cart grand total recalculated

---

### TC-CART-002: Add Item — Duplicate Product

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Add the same product to the cart a second time

**Expected Results**
- Quantity incremented on the existing line item (no duplicate lines)
- `lineTotal` updated

---

### TC-CART-003: Remove Item

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `cartService.removeItem(cartId, itemId)`

**Expected Results**
- Item removed; cart total recalculated
- If last item removed, cart record still exists (empty, not deleted)

---

### TC-CART-004: Update Quantity — Valid

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `cartService.updateQuantity(itemId, newQty: 5)`

**Expected Results**
- Quantity and `lineTotal` updated correctly

---

### TC-CART-005: Update Quantity — Exceeds Maximum

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Attempt to set quantity >100

**Expected Results**
- Throws `BadRequestException`
- Message includes max quantity limit

---

### TC-CART-006: Calculate Total — Multi-Retailer Cart

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Add items from retailer A and retailer B
2. Call `cartService.getTotal(cartId)`

**Expected Results**
- Subtotals calculated per retailer
- Grand total = sum of all retailer subtotals
- No cross-retailer pricing interference

---

### TC-CART-007: Cart Persistence — Save and Reload

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Add items; cart persisted to DB/Redis
2. Load cart in a new session

**Expected Results**
- All items and quantities retrieved correctly

---

### TC-CART-008: Clear Cart

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Call `cartService.clear(cartId)`

**Expected Results**
- All items removed; cart total = 0
- Cart record still exists (not deleted)

---

*Additional unit tests cover: price re-sync on item retrieval, discount application, minimum quantity validation, store-specific filtering. Target: 25 total.*

---

## Integration Tests

### TC-CART-031: Cart API — Full CRUD Lifecycle

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. `POST /api/cart` — create cart
2. `POST /api/cart/items` — add item
3. `PUT /api/cart/items/{id}` — update quantity
4. `DELETE /api/cart/items/{id}` — remove item
5. `GET /api/cart` — retrieve and verify

**Expected Results**
- Each operation returns correct HTTP status
- DB state remains consistent throughout

---

### TC-CART-032: Concurrent Add Operations

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Send two concurrent `POST /api/cart/items` requests to the same cart

**Expected Results**
- Both items added without data corruption
- Grand total reflects both additions

---

### TC-CART-033: Price Update While Item is in Cart

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. Add item at price = 10 MYR
2. Update listing price to 15 MYR in DB
3. `GET /api/cart`

**Expected Results**
- Cart shows current price (15 MYR)
- Original price optionally shown as "was 10 MYR"

---

*Additional integration tests cover: guest cart handling, wishlist vs cart distinction, checkout initiation handoff. Target: 15 total.*

---

## E2E Tests

### TC-CART-046: Add to Cart → Review → Checkout

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. User browses a product page and clicks "Add to Cart"
2. Cart badge increments; user opens cart page
3. User adjusts quantities
4. User clicks "Proceed to Checkout"

**Expected Results**
- Cart badge and totals update in real time
- Prices recalculate correctly on quantity change
- Checkout page loads with accurate cart summary

---

### TC-CART-047: Multi-Retailer Store Comparison View

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Test Steps**
1. Add items sourced from multiple retailers
2. Open the "Store Comparison" tab in cart

**Expected Results**
- Subtotals displayed per retailer
- "Best value" retailer highlighted (e.g., "Save 5 MYR by shopping at Lotus")

---

*Additional E2E tests cover: cart persistence across browser sessions, empty cart state display, quantity stepper UI. Target: 10 total.*
