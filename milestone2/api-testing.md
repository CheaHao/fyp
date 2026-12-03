# 2.1.2 API Testing

API testing is the process of ensuring that Application Programming Interfaces (APIs) work effectively, perform reliably, and have adequate security (Postman, 2025). Appropriate data flow between systems and expected service responses under various conditions are guaranteed by efficient API testing. It is critical for building software that is reliable and effective.

Since ValueTrack follows a backend-centric architecture where the NestJS API performs all data processing, persistence and business logic, API testing covers the full set of operations consumed by the mobile application and the admin web platform, including authentication, product search, pricing, cart comparison, price alerts, spending analytics, financial aid eligibility and administrative job control.

_Table: API Endpoints_

| Endpoint | Description | Method | Expected Response | Status |
|---|---|---|---|---|
| '/api/v1/auth/register' | Create a new consumer account | POST | 201 Created | Pass |
| '/api/v1/auth/login' | Sign in into the account | POST | 200 OK | Pass |
| '/api/v1/auth/refresh' | Refresh an expired access token | POST | 200 OK | Pass |
| '/api/v1/auth/profile' | Retrieve the authenticated user's profile | GET | 200 OK | Pass |
| '/api/v1/auth/forgot-password' | Send a password reset link to the registered email | POST | 200 OK | Pass |
| '/api/v1/auth/reset-password' | Set a new password using a reset token | POST | 200 OK | Pass |
| '/api/v1/search/products' | Search products by keyword, category and price range | GET | 200 OK | Pass |
| '/api/v1/price-histories/daily' | Retrieve daily aggregated price history for a product | GET | 200 OK | Pass |
| '/api/v1/price-predictions/product/{productId}/latest' | Retrieve the latest price prediction for a product | GET | 200 OK | Pass |
| '/api/v1/alerts/rules' | Create a price alert rule with a target price | POST | 201 Created | Pass |
| '/api/v1/alerts/rules' | List the user's price alert rules | GET | 200 OK | Pass |
| '/api/v1/alerts/rules/{ruleId}/events' | List triggered alert events for a rule | GET | 200 OK | Pass |
| '/api/v1/carts' | Get or create the user's shopping cart | POST | 201 Created | Pass |
| '/api/v1/carts/{id}/items' | Add a product into the cart | POST | 201 Created | Pass |
| '/api/v1/carts/{id}/items/{itemId}' | Update the quantity of a cart item | PATCH | 200 OK | Pass |
| '/api/v1/carts/{id}/items/{itemId}' | Remove an item from the cart | DELETE | 200 OK | Pass |
| '/api/v1/carts/{id}/compare' | Compare total cart cost across nearby retailers | GET | 200 OK | Pass |
| '/api/v1/carts/{id}/check-availability' | Check product availability at nearby stores | POST | 200 OK | Pass |
| '/api/v1/stores' | List supermarket store locations | GET | 200 OK | Pass |
| '/api/v1/spending' | Record a spending transaction with items | POST | 201 Created | Pass |
| '/api/v1/spending/analytics/monthly' | Retrieve monthly spending summary | GET | 200 OK | Pass |
| '/api/v1/spending/analytics/by-category' | Retrieve spending breakdown by category | GET | 200 OK | Pass |
| '/api/v1/spending/analytics/by-store' | Retrieve spending breakdown by store | GET | 200 OK | Pass |
| '/api/v1/spending/recommendations' | Retrieve personalized money-saving recommendations | GET | 200 OK | Pass |
| '/api/v1/aid/programs/{programId}/products' | List grocery items eligible under an aid program | GET | 200 OK | Pass |
| '/api/v1/aid/programs/{programId}/supermarkets' | List supermarkets approved as aid partner stores | GET | 200 OK | Pass |
| '/api/v1/aid/programs/{programId}/product-recommendations' | Generate a budget-constrained eligible product basket | POST | 200 OK | Pass |
| '/api/v1/aid/programs/{programId}/products' | Mark a product as eligible under an aid program (admin) | POST | 201 Created | Pass |
| '/api/v1/aid/programs/{programId}/supermarkets' | Mark a supermarket as an aid partner store (admin) | POST | 201 Created | Pass |
| '/api/v1/ingestion/trigger' | Trigger a web scraping job for retailer prices (admin) | POST | 201 Created | Pass |
| '/api/v1/imports/opendosm/pricecatcher' | Upload an OpenDOSM pricecatcher file for import (admin) | POST | 201 Created | Pass |
| '/api/v1/jobs' | List background job runs with status filters (admin) | GET | 200 OK | Pass |
| '/api/v1/health' | Check database, Redis and queue health status | GET | 200 OK | Pass |
