# TC-REC: Recommendations Engine

**Document ID**: TD-007
**Version**: 1.0
**Module Code**: REC
**Coverage Target**: 75% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference |
|-------------|--------|-----------------------|
| Unit        | 30     | REC-001               |
| Integration | 20     | REC-001, REC-002      |
| E2E         | 14     | USE-CASE-UC-9         |
| **Total**   | **64** |                       |

Covers: collaborative filtering, content-based recommendations, price-drop suggestions, bundle recommendations, cold-start handling, seasonal promotions, A/B testing, and session-based context.

---

## Unit Tests

### TC-REC-001: Collaborative Filtering — Standard User

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | REC-001  |

**Test Steps**
1. Call `recommendationService.getRecommendations(userId, { limit: 10 })`
2. Service uses purchase history and similar-user signals

**Expected Results**
- Returns exactly 10 recommended products
- Each item includes a confidence score
- No duplicate products in the list

---

### TC-REC-002: Content-Based — Category Affinity

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- User frequently purchases rice and flour

**Test Steps**
1. Call recommendations for this user

**Expected Results**
- Recommendations include adjacent categories (oil, salt, spices)
- Confidence scores reflect category affinity weights

---

### TC-REC-003: Price-Drop Recommendation

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- User purchased product 60 days ago at 10 MYR; current price is 6 MYR (40% drop)

**Expected Results**
- Product recommended with "Price Drop" badge
- Savings amount (4 MYR) displayed

---

### TC-REC-004: Bundle Recommendation

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- User has rice in cart

**Test Steps**
1. Call `recommendationService.getBundleSuggestions(cartId)`

**Expected Results**
- Returns complementary items (oil, salt) commonly purchased with rice
- Bundle discount price offered

---

### TC-REC-005: Cold Start — New User (No History)

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call recommendations for a user with zero purchase history

**Expected Results**
- Popularity-based fallback products returned (no error)
- No personalization signals applied

---

### TC-REC-006: Seasonal Recommendations — Ramadan

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- Current period is Ramadan season

**Expected Results**
- Seasonal products promoted (dates, grains, etc.)
- "Seasonal Pick" badge applied to promoted items

---

*Additional unit tests cover: out-of-stock filtering, deduplication, ranking diversity injection, diversity score normalization, recommendation refresh interval. Target: 30 total.*

---

## Integration Tests

### TC-REC-031: Recommendations API — Full Response

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. `GET /api/users/{id}/recommendations?limit=20&category=produce`

**Expected Results**
- Returns paginated response with `{ data, totalCount, page }`
- Each item includes: `productId`, `score`, `price`, `retailer`
- Response time <1s (cached model inference)

---

### TC-REC-032: Model Training Pipeline

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Recommendation model training job runs (daily schedule)
2. New model version pushed
3. Inference service updated to serve new model

**Expected Results**
- Model version number incremented in model registry
- A/B test split (control/treatment) configured
- No downtime during model swap

---

### TC-REC-033: A/B Test — Control vs Treatment

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- Control: collaborative filtering v1; Treatment: new model v2

**Test Steps**
1. Route 50% of requests to each variant
2. Track recommendation acceptance, click-through, conversion

**Expected Results**
- Metrics collected per cohort
- Statistical significance flags raised after sufficient sample size

---

### TC-REC-034: Session-Based Contextual Boost

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Pre-conditions**
- User is browsing the dairy category

**Test Steps**
1. Session context passed to recommendation service

**Expected Results**
- Dairy products boosted in recommendation ranking
- Ranking updates if user switches to another category

---

*Additional integration tests cover: real-time model serving latency, fallback strategy on model error, cache invalidation, click tracking, conversion signal recording. Target: 20 total.*

---

## E2E Tests

### TC-REC-051: Personalized Recommendations on Dashboard

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. Authenticated user navigates to home/dashboard
2. "Recommended For You" section loads with 10 products
3. User clicks on a recommendation

**Expected Results**
- Section renders without errors; load time <2s
- Clicking a product opens the correct product detail page

---

### TC-REC-052: Price Drop Alert Recommendation Card

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Pre-conditions**
- User has previously purchased at least one product that has since dropped in price

**Test Steps**
1. User logs in and views dashboard

**Expected Results**
- "Price Dropped on Items You Buy" card visible
- Each item shows current price, previous price, and savings

---

### TC-REC-053: Bundle Recommendation in Cart

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Test Steps**
1. User adds rice to cart
2. "Bundle & Save" card appears with complementary items
3. User adds the suggested bundle

**Expected Results**
- Bundle card appears within 1s of cart update
- Cart total reflects bundle discount

---

*Additional E2E tests cover: recommendation refresh on page reload, recommendations embedded in search results, personalized search ranking, impression tracking, click-through tracking. Target: 14 total.*
