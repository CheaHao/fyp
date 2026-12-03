# 3.1.3 Use Case Testing

Use case testing is one of the black-box testing techniques that utilizes use cases to generate test cases, focusing on the system's behavior in response to user needs (ISTQB, 2023). It identifies various scenarios for a specific functionality, ensuring the system's ability to handle requests accurately and effectively. The detailed use case description can be found in _Section 3.9: Use Case Descriptions_.

_Table: Test Cases for Register an Account_

| Test Scenario ID | TC-U001 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Register an Account | | | | | |
| **Use Case ID** | UC-PR-02 | | | | | |
| **Description** | To verify that consumers can successfully register accounts in the application by inputting the required personal details and email verification code. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U001-01 | Consumer Registration - Valid | Name: Chea Hao Email: cheahao@example.com Password: Password123 Verification code: (from email) | 1. Tap "Register" 2. Fill in name, email and password 3. Tap "Send Code" and enter the verification code from email 4. Submit form | Registration successful. Account created and user automatically logged in. | User is redirected to the home screen with a valid session. | No account created, error shown for valid input. |
| TC-U001-02 | Empty Email | Name: Chea Hao Email: (empty) Password: Password123 | 1. Tap "Register" 2. Leave email empty and fill in name and password 3. Submit form | Error message shown for missing email. | "Email is required" validation error shown. | No error shown or allows blank email. |
| TC-U001-03 | Invalid Email Format | Email: usermail.com | Attempt to register an account with an invalid email format | Error: "Please provide a valid email address" | Form blocked, specific error for email format shown. | Form submits or no error shown. |
| TC-U001-04 | Password Too Short | Password: Pass1 | Register with a password of less than 8 characters | Error: "Password must be at least 8 characters" | Form does not submit, error shown for invalid password. | Registration allowed. |
| TC-U001-05 | Password Missing Complexity | Password: password123 (no uppercase letter) | Register with a password that has no uppercase letter | Error: "Password must contain at least one lowercase letter, one uppercase letter and one number" | Form does not submit, error shown for weak password. | Registration allowed. |
| TC-U001-06 | Duplicate Email | Email: cheahao@example.com (already exists) | Attempt to register using an existing email | Error: "Email already registered" | Form does not submit, error shown for duplicate email. | Registration allowed. |
| TC-U001-07 | Wrong Verification Code | Verification code: 000000 (incorrect) | Complete the form and submit with an incorrect verification code | Error: "Invalid verification code" | Account is not created, error shown for the wrong code. | Account created with an invalid code. |

_Table: Test Cases for Log In_

| Test Scenario ID | TC-U002 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Log In | | | | | |
| **Use Case ID** | UC-PR-01 | | | | | |
| **Description** | To verify that consumers and administrators can successfully log in to the application using valid credentials. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U002-01 | Valid Login - Consumer | Email: cheahao@example.com Password: Password123 | 1. Go to login page 2. Enter valid email and password 3. Tap "Log In" | Redirected to the home screen with access token and refresh token issued. | Successful login, no error, home screen loaded. | Error shown, or not redirected to the home screen. |
| TC-U002-02 | Valid Login - Admin | Email: admin@valuetrack.com Password: Admin@2026 | Same as TC-U002-01 but with an admin account | Redirected to the admin dashboard. | Admin successfully logged in, correct dashboard loaded. | Login fails or redirected to the wrong page. |
| TC-U002-03 | Wrong Password | Email: cheahao@example.com Password: WrongPass1 | Attempt to log in with the correct email but wrong password | Error: "Invalid credentials" | Login blocked, error message shown. | User is logged in with a wrong password. |
| TC-U002-04 | Unregistered Email | Email: nobody@example.com Password: Password123 | Attempt to log in with an email that is not registered | Error: "Invalid credentials" | Login blocked, error message shown. | User is logged in or a different page loads. |

_Table: Test Cases for Reset Password_

| Test Scenario ID | TC-U003 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Reset Password | | | | | |
| **Use Case ID** | UC-PR-03 | | | | | |
| **Description** | To verify that users can recover their account access through the forgot password and reset password flow. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U003-01 | Request Reset Link - Valid Email | Email: cheahao@example.com | 1. Tap "Forgot Password" 2. Enter the registered email 3. Submit | Message: "If the email exists, a reset link has been sent". Reset email received. | Reset email arrives at the registered address within the expected timeframe. | No email received or sent to the wrong address. |
| TC-U003-02 | Reset with Valid Token | Reset link from email New password: NewPass123 | 1. Open the reset link from the email 2. Enter the new password 3. Submit | Message: "Password updated successfully". User can log in with the new password. | Password is updated and login with the new password succeeds. | Password not updated or old password still required. |
| TC-U003-03 | Reset with Expired Token | Reset link older than the expiry time | Attempt to reset the password using an expired link | Error: "Invalid or expired reset token" | Reset blocked, error message shown. | Password is updated using an expired link. |

_Table: Test Cases for Search Product_

| Test Scenario ID | TC-U004 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Search Product | | | | | |
| **Use Case ID** | UC-PM-01 | | | | | |
| **Description** | To verify that users can search grocery items by keyword and filters and view the current listed prices. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U004-01 | Search with Valid Keyword | Keyword: milk | 1. Enter "milk" into the search bar 2. Tap enter | A list of milk products is displayed with current prices per supermarket. | All displayed products match the keyword and show prices. | No results for a known product or unrelated products shown. |
| TC-U004-02 | Search with No Matches | Keyword: xyzabc | Enter a keyword that matches no product | An empty result list with a "no products found" indication. | System handles the empty result gracefully without error. | System crashes or shows unrelated products. |
| TC-U004-03 | Search with Price Range Filter | Keyword: milk Min price: 5 Max price: 20 | 1. Enter the keyword 2. Set the price range filter 3. Search | Only products priced between RM5 and RM20 are displayed. | Every result falls within the selected price range. | Products outside the range are displayed. |
| TC-U004-04 | Search with Empty Keyword | Keyword: (empty) | Attempt to search with an empty keyword | Validation error returned, no search performed. | Search blocked with a validation error. | Search runs with an empty keyword. |

_Table: Test Cases for Set Price Alert_

| Test Scenario ID | TC-U005 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Set Price Alert | | | | | |
| **Use Case ID** | UC-PM-04 | | | | | |
| **Description** | To verify that users can set a target price for a product and receive an alert when the price matches the threshold. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U005-01 | Create Alert - Valid Target Price | Product: Milo 1kg Target price: 12.90 | 1. Open the product page 2. Tap "Set Price Alert" 3. Enter the target price 4. Save | Alert rule created and shown as active in the alert list. | Rule is saved with the correct target price and active status. | Rule is not saved or saved with a wrong value. |
| TC-U005-02 | Create Alert - Negative Target Price | Target price: -1.50 | Attempt to save an alert with a negative target price | Error: "targetPrice must not be less than 0" | Alert is not created, validation error shown. | Alert created with a negative target price. |
| TC-U005-03 | Alert Triggered on Price Drop | Existing alert with target price 12.90; new observed price 12.50 | Wait for the price ingestion to record a price below the target | Notification sent and an alert event recorded for the rule. | Alert event appears in the rule's event list and the user is notified. | No notification or event recorded when the price drops below the target. |

_Table: Test Cases for Compare Total Cart Cost_

| Test Scenario ID | TC-U006 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Compare Total Cart Cost | | | | | |
| **Use Case ID** | UC-CM-02 | | | | | |
| **Description** | To verify that users can compare the total cost of their cart across nearby supermarkets and identify the cheapest option. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U006-01 | Compare Cart - Valid | Cart with 3 items Location: 3.1390, 101.6869 Radius: 10 km | 1. Add items to the cart 2. Open the cart summary 3. Tap "Compare" | Comparison results displayed with the total cost per supermarket and the cheapest option ranked first. | Totals are calculated correctly and the cheapest supermarket is identified. | Wrong totals or the cheapest option is not ranked first. |
| TC-U006-02 | Compare Empty Cart | Cart with 0 items | Tap "Compare" with an empty cart | Error message indicating the cart is empty; no comparison performed. | Comparison blocked with a clear message. | System attempts to compare an empty cart or crashes. |
| TC-U006-03 | Compare with No Nearby Stores | Cart with 3 items Location with no stores within the radius | Tap "Compare" from a location with no supermarkets in range | Error message indicating no stores were found nearby. | System informs the user that no nearby stores are available. | System shows results for stores outside the radius or crashes. |

_Table: Test Cases for View Price History_

| Test Scenario ID | TC-U007 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Price History | | | | | |
| **Use Case ID** | UC-PM-02 | | | | | |
| **Description** | To verify that users can view historical price trends of a selected product as a chart. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U007-01 | View History - Product with Data | Product: Milo 1kg Range: last 30 days | 1. Open the product page 2. Scroll to the Price History section | A daily price chart is displayed for the last 30 days. | Chart renders with the correct daily aggregated prices. | Chart is empty or shows wrong values for a product with data. |
| TC-U007-02 | View History - Includes Today | Product with a price recorded today | Open the price history chart on a day with a new price observation | Today's price point is included in the chart. | The chart's last data point is the current day. | The current day's price is missing from the chart. |
| TC-U007-03 | View History - No Data | Newly added product with no price records | Open the Price History section for a product without history | An empty chart state with a "no price data" indication. | Empty state handled gracefully without error. | App crashes or shows a misleading chart. |

_Table: Test Cases for View Price Prediction_

| Test Scenario ID | TC-U008 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Price Prediction | | | | | |
| **Use Case ID** | UC-PM-03 | | | | | |
| **Description** | To verify that users can view the machine-learning-based price prediction for a product. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U008-01 | View Prediction - Available | Product with sufficient price history | 1. Open the product page 2. Select View Price Prediction | Predicted price trend displayed with the confidence interval (lower and upper bounds). | Prediction values and bounds are displayed correctly. | No prediction shown for a product that has one. |
| TC-U008-02 | View Prediction - Not Available | Product with insufficient price history | Open the prediction view for a product without a generated prediction | A "no prediction available" message is shown. | Missing prediction handled gracefully without error. | App crashes or displays an empty or wrong chart. |
| TC-U008-03 | View Prediction - Unknown Product | Non-existent product ID | Request the latest prediction for an unknown product | Error indicating the product was not found. | System returns a clear not-found error. | System returns a prediction for a non-existent product. |

_Table: Test Cases for Web Scrape Product Details_

| Test Scenario ID | TC-U009 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Web Scrape Product Details | | | | | |
| **Use Case ID** | UC-PM-05 | | | | | |
| **Description** | To verify that the system retrieves and updates product price details from external retailer websites on a manual or scheduled trigger. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U009-01 | Trigger Scrape - Authorized Admin | Admin account with manager role Adapter: retailer scraper | 1. Log in as admin 2. Trigger the ingestion job for a retailer | Job queued with a job ID; prices updated in the database after completion. | Job completes and the latest scraped prices appear in the product listings. | Job is not queued or prices are not updated after completion. |
| TC-U009-02 | Trigger Scrape - Unauthorized User | Consumer account (role below manager) | Attempt to trigger the ingestion job as a consumer | Request rejected with a forbidden error. | Trigger blocked for accounts below manager role. | A consumer is able to trigger the scraping job. |

_Table: Test Cases for Add Item to Cart_

| Test Scenario ID | TC-U010 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Add Item to Cart | | | | | |
| **Use Case ID** | UC-CM-01 | | | | | |
| **Description** | To verify that users can add products into the virtual shopping cart. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U010-01 | Add Item - Valid | Product: Milo 1kg Quantity: 2 | 1. Select a product 2. Tap "Add to Cart" | Item inserted into the cart and the cart item count updated. | Cart contains the product with the correct quantity. | Item not added or count not updated. |
| TC-U010-02 | Add Item - Invalid Quantity | Quantity: 0 | Attempt to add a product with a quantity of 0 | Error: "quantity must not be less than 1" | Item not added, validation error shown. | Item added with a quantity of 0. |
| TC-U010-03 | Add Item - Unknown Product | Non-existent product ID | Attempt to add a product that does not exist | Error indicating the product was not found. | Item not added, clear error shown. | A non-existent product is added to the cart. |

_Table: Test Cases for View Supermarket Locations_

| Test Scenario ID | TC-U011 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Supermarket Locations | | | | | |
| **Use Case ID** | UC-CM-03 | | | | | |
| **Description** | To verify that users can view nearby supermarket stores within a proximity radius on a map. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U011-01 | View Stores - Within Radius | Location: 3.1390, 101.6869 Radius: 10 km | 1. Open the store locator 2. Allow location access | Store markers displayed on the map within 10 km, sorted by distance. | Only in-radius stores are shown and the nearest appears first. | Stores outside the radius shown or ordering is wrong. |
| TC-U011-02 | View Stores - No Stores in Area | Remote location with no stores within the radius | Open the store locator from a remote location | An empty list/map with a "no stores nearby" indication. | Empty result handled gracefully without error. | App crashes or shows stores outside the radius. |

_Table: Test Cases for Web Scrape Supermarket Stores Details_

| Test Scenario ID | TC-U012 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Web Scrape Supermarket Stores Details | | | | | |
| **Use Case ID** | UC-CM-04 | | | | | |
| **Description** | To verify that the system scrapes and updates supermarket store details automatically on a scheduled task. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U012-01 | Scheduled Store Scrape | Scheduled store-scrape job | Wait for (or manually run) the scheduled store scraping task | Store addresses and coordinates extracted and updated in the database. | Store records reflect the latest scraped details. | Store records are not updated after the job completes. |
| TC-U012-02 | New Store Detected | A store newly listed on a supermarket webpage | Run the store scraping task after a new store is published | The new store is inserted and appears in the store locator. | New store record created with correct coordinates. | The new store is missing from the database after the run. |

_Table: Test Cases for View Eligible Items_

| Test Scenario ID | TC-U013 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Eligible Items | | | | | |
| **Use Case ID** | UC-FA-01 | | | | | |
| **Description** | To verify that users can view all grocery items eligible for government aid programs. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U013-01 | View Eligible Items - Valid Program | Aid program: SARA | 1. Open the Eligible Items section 2. Select the aid program | List of eligible items displayed with names, prices and eligibility tags. | Every listed item is flagged eligible under the selected program. | Ineligible items shown or the list fails to load. |
| TC-U013-02 | View Eligible Items - Unknown Program | Non-existent program ID | Request eligible items for an unknown program | Error: "Aid program not found" | Clear not-found error returned. | System returns items for a non-existent program. |

_Table: Test Cases for View Eligible Supermarkets_

| Test Scenario ID | TC-U014 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Eligible Supermarkets | | | | | |
| **Use Case ID** | UC-FA-02 | | | | | |
| **Description** | To verify that users can view supermarkets that support government aid purchases. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U014-01 | View Partner Stores - Valid Program | Aid program: SARA | Open the Aid Supported Stores page | List of approved partner supermarkets displayed with names and locations. | Only stores flagged as aid partners are listed. | Non-partner stores listed or the page fails to load. |
| TC-U014-02 | View Partner Stores - Unknown Program | Non-existent program ID | Request partner stores for an unknown program | Error: "Aid program not found" | Clear not-found error returned. | System returns stores for a non-existent program. |

_Table: Test Cases for View Eligible Item Spending Guide_

| Test Scenario ID | TC-U015 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Eligible Item Spending Guide | | | | | |
| **Use Case ID** | UC-FA-03 | | | | | |
| **Description** | To verify that users receive a suggested spending breakdown of eligible items within their remaining aid balance. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U015-01 | Spending Guide - Valid Budget | Budget: RM100 Priority: balanced | 1. Open the Spending Guide 2. Enter the remaining aid balance 3. Generate | A prioritized basket of eligible items whose total does not exceed RM100. | Basket total is within budget and every item is aid eligible. | Basket exceeds the budget or contains ineligible items. |
| TC-U015-02 | Spending Guide - Invalid Budget | Budget: 0 | Attempt to generate a guide with a budget of RM0 | Error: "budget must not be less than 1" | Guide not generated, validation error shown. | A basket is generated for a zero budget. |
| TC-U015-03 | Spending Guide - No Matching Items | Budget: RM100 Category filter matching no eligible items | Generate a guide with a category selection that has no eligible products | An empty basket with a clear indication that no items matched. | Empty basket handled gracefully without error. | System crashes or recommends ineligible items. |

_Table: Test Cases for Filter Eligible Items_

| Test Scenario ID | TC-U016 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Filter Eligible Items | | | | | |
| **Use Case ID** | UC-FA-04 | | | | | |
| **Description** | To verify that the system flags aid-eligible items so consumers can distinguish them easily. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U016-01 | Eligibility Badge Applied | Product marked eligible under a program | View an eligible product in search results and product page | The eligibility badge is displayed on the product. | Badge appears on every eligible product. | Badge missing on an eligible product. |
| TC-U016-02 | No Badge for Ineligible Item | Product not in any eligibility list | View an ineligible product | No eligibility badge is displayed. | Ineligible products show no badge. | Badge incorrectly shown on an ineligible product. |

_Table: Test Cases for View Spending Charts_

| Test Scenario ID | TC-U017 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Spending Charts | | | | | |
| **Use Case ID** | UC-SA-01 | | | | | |
| **Description** | To verify that users can view visual charts representing their spending behaviour over time. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U017-01 | View Charts - With Records | Account with recorded transactions | 1. Open Spending Analysis 2. Select View Spending Charts | Monthly expenditure charts rendered from the spending history. | Chart totals match the recorded transactions. | Charts empty or totals do not match the records. |
| TC-U017-02 | View Charts - No Records | New account with no transactions | Open the spending charts with no spending history | An empty state indicating no spending records yet. | Empty state handled gracefully without error. | App crashes or shows a chart with phantom data. |

_Table: Test Cases for View Spending Analysis_

| Test Scenario ID | TC-U018 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Spending Analysis | | | | | |
| **Use Case ID** | UC-SA-02 | | | | | |
| **Description** | To verify that users can view summarized analysis of previous grocery spending trends by category and store. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U018-01 | Category Breakdown | Transactions across 3 categories | Open the spending analysis by category | Breakdown displayed per category with totals and percentages. | Percentages sum to approximately 100 and totals are correct. | Wrong totals or percentages displayed. |
| TC-U018-02 | Store Breakdown | Transactions across 2 stores | Open the spending analysis by store | Breakdown displayed per store sorted by total spent. | Store totals are correct and sorted in descending order. | Wrong totals or ordering displayed. |

_Table: Test Cases for View Spending Recommendations_

| Test Scenario ID | TC-U019 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View Spending Recommendations | | | | | |
| **Use Case ID** | UC-SA-03 | | | | | |
| **Description** | To verify that users receive personalized money-saving recommendations based on their spending behaviour and market price insights. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U019-01 | View Recommendations - With History | Account with spending history | Open Spending Recommendations | Personalized recommendations displayed with estimated savings, ranked by saving. | Recommendations relate to the user's actual spending pattern. | No recommendations for an account with history, or irrelevant suggestions. |
| TC-U019-02 | View Recommendations - No History | New account with no spending records | Open Spending Recommendations with no history | An empty or generic state indicating not enough data. | Empty state handled gracefully without error. | App crashes or shows recommendations based on no data. |

_Table: Test Cases for View API Health Status_

| Test Scenario ID | TC-U020 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | View API Health Status | | | | | |
| **Use Case ID** | UC-AD-01 | | | | | |
| **Description** | To verify that administrators can monitor the connectivity, uptime and health status of system services. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U020-01 | Health Check - All Services Up | Database and Redis both reachable | Open the API Health Status panel | Status "ok" displayed with component health, uptime and queue statistics. | All components report healthy and overall status is "ok". | Status not "ok" while all services are running. |
| TC-U020-02 | Health Check - One Service Down | Redis stopped, database running | Open the health panel with one service down | Status "degraded" displayed with the failing component flagged. | Overall status is "degraded" and the down component is identified. | Status remains "ok" or the wrong component is flagged. |
| TC-U020-03 | Health Check - All Services Down | Database and Redis both stopped | Open the health panel with all services down | Status "down" displayed. | Overall status is "down". | Status reports healthy while services are unreachable. |

_Table: Test Cases for Manage Item Eligibility_

| Test Scenario ID | TC-U021 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Manage Item Eligibility | | | | | |
| **Use Case ID** | UC-AD-02 | | | | | |
| **Description** | To verify that administrators can add products to the government financial aid eligibility list. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U021-01 | Add Eligibility - Valid | Program: SARA Product: Beras 5kg | 1. Open the Item Eligibility panel 2. Select the product 3. Save | Eligibility record created and the product appears in the eligible list. | Record saved with eligible = true and the cache is refreshed. | Record not saved or the product missing from the list. |
| TC-U021-02 | Add Eligibility - Duplicate | Product already eligible under the program | Attempt to add the same product again | Error: "Product already has eligibility for program" | Duplicate blocked with the error message. | A duplicate eligibility record is created. |
| TC-U021-03 | Add Eligibility - Unknown Product | Non-existent product ID | Attempt to add a product that does not exist | Error: "Product not found" | Clear not-found error returned, nothing saved. | A record is created for a non-existent product. |

_Table: Test Cases for Manage Supermarket Eligibility_

| Test Scenario ID | TC-U022 | | | | | |
|---|---|---|---|---|---|---|
| **Test Scenario** | Manage Supermarket Eligibility | | | | | |
| **Use Case ID** | UC-AD-03 | | | | | |
| **Description** | To verify that administrators can add stores to the approved financial aid partners list. | | | | | |
| **ID** | **Test Case** | **Test Data** | **Test Procedure** | **Expected Result** | **Pass Criteria** | **Fail Criteria** |
| TC-U022-01 | Add Partner Store - Valid | Program: SARA Supermarket: Lotus's | 1. Open the Supermarket Eligibility panel 2. Select the supermarket 3. Save | Eligibility record created and the store appears in the partner list. | Record saved with eligible = true and the cache is refreshed. | Record not saved or the store missing from the list. |
| TC-U022-02 | Add Partner Store - Duplicate | Supermarket already a partner under the program | Attempt to add the same supermarket again | Error: "Supermarket already has eligibility for program" | Duplicate blocked with the error message. | A duplicate eligibility record is created. |
| TC-U022-03 | Add Partner Store - Unknown Supermarket | Non-existent supermarket ID | Attempt to add a supermarket that does not exist | Error: "Supermarket not found" | Clear not-found error returned, nothing saved. | A record is created for a non-existent supermarket. |
