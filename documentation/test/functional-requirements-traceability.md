# 1.4.7 Functional Requirements Traceability Matrix

This matrix maps each functional requirement to the concrete implementation artefact that satisfies it — API endpoints, BullMQ queues, database tables, or background processors. It is intended as a pointer for test engineers and auditors; the requirements themselves (in [functional-requirements-by-module.md](functional-requirements-by-module.md)) remain implementation-agnostic.

## 1.4.7.1 Profile Management

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-PM-UR-01 | `POST /auth/send-verification-code` | Redis (code store, 10 min TTL); Nodemailer (SMTP delivery) |
| FR-PM-UR-02 | `POST /auth/verify-code` | Redis (hashed code comparison) |
| FR-PM-UR-03 | `POST /auth/register` | bcrypt (password hashing, 12 rounds); `users` table |
| FR-PM-UR-04 | `POST /auth/register` | `users.email` unique constraint |
| FR-PM-UR-05 | `POST /auth/login` | `@nestjs/jwt`; access token (900 s), refresh token (604 800 s) |
| FR-PM-AR-01 | `POST /auth/forgot-password` | SHA-256 token hashing; Nodemailer (SMTP delivery) |
| FR-PM-AR-02 | `POST /auth/forgot-password` | Generic success response in `AuthService.forgotPassword` |
| FR-PM-AR-03 | `POST /auth/reset-password` | bcrypt (password rehash); token nullification |
| FR-PM-AR-04 | `POST /auth/reset-password` | Token expiry and hash comparison |

## 1.4.7.2 Price Management

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-PR-PC-01 | `GET /carts/:id/compare` | `CartItemsService.compareCart` |
| FR-PR-PC-02 | `GET /carts/:id/compare` | `StoresService.findNearby` (haversine distance) |
| FR-PR-PC-03 | `GET /carts/:id/compare` | Power-set subset generation in `CartItemsService` |
| FR-PR-PC-04 | `GET /carts/:id/compare` | Line-item assignment logic |
| FR-PR-PH-01 | `GET /price-histories` | `PriceHistoriesService.findAll` |
| FR-PR-PH-02 | `GET /price-histories/daily` | Daily aggregation query |
| FR-PR-PH-03 | `POST /price-histories/batch` | Drizzle transactional batch insert |
| FR-PR-PH-04 | `POST /price-histories`, `DELETE /price-histories/:id` | `RolesGuard` (staff+) |
| FR-PR-PP-01 | `POST /price-predictions/forecast/trigger` | BullMQ `forecast` queue; `apps/forecast` Python worker |
| FR-PR-PP-02 | `POST /price-predictions/forecast/trigger` | `ApprovalRequestsService`; `approval_requests` table |
| FR-PR-PP-03 | `GET /price-predictions/product/:productId/latest` | `PricePredictionsService.findLatest` |
| FR-PR-PP-04 | `GET /price-predictions/product/:productId/horizon/:horizonDays` | `PricePredictionsService.findByHorizon` |
| FR-PR-PP-05 | `POST /price-predictions/forecast/stop` | Redis key `jobs:stop-request:forecast:{jobId}` |
| FR-PR-PA-01 | `POST /alerts/rules` | `alert_rules` table |
| FR-PR-PA-02 | `POST /alerts/rules` | Active-rule count check in `AlertRulesService` |
| FR-PR-PA-03 | (Background) | `IngestionService` → `AlertCheckerService` → BullMQ `alert` queue |
| FR-PR-PA-04 | (Background) | `AlertProcessor` cooldown evaluation; `alert_events` with status `SUPPRESSED` |
| FR-PR-PA-05 | (Background) | `AlertProcessor`; Firebase Admin FCM; `alert_events` with status `SENT` |
| FR-PR-PA-06 | `GET /alerts/rules/:ruleId/events` | `AlertEventsService.findByRule` |

## 1.4.7.3 Cart Management

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-CM-VC-01 | `POST /carts` | `CartsService.getOrCreate` |
| FR-CM-VC-02 | `POST /carts/:cartId/items` | `CartItemsService.addItem` |
| FR-CM-VC-03 | `PATCH /carts/:cartId/items/:itemId` | `CartItemsService.updateQuantity` |
| FR-CM-VC-04 | `DELETE /carts/:cartId/items/:itemId` | `CartItemsService.removeItem` |
| FR-CM-VC-05 | `DELETE /carts/:cartId/items` | `CartItemsService.clearCart` |
| FR-CM-VC-06 | All cart routes | Ownership check in `CartsService` |
| FR-CM-TC-01 | `GET /carts/:id/compare` | Total-cost computation in `CartItemsService` |
| FR-CM-TC-02 | `GET /carts/:id/compare` | `cheapest` option ranking logic |
| FR-CM-TC-03 | `GET /carts/:id/compare` | `fewest_stops` option ranking logic |
| FR-CM-TC-04 | `GET /carts/:id/compare` | Multi-tag option labelling |
| FR-CM-GD-01 | `GET /carts/:id/compare` | `StoresService.findNearby` (haversine) |
| FR-CM-GD-02 | `GET /carts/:id/compare` | `nearest` option ranking logic |
| FR-CM-GD-03 | `GET /carts/:id/compare` | Branch collapse in supermarket subset generation |

## 1.4.7.4 Financial Aid Management

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-FA-EI-01 | `GET /aid/programs/:programId/products` | `AidEligibilityService.listProducts` |
| FR-FA-EI-02 | `GET /aid/programs/:programId/eligible-categories` | `AidEligibilityService.listEligibleCategories` |
| FR-FA-EI-03 | `POST /aid/programs/:programId/products` | `aid_product_eligibility` unique constraint (program, product) |
| FR-FA-SG-01 | `POST /aid/programs/:programId/product-recommendations` | `SaraRecommendationService` |
| FR-FA-SG-02 | `POST /aid/programs/:programId/product-recommendations` | Eligibility filter in recommendation query |
| FR-FA-SG-03 | `POST /aid/programs/:programId/product-recommendations` | Reasoning assembly in `SaraRecommendationService` |
| FR-FA-SL-01 | `GET /aid/programs/:programId/supermarkets` | `AidEligibilityService.listSupermarkets` |
| FR-FA-SL-02 | `POST /aid/programs/:programId/supermarkets` | `aid_supermarket_eligibility` unique constraint (program, supermarket) |
| FR-FA-SL-03 | `GET /aid/programs/:programId/supermarkets` | `expiresAt` filter with `includeExpired` query parameter |

## 1.4.7.5 Spendings Analytic Dashboard

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-SA-SV-01 | `GET /spending/analytics/monthly` | `SpendingAnalyticsService.monthlySummary` |
| FR-SA-SV-02 | All `/spending/analytics/*` | Redis cache (5 min TTL) |
| FR-SA-SV-03 | `SpendingService` write paths | Cache eviction hook in write handlers |
| FR-SA-SN-01 | `GET /spending/analytics/by-category` | `SpendingAnalyticsService.byCategory` |
| FR-SA-SN-02 | `GET /spending/analytics/by-store` | `SpendingAnalyticsService.byStore` |
| FR-SA-SN-03 | `GET /spending/analytics/trends` | `SpendingAnalyticsService.trends` |
| FR-SA-SN-04 | All `/spending/analytics/*` | `RolesGuard` + `userId` query parameter handling |
| FR-SA-SR-01 | `GET /spending/recommendations` | `RecommendationsService.generate` |
| FR-SA-SR-02 | `GET /spending/recommendations` | 30-day spending window query |
| FR-SA-SR-03 | `GET /spending/recommendations` | Redis cache (10 min TTL) |
| FR-SA-SR-04 | `GET /spending/recommendations` | `Promise.allSettled` over generator functions |

## 1.4.7.6 Administrative Management

| Requirement ID | Primary Implementation | Supporting Components |
| --- | --- | --- |
| FR-AM-HM-01 | `GET /health` | Public route (no `JwtAuthGuard`) |
| FR-AM-HM-02 | `GET /health` | `HealthService` — database ping, Redis ping, BullMQ queue counts |
| FR-AM-HM-03 | `GET /health` | Status aggregation in `HealthService` |
| FR-AM-HM-04 | `GET /health` | `process.uptime()` reporting |
| FR-AM-IE-01 | `POST`, `PATCH`, `DELETE /aid/programs/:programId/products/*` | `RolesGuard` (staff+) |
| FR-AM-IE-02 | `POST`, `PATCH`, `DELETE /aid/programs/:programId/products/*` | `ApprovalRequestsService`; `approval_requests` table |
| FR-AM-IE-03 | `POST /aid/programs/:programId/sync/sara` | MyKasih API client; batch upsert |
| FR-AM-IE-04 | `POST /aid/programs/:programId/sync/sara` | Summary payload `{totalProducts, checked, eligible, ineligible, errors, durationMs}` |
| FR-AM-IE-05 | All eligibility mutation routes | `AuditInterceptor`; `audit_logs` table |
| FR-AM-SE-01 | `POST`, `PATCH`, `DELETE /aid/programs/:programId/supermarkets/*` | `RolesGuard` (staff+) |
| FR-AM-SE-02 | `POST`, `PATCH`, `DELETE /aid/programs/:programId/supermarkets/*` | `ApprovalRequestsService`; `approval_requests` table |
| FR-AM-SE-03 | `POST`, `PATCH /aid/programs/:programId/supermarkets/*` | `expiresAt` column on `aid_supermarket_eligibility` |
| FR-AM-SE-04 | All supermarket eligibility mutation routes | `AuditInterceptor`; `audit_logs` table |
