# HP-001: Consumer Price Comparison & Cart Journey

**Document ID**: TD-HP-001
**Version**: 2.0
**Last Updated**: 2026-04-17

---

## Overview

| Field              | Value                                                   |
|--------------------|---------------------------------------------------------|
| Scenario ID        | HP-001                                                  |
| Type               | End-to-End Happy Path                                   |
| Estimated Duration | ~11 minutes (user perspective)                          |
| Modules Exercised  | AUTH, PROD, PRICE, CART, ALERT, ANALY, REC, MOBILE     |
| Environment        | DEV / STAGING                                          |
| Status             | Ready for execution                                     |

**Scope note**: This scenario covers the core consumer journey up to cart building and spending recording. Order fulfilment / payment processing are outside scope — ValueTrack tracks prices and spending but does not process purchases directly.

---

## Persona

| Field    | Value                                    |
|----------|------------------------------------------|
| Name     | Sarah                                    |
| Device   | Mobile (React Native / Expo app)         |
| Location | Kuala Lumpur                             |
| Goal     | Find the best price for rice, build a cart, and set a price alert |

---

## Pre-conditions

- Sarah has the ValueTrack app installed but has not logged in
- Network: 4G LTE (excellent connectivity)
- Available stores in her area: AEON, Jaya Grocer, Lotus, Mydin
- Test products seeded: ABC Rice 5kg listed at AEON (RM 9.99), Jaya Grocer (RM 10.50), Lotus (RM 9.75)
- Email verification service available (mock capture in test environment)

---

## Scenario Steps

### Phase 1: Authentication (≈2 min)

| Action                                  | Expected Behaviour                                         | Test Case     |
|-----------------------------------------|------------------------------------------------------------|---------------|
| Sarah opens the app                     | Splash screen shown; redirect to login                     | TC-MOBILE-001 |
| Taps "Register" and fills in the form   | Form accepts email + password (≥8 chars, uppercase, special char) | TC-AUTH-036 |
| Submits registration form               | HTTP 201; 6-digit verification code emailed                | TC-AUTH-004   |
| Enters verification code from email     | Account activated; redirect to login                       | TC-AUTH-036   |
| Logs in with email + password           | HTTP 200; `accessToken` + `refreshToken` returned          | TC-AUTH-026   |
| Profile loads on home screen            | Username displayed; home dashboard renders correctly       | TC-MOBILE-001 |

---

### Phase 2: Product Discovery (≈3 min)

| Action                              | Expected Behaviour                                       | Test Case   |
|-------------------------------------|----------------------------------------------------------|-------------|
| Taps "Groceries" → "Grains & Rice"  | Product list loads with names and prices                 | TC-PROD-056 |
| Views product list                  | Rice products sorted by relevance; prices visible        | TC-PROD-057 |
| Sees price range                    | Multiple products in 4–15 MYR range shown                | TC-PRICE-001 |
| Filters by brand "ABC Rice"         | Results narrow to matching products                      | TC-PROD-007 |
| Taps top result                     | "ABC Rice 5kg" detail page opens                         | TC-PROD-057 |

---

### Phase 3: Product Detail & Price Comparison (≈2 min)

| Action                              | Expected Behaviour                                            | Test Case    |
|-------------------------------------|---------------------------------------------------------------|--------------|
| Product detail page loads           | Product name, category, dietary tags, and description visible | TC-PROD-057  |
| Price comparison section            | AEON RM 9.99, Jaya Grocer RM 10.50, Lotus RM 9.75            | TC-PRICE-004 |
| "Lowest at Lotus" badge shown       | Cheapest retailer highlighted                                 | TC-PRICE-004 |
| Taps "Price History" tab            | Chart renders last 30 days with stable trend                  | TC-PRICE-051 |
| Taps "Price Forecast" tab           | 7-day Prophet forecast chart with 80% confidence band visible | TC-FORECAST-051 |
| Sets a price alert                  | "Notify me if price drops below RM 8.00"; rule saved          | TC-ALERT-051 |
| Taps "Add to Cart" (Lotus listing)  | Item added; cart badge increments to "1"                      | TC-CART-001  |

---

### Phase 4: Shopping Cart (≈1.5 min)

| Action                              | Expected Behaviour                                              | Test Case    |
|-------------------------------------|-----------------------------------------------------------------|--------------|
| Opens cart page                     | Item: ABC Rice 5kg, Qty 1, RM 9.75 at Lotus                    | TC-CART-046  |
| Changes quantity to 2               | Line total updates to RM 19.50                                  | TC-CART-004  |
| Continues shopping                  | Adds Full Cream Milk 2L (RM 3.99) from AEON                    | TC-CART-001  |
| Views cart summary                  | Two items; subtotal RM 23.49                                    | TC-CART-006  |
| Reviews store comparison            | "Buy all at Lotus: RM 22.74 vs AEON: RM 23.99"                | TC-CART-007  |

---

### Phase 5: Record Spending (≈1.5 min)

| Action                              | Expected Behaviour                                              | Test Case    |
|-------------------------------------|-----------------------------------------------------------------|--------------|
| Sarah shops at Lotus IRL, then opens app | Navigates to "Record Spending" screen                     | TC-ANALY-031 |
| Enters shopping trip details        | Date: today; Store: Lotus; adds line items from cart           | TC-ANALY-031 |
| Submits transaction                 | Spending transaction saved in DB; total validated               | TC-ANALY-031 |
| Views spending dashboard            | "Spent RM 22.74 today" reflected immediately                   | TC-ANALY-031 |
| Views monthly summary               | Category breakdown and store comparison updated                 | TC-ANALY-031 |

---

### Phase 6: Post-Purchase (≈1 min)

| Action                              | Expected Behaviour                                              | Test Case   |
|-------------------------------------|------------------------------------------------------------------|-------------|
| Recommendations card appears        | "Cheaper Alternative: Lotus Rice 5kg (saves RM 0.50)"          | TC-REC-051  |
| Aid nudge shown (if eligible)       | "ABC Rice may be eligible for government subsidy (SARA)"        | TC-REC-051  |
| Navigates to notifications inbox    | Alert event shows in-app: "Price alert set for ABC Rice"        | TC-ALERT-051 |

---

## Verification Checklist

- [ ] Email + password registration and 6-digit verification complete without error
- [ ] Product list loads with correct names and prices
- [ ] Price comparison shows all active retailers with accurate prices
- [ ] "Lowest price" badge highlights the correct retailer
- [ ] Cart quantities and subtotals calculate correctly (`qty × price`)
- [ ] Store comparison identifies the cheapest store for the full cart (CART-007)
- [ ] Spending transaction recorded correctly; total matches line items sum
- [ ] Spending dashboard updated with new transaction
- [ ] Price alert rule saved; appears in notifications inbox
- [ ] Recommendations visible after spending recorded
- [ ] Prophet forecast chart renders with 80% confidence band
- [ ] No console errors throughout the journey
- [ ] All screen transitions complete within SLA (<500ms per interaction — QRS PERF)

---

## Test Data Requirements

| Resource          | Value                                                |
|-------------------|------------------------------------------------------|
| User account      | `consumer@test.local` / `Test@123`                   |
| Product           | ABC Rice 5kg (seeded via `fixtures/products.json`)   |
| Retailer listings | AEON RM 9.99, Jaya Grocer RM 10.50, Lotus RM 9.75   |
| Email service     | Mock capture (MailHog or equivalent in dev/staging)  |

---

## Related Test Cases

| Area           | Test Cases                                                    |
|----------------|---------------------------------------------------------------|
| Authentication | TC-AUTH-004, TC-AUTH-026, TC-AUTH-036                        |
| Products       | TC-PROD-056, TC-PROD-057, TC-PROD-007                        |
| Pricing        | TC-PRICE-001, TC-PRICE-004, TC-PRICE-051                     |
| Forecast       | TC-FORECAST-051                                              |
| Cart           | TC-CART-001, TC-CART-004, TC-CART-006, TC-CART-007, TC-CART-046 |
| Alerts         | TC-ALERT-051                                                 |
| Analytics      | TC-ANALY-031                                                 |
| Recommendations| TC-REC-051                                                   |
| Mobile         | TC-MOBILE-001                                                |
