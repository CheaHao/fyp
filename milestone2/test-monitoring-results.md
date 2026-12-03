# 3.2 Test Monitoring

## 3.2.1 Test Result for Equivalence Partitioning

_Table: Test Result for User Registration (EP)_

| Test Scenario | User Registration | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-01-001 | The system displays an error message "Password must be at least 8 characters". The user registration process did not proceed. | Yes | None | - |
| TC-01-002 | The system accepts the password "Password123". The account is created and the access token with refresh token is returned. | Yes | None | - |

_Table: Test Result for Product Search (EP)_

| Test Scenario | Product Search | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-02-001 | The system returns a 400 Bad Request with the error message "q must be longer than or equal to 1 characters". No search performed. | Yes | None | - |
| TC-02-002 | The system returns a 200 OK with a paginated list of products matching the keyword "milk". | Yes | None | - |
| TC-02-003 | The system returns a 400 Bad Request with the error message "minPrice must not be less than 0". No search performed. | Yes | None | - |
| TC-02-004 | The system accepts the filter and every returned product is priced at RM10 or above. | Yes | None | - |

_Table: Test Result for Price Alert Creation (EP)_

| Test Scenario | Price Alert Creation | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-03-001 | The system returns a 400 Bad Request with the error message "targetPrice must not be less than 0". No alert rule saved. | Yes | None | - |
| TC-03-002 | The system creates the alert rule with the target price RM12.90 and sets it to active. | Yes | None | - |
| TC-03-003 | The system returns a 400 Bad Request with the error message "cooldownMinutes must not be less than 1". No alert rule saved. | Yes | None | - |
| TC-03-004 | The system creates the alert rule with a cooldown of 1440 minutes. | Yes | None | - |
| TC-03-005 | The system returns a 400 Bad Request with the error message "cooldownMinutes must not be greater than 43200". No alert rule saved. | Yes | None | - |

_Table: Test Result for Cart Item Addition (EP)_

| Test Scenario | Cart Item Addition | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-04-001 | The system returns a 400 Bad Request with the error message "quantity must not be less than 1". The cart remains unchanged. | Yes | None | - |
| TC-04-002 | The system adds the product into the cart with a quantity of 3 and returns 201 Created. | Yes | None | - |

_Table: Test Result for SARA Basket Recommendation (EP)_

| Test Scenario | SARA Basket Recommendation | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-05-001 | The system returns a 400 Bad Request with the error message "budget must not be less than 1". No recommendation generated. | Yes | None | - |
| TC-05-002 | The system generates a basket of eligible products with a total cost not exceeding RM100. | Yes | None | - |

_Table: Test Result for Spending Transaction Recording (EP)_

| Test Scenario | Spending Transaction Recording | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-06-001 | The system returns a 400 Bad Request with the error message "totalAmount must not be less than 0". No transaction recorded. | Yes | None | - |
| TC-06-002 | The system records the transaction with a total amount of RM56.80 and includes it in the monthly spending summary. | Yes | None | - |

---

## 3.2.2 Test Result for State Transition Testing

_Table: Test Result for Price Alert Creation (STT)_

| Test Scenario | Price Alert Creation | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-03-006 | Error message is displayed; user remains on the sign-in page (S1). | Yes | None | - |
| TC-03-007 | System transitions from Signing In (S1) to Viewing Product Details (S2). | Yes | None | - |
| TC-03-008 | System transitions to the alert form (S3) when "Set Alert" is clicked. | Yes | None | - |
| TC-03-009 | System transitions to Saving Alert Rule (S4) and the alert appears as active in the alert list. | Yes | None | - |

_Table: Test Result for Cart Comparison (STT)_

| Test Scenario | Cart Comparison | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-04-003 | User remains on the Signing In state (S1); error message (EM) is shown. | Yes | None | - |
| TC-04-004 | System transitions from Signing In (S1) to Viewing Cart (S2) and displays the cart contents. | Yes | None | - |
| TC-04-005 | System remains in Viewing Cart (S2); the cart contents are updated with the added product. | Yes | None | - |
| TC-04-006 | System transitions from Viewing Cart (S2) to Viewing Comparison Results (S3), showing the total cost per supermarket with the cheapest option ranked first. | Yes | None | - |

_Table: Test Result for Spending Transaction Recording (STT)_

| Test Scenario | Spending Transaction Recording | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-06-003 | User remains on the Signing In state (S1); error message (EM) is shown. | Yes | None | - |
| TC-06-004 | System transitions from Signing In (S1) to Viewing Spending Dashboard (S2). | Yes | None | - |
| TC-06-005 | System transitions from Viewing Spending Dashboard (S2) to Filling Transaction Form (S3). | Yes | None | - |
| TC-06-006 | System transitions to Saving Transaction (S4); the transaction is recorded and appears in the spending analytics. | Yes | None | - |

---

## 3.2.3 Test Result for Use Case Testing

_Table: Test Result for Register an Account (UCT)_

| Test Scenario | Register an Account | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U001-01 | Account created and the user is automatically logged in, redirected to the home screen. | Yes | None | - |
| TC-U001-02 | "Email is required" validation error shown. | Yes | None | - |
| TC-U001-03 | Form blocked, error message "Please provide a valid email address" shown. | Yes | None | - |
| TC-U001-04 | Form does not submit, error message "Password must be at least 8 characters" shown. | Yes | None | - |
| TC-U001-05 | Form does not submit, error message "Password must contain at least one lowercase letter, one uppercase letter and one number" shown. | Yes | None | - |
| TC-U001-06 | Form does not submit, error message "Email already registered" shown. | Yes | None | - |
| TC-U001-07 | Account is not created, error message "Invalid verification code" shown. | Yes | None | - |

_Table: Test Result for Log In (UCT)_

| Test Scenario | Log In | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U002-01 | Login successful with access token and refresh token issued; home screen loaded. | Yes | None | - |
| TC-U002-02 | Admin successfully logged in; admin dashboard loaded. | Yes | None | - |
| TC-U002-03 | Login blocked, error message "Invalid credentials" shown. | Yes | None | - |
| TC-U002-04 | Login blocked, error message "Invalid credentials" shown. | Yes | None | - |

_Table: Test Result for Reset Password (UCT)_

| Test Scenario | Reset Password | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U003-01 | Message "If the email exists, a reset link has been sent" displayed; reset email arrives within the expected timeframe. | Yes | None | - |
| TC-U003-02 | Message "Password updated successfully" displayed; login with the new password succeeds. | Yes | None | - |
| TC-U003-03 | Reset blocked, error message "Invalid or expired reset token" shown. | Yes | None | - |

_Table: Test Result for Search Product (UCT)_

| Test Scenario | Search Product | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U004-01 | A list of milk products is displayed with current prices per supermarket. | Yes | None | - |
| TC-U004-02 | Empty result list handled gracefully with a "no products found" indication. | Yes | None | - |
| TC-U004-03 | Only products priced between RM5 and RM20 are displayed. | Yes | None | - |
| TC-U004-04 | Search blocked with a validation error; no search performed. | Yes | None | - |

_Table: Test Result for Set Price Alert (UCT)_

| Test Scenario | Set Price Alert | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U005-01 | Alert rule created with the correct target price and shown as active in the alert list. | Yes | None | - |
| TC-U005-02 | Alert is not created, validation error "targetPrice must not be less than 0" shown. | Yes | None | - |
| TC-U005-03 | Alert event recorded for the rule and the notification is delivered when the observed price drops below the target. | Yes | None | - |

_Table: Test Result for Compare Total Cart Cost (UCT)_

| Test Scenario | Compare Total Cart Cost | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U006-01 | Comparison results displayed with the total cost per supermarket; the cheapest option is ranked first. | Yes | None | - |
| TC-U006-02 | Comparison blocked with a message indicating the cart is empty. | Yes | None | - |
| TC-U006-03 | System informs the user that no stores were found within the radius; no comparison performed. | Yes | None | - |

_Table: Test Result for View Price History (UCT)_

| Test Scenario | View Price History | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U007-01 | Daily price chart displayed for the last 30 days with correct aggregated prices. | Yes | None | - |
| TC-U007-02 | Today's price point is included as the last data point of the chart. | Yes | None | Round 1 found that the current day's prices were excluded because the end date was compared at midnight. After fixing the date-boundary comparison, the test passed. |
| TC-U007-03 | Empty chart state shown with a "no price data" indication; no error. | Yes | None | - |

_Table: Test Result for View Price Prediction (UCT)_

| Test Scenario | View Price Prediction | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U008-01 | Predicted price trend displayed with lower and upper confidence bounds. | Yes | None | Round 1 found that the forecast service crashed due to a Prophet/cmdstanpy version incompatibility, so no prediction was generated. After upgrading prophet to 1.2.1, the test passed. |
| TC-U008-02 | "No prediction available" message shown for the product without a generated prediction. | Yes | None | - |
| TC-U008-03 | Not-found error returned for the unknown product; no prediction shown. | Yes | None | - |

_Table: Test Result for Web Scrape Product Details (UCT)_

| Test Scenario | Web Scrape Product Details | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U009-01 | Ingestion job queued with a job ID; product prices updated after the job completed. | Yes | None | Round 1 found that jobs stayed pending because the worker exceeded its container memory limit and was killed during scraping. After fixing the worker memory configuration, the test passed. |
| TC-U009-02 | Request rejected with a forbidden error for the consumer account. | Yes | None | - |

_Table: Test Result for Add Item to Cart (UCT)_

| Test Scenario | Add Item to Cart | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U010-01 | Item inserted into the cart with quantity 2; cart item count updated. | Yes | None | - |
| TC-U010-02 | Item not added; validation error "quantity must not be less than 1" shown. | Yes | None | - |
| TC-U010-03 | Item not added; not-found error shown for the unknown product. | Yes | None | - |

_Table: Test Result for View Supermarket Locations (UCT)_

| Test Scenario | View Supermarket Locations | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U011-01 | Store markers displayed within 10 km, sorted with the nearest store first. | Yes | None | - |
| TC-U011-02 | Empty map state shown with a "no stores nearby" indication; no error. | Yes | None | - |

_Table: Test Result for Web Scrape Supermarket Stores Details (UCT)_

| Test Scenario | Web Scrape Supermarket Stores Details | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U012-01 | Store addresses and coordinates updated in the database after the scheduled run. | Yes | None | - |
| TC-U012-02 | New store inserted with correct coordinates and shown in the store locator. | Yes | None | - |

_Table: Test Result for View Eligible Items (UCT)_

| Test Scenario | View Eligible Items | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U013-01 | Eligible items displayed with names, prices and eligibility tags for the selected program. | Yes | None | - |
| TC-U013-02 | Error "Aid program not found" returned for the unknown program. | Yes | None | - |

_Table: Test Result for View Eligible Supermarkets (UCT)_

| Test Scenario | View Eligible Supermarkets | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U014-01 | Approved partner supermarkets displayed with names and locations. | Yes | None | - |
| TC-U014-02 | Error "Aid program not found" returned for the unknown program. | Yes | None | - |

_Table: Test Result for View Eligible Item Spending Guide (UCT)_

| Test Scenario | View Eligible Item Spending Guide | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U015-01 | Prioritized basket generated within RM100; every item is aid eligible. | Yes | None | - |
| TC-U015-02 | Guide not generated; validation error "budget must not be less than 1" shown. | Yes | None | - |
| TC-U015-03 | Empty basket returned with a clear indication that no items matched the selection. | Yes | None | - |

_Table: Test Result for Filter Eligible Items (UCT)_

| Test Scenario | Filter Eligible Items | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U016-01 | Eligibility badge displayed on the eligible product in search results and the product page. | Yes | None | - |
| TC-U016-02 | No badge displayed on the ineligible product. | Yes | None | - |

_Table: Test Result for View Spending Charts (UCT)_

| Test Scenario | View Spending Charts | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U017-01 | Monthly expenditure charts rendered; totals match the recorded transactions. | Yes | None | - |
| TC-U017-02 | Empty state shown for the account with no spending records; no error. | Yes | None | - |

_Table: Test Result for View Spending Analysis (UCT)_

| Test Scenario | View Spending Analysis | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U018-01 | Category breakdown displayed with correct totals; percentages sum to approximately 100. | Yes | None | - |
| TC-U018-02 | Store breakdown displayed with correct totals sorted in descending order. | Yes | None | - |

_Table: Test Result for View Spending Recommendations (UCT)_

| Test Scenario | View Spending Recommendations | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U019-01 | Personalized recommendations displayed with estimated savings, ranked by saving. | Yes | None | - |
| TC-U019-02 | Empty state shown indicating not enough data for the new account; no error. | Yes | None | - |

_Table: Test Result for View API Health Status (UCT)_

| Test Scenario | View API Health Status | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U020-01 | Status "ok" displayed with component health, uptime and queue statistics. | Yes | None | - |
| TC-U020-02 | Status "degraded" displayed with the failing component flagged. | Yes | None | - |
| TC-U020-03 | Status "down" displayed when both database and Redis are unreachable. | Yes | None | - |

_Table: Test Result for Manage Item Eligibility (UCT)_

| Test Scenario | Manage Item Eligibility | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U021-01 | Eligibility record created; the product appears in the eligible list and the cache is refreshed. | Yes | None | - |
| TC-U021-02 | Duplicate blocked; error "Product already has eligibility for program" shown. | Yes | None | - |
| TC-U021-03 | Nothing saved; error "Product not found" returned. | Yes | None | - |

_Table: Test Result for Manage Supermarket Eligibility (UCT)_

| Test Scenario | Manage Supermarket Eligibility | | | |
|---|---|---|---|---|
| **Test Case ID** | **Actual Result** | **Success** | **Failure / Error** | **Remark** |
| TC-U022-01 | Eligibility record created; the store appears in the partner list and the cache is refreshed. | Yes | None | - |
| TC-U022-02 | Duplicate blocked; error "Supermarket already has eligibility for program" shown. | Yes | None | - |
| TC-U022-03 | Nothing saved; error "Supermarket not found" returned. | Yes | None | - |
