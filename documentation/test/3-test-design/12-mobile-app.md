# TC-MOBILE: Mobile App (React Native / Expo)

**Document ID**: TD-012
**Version**: 1.0
**Module Code**: MOBILE
**Coverage Target**: 70% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 25     | MOBILE-001            |
| Integration | 18     | MOBILE-001, AUTH-001  |
| E2E         | 22     | USE-CASE-UC-1, UC-3   |
| **Total**   | **65** |                       |

Covers: login/logout, offline mode, barcode scanning, deep linking, push notifications, token refresh, payment flow, offline sync, app updates, and platform-specific behavior.

---

## Unit Tests

### TC-MOBILE-001: Login — Valid Credentials

| Field       | Value     |
|-------------|-----------|
| Priority    | CRITICAL  |
| Type        | Unit      |
| Requirement | MOBILE-001 |

**Test Steps**
1. App calls backend `POST /auth/login` with credentials

**Expected Results**
- Access token returned and stored in SecureStore
- User profile loaded
- Navigation transitions to home screen

---

### TC-MOBILE-002: Login — Invalid Credentials

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Login with incorrect password

**Expected Results**
- Error message displayed: `"Invalid email or password"`
- SecureStore not written
- User remains on login screen

---

### TC-MOBILE-003: Offline Mode — Read Cached Data

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Network disabled; product list previously cached

**Expected Results**
- Cached data displayed correctly
- Offline banner visible
- No network error thrown

---

### TC-MOBILE-004: Offline Mode — Queue Write Actions

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- Network disabled

**Test Steps**
1. User adds item to cart

**Expected Results**
- Action queued in local offline queue
- When network restored, queued actions synced to backend

---

### TC-MOBILE-005: Barcode Scanner — Integration

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. User opens scanner; camera permission requested on first use
2. User scans a product barcode

**Expected Results**
- Barcode decoded correctly (format: EAN-13, Code-128)
- Product search triggered with decoded barcode

---

### TC-MOBILE-006: Deep Linking — Product Page

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- Deep link: `valuetrack://product/12345`

**Expected Results**
- App navigates to product detail page for ID 12345
- Works from background and cold-start states

---

*Additional unit tests cover: session token auto-refresh, push notification handling, offline queue size enforcement, cache invalidation, biometric authentication, app version check on startup. Target: 25 total.*

---

## Integration Tests

### TC-MOBILE-031: Token Refresh — Transparent Retry

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. App makes API request with expired access token
2. API returns 401
3. App silently uses refresh token to obtain new access token
4. Original request retried with new token

**Expected Results**
- User sees no interruption
- New access token stored in SecureStore
- If refresh token also expired, user redirected to login

---

### TC-MOBILE-032: FCM Push Notification — Reception

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. Backend sends FCM message via Firebase Cloud Messaging
2. Device receives notification while app is in background

**Expected Results**
- Notification appears in system tray with correct title and body
- Tapping notification brings app to foreground and navigates to target

---

### TC-MOBILE-033: Barcode Scan — Product Lookup

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Scanned barcode sent to `GET /api/products?barcode={code}`

**Expected Results**
- Known barcode: product displayed immediately
- Unknown barcode: discovered product flow initiated (user can submit for review)

---

### TC-MOBILE-034: Checkout — Payment Processing

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. User taps "Checkout"
2. Payment method selection screen loads
3. User completes payment (test card)

**Expected Results**
- Payment screen renders correctly
- Transaction status returned
- Order confirmation shown on success; error displayed on failure

---

### TC-MOBILE-035: Offline Sync — Queue Replay on Reconnect

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- User performed actions (add to cart, set alert) while offline

**Test Steps**
1. Network restored; sync service replays queued actions in order

**Expected Results**
- All actions executed in sequence
- Conflict resolution applied if item was deleted during offline period
- Data consistent between app and backend

---

*Additional integration tests cover: location permission for store locator, camera permission for barcode scanner, storage permission for app cache, Android back-button behavior, iOS swipe-back navigation. Target: 18 total.*

---

## E2E Tests

### TC-MOBILE-053: Full User Journey — Browse → Cart → Checkout

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Open app; browse products by category
2. View product detail; add to cart
3. Review cart with price summary
4. Proceed to checkout; select payment method; complete order
5. Order confirmation page displayed

**Expected Results**
- All screens load without crashes
- Data flows correctly between screens
- Order persisted in backend; confirmation visible

---

### TC-MOBILE-054: Barcode Scan → Product Detail → Add to Cart

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. User opens barcode scanner and scans a product
2. Product detail opens automatically
3. User taps "Add to Cart"

**Expected Results**
- Cart badge increments
- Product line item appears in cart view

---

### TC-MOBILE-055: Price Alert Notification — Tap to Product

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Pre-conditions**
- App backgrounded; price alert FCM received

**Test Steps**
1. User taps the price alert notification

**Expected Results**
- App opens directly to the relevant product detail page
- Price shown reflects the triggered alert condition

---

### TC-MOBILE-056: Offline Mode — Full Cycle

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Test Steps**
1. Disable network; add item to cart, set price alert
2. Re-enable network; observe sync

**Expected Results**
- Offline indicator visible during disconnection
- Sync completes; cart and alert appear in backend
- No duplicate entries created

---

### TC-MOBILE-057: App Update Prompt

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Pre-conditions**
- Backend reports a new app version available

**Test Steps**
1. App launches and checks version endpoint

**Expected Results**
- Update prompt shown with version number and changelog link
- User can dismiss (if not forced update) or proceed to app store

---

*Additional E2E tests cover: spending analytics dashboard, price history chart, store locator map, product reviews, recommendation carousel, wishlist management, profile settings, language preference. Target: 22 total.*

---

## Performance Targets

| Metric                 | Target      |
|------------------------|-------------|
| Cold start to home     | <3 seconds  |
| Warm start             | <1 second   |
| Scroll frame rate      | 60 FPS      |
| Image load (CDN)       | <500ms      |

---

## Platform Coverage

| Platform | Test Areas                                      |
|----------|-------------------------------------------------|
| Android  | Back-button behavior, orientation changes       |
| iOS      | Swipe-back navigation, safe area insets, Face ID|
