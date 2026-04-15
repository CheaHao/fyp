# Use Case Descriptions — ValueTrack

---

## UC-AUTH-01: Send Verification Code

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-01 |
| | 1.2 Name | Send Verification Code |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a new user to request a 6-digit OTP sent to their email before completing registration. |
| | 3.2 Actors | Consumer (unauthenticated) |
| | 3.3 Pre-condition | The user does not have an existing account and has not yet verified their email in this session. |
| | 3.4 Trigger | The user submits their email address on the registration screen. |
| | 3.5 Post-condition | A 6-digit OTP is generated, stored in Redis with a 10-minute TTL, and sent to the user's email. |
| | 3.6 Results | The user receives an OTP email and is directed to the verification code entry screen. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters their email address and taps "Send Code". \| 1.1 System validates the email format. |
| | | \| 1.2 System generates a 6-digit OTP and stores it in Redis with a 10-minute TTL keyed to the email. |
| | | \| 1.3 System sends the OTP to the provided email address. |
| | | \| 1.4 System displays the verification code entry screen. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User enters a malformed email address. \| 1.1 System returns a 400 validation error and displays an inline error message. |

---

## UC-AUTH-02: Register Account

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-02 |
| | 1.2 Name | Register Account |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows new consumers to create a profile to save personal data and access app features. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user must not be logged in and must have a valid OTP from UC-AUTH-01. |
| | 3.4 Trigger | The user submits the registration form with name, email, and password. |
| | 3.5 Post-condition | A new user record is created in the database with the consumer role. |
| | 3.6 Results | Account creation is successful and the user is issued an access token and refresh token. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters name, email, password and clicks "Submit". \| 1.1 System displays the user registration form. |
| | | 2. User submits the form. \| 2.1 System checks the database to ensure the email address is unique. |
| | | \| 2.2 System validates password strength and hashes the password using bcrypt (12+ rounds). |
| | | \| 2.3 System creates a new user record in the database with role = consumer. |
| | | \| 2.4 System issues a JWT access token (15 min) and refresh token (7 days) and logs the user in. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User enters an email already associated with an account. \| 1.1 System queries the database and detects a duplicate email record. |
| | | \| 1.2 System returns a 409 Conflict error: "An account with this email already exists." |

---

## UC-AUTH-03: Login

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-03 |
| | 1.2 Name | Login |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a registered user to authenticate and receive JWT tokens to access protected features. |
| | 3.2 Actors | Consumer, Staff, Manager, Admin |
| | 3.3 Pre-condition | The user has a registered account. |
| | 3.4 Trigger | The user enters their email and password and taps "Login". |
| | 3.5 Post-condition | The system issues a valid access token (15 min) and refresh token (7 days). |
| | 3.6 Results | The user is authenticated and redirected to the home screen. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters email and password and taps "Login". \| 1.1 System retrieves the user record by email. |
| | | \| 1.2 System compares the provided password against the stored bcrypt hash. |
| | | \| 1.3 System generates a signed access token (15 min) and refresh token (7 days). |
| | | \| 1.4 System returns both tokens; client stores them securely. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User enters an incorrect password. \| 1.1 System fails bcrypt comparison and returns 401 Unauthorized: "Invalid credentials." |
| | | 2. User enters an email that does not exist. \| 2.1 System returns the same 401 response to prevent email enumeration. |

---

## UC-AUTH-04: Refresh Access Token

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-04 |
| | 1.2 Name | Refresh Access Token |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows an authenticated user to obtain a new access token using a valid refresh token without re-entering credentials. |
| | 3.2 Actors | Consumer, Staff, Manager, Admin |
| | 3.3 Pre-condition | The user has a valid, unexpired refresh token (7-day TTL). |
| | 3.4 Trigger | The client detects that the access token has expired and automatically calls the refresh endpoint. |
| | 3.5 Post-condition | A new access token is issued. |
| | 3.6 Results | The user continues their session without interruption. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Client sends the refresh token to POST /auth/refresh. \| 1.1 System validates the token signature and type claim (type = refresh). |
| | | \| 1.2 System verifies the token has not expired (7-day TTL). |
| | | \| 1.3 System issues a new access token (15 min) and returns it to the client. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Refresh token has expired or is malformed. \| 1.1 System returns 401 Unauthorized; client redirects user to the login screen. |

---

## UC-AUTH-05: Reset Password

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-05 |
| | 1.2 Name | Reset Password |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a user who has forgotten their password to securely reset it via a time-limited email token. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user has a registered account but cannot remember their password. |
| | 3.4 Trigger | The user taps "Forgot Password" and submits their email address. |
| | 3.5 Post-condition | The user's password is updated and the reset token is invalidated. |
| | 3.6 Results | The user can log in with their new password. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Forgot Password" and enters their email. \| 1.1 System generates a reset token and stores it in Redis with a 1-hour TTL. |
| | | \| 1.2 System sends a password reset link containing the token to the user's email. |
| | | 2. User clicks the reset link and enters a new password. \| 2.1 System validates the reset token against Redis. |
| | | \| 2.2 System hashes the new password and updates the user record. |
| | | \| 2.3 System deletes the reset token from Redis. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User clicks an expired or already-used reset link. \| 1.1 System finds no matching token in Redis and returns 400: "Reset link is invalid or has expired." |

---

## UC-AUTH-06: View Profile

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-06 |
| | 1.2 Name | View Profile |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows an authenticated user to view their own account profile and preferences. |
| | 3.2 Actors | Consumer, Staff, Manager, Admin |
| | 3.3 Pre-condition | The user is authenticated with a valid access token. |
| | 3.4 Trigger | The user navigates to the Profile screen. |
| | 3.5 Post-condition | The user's profile data is returned. |
| | 3.6 Results | The user can see their name, email, role, and saved preferences. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens the Profile screen. \| 1.1 System extracts the user ID from the JWT access token. |
| | | \| 1.2 System retrieves the user record and associated preferences from the database. |
| | | \| 1.3 System returns profile data (name, email, role, dietary preferences, cooking style). |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Access token is expired. \| 1.1 System returns 401 Unauthorized; client triggers UC-AUTH-04 to refresh the token. |

---

## UC-AUTH-07: Register Device Token for Push Notifications

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AUTH-07 |
| | 1.2 Name | Register Device Token for Push Notifications |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows the mobile app to register an FCM device token so the user can receive price alert push notifications. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. The device has granted push notification permission and obtained an FCM token. |
| | 3.4 Trigger | The app starts up or detects a new FCM token. |
| | 3.5 Post-condition | The FCM device token is saved and linked to the user's account. |
| | 3.6 Results | The user will receive push notifications for triggered price alerts on this device. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. App sends FCM token and platform (iOS/Android) to POST /notifications/device-tokens. \| 1.1 System validates the token and platform fields. |
| | | \| 1.2 System upserts the device_tokens record linked to the authenticated user. |
| | | \| 1.3 System marks the token as active (is_active = true) and records last_seen_at. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. App sends a malformed token. \| 1.1 System returns 400 Bad Request: "Invalid device token." |

---

## UC-PROD-01: Browse Products by Category

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PROD-01 |
| | 1.2 Name | Browse Products by Category |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows consumers to browse the product catalog filtered by category, with paginated results. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. At least one product category exists in the catalog. |
| | 3.4 Trigger | The user selects a category on the home or browse screen. |
| | 3.5 Post-condition | A paginated list of products in the selected category is returned. |
| | 3.6 Results | The user sees all products under the selected category with current prices. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps a category (e.g. "Dairy"). \| 1.1 System queries products filtered by the selected category ID. |
| | | \| 1.2 System returns the first page (default 20 items) with product name, brand, unit, and current price. |
| | | 2. User scrolls to load more. \| 2.1 System returns the next page of results. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. The selected category has no products. \| 1.1 System returns an empty list with a "No products in this category" message. |

---

## UC-PROD-02: View Product Detail

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PROD-02 |
| | 1.2 Name | View Product Detail |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to view full product information including current prices at each retailer, price history, and forecast. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. The product exists and is active. |
| | 3.4 Trigger | The user taps a product from a list or search result. |
| | 3.5 Post-condition | Product details, current retailer prices, price history, and forecast data are displayed. |
| | 3.6 Results | The user has full pricing context to make an informed purchase decision. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps a product. \| 1.1 System retrieves product details (name, brand, unit, barcode, category). |
| | | \| 1.2 System queries current_prices for all listings of this product across retailers. |
| | | \| 1.3 System queries price_histories for the last 90 days. |
| | | \| 1.4 System queries price_predictions for 7/14/30-day forecasts. |
| | | \| 1.5 System returns all data combined in a single response. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Product has no current prices at any retailer. \| 1.1 System returns product details with an empty prices section and message: "No current prices available." |
| | | 2. Product has insufficient data for a forecast. \| 2.1 System returns history only; forecast section shows "Insufficient data for prediction." |

---

## UC-PROD-03: View Popular Products

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PROD-03 |
| | 1.2 Name | View Popular Products |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Displays a configurable list of the most popular products on the home screen to help users discover commonly tracked items. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. |
| | 3.4 Trigger | The user opens the home screen. |
| | 3.5 Post-condition | A list of popular products (default top 6) is returned. |
| | 3.6 Results | The user sees the most popular products with their current prices. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens the home screen. \| 1.1 System queries the top N products by popularity (default N = 6). |
| | | \| 1.2 System returns product name, image, category, and current lowest price. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No products exist in the catalog. \| 1.1 System returns an empty list; home screen shows an empty-state placeholder. |

---

## UC-PROD-04: Search Products

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PROD-04 |
| | 1.2 Name | Search Products |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows consumers to search for grocery products by keyword with optional filters and sorting. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. At least one product exists in the catalog. |
| | 3.4 Trigger | The user types a search term in the search bar and submits. |
| | 3.5 Post-condition | A ranked, paginated list of matching products with current prices is returned. |
| | 3.6 Results | The user sees products matching their query. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters a keyword and optionally applies filters (category, supermarket, min/max price). \| 1.1 System runs full-text search against product name and brand (Postgres tsvector). |
| | | \| 1.2 System applies active filters. |
| | | \| 1.3 System sorts by relevance (default) or user-selected order. |
| | | \| 1.4 System returns the first page (default 20 items) with current prices. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Search term matches no products. \| 1.1 System returns an empty result set with a "No products found" message. |

---

## UC-PROD-05: Manage Product (Staff)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PROD-05 |
| | 1.2 Name | Manage Product |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows staff and above to create, update, or delete products in the catalog. Deletions by staff require manager approval. |
| | 3.2 Actors | Staff, Manager, Admin |
| | 3.3 Pre-condition | The user is authenticated with at least the staff role. |
| | 3.4 Trigger | Staff accesses the product management screen and selects create, edit, or delete. |
| | 3.5 Post-condition | The product record is created, updated, or deleted (or queued for approval). |
| | 3.6 Results | The catalog reflects the change. An audit log entry is created. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Staff fills in product details (name, brand, unit, barcode, category) and saves. \| 1.1 System validates all required fields. |
| | | \| 1.2 System creates or updates the product record in the database. |
| | | \| 1.3 System writes an audit log entry capturing the before/after snapshot. |
| | | 2. Staff requests deletion. \| 2.1 System creates an approval request (pending_review) directed to a manager. |
| | | 3. Manager approves the deletion request. \| 3.1 System executes the deletion and updates the audit log. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Staff attempts deletion without an approved request. \| 1.1 System returns 403 Forbidden: "Manager approval required for this action." |

---

## UC-PRICE-01: View Current Prices by Retailer

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PRICE-01 |
| | 1.2 Name | View Current Prices by Retailer |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows consumers to see the latest price of a product at each retailer, including the timestamp of the last observed price. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. The product has at least one current price record. |
| | 3.4 Trigger | The user opens a product detail page or the current prices listing. |
| | 3.5 Post-condition | A list of current prices per retailer is returned. |
| | 3.6 Results | The user can compare the current price of a product across all retailers. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens a product's detail page. \| 1.1 System queries current_prices for all product listings of the selected product. |
| | | \| 1.2 System returns retailer name, current price, unit price, currency, and observed_at timestamp for each listing. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No current price exists for a retailer. \| 1.1 System omits that retailer from the results or marks it as "Price unavailable." |

---

## UC-PRICE-02: View Price History

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PRICE-02 |
| | 1.2 Name | View Price History |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows consumers to view the historical price trend of a product over a selected date range and across retailers. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. The product has at least one price history record. |
| | 3.4 Trigger | The user selects the price history chart on a product detail page. |
| | 3.5 Post-condition | Price history records within the selected date range are returned. |
| | 3.6 Results | The user sees a price trend chart showing price changes over time. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User selects a product and date range (e.g. last 30 days). \| 1.1 System queries price_histories filtered by product_listing_id and the selected date range. |
| | | \| 1.2 System returns daily price records with source label (scraper or government data). |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No price history exists for the selected range. \| 1.1 System returns an empty dataset and displays "No price data for the selected period." |

---

## UC-PRICE-03: View Price Forecast

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-PRICE-03 |
| | 1.2 Name | View Price Forecast |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows consumers to view the predicted price of a product for the next 7, 14, or 30 days with confidence intervals. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. A forecast has been generated for the product. |
| | 3.4 Trigger | The user selects the forecast tab on a product detail page. |
| | 3.5 Post-condition | Forecast records for the selected horizon are returned. |
| | 3.6 Results | The user can see the predicted price range and decide the best time to buy. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User selects forecast horizon (7 / 14 / 30 days). \| 1.1 System queries price_predictions for the product and selected horizon. |
| | | \| 1.2 System returns predicted date, yhat (point estimate), yhat_lower, yhat_upper, and percentage change from base price. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No forecast exists for the product (insufficient data). \| 1.1 System returns an empty result with message: "Insufficient data for prediction." |

---

## UC-ALERT-01: Create Price Alert

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ALERT-01 |
| | 1.2 Name | Create Price Alert |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to set a price alert rule that triggers a push notification when a product's price crosses a defined threshold. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and has at least one FCM device token registered. The product exists. |
| | 3.4 Trigger | The user taps "Set Alert" on a product detail page. |
| | 3.5 Post-condition | An alert rule is saved and will be evaluated after every price update. |
| | 3.6 Results | The user receives a push notification when the product's price meets the alert condition. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User selects a product, sets a threshold price, and chooses direction (above / below). \| 1.1 System validates that the product exists. |
| | | 2. User confirms and saves the alert. \| 2.1 System creates an alert_rules record with threshold, direction, cooldown (default 24 h), and is_active = true. |
| | | \| 2.2 System confirms the alert is active and shows it in the user's alert list. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User has no device token registered. \| 1.1 System creates the rule but warns: "Enable push notifications to receive alerts on this device." |

---

## UC-ALERT-02: View Alert Rules

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ALERT-02 |
| | 1.2 Name | View Alert Rules |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to view all their active and inactive price alert rules. |
| | 3.2 Actors | Consumer, Staff, Manager, Admin |
| | 3.3 Pre-condition | The user is authenticated. |
| | 3.4 Trigger | The user opens the Alerts screen. |
| | 3.5 Post-condition | A list of the user's alert rules is returned. |
| | 3.6 Results | The user can see all their alert rules with current status and threshold details. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens the Alerts screen. \| 1.1 System queries alert_rules filtered by the authenticated user's ID. |
| | | \| 1.2 System returns each rule's product name, threshold price, direction, cooldown, and active status. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User has no alert rules. \| 1.1 System returns an empty list with a prompt to create the first alert. |

---

## UC-ALERT-03: Edit or Deactivate Alert Rule

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ALERT-03 |
| | 1.2 Name | Edit or Deactivate Alert Rule |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to update the threshold or cooldown of an existing alert rule, or temporarily deactivate it without deletion. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and owns the alert rule. |
| | 3.4 Trigger | The user taps "Edit" or the toggle switch on an alert rule. |
| | 3.5 Post-condition | The alert rule is updated or deactivated in the database. |
| | 3.6 Results | The rule no longer triggers notifications if deactivated, or evaluates with the new threshold if edited. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User updates threshold, direction, or cooldown and saves. \| 1.1 System validates ownership (user_id matches). |
| | | \| 1.2 System updates the alert_rules record with the new values. |
| | | 2. User taps the deactivate toggle. \| 2.1 System sets is_active = false on the rule. |
| | | \| 2.2 System confirms the rule is deactivated; it remains in the list for future reactivation. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User attempts to edit another user's rule. \| 1.1 System returns 403 Forbidden: "You do not have permission to modify this alert." |

---

## UC-ALERT-04: Delete Alert Rule

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ALERT-04 |
| | 1.2 Name | Delete Alert Rule |
| **Mgmt.** | 2.1 Priority | Low |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to permanently remove a price alert rule they no longer need. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and owns the alert rule. |
| | 3.4 Trigger | The user taps "Delete" on an alert rule. |
| | 3.5 Post-condition | The alert rule is permanently removed from the database. |
| | 3.6 Results | The rule no longer appears in the alert list and will not trigger any further notifications. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Delete" and confirms. \| 1.1 System validates ownership of the rule. |
| | | \| 1.2 System deletes the alert_rules record. |
| | | \| 1.3 System returns 204 No Content; the rule disappears from the list. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User attempts to delete another user's rule. \| 1.1 System returns 403 Forbidden. |

---

## UC-ALERT-05: View Alert History

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ALERT-05 |
| | 1.2 Name | View Alert History |
| **Mgmt.** | 2.1 Priority | Low |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to review a log of all triggered alert events, including sent, suppressed, and failed notifications. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and has at least one alert event recorded. |
| | 3.4 Trigger | The user opens the Alert History screen. |
| | 3.5 Post-condition | A list of alert events is returned. |
| | 3.6 Results | The user can see when alerts fired, at what price, and whether the notification was sent or suppressed. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens Alert History. \| 1.1 System queries alert_events for all rules owned by the user. |
| | | \| 1.2 System returns each event's product, observed price, triggered_at timestamp, and status (sent / suppressed / failed). |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No alert events have been recorded yet. \| 1.1 System returns an empty list with message: "No alerts have been triggered yet." |

---

## UC-CART-01: Create Shopping Cart

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-CART-01 |
| | 1.2 Name | Create Shopping Cart |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to create a named shopping cart to organise products for price comparison. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. |
| | 3.4 Trigger | The user taps "New Cart" on the cart screen. |
| | 3.5 Post-condition | A new cart record is created and linked to the user. |
| | 3.6 Results | The user has an active cart ready to add items to. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters a cart name and confirms. \| 1.1 System creates a carts record with status = active, linked to the user. |
| | | \| 1.2 System returns the new cart with its ID. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User submits an empty cart name. \| 1.1 System returns 400: "Cart name is required." |

---

## UC-CART-02: Manage Cart Items

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-CART-02 |
| | 1.2 Name | Manage Cart Items |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to add products to their cart, update item quantities, and remove items. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and has an active cart. |
| | 3.4 Trigger | The user taps "Add to Cart" on a product, updates a quantity, or removes an item. |
| | 3.5 Post-condition | The cart_items table reflects the current state of the cart. |
| | 3.6 Results | The cart is updated with the correct products and quantities. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Add to Cart" on a product. \| 1.1 System creates a cart_items record with product_id and quantity = 1. |
| | | 2. User changes quantity. \| 2.1 System updates the cart_items record with the new quantity. |
| | | 3. User removes an item. \| 3.1 System deletes the cart_items record. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User sets quantity to 0. \| 1.1 System removes the item from the cart automatically. |

---

## UC-CART-03: Compare Cart Prices Across Retailers

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-CART-03 |
| | 1.2 Name | Compare Cart Prices Across Retailers |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to see the total cost of their cart at each nearby retailer, ranked from cheapest to most expensive. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated, has a cart with at least one item, and provides their location. |
| | 3.4 Trigger | The user taps "Compare Prices" on the cart screen. |
| | 3.5 Post-condition | A ranked list of retailer totals for the cart is returned within 2 seconds. |
| | 3.6 Results | The user identifies the cheapest supermarket for their full basket. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Compare Prices" and provides location (lat/lon) and radius. \| 1.1 System retrieves all cart items and quantities. |
| | | \| 1.2 System queries stores within the specified radius. |
| | | \| 1.3 System fetches current prices for all cart products at each nearby store. |
| | | \| 1.4 System calculates total cost per retailer and sorts from cheapest to most expensive. |
| | | \| 1.5 System flags items unavailable at a specific store. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No stores found within the radius. \| 1.1 System returns empty comparison with "No stores found nearby." |
| | | 2. A product has no price at any store. \| 2.1 System marks the item as "Price unavailable" and excludes it from totals. |

---

## UC-CART-04: Check Product Availability

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-CART-04 |
| | 1.2 Name | Check Product Availability |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to check which nearby stores have all items in their cart in stock. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and has a cart with at least one item. |
| | 3.4 Trigger | The user taps "Check Availability" on the cart screen. |
| | 3.5 Post-condition | Availability status per store is returned for all cart items. |
| | 3.6 Results | The user knows which stores can fulfil their entire cart. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Check Availability". \| 1.1 System queries current_prices for each cart product across all stores. |
| | | \| 1.2 System returns per-store availability: fully available, partially available (with missing items listed), or unavailable. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No store stocks any of the cart items. \| 1.1 System returns "No stores currently stock all items in your cart." |

---

## UC-CART-05: Delete Cart

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-CART-05 |
| | 1.2 Name | Delete Cart |
| **Mgmt.** | 2.1 Priority | Low |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to permanently delete a cart and all its items. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and owns the cart. |
| | 3.4 Trigger | The user taps "Delete Cart" and confirms. |
| | 3.5 Post-condition | The cart and all associated cart_items records are removed. |
| | 3.6 Results | The cart no longer appears in the user's cart list. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Delete" and confirms. \| 1.1 System validates the user owns the cart. |
| | | \| 1.2 System deletes all cart_items records, then deletes the carts record. |
| | | \| 1.3 System returns 204 No Content. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User tries to delete another user's cart. \| 1.1 System returns 403 Forbidden. |

---

## UC-SPEND-01: Log Spending Transaction

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-SPEND-01 |
| | 1.2 Name | Log Spending Transaction |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to manually record a grocery purchase to track their spending over time. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. |
| | 3.4 Trigger | The user taps "Add Transaction" on the Spending screen. |
| | 3.5 Post-condition | A spending_transactions record and associated spending_items records are saved. |
| | 3.6 Results | The transaction appears in spending history and is included in monthly analytics. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters store, date, and line items (product, quantity, unit price). \| 1.1 System validates all required fields. |
| | | 2. User taps "Save". \| 2.1 System creates a spending_transactions record (source = manual). |
| | | \| 2.2 System creates spending_items records for each line item. |
| | | \| 2.3 System returns the saved transaction and updates the spending summary. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User submits a transaction with no line items. \| 1.1 System returns 400: "At least one item is required." |

---

## UC-SPEND-02: View Spending Analytics

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-SPEND-02 |
| | 1.2 Name | View Spending Analytics |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to view breakdowns of their grocery spending by month, category, and store, along with personalised purchase recommendations. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and has at least one logged spending transaction. |
| | 3.4 Trigger | The user opens the Analytics screen. |
| | 3.5 Post-condition | Aggregated spending data is returned. |
| | 3.6 Results | The user identifies spending patterns and receives product recommendations. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens the Analytics screen. \| 1.1 System calculates the current month's total spending. |
| | | \| 1.2 System returns category breakdown, store breakdown, and time-series spending trends. |
| | | \| 1.3 System generates purchase recommendations based on frequently bought products. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User has no transactions yet. \| 1.1 System returns zero totals with an empty-state prompt to add the first transaction. |

---

## UC-SPEND-03: Delete Spending Transaction

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-SPEND-03 |
| | 1.2 Name | Delete Spending Transaction |
| **Mgmt.** | 2.1 Priority | Low |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to remove a spending transaction they logged in error. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated and owns the transaction. |
| | 3.4 Trigger | The user taps "Delete" on a transaction entry. |
| | 3.5 Post-condition | The transaction and its line items are removed; analytics are recalculated. |
| | 3.6 Results | The transaction no longer appears in history or analytics. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User taps "Delete" and confirms. \| 1.1 System validates the user owns the transaction. |
| | | \| 1.2 System deletes spending_items records, then deletes the spending_transactions record. |
| | | \| 1.3 System returns 204 No Content; analytics are updated on next query. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. User tries to delete another user's transaction. \| 1.1 System returns 403 Forbidden. |

---

## UC-AID-01: View SARA-Eligible Products and Stores

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AID-01 |
| | 1.2 Name | View SARA-Eligible Products and Stores |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to browse which products and supermarkets are eligible under the SARA government aid program. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. The SARA aid program exists with at least one eligible product or store. |
| | 3.4 Trigger | The user opens the Aid Program screen. |
| | 3.5 Post-condition | Lists of eligible products (by category) and eligible supermarkets are returned. |
| | 3.6 Results | The user knows which products and stores qualify for government aid. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User opens the Aid Program screen. \| 1.1 System queries aid_product_eligibility filtered by SARA program ID and current date (within effective_from/to). |
| | | \| 1.2 System groups eligible products by category. |
| | | \| 1.3 System queries aid_supermarket_eligibility for eligible stores. |
| | | \| 1.4 System returns both lists. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No products have been synced yet. \| 1.1 System returns empty lists with message: "Eligibility data is not yet available." |

---

## UC-AID-02: Get Budget-Constrained SARA Recommendations

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AID-02 |
| | 1.2 Name | Get Budget-Constrained SARA Recommendations |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows a consumer to receive a personalised basket of SARA-eligible products that fits within their budget and matches their dietary and cooking preferences. |
| | 3.2 Actors | Consumer |
| | 3.3 Pre-condition | The user is authenticated. SARA-eligible products are synced and current prices are available. |
| | 3.4 Trigger | The user submits a budget, cooking style, dietary tags, and priority on the Recommendations screen. |
| | 3.5 Post-condition | A scored product basket within the user's budget is returned. |
| | 3.6 Results | The user receives an optimised shopping basket that maximises value within their aid budget. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. User enters budget, cooking style (quick meals / raw / light / mixed), dietary tags, and priority (cheapest / best value / my habits). \| 1.1 System queries SARA-eligible products filtered by cooking style and dietary tags. |
| | | \| 1.2 System scores each product using a weighted formula (price, price trend, user spending affinity). |
| | | \| 1.3 System selects top-scored products whose combined price fits within the budget. |
| | | \| 1.4 System returns the recommended basket with individual prices and total cost. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No eligible product fits within the budget. \| 1.1 System returns empty basket: "No eligible products fit within your budget." |

---

## UC-AID-03: Sync SARA Eligibility via MyKasih API (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-AID-03 |
| | 1.2 Name | Sync SARA Eligibility via MyKasih API |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a manager or admin to trigger a batch sync of SARA product eligibility by querying the MyKasih API for each product barcode. |
| | 3.2 Actors | Manager, Admin |
| | 3.3 Pre-condition | The user has manager or admin role. Products with barcodes exist in the catalog. MyKasih API credentials are configured. |
| | 3.4 Trigger | The admin taps "Sync SARA Eligibility" on the Aid Program management screen. |
| | 3.5 Post-condition | aid_product_eligibility records are upserted for all products with a non-null barcode. |
| | 3.6 Results | The SARA eligibility data is up-to-date for consumers browsing aid-eligible products. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin taps "Sync SARA Eligibility". \| 1.1 System queries all products with a non-null barcode. |
| | | \| 1.2 System iterates through each product, sending a POST request to the MyKasih API with the barcode (500 ms delay between requests). |
| | | \| 1.3 System upserts aid_product_eligibility records with the returned eligible flag and effective dates. |
| | | \| 1.4 System reports total synced, updated, and failed records. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. MyKasih API is unreachable. \| 1.1 System logs the error and returns a partial sync result: "Sync incomplete — API unavailable." |

---

## UC-ING-01: Trigger Price Scraping Job (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ING-01 |
| | 1.2 Name | Trigger Price Scraping Job |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to manually trigger a price scraping run across all or selected retailers outside the automated 6-hour schedule. |
| | 3.2 Actors | Admin (direct); Staff (via manager approval) |
| | 3.3 Pre-condition | The user has admin role or an approved staff request. No scraping job is currently running. |
| | 3.4 Trigger | The admin taps "Trigger Scrape" on the Admin Dashboard. |
| | 3.5 Post-condition | An ingestion job is queued and execution begins. |
| | 3.6 Results | Fresh prices from all selected retailers are fetched, deduplicated, and stored. Alert rules are evaluated post-ingestion. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin selects retailers (or all) and taps "Trigger Scrape". \| 1.1 System validates admin role. |
| | | \| 1.2 System enqueues an ingestion-manual job in BullMQ. |
| | | \| 1.3 IngestionProcessor invokes each adapter sequentially, applying anti-bot delays. |
| | | \| 1.4 Each adapter fetches, normalises, and deduplicates prices. |
| | | \| 1.5 System upserts current_prices and appends price_histories. |
| | | \| 1.6 System calls AlertCheckerService for each updated price. |
| | | \| 1.7 Unmatched products are staged in discovered_products. |
| | | \| 1.8 Job status updates to "completed" on the dashboard. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. A retailer adapter fails. \| 1.1 System logs the error and continues processing remaining adapters; job completes with error summary. |

---

## UC-ING-02: Stop Running Scraping Job (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ING-02 |
| | 1.2 Name | Stop Running Scraping Job |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to gracefully stop a scraping job that is currently running. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. A scraping job is currently in running status. |
| | 3.4 Trigger | The admin taps "Stop Job" on the Admin Dashboard. |
| | 3.5 Post-condition | A stop request is set in Redis; the running job detects it at its next checkpoint and exits cleanly. |
| | 3.6 Results | The job stops gracefully without corrupting any partially scraped data. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin taps "Stop Job". \| 1.1 System sets a Redis stop-request key with a 1-hour TTL for the job ID. |
| | | \| 1.2 Running job detects the key at its next checkpoint and raises a StopRequestedError. |
| | | \| 1.3 Job exits cleanly; job_runs status is updated to "stopped". |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Job completes before the stop request is detected. \| 1.1 System ignores the stop request; job status is "completed". |

---

## UC-ING-03: Review Discovered Products (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ING-03 |
| | 1.2 Name | Review Discovered Products |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to review products found by the scraper that could not be matched to the existing catalog, and approve or dismiss them. |
| | 3.2 Actors | Admin, Staff (via approval) |
| | 3.3 Pre-condition | The user has admin role. At least one discovered_products record exists with status = pending. |
| | 3.4 Trigger | The admin opens the Discovered Products review queue on the Admin Dashboard. |
| | 3.5 Post-condition | Each reviewed product is marked as approved or dismissed. |
| | 3.6 Results | Approved products are added to the catalog; dismissed products are archived. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the review queue. \| 1.1 System returns all discovered_products records with status = pending, including raw name, price, unit, image, and matched candidate suggestion. |
| | | 2. Admin approves a product. \| 2.1 System links the discovered product to the matched catalog product or creates a new product entry. |
| | | \| 2.2 System updates the discovered_products status to approved. |
| | | 3. Admin dismisses a product. \| 3.1 System updates the discovered_products status to dismissed. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No pending discovered products exist. \| 1.1 System returns an empty queue with message: "No products pending review." |

---

## UC-IMPORT-01: Upload OpenDOSM Government Price Data (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-IMPORT-01 |
| | 1.2 Name | Upload OpenDOSM Government Price Data |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to upload government parquet price data files for processing into the price history database. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. A valid pricecatcher parquet file has been downloaded from the OpenDOSM portal. |
| | 3.4 Trigger | The admin uploads a parquet file on the Data Import screen. |
| | 3.5 Post-condition | The parquet file is stored and an import job is queued. |
| | 3.6 Results | Government price data is staged in opendosm_prices ready for matching and import. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin uploads a pricecatcher parquet file. \| 1.1 System saves the file to the upload directory. |
| | | \| 1.2 System creates an opendosm_imports record and enqueues an opendosm-pricecatcher job. |
| | | \| 1.3 Processor streams rows in 1 000-row batches, inserting into opendosm_prices and updating rows_read / rows_loaded / rows_rejected. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Admin uploads a non-parquet file. \| 1.1 System returns 400: "Invalid file format. Expected .parquet." |
| | | 2. Same batch re-uploaded. \| 2.1 System detects duplicate source_batch_id and skips already-imported rows. |

---

## UC-IMPORT-02: Review and Approve Product Mappings (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-IMPORT-02 |
| | 1.2 Name | Review and Approve Product Mappings |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to review auto-generated fuzzy mappings between government Malay item names and English catalog products, and approve or reject each mapping before price import. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. The matching pipeline has been run and product_opendosm_mappings records with status = pending_review exist. |
| | 3.4 Trigger | The admin opens the Mapping Review queue on the Data Import screen. |
| | 3.5 Post-condition | Each mapping is marked as approved or rejected. |
| | 3.6 Results | Only approved mappings are used during price history import, ensuring data accuracy. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the Mapping Review queue. \| 1.1 System returns all product_opendosm_mappings with status = pending_review, showing government item name, matched product, and confidence score. |
| | | 2. Admin approves a mapping. \| 2.1 System updates mapping status to approved and records mapped_by = human_approved. |
| | | 3. Admin rejects a mapping. \| 3.1 System updates mapping status to rejected. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No pending mappings exist. \| 1.1 System returns empty queue: "No mappings pending review." |

---

## UC-IMPORT-03: Run Price Import Pipeline (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-IMPORT-03 |
| | 1.2 Name | Run Price Import Pipeline |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to trigger the full OpenDOSM import pipeline (match + price import) or individual stages after reviewing mappings. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | Parquet data has been uploaded (UC-IMPORT-01) and mappings have been reviewed (UC-IMPORT-02). |
| | 3.4 Trigger | The admin taps "Run Pipeline" on the Data Import screen. |
| | 3.5 Post-condition | Approved government price records are written to price_histories with source = opendosm. |
| | 3.6 Results | Historical government prices are available for forecast training and consumer price history display. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin taps "Run Pipeline". \| 1.1 System enqueues an opendosm-pipeline job (match → price import in sequence). |
| | | \| 1.2 Matching stage runs fuzzy pg_trgm matching; mappings are created or updated. |
| | | \| 1.3 Price import stage reads only approved mappings and writes price_histories records tagged with source = opendosm and source_batch_id. |
| | | \| 1.4 Job completes; import record is updated with final rows_loaded count. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No approved mappings exist yet. \| 1.1 System skips price import stage and returns: "No approved mappings found — review mappings first." |

---

## UC-IMPORT-04: View Import History (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-IMPORT-04 |
| | 1.2 Name | View Import History |
| **Mgmt.** | 2.1 Priority | Low |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to view a history of all OpenDOSM import batches, including status, row counts, and error summaries. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. |
| | 3.4 Trigger | The admin opens the Import History screen. |
| | 3.5 Post-condition | A list of import records is returned. |
| | 3.6 Results | The admin can audit all past imports and identify failed batches for re-processing. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the Import History screen. \| 1.1 System queries opendosm_imports ordered by uploaded_at descending. |
| | | \| 1.2 System returns each record's file name, status, rows_read, rows_loaded, rows_rejected, started_at, finished_at, and error_summary. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No imports have been performed yet. \| 1.1 System returns an empty list. |

---

## UC-FCST-01: Trigger Forecast Job (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-FCST-01 |
| | 1.2 Name | Trigger Forecast Job |
| **Mgmt.** | 2.1 Priority | High |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to manually trigger a price forecasting job that trains Prophet models and generates 7/14/30-day predictions for all eligible products. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. The forecast worker is running. No forecast job is already in progress. |
| | 3.4 Trigger | The admin taps "Run Forecast" on the Admin Dashboard. |
| | 3.5 Post-condition | A forecast-manual job is enqueued and the Python worker begins processing. |
| | 3.6 Results | Predictions for all products with sufficient data (≥ 5 data points) are generated and stored. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin taps "Run Forecast". \| 1.1 System validates admin role and enqueues a forecast-manual job in BullMQ. |
| | | \| 1.2 Python worker begins processing: extracts daily median prices per product, classifies data tier, trains Prophet models, generates predictions. |
| | | \| 1.3 Worker reports progress (0–100%) back to the dashboard. |
| | | \| 1.4 Predictions are written to price_predictions atomically (DELETE-then-INSERT per product). |
| | | \| 1.5 Job status updates to "completed". |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. A product fails model training. \| 1.1 System logs the error to job_logs, skips the product, and continues with remaining products. |

---

## UC-FCST-02: Stop Running Forecast Job (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-FCST-02 |
| | 1.2 Name | Stop Running Forecast Job |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to gracefully stop a forecast job that is currently running, without corrupting predictions already written. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. A forecast job is currently in running status. |
| | 3.4 Trigger | The admin taps "Stop Forecast Job" on the Admin Dashboard. |
| | 3.5 Post-condition | A stop request is set in Redis; the Python worker detects it at the next checkpoint and exits cleanly. |
| | 3.6 Results | The job stops without corrupting predictions that were already committed. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin taps "Stop Forecast Job". \| 1.1 System sets a Redis key `jobs:stop-request:forecast:{jobId}` with a 1-hour TTL. |
| | | \| 1.2 Python worker checks the key at its next checkpoint (3 checkpoints total). |
| | | \| 1.3 Worker raises StopRequestedError and exits. |
| | | \| 1.4 job_runs status is updated to "stopped". |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Forecast job finishes before the stop request is detected. \| 1.1 System ignores the stop request; job status remains "completed". |

---

## UC-JOBS-01: View Job Runs (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-JOBS-01 |
| | 1.2 Name | View Job Runs |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Low |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to view the history and current status of all background job runs across all queues. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. |
| | 3.4 Trigger | The admin opens the Job Runs screen on the Admin Dashboard. |
| | 3.5 Post-condition | A list of job run records is returned. |
| | 3.6 Results | The admin can monitor job progress, diagnose failures, and review durations. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the Job Runs screen. \| 1.1 System queries job_runs ordered by started_at descending. |
| | | \| 1.2 System returns each record's job name, type, trigger type, queue, status, started_at, finished_at, duration_ms, and error_summary. |
| | | 2. Admin taps a specific job run. \| 2.1 System returns full detail including error_stack and associated job_logs entries. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No job runs exist yet. \| 1.1 System returns an empty list. |

---

## UC-ADMIN-01: View Queue Statistics (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ADMIN-01 |
| | 1.2 Name | View Queue Statistics |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to monitor the health of all four BullMQ queues (import, ingestion, alert, forecast) including waiting, active, completed, and failed job counts. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. Redis is reachable. |
| | 3.4 Trigger | The admin opens the Queue Stats section of the Admin Dashboard. |
| | 3.5 Post-condition | Current queue statistics are returned. |
| | 3.6 Results | The admin has a real-time view of queue health and can identify backlogs or failures. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the Queue Stats section. \| 1.1 System queries BullMQ for waiting, active, completed, failed, and delayed job counts per queue. |
| | | \| 1.2 System returns stats for all four queues: import, ingestion, alert, forecast. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. Redis is unreachable. \| 1.1 System returns a degraded health status: "Queue stats unavailable — Redis connection failed." |

---

## UC-ADMIN-02: View Audit Logs (Admin)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ADMIN-02 |
| | 1.2 Name | View Audit Logs |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | Medium |
| **Use Case Definition** | 3.1 Short Description | Allows an admin to view an immutable trail of all sensitive system actions, including who performed the action, when, and what changed. |
| | 3.2 Actors | Admin |
| | 3.3 Pre-condition | The user has admin role. |
| | 3.4 Trigger | The admin opens the Audit Logs screen. |
| | 3.5 Post-condition | A paginated list of audit log entries is returned. |
| | 3.6 Results | The admin can trace any sensitive change back to a specific user and timestamp. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Admin opens the Audit Logs screen. \| 1.1 System queries audit_logs ordered by created_at descending. |
| | | \| 1.2 System returns each entry's action type, actor (user), entity type, entity ID, before snapshot, after snapshot, and timestamp. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No audit logs exist yet. \| 1.1 System returns an empty list. |

---

## UC-ADMIN-03: Manage Approval Requests (Manager)

| No. | Section | Description |
|---|---|---|
| **ID** | 1.1 Identifier | UC-ADMIN-03 |
| | 1.2 Name | Manage Approval Requests |
| **Mgmt.** | 2.1 Priority | Medium |
| | 2.2 Criticality | High |
| **Use Case Definition** | 3.1 Short Description | Allows a manager to review pending approval requests submitted by staff for sensitive operations, and approve or reject them. |
| | 3.2 Actors | Manager, Admin |
| | 3.3 Pre-condition | The user has manager or admin role. At least one approval request exists with pending status. |
| | 3.4 Trigger | The manager opens the Approval Requests screen. |
| | 3.5 Post-condition | The approval request is marked as approved or rejected; if approved, the deferred action is executed. |
| | 3.6 Results | The requested action is either carried out or blocked, with the outcome recorded. |
| | 3.7 Main Scenario | **Actor** \| **System** |
| | | 1. Manager opens Approval Requests. \| 1.1 System returns all pending approval requests with requester identity, action type, and requested payload. |
| | | 2. Manager approves a request. \| 2.1 System executes the deferred action (e.g., product deletion, ingestion trigger). |
| | | \| 2.2 System marks the request as approved, recording the approver and timestamp. |
| | | 3. Manager rejects a request. \| 3.1 System marks the request as rejected without executing the action. |
| | 3.8 Exception Scenario | **Actor** \| **System** |
| | | 1. No pending approval requests exist. \| 1.1 System returns empty list: "No requests pending approval." |
