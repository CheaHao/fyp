# 1.4 Functional Requirements

Functional requirements are grouped by Module and Submodule as defined in Figure 1. Each requirement describes observable system behaviour along with its acceptance criteria and priority. Implementation-level details (API routes, queue names, storage keys) are captured separately in the traceability matrix.

**Priority legend**: Critical — core revenue/safety path; High — primary user value; Medium — supporting capability; Low — optional enhancement.

## Table of Contents

| Section | Module | Submodule | ID Range | Count |
| --- | --- | --- | --- | --- |
| [1.4.1.1](#1411-user-registration) | Profile Management | User Registration | FR-PM-UR-01 … FR-PM-UR-05 | 5 |
| [1.4.1.2](#1412-account-recovery) | Profile Management | Account Recovery | FR-PM-AR-01 … FR-PM-AR-04 | 4 |
| [1.4.2.1](#1421-price-comparison) | Price Management | Price Comparison | FR-PR-PC-01 … FR-PR-PC-04 | 4 |
| [1.4.2.2](#1422-price-historical-data) | Price Management | Price Historical Data | FR-PR-PH-01 … FR-PR-PH-04 | 4 |
| [1.4.2.3](#1423-price-prediction) | Price Management | Price Prediction | FR-PR-PP-01 … FR-PR-PP-05 | 5 |
| [1.4.2.4](#1424-price-alert) | Price Management | Price Alert | FR-PR-PA-01 … FR-PR-PA-06 | 6 |
| [1.4.3.1](#1431-virtual-shopping-cart) | Cart Management | Virtual Shopping Cart | FR-CM-VC-01 … FR-CM-VC-06 | 6 |
| [1.4.3.2](#1432-total-cart-cost-comparison) | Cart Management | Total Cart Cost Comparison | FR-CM-TC-01 … FR-CM-TC-04 | 4 |
| [1.4.3.3](#1433-geolocation-based-stores-discovery) | Cart Management | Geolocation-based Stores Discovery | FR-CM-GD-01 … FR-CM-GD-03 | 3 |
| [1.4.4.1](#1441-eligible-items-identification) | Financial Aid Management | Eligible Items Identification | FR-FA-EI-01 … FR-FA-EI-03 | 3 |
| [1.4.4.2](#1442-financial-aid-spending-guidance) | Financial Aid Management | Financial Aid Spending Guidance | FR-FA-SG-01 … FR-FA-SG-03 | 3 |
| [1.4.4.3](#1443-eligible-partner-stores-locator) | Financial Aid Management | Eligible Partner Stores Locator | FR-FA-SL-01 … FR-FA-SL-03 | 3 |
| [1.4.5.1](#1451-spending-visualization) | Spendings Analytic Dashboard | Spending Visualization | FR-SA-SV-01 … FR-SA-SV-03 | 3 |
| [1.4.5.2](#1452-spending-analysis) | Spendings Analytic Dashboard | Spending Analysis | FR-SA-SN-01 … FR-SA-SN-04 | 4 |
| [1.4.5.3](#1453-spending-recommendation) | Spendings Analytic Dashboard | Spending Recommendation | FR-SA-SR-01 … FR-SA-SR-04 | 4 |
| [1.4.6.1](#1461-api-health-monitoring) | Administrative Management | API Health Monitoring | FR-AM-HM-01 … FR-AM-HM-04 | 4 |
| [1.4.6.2](#1462-financial-aid-item-eligibility-management) | Administrative Management | Financial Aid Item Eligibility Management | FR-AM-IE-01 … FR-AM-IE-05 | 5 |
| [1.4.6.3](#1463-financial-aid-partner-stores-eligibility-management) | Administrative Management | Financial Aid Partner Stores Eligibility Management | FR-AM-SE-01 … FR-AM-SE-04 | 4 |
| **Total** | — | — | — | **74** |

---

## 1.4.1 Profile Management

### 1.4.1.1 User Registration

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PM-UR-01 | Profile Management | User Registration | The system shall send a 6-digit email verification code to the user's email address before allowing account creation | The code is delivered within the standard email SLA, stored securely with a 10-minute expiry, and single-use | Critical |
| FR-PM-UR-02 | Profile Management | User Registration | The system shall validate the verification code submitted by the user | Valid codes are accepted; invalid or expired codes are rejected with a clear error message | Critical |
| FR-PM-UR-03 | Profile Management | User Registration | The system shall create a new user account only after the email code is verified | Account is persisted with a securely hashed password; the verification code cannot be reused | Critical |
| FR-PM-UR-04 | Profile Management | User Registration | The system shall reject registration attempts using an email that already exists | A conflict error is returned and no duplicate account is created | Critical |
| FR-PM-UR-05 | Profile Management | User Registration | The system shall authenticate the user and issue access and refresh credentials on successful login | A short-lived access credential and a longer-lived refresh credential are returned; credentials encode the user's role | Critical |

### 1.4.1.2 Account Recovery

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PM-AR-01 | Profile Management | Account Recovery | The system shall generate a password-reset token and email a reset link to the user on request | Token is cryptographically random, stored securely, and expires after 1 hour | Critical |
| FR-PM-AR-02 | Profile Management | Account Recovery | The system shall not disclose whether an email address exists in the database | A generic success response is returned for both known and unknown email addresses | High |
| FR-PM-AR-03 | Profile Management | Account Recovery | The system shall allow the user to set a new password using a valid, unexpired reset token | Password is updated with a new secure hash; the reset token is invalidated after use | Critical |
| FR-PM-AR-04 | Profile Management | Account Recovery | The system shall reject expired or mismatched reset tokens | A validation error is returned and the password is not modified | Critical |

---

## 1.4.2 Price Management

### 1.4.2.1 Price Comparison

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PR-PC-01 | Price Management | Price Comparison | The system shall compare prices for all items in a cart across nearby supermarkets | The response presents up to three labelled options: cheapest, nearest, and fewest stops | Critical |
| FR-PR-PC-02 | Price Management | Price Comparison | The system shall filter candidate supermarkets by the user's coordinates and a configurable radius | Only supermarkets within the specified radius are considered | High |
| FR-PR-PC-03 | Price Management | Price Comparison | The system shall evaluate only supermarket combinations that can fulfil every item in the cart | Combinations that cannot price every cart item are omitted from the results | High |
| FR-PR-PC-04 | Price Management | Price Comparison | The system shall display per-item unit prices, quantities, and line totals for each option | Each option contains the full item-to-store assignment with computed totals | High |

### 1.4.2.2 Price Historical Data

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PR-PH-01 | Price Management | Price Historical Data | The system shall provide historical price records filtered by product and date range | Results are paginated and include the observation timestamp for each record | High |
| FR-PR-PH-02 | Price Management | Price Historical Data | The system shall provide daily-aggregated prices for a product over a selected date range | Prices are grouped per calendar day for the requested product | High |
| FR-PR-PH-03 | Price Management | Price Historical Data | The system shall accept bulk insertion of historical price records | Multiple records are created atomically in a single transaction | Medium |
| FR-PR-PH-04 | Price Management | Price Historical Data | The system shall restrict write and delete operations on price history to staff or higher roles | Consumer attempts to write or delete are rejected with an authorisation error | High |

### 1.4.2.3 Price Prediction

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PR-PP-01 | Price Management | Price Prediction | The system shall allow an authorised user to trigger a forecast run for selected products | The run is queued and executed asynchronously; the caller receives an acknowledgement | Critical |
| FR-PR-PP-02 | Price Management | Price Prediction | The system shall require manager approval for forecast runs triggered by staff users | Staff requests are held pending approval; manager+ requests execute immediately | High |
| FR-PR-PP-03 | Price Management | Price Prediction | The system shall return the most recent prediction for a given product | Response includes predicted price, confidence bounds, horizon, and model type | High |
| FR-PR-PP-04 | Price Management | Price Prediction | The system shall return the prediction for a given product at a specific forecast horizon | The record matching the requested horizon is returned | High |
| FR-PR-PP-05 | Price Management | Price Prediction | The system shall honour a graceful stop signal for an in-progress forecast run | The running job observes the stop signal at the next safe checkpoint and terminates cleanly | Medium |

### 1.4.2.4 Price Alert

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-PR-PA-01 | Price Management | Price Alert | The system shall allow users to create alert rules with a direction (above or below) and a target price | Rule is persisted with product reference, direction, target price, and a default cooldown window | High |
| FR-PR-PA-02 | Price Management | Price Alert | The system shall limit each user to a maximum of 10 active alert rules | Requests exceeding the limit are rejected with a validation error | Medium |
| FR-PR-PA-03 | Price Management | Price Alert | The system shall evaluate active rules whenever a new price observation is recorded | Matching rules trigger an alert evaluation job for the affected product | Critical |
| FR-PR-PA-04 | Price Management | Price Alert | The system shall suppress repeat notifications within the cooldown window of each rule | Suppressed events are recorded but no notification is sent to the user | High |
| FR-PR-PA-05 | Price Management | Price Alert | The system shall deliver triggered alerts via push notification and in-app notification | A sent event is recorded and a push message is dispatched to the user's registered devices | High |
| FR-PR-PA-06 | Price Management | Price Alert | The system shall expose the event history for each alert rule | Events are paginated and scoped so consumers see only their own rule history | Medium |

---

## 1.4.3 Cart Management

### 1.4.3.1 Virtual Shopping Cart

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-CM-VC-01 | Cart Management | Virtual Shopping Cart | The system shall provide the caller's cart, creating one if it does not yet exist | Only one cart exists per user; subsequent calls return the existing record | High |
| FR-CM-VC-02 | Cart Management | Virtual Shopping Cart | The system shall allow a user to add an item to their cart | A cart item is persisted with a valid product reference and positive quantity | High |
| FR-CM-VC-03 | Cart Management | Virtual Shopping Cart | The system shall allow a user to update the quantity of an item in their cart | Quantity is updated; non-positive values are rejected | High |
| FR-CM-VC-04 | Cart Management | Virtual Shopping Cart | The system shall allow a user to remove a single item from their cart | The item is removed from the cart | High |
| FR-CM-VC-05 | Cart Management | Virtual Shopping Cart | The system shall allow a user to clear all items from their cart | All items belonging to the cart are removed in a single operation | Medium |
| FR-CM-VC-06 | Cart Management | Virtual Shopping Cart | The system shall reject cart modifications from users who do not own the cart | Non-owner requests are rejected with an authorisation error | Critical |

### 1.4.3.2 Total Cart Cost Comparison

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-CM-TC-01 | Cart Management | Total Cart Cost Comparison | The system shall compute the total cost of the cart across each eligible supermarket combination | Each option returns a summed total across all items | Critical |
| FR-CM-TC-02 | Cart Management | Total Cart Cost Comparison | The system shall rank the cheapest option by minimum total cost, breaking ties by fewest stores | The option tagged cheapest minimises total cost; ties are resolved by fewer stores | High |
| FR-CM-TC-03 | Cart Management | Total Cart Cost Comparison | The system shall rank the fewest-stops option by the smallest number of supermarkets, breaking ties by total cost | The option tagged fewest-stops minimises store count; ties are resolved by lower cost | High |
| FR-CM-TC-04 | Cart Management | Total Cart Cost Comparison | The system shall allow a single option to carry multiple labels when it is optimal across criteria | An option equally optimal for two or more criteria is returned once with all applicable labels | Low |

### 1.4.3.3 Geolocation-based Stores Discovery

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-CM-GD-01 | Cart Management | Geolocation-based Stores Discovery | The system shall identify stores within a given radius of a user's coordinates | Stores outside the specified radius are excluded from results | High |
| FR-CM-GD-02 | Cart Management | Geolocation-based Stores Discovery | The system shall rank the nearest option by minimum total travel distance across selected supermarkets | The option tagged nearest minimises the sum of distances; ties are resolved by fewer stores, then lower cost | High |
| FR-CM-GD-03 | Cart Management | Geolocation-based Stores Discovery | The system shall collapse multiple branches of the same supermarket to the nearest branch for comparison purposes | Only the closest branch per supermarket contributes to the comparison result | Medium |

---

## 1.4.4 Financial Aid Management

### 1.4.4.1 Eligible Items Identification

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-FA-EI-01 | Financial Aid Management | Eligible Items Identification | The system shall list the products that are eligible for a given aid program | Results include active eligibility records; an optional flag includes expired records | High |
| FR-FA-EI-02 | Financial Aid Management | Eligible Items Identification | The system shall list the product categories that contain at least one eligible product | Only categories with one or more eligible products are returned | Medium |
| FR-FA-EI-03 | Financial Aid Management | Eligible Items Identification | The system shall enforce a single eligibility record per (program, product) pair | Attempting to create a duplicate eligibility record returns a conflict error | Medium |

### 1.4.4.2 Financial Aid Spending Guidance

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-FA-SG-01 | Financial Aid Management | Financial Aid Spending Guidance | The system shall produce budget-constrained product recommendations for an aid program | Output respects the user's budget, cooking style, dietary tags, and supermarket preference inputs | High |
| FR-FA-SG-02 | Financial Aid Management | Financial Aid Spending Guidance | The system shall recommend only products marked eligible for the supplied aid program | Ineligible products are excluded from the recommendation set | Critical |
| FR-FA-SG-03 | Financial Aid Management | Financial Aid Spending Guidance | The system shall provide a reasoning explanation for each recommended item | Each recommendation carries a non-empty reasoning field | Medium |

### 1.4.4.3 Eligible Partner Stores Locator

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-FA-SL-01 | Financial Aid Management | Eligible Partner Stores Locator | The system shall list the supermarkets that are eligible for a given aid program | Results include active eligibility records; an optional flag includes expired records | High |
| FR-FA-SL-02 | Financial Aid Management | Eligible Partner Stores Locator | The system shall enforce a single eligibility record per (program, supermarket) pair | Attempting to create a duplicate eligibility record returns a conflict error | Medium |
| FR-FA-SL-03 | Financial Aid Management | Eligible Partner Stores Locator | The system shall support optional expiry dates on supermarket eligibility records | Expired records are hidden by default and can be shown on demand | Medium |

---

## 1.4.5 Spendings Analytic Dashboard

### 1.4.5.1 Spending Visualization

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-SA-SV-01 | Spendings Analytic Dashboard | Spending Visualization | The system shall provide monthly spending totals for the selected date range | Response includes total amount and transaction count for the requested range | High |
| FR-SA-SV-02 | Spendings Analytic Dashboard | Spending Visualization | The system shall cache analytics results to reduce repeated computation | Repeated identical queries within the cache window are served from cache | Medium |
| FR-SA-SV-03 | Spendings Analytic Dashboard | Spending Visualization | The system shall invalidate cached analytics when underlying spending records change | Writes trigger cache eviction so subsequent reads reflect fresh data | Medium |

### 1.4.5.2 Spending Analysis

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-SA-SN-01 | Spendings Analytic Dashboard | Spending Analysis | The system shall provide spending grouped by product category | Response includes amount and percentage of total per category | High |
| FR-SA-SN-02 | Spendings Analytic Dashboard | Spending Analysis | The system shall provide spending grouped by store | Response includes amount and percentage of total per supermarket | High |
| FR-SA-SN-03 | Spendings Analytic Dashboard | Spending Analysis | The system shall provide weekly or monthly spending trends | Response includes a time series for the requested period | High |
| FR-SA-SN-04 | Spendings Analytic Dashboard | Spending Analysis | The system shall restrict consumers to their own spending data | Consumer requests cannot view another user's data; manager-or-higher roles may view any user's data | Critical |

### 1.4.5.3 Spending Recommendation

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-SA-SR-01 | Spendings Analytic Dashboard | Spending Recommendation | The system shall generate up to 8 personalised spending recommendations per request | Recommendations are drawn from the six generator types and ranked by priority score | High |
| FR-SA-SR-02 | Spendings Analytic Dashboard | Spending Recommendation | The system shall compute recommendations from the last 30 days of the user's spending | Products without transactions in the 30-day window are not considered | Medium |
| FR-SA-SR-03 | Spendings Analytic Dashboard | Spending Recommendation | The system shall cache recommendation results for a short period | Repeated identical queries within the cache window are served from cache | Low |
| FR-SA-SR-04 | Spendings Analytic Dashboard | Spending Recommendation | The system shall continue returning partial results if a recommendation generator fails | Generator failures are isolated and do not abort the response | Medium |

---

## 1.4.6 Administrative Management

### 1.4.6.1 API Health Monitoring

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-AM-HM-01 | Administrative Management | API Health Monitoring | The system shall expose a health status endpoint that does not require authentication | Endpoint responds without a token and is reachable by external monitoring tools | High |
| FR-AM-HM-02 | Administrative Management | API Health Monitoring | The system shall report the status of its critical dependencies | Response contains one entry per dependency (database, cache, job queues) with status and diagnostic metadata | High |
| FR-AM-HM-03 | Administrative Management | API Health Monitoring | The system shall classify overall health as ok, degraded, or down | Overall status is derived from dependency statuses and reported consistently | High |
| FR-AM-HM-04 | Administrative Management | API Health Monitoring | The system shall include process uptime in the health response | Response contains a numeric uptime value since process start | Low |

### 1.4.6.2 Financial Aid Item Eligibility Management

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-AM-IE-01 | Administrative Management | Financial Aid Item Eligibility Management | The system shall allow staff or higher roles to create, update, and delete product eligibility records | Non-staff requests are rejected with an authorisation error | Critical |
| FR-AM-IE-02 | Administrative Management | Financial Aid Item Eligibility Management | The system shall require manager approval for eligibility changes submitted by staff users | Staff requests are held pending approval; manager-or-higher changes are applied immediately | Critical |
| FR-AM-IE-03 | Administrative Management | Financial Aid Item Eligibility Management | The system shall support batch synchronisation of product eligibility with the external aid registry | All products with a known barcode are checked; results are upserted into the eligibility records | High |
| FR-AM-IE-04 | Administrative Management | Financial Aid Item Eligibility Management | The system shall return a sync summary including totals, eligible count, ineligible count, error count, and duration | Summary contains counts for products checked, eligible, ineligible, errors, and elapsed time | Medium |
| FR-AM-IE-05 | Administrative Management | Financial Aid Item Eligibility Management | The system shall audit all product eligibility changes | An audit record is written for every create, update, and delete operation | High |

### 1.4.6.3 Financial Aid Partner Stores Eligibility Management

| ID | Module | Submodule | Description | Acceptance Criteria | Priority |
| --- | --- | --- | --- | --- | --- |
| FR-AM-SE-01 | Administrative Management | Financial Aid Partner Stores Eligibility Management | The system shall allow staff or higher roles to create, update, and delete supermarket eligibility records | Non-staff requests are rejected with an authorisation error | Critical |
| FR-AM-SE-02 | Administrative Management | Financial Aid Partner Stores Eligibility Management | The system shall require manager approval for supermarket eligibility changes submitted by staff users | Staff requests are held pending approval; manager-or-higher changes are applied immediately | Critical |
| FR-AM-SE-03 | Administrative Management | Financial Aid Partner Stores Eligibility Management | The system shall support optional expiry dates on supermarket eligibility records | Expired records are hidden by default and can be shown on demand | Medium |
| FR-AM-SE-04 | Administrative Management | Financial Aid Partner Stores Eligibility Management | The system shall audit all supermarket eligibility changes | An audit record is written for every create, update, and delete operation | High |
