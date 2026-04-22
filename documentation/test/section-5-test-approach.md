# 5.0 Test Approach / Test Strategy

This section describes the overall approach used to verify the ValueTrack platform. The strategy combines white-box and black-box techniques across three test levels (Unit, Integration, System) as defined in section 3.0.

## 5.1 Strategy Overview

| Dimension | Approach |
| --- | --- |
| Primary methodology | Risk-based testing — critical user journeys and security controls receive the deepest coverage |
| Test levels | Unit, Integration, System (see section 3.0 for level definitions) |
| Test basis | Functional Requirements (section 1.4), Quality Requirements (section 1.5), and the traceability matrix (section 1.4.7) |
| Automation policy | All Unit and Integration tests are automated in CI; System tests are automated for critical paths and manual for exploratory coverage |
| Defect policy | Severity and priority assigned on discovery; Critical defects block release |
| Environment | Local Docker Compose stack; disposable PostgreSQL and Redis per suite run |

---

## 5.2 Test Design Techniques for White-Box Testing

**White-box testing** (also called structural, glass-box, or clear-box testing) designs test cases with full visibility into the code — the source files, control flow, data structures, and state machines are all known. The tester asks *"have I exercised every line, branch, and path that the implementation can take?"* rather than *"does the system produce the right answer for this input?"* These techniques apply primarily at the **Unit** and **Integration** levels, where individual functions and services can be inspected directly.

The goal of white-box testing is **structural coverage** — demonstrating that every element of the implementation has been reached by at least one test. Low structural coverage means some code paths are effectively unverified and may ship with undetected defects. White-box techniques are most effective at catching implementation bugs that black-box tests cannot see: dead code, unreachable branches, off-by-one loop errors, incorrect boolean short-circuiting, and uninitialised state.

### Techniques Applied

| Technique | Purpose | Applied To |
| --- | --- | --- |
| **Statement coverage** | Ensure every executable line in core services is exercised at least once. Detects dead code and untouched branches | All services in `apps/api/src/modules/**/services/*.ts` |
| **Branch (decision) coverage** | Ensure every `if` / `else` / `switch` branch is exercised. Stronger than statement coverage — both sides of each decision must be hit | Ranking and tie-break logic in `CartItemsService.compareCart`; alert direction logic in `AlertProcessor` |
| **Condition coverage** | Ensure each boolean sub-expression independently evaluates to both true and false. Catches subtle short-circuit evaluation bugs (e.g. `a && b` where `b` is never evaluated because `a` is always true in tests) | Guards, cooldown window checks, approval-workflow role checks |
| **Path coverage** | Exercise independent end-to-end paths through a function rather than just individual branches. More thorough than branch coverage for functions with nested conditionals | `SaraRecommendationService` budget-constrained recommendation algorithm; subset-fulfilment evaluator |
| **Loop testing** | Exercise zero, one, and many iterations of every loop. Targets the classic off-by-one and empty-collection bugs | Power-set subset generation; batch insert of price history; forecast training batching |
| **Data-flow coverage** | Trace each variable from its definition (assignment) to every use, confirming no stale, unused, or use-before-define patterns | Cache-key assembly and invalidation in `SpendingAnalyticsService` |
| **Mutation testing (spot)** | Seed deliberate faults into critical modules (e.g. flip a `>` to `<`) and re-run the test suite. A strong suite should fail; surviving mutants reveal weak test cases | Authentication service, approval workflow, cart ranking logic |
| **Static analysis** | Catch defects without executing code — unreachable branches, unused variables, nullable dereferences, type mismatches | ESLint with `@typescript-eslint` strict rules; TypeScript `strict` mode; dependency audit in CI |

### When White-Box Testing Is Most Valuable

- **Algorithm-heavy code**: ranking, scoring, recommendation, forecasting loops — where a single incorrect branch changes results silently.
- **Security-critical paths**: guards, role checks, token validation — every branch must be proven reachable and correct.
- **Complex conditionals**: approval workflow rules, cooldown arithmetic — where condition coverage catches short-circuit bugs that black-box tests miss.
- **Measuring test completeness**: coverage numbers tell us objectively whether the suite actually exercises the code we think it does.

### Limitations

White-box tests can only verify that *the code does what the code does* — they cannot detect missing requirements (a feature that was never implemented has no code to cover) or specification bugs. High structural coverage is necessary but not sufficient; it must be paired with black-box tests derived from requirements.

### Coverage Target

**> 80 % line and branch coverage** on core API services and BullMQ processors, as stated in the Master Test Plan section 2.2. Critical paths (authentication, price comparison ranking, alert cooldown, approval workflow) target **100 %** branch coverage.

---

## 5.3 Test Design Techniques for Black-Box Testing

**Black-box testing** (also called specification-based, behavioural, or functional testing) designs test cases without looking at the implementation at all. The tester treats the system as an opaque box with inputs and observable outputs, and asks *"does the system behave according to its specification?"* Test cases are derived from functional and quality requirements, use cases, API contracts, and user stories — not from source code. These techniques apply at all three test levels and are the default approach for **System** tests, where the internals are legitimately hidden behind the user-facing interface.

The goal of black-box testing is **behavioural coverage** — demonstrating that the system meets its specified behaviour across the full range of valid and invalid inputs. Black-box tests are **implementation-agnostic**: they survive refactors, rewrites, and technology changes as long as the observable behaviour stays the same. They are also the most realistic representation of how real users exercise the system, which makes them uniquely good at catching requirements-level defects.

### Techniques Applied

| Technique | Purpose | Example Application |
| --- | --- | --- |
| **Equivalence partitioning** | Divide the input domain into classes that should behave identically and pick one representative per class. Dramatically reduces the number of test cases without sacrificing coverage of behaviour classes | Password length classes (<8, 8–72, >72 characters); quantity classes (≤0, 1–N, > max allowed) |
| **Boundary value analysis** | Test values at and immediately around the edge of each equivalence class. Bugs cluster at boundaries — off-by-one errors, inclusive-vs-exclusive range mistakes, overflow conditions | Alert rule count at 9, 10, 11; forecast horizon at 0, 1, 90, 91 days; pagination at page 0, 1, last, last+1 |
| **Decision tables** | Enumerate all combinations of conditions and their expected actions for rule-rich logic. Ensures no combination is accidentally untested and exposes ambiguous or contradictory rules | Cart comparison ranking (cheapest / nearest / fewest-stops × tie-break criteria); approval workflow (role × entity × action → approval required?) |
| **State transition testing** | Model the system as a finite state machine and verify valid transitions succeed, invalid transitions are rejected, and state-dependent behaviour is correct | Approval request (`pending` → `approved` / `rejected`); job run (`pending` → `running` → `completed` / `failed`); alert event (`SENT` vs `SUPPRESSED`) |
| **Use-case testing** | Walk through documented user scenarios end-to-end. Validates that the sum of individually correct features produces a coherent user experience | Register → verify email → log in → add to cart → compare prices; staff creates eligibility → manager approves → audit logged |
| **Error guessing** | Leverage tester experience to target plausible failure points that formal techniques may miss. Effective against regression-prone areas and known dangerous corners | Duplicate email registration; expired reset token; malformed JWT; forecast job started twice; cart ownership bypass |
| **Negative testing** | Deliberately submit invalid, malformed, unauthorised, or malicious inputs. Confirms the system rejects them cleanly rather than crashing, corrupting data, or leaking information | Non-owner cart modification; consumer attempting staff action; SQL-injection-shaped strings; missing required fields |
| **Exploratory testing** | Unscripted investigation guided by a charter and a time-box. Complements formal techniques by surfacing issues no one thought to list | Cross-browser checks on web; offline and weak-network behaviour on mobile; race conditions on concurrent cart updates |
| **Contract testing** | Verify that API request/response shapes match the published contract. Detects drift between producer and consumer long before integration tests would | OpenAPI-driven checks against `apps/api` endpoints; DTO validation via class-validator |

### When Black-Box Testing Is Most Valuable

- **Specification conformance**: the only reliable way to check that the system satisfies its requirements — white-box tests can't see requirements.
- **User-visible behaviour**: system-level flows where the internals are legitimately hidden behind the UI or API.
- **Rule-rich features**: approval workflows, ranking algorithms, eligibility rules — where decision tables expose every combination.
- **Regression safety**: black-box tests survive implementation changes, so they pay off repeatedly over the lifetime of the codebase.
- **Cross-role verification**: easy to express "a consumer cannot do X" as a test case without knowing how the guard is wired.

### Limitations

Black-box tests cannot prove that *all the code has been exercised*. A feature can pass every requirement-driven test while leaving half the implementation untouched — dead code, defensive branches never reached, or a subtle condition that only fires under inputs the spec didn't mention. This is why black-box testing is always paired with white-box coverage measurement.

### Coverage Target

Every functional requirement in section 1.4 and every quality requirement in section 1.5 must be covered by at least one black-box test case. Acceptance criteria in each requirement are the direct source of the pass/fail criteria listed in section 6.0.

---

## 5.4 White-Box vs Black-Box: How They Work Together

The two approaches are complementary, not alternatives:

| Question | Technique |
| --- | --- |
| *"Does the system do what the spec says?"* | Black-box |
| *"Have I exercised every line and branch of the code?"* | White-box |
| *"Is this algorithm producing the right ranking?"* | Both — black-box asserts the output, white-box proves every branch was tested |
| *"Does a consumer get blocked from staff endpoints?"* | Black-box (requirement-driven) |
| *"Is the guard's short-circuit evaluation correct?"* | White-box (condition coverage) |
| *"Does registration fail cleanly for an existing email?"* | Black-box (negative test) |
| *"Are all three error branches in the email service reachable?"* | White-box (branch coverage) |

A mature suite uses black-box tests to define *what must work* and white-box coverage metrics to verify that the tests actually reach every part of the implementation that claims to support those behaviours.

---

## 5.5 Test Data Strategy

| Data Class | Approach |
| --- | --- |
| Unit test data | Inline fixtures and factory functions; no external dependencies |
| Integration test data | Seeded into a disposable PostgreSQL instance per suite run; Redis flushed between tests |
| System test data | Synthetic users, products, prices, stores, and aid programs loaded via Drizzle seed scripts |
| Sensitive data | No production data is used; synthetic emails use the `@test.valuetrack.local` domain |
| Retailer data | Scraper responses are recorded as fixtures and replayed; live scraping is excluded from CI |

---

# 6.0 Item Pass/Fail Criteria

Each test case below has a unique ID and a precise pass criterion. A test case is considered **passed** only if **every** part of its criterion holds. Any deviation is a **fail** and must be logged as a defect.

Test case ID format: `TC-<module-code>-NN-<level>` — `U` for Unit, `I` for Integration, `S` for System. Each logical scenario is verified separately at every applicable level because each level has different observable surfaces and therefore different pass criteria. Unit tests observe mocks and return values; integration tests observe HTTP responses and real database/Redis state; system tests observe the end-user interface.

## 6.1 Profile Management (TC-PM)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-PM-01-U | Send verification code to a new email | FR-PM-UR-01 | Unit | 1. `AuthService.sendVerificationCode()` returns success 2. Redis `set` mock invoked with a hashed code and 600 s TTL 3. mailer mock invoked once with the target address |
| TC-PM-01-I | Send verification code to a new email | FR-PM-UR-01 | Integration | 1. `POST /auth/send-verification-code` returns HTTP 200 2. a hashed code key exists in real Redis with TTL ≈ 600 s 3. SMTP stub records one outbound message |
| TC-PM-01-S | Send verification code to a new email | FR-PM-UR-01 | System | 1. User submits the registration form on web/mobile 2. success feedback is shown 3. the verification email is received in the test inbox |
| TC-PM-02-U | Verify a correct verification code within TTL | FR-PM-UR-02 | Unit | `AuthService.verifyCode()` returns success for a code whose hash matches the Redis mock value |
| TC-PM-02-I | Verify a correct verification code within TTL | FR-PM-UR-02 | Integration | 1. `POST /auth/verify-code` returns HTTP 200 2. the verified flag is set in real Redis |
| TC-PM-03-U | Verify an incorrect verification code | FR-PM-UR-02 | Unit | 1. `AuthService.verifyCode()` throws a generic validation error 2. Redis mock state unchanged |
| TC-PM-03-I | Verify an incorrect verification code | FR-PM-UR-02 | Integration | 1. `POST /auth/verify-code` returns HTTP 400 with a generic error body 2. real Redis state unchanged |
| TC-PM-04-U | Verify an expired verification code | FR-PM-UR-02 | Unit | `AuthService.verifyCode()` throws a validation error when the Redis mock returns no code |
| TC-PM-04-I | Verify an expired verification code | FR-PM-UR-02 | Integration | 1. `POST /auth/verify-code` returns HTTP 400 after the TTL elapses 2. no `users` row is created |
| TC-PM-05-U | Register with a verified code | FR-PM-UR-03 | Unit | 1. `AuthService.register()` returns a user object 2. `usersRepository.insert` mock called once with a bcrypt-hashed password 3. Redis `del` mock called for the code key |
| TC-PM-05-I | Register with a verified code | FR-PM-UR-03 | Integration | 1. `POST /auth/register` returns HTTP 201 with user id 2. `users` row persists with a bcrypt hash (cost ≥ 12) 3. code key is absent from real Redis |
| TC-PM-05-S | Register with a verified code | FR-PM-UR-03 | System | 1. User completes the signup form on web/mobile and lands on the authenticated home screen 2. the account exists in the database |
| TC-PM-06-U | Register without verifying the code first | FR-PM-UR-03 | Unit | 1. `AuthService.register()` throws a validation error 2. `usersRepository.insert` mock is never called |
| TC-PM-06-I | Register without verifying the code first | FR-PM-UR-03 | Integration | 1. `POST /auth/register` returns HTTP 400 2. no `users` row is created |
| TC-PM-06-S | Register without verifying the code first | FR-PM-UR-03 | System | 1. The signup form surfaces a validation error and does not navigate away 2. no account is created |
| TC-PM-07-I | Register with an email that already exists | FR-PM-UR-04 | Integration | 1. `POST /auth/register` returns HTTP 409 2. existing `users` row is unchanged 3. no duplicate is created |
| TC-PM-08-U | Log in with valid credentials | FR-PM-UR-05 | Unit | 1. `AuthService.login()` returns an access token and refresh token 2. bcrypt `compare` mock returns `true` 3. JWT sign mock called with the correct role claim |
| TC-PM-08-I | Log in with valid credentials | FR-PM-UR-05 | Integration | 1. `POST /auth/login` returns HTTP 200 2. access token (exp ≤ 15 min) and refresh token (exp ≤ 7 days) present 3. role claim matches the DB row |
| TC-PM-08-S | Log in with valid credentials | FR-PM-UR-05 | System | 1. User logs in on web/mobile and is routed to the authenticated home screen 2. tokens are persisted in secure storage |
| TC-PM-09-U | Log in with an invalid password | FR-PM-UR-05 | Unit | 1. `AuthService.login()` throws a generic auth error 2. no JWT sign call occurs |
| TC-PM-09-I | Log in with an invalid password | FR-PM-UR-05 | Integration | 1. `POST /auth/login` returns HTTP 401 with a generic error body 2. no tokens are issued |
| TC-PM-10-U | Log in with an unknown email | FR-PM-UR-05 | Unit | `AuthService.login()` throws the same generic auth error as TC-PM-09-U (no branch-specific leak) |
| TC-PM-10-I | Log in with an unknown email | FR-PM-UR-05 | Integration | `POST /auth/login` returns HTTP 401 with the same body as TC-PM-09-I |
| TC-PM-11-U | Request password reset for a known email | FR-PM-AR-01 | Unit | 1. `AuthService.forgotPassword()` returns success 2. `usersRepository.update` mock called with SHA-256 `resetTokenHash` and 1 h expiry 3. mailer mock invoked once |
| TC-PM-11-I | Request password reset for a known email | FR-PM-AR-01 | Integration | 1. `POST /auth/forgot-password` returns HTTP 200 2. `resetTokenHash` and `resetTokenExpiresAt` are set on the real `users` row 3. SMTP stub records one reset email |
| TC-PM-11-S | Request password reset for a known email | FR-PM-AR-01 | System | 1. User submits the forgot-password form on web/mobile 2. success message is shown 3. reset email is received |
| TC-PM-12-I | Request password reset for an unknown email | FR-PM-AR-02 | Integration | 1. `POST /auth/forgot-password` returns HTTP 200 with the same body as TC-PM-11-I 2. no user row is mutated 3. no email is dispatched |
| TC-PM-13-U | Reset password with a valid, unexpired token | FR-PM-AR-03 | Unit | 1. `AuthService.resetPassword()` returns success 2. `usersRepository.update` mock called with a new bcrypt hash and null `resetTokenHash` |
| TC-PM-13-I | Reset password with a valid, unexpired token | FR-PM-AR-03 | Integration | 1. `POST /auth/reset-password` returns HTTP 200 2. `users.passwordHash` is updated 3. `resetTokenHash` is null 4. a subsequent `POST /auth/login` with the new password returns HTTP 200 |
| TC-PM-13-S | Reset password with a valid, unexpired token | FR-PM-AR-03 | System | User completes the reset flow from the email link on web/mobile and can log in with the new password |
| TC-PM-14-U | Reset password with an expired token | FR-PM-AR-04 | Unit | 1. `AuthService.resetPassword()` throws a validation error when the expiry timestamp is in the past 2. no update is issued |
| TC-PM-14-I | Reset password with an expired token | FR-PM-AR-04 | Integration | 1. `POST /auth/reset-password` returns HTTP 400 2. password hash is unchanged |
| TC-PM-15-U | Reset password with a tampered token | FR-PM-AR-04 | Unit | `AuthService.resetPassword()` throws a validation error when the hash comparison fails |
| TC-PM-15-I | Reset password with a tampered token | FR-PM-AR-04 | Integration | 1. `POST /auth/reset-password` returns HTTP 400 2. password hash is unchanged |

## 6.2 Price Management (TC-PR)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-PR-01-U | Compare a cart with at least one priced subset | FR-PR-PC-01 | Unit | `CartItemsService.compareCart()` returns up to three option objects tagged `cheapest`, `nearest`, `fewest_stops` for a seeded in-memory cart |
| TC-PR-01-I | Compare a cart with at least one priced subset | FR-PR-PC-01 | Integration | 1. `GET /carts/:id/compare` returns HTTP 200 with up to three labelled options 2. every option includes a full line-item assignment against the seeded stores |
| TC-PR-01-S | Compare a cart with at least one priced subset | FR-PR-PC-01 | System | User views the cart comparison screen on web/mobile and sees three option cards with line-item breakdowns |
| TC-PR-02-U | Compare a cart with no supermarket in radius | FR-PR-PC-02 | Unit | `CartItemsService.compareCart()` returns an empty options array when `StoresService.findNearby` mock returns no stores |
| TC-PR-02-I | Compare a cart with no supermarket in radius | FR-PR-PC-02 | Integration | `GET /carts/:id/compare` returns HTTP 200 with an empty options array and a clear empty-state payload |
| TC-PR-03-U | Compare a cart where no subset can fulfil all items | FR-PR-PC-03 | Unit | Subset evaluator excludes any supermarket subset whose union of products is a proper subset of the cart |
| TC-PR-03-I | Compare a cart where no subset can fulfil all items | FR-PR-PC-03 | Integration | `GET /carts/:id/compare` omits any subset that cannot price every cart item in the seeded scenario |
| TC-PR-04-U | Verify line totals in each option | FR-PR-PC-04 | Unit | For each option object, `totalAmount` equals the sum of `lineTotal`, and each `lineTotal` equals `unitPrice × quantity` |
| TC-PR-04-I | Verify line totals in each option | FR-PR-PC-04 | Integration | Same invariant holds on the response from `GET /carts/:id/compare` against seeded prices |
| TC-PR-05-I | Fetch price history by product and date range | FR-PR-PH-01 | Integration | 1. `GET /price-histories` returns HTTP 200 2. results paginated (default limit 20) 3. every record's `observedAt` falls within the requested range |
| TC-PR-05-S | Fetch price history by product and date range | FR-PR-PH-01 | System | User opens the price history view on web/mobile and sees a chart/table bounded by the selected date range |
| TC-PR-06-I | Fetch daily-aggregated prices | FR-PR-PH-02 | Integration | 1. `GET /price-histories/daily` returns one row per calendar day 2. aggregation matches the mean of raw observations on that day |
| TC-PR-06-S | Fetch daily-aggregated prices | FR-PR-PH-02 | System | User views the daily price chart on web/mobile with one point per day |
| TC-PR-07-I | Bulk-insert price history (happy path) | FR-PR-PH-03 | Integration | 1. `POST /price-histories/batch` returns HTTP 201 2. all rows persist 3. the operation runs in a single transaction (verified via query log) |
| TC-PR-08-I | Bulk-insert price history (one bad row) | FR-PR-PH-03 | Integration | 1. `POST /price-histories/batch` returns HTTP 400 when one row fails validation 2. no rows are persisted (transaction rolled back) |
| TC-PR-09-I | Consumer attempts to write price history | FR-PR-PH-04 | Integration | 1. `POST /price-histories` with a consumer token returns HTTP 403 2. no rows are written |
| TC-PR-10-I | Manager triggers a forecast run | FR-PR-PP-01 | Integration | 1. `POST /price-predictions/forecast/trigger` with a manager token returns HTTP 202 with a job id 2. a BullMQ job exists on the `forecast` queue |
| TC-PR-10-S | Manager triggers a forecast run | FR-PR-PP-01 | System | 1. Manager clicks "Run forecast" on the web admin 2. a confirmation with job id is shown and predictions appear after the run completes |
| TC-PR-11-I | Staff triggers a forecast run | FR-PR-PP-02 | Integration | 1. `POST /price-predictions/forecast/trigger` with a staff token returns HTTP 202 2. `approval_requests` row is created with status `pending` 3. no BullMQ job is enqueued |
| TC-PR-11-S | Staff triggers a forecast run | FR-PR-PP-02 | System | 1. Staff triggers a forecast on the web admin 2. UI shows "pending manager approval" and no job runs until approved |
| TC-PR-12-I | Retrieve latest prediction for a product | FR-PR-PP-03 | Integration | `GET /price-predictions/product/:id/latest` returns HTTP 200 with predicted price, confidence bounds, horizon, and model type |
| TC-PR-12-S | Retrieve latest prediction for a product | FR-PR-PP-03 | System | User views the product detail screen on web/mobile and sees the latest forecast |
| TC-PR-13-I | Retrieve prediction for specific horizon | FR-PR-PP-04 | Integration | 1. `GET /price-predictions/product/:id/horizon/:days` returns HTTP 200 2. returned record's `horizonDays` equals the requested value |
| TC-PR-13-S | Retrieve prediction for specific horizon | FR-PR-PP-04 | System | User selects a horizon on the forecast chart and the chart updates to show that horizon |
| TC-PR-14-I | Stop an in-progress forecast run | FR-PR-PP-05 | Integration | 1. `POST /price-predictions/forecast/stop` writes the stop-request key to Redis 2. the Python worker terminates cleanly at the next checkpoint |
| TC-PR-15-U | Create an alert rule | FR-PR-PA-01 | Unit | `AlertRulesService.create()` returns a rule object with direction, target price, and default cooldown 1440 minutes |
| TC-PR-15-I | Create an alert rule | FR-PR-PA-01 | Integration | 1. `POST /alerts/rules` returns HTTP 201 2. `alert_rules` row persists with the supplied fields and default cooldown |
| TC-PR-15-S | Create an alert rule | FR-PR-PA-01 | System | 1. User creates an alert from the product detail screen on web/mobile 2. the rule appears in the alerts list |
| TC-PR-16-I | Create an 11th active alert rule | FR-PR-PA-02 | Integration | 1. `POST /alerts/rules` returns HTTP 400 when 10 rules are already active 2. count remains at 10 |
| TC-PR-17-I | Record a price that matches an active rule | FR-PR-PA-03 | Integration | Ingesting a matching price enqueues a `check-price` job on the `alert` queue for the affected product |
| TC-PR-17-S | Record a price that matches an active rule | FR-PR-PA-03 | System | An ingestion run that matches a user's rule results in the user receiving a push notification on the device |
| TC-PR-18-U | Trigger an alert within the cooldown window | FR-PR-PA-04 | Unit | 1. `AlertProcessor.evaluate()` marks the event as `SUPPRESSED` when the last sent timestamp is inside the cooldown window 2. FCM mock is not called |
| TC-PR-18-I | Trigger an alert within the cooldown window | FR-PR-PA-04 | Integration | 1. Processing a matching price creates an `alert_events` row with status `SUPPRESSED` 2. no FCM message is dispatched |
| TC-PR-19-I | Trigger an alert outside the cooldown window | FR-PR-PA-05 | Integration | 1. Processing a matching price creates an `alert_events` row with status `SENT` 2. FCM stub records a message for every device token of the user |
| TC-PR-19-S | Trigger an alert outside the cooldown window | FR-PR-PA-05 | System | The user's mobile device receives the push notification and an in-app entry appears in the alerts feed |
| TC-PR-20-I | Fetch event history for an alert rule | FR-PR-PA-06 | Integration | 1. `GET /alerts/rules/:ruleId/events` returns HTTP 200 with paginated events 2. a consumer cannot see another user's rule events (HTTP 403 or filtered empty) |
| TC-PR-20-S | Fetch event history for an alert rule | FR-PR-PA-06 | System | User opens the alert history screen on web/mobile and sees only their own events |

## 6.3 Cart Management (TC-CM)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-CM-01-I | First-time cart retrieval creates a cart | FR-CM-VC-01 | Integration | 1. `POST /carts` returns HTTP 200 2. exactly one `carts` row exists for the user |
| TC-CM-01-S | First-time cart retrieval creates a cart | FR-CM-VC-01 | System | User opens the cart screen on web/mobile for the first time and sees an empty cart |
| TC-CM-02-I | Subsequent cart retrieval returns the same cart | FR-CM-VC-01 | Integration | 1. `POST /carts` returns HTTP 200 2. returned cart id matches the id returned by TC-CM-01-I |
| TC-CM-02-S | Subsequent cart retrieval returns the same cart | FR-CM-VC-01 | System | User returns to the cart screen and the previously added items are still visible |
| TC-CM-03-U | Add a valid item to the cart | FR-CM-VC-02 | Unit | `CartItemsService.addItem()` returns the new cart item with the supplied product id and positive quantity |
| TC-CM-03-I | Add a valid item to the cart | FR-CM-VC-02 | Integration | 1. `POST /carts/:id/items` returns HTTP 201 2. `cart_items` row persists with the supplied product and quantity |
| TC-CM-03-S | Add a valid item to the cart | FR-CM-VC-02 | System | User taps "Add to cart" on web/mobile and the item appears in the cart with the chosen quantity |
| TC-CM-04-U | Add an item with quantity 0 | FR-CM-VC-02 | Unit | 1. `CartItemsService.addItem()` throws a validation error 2. repository mock is not called |
| TC-CM-04-I | Add an item with quantity 0 | FR-CM-VC-02 | Integration | 1. `POST /carts/:id/items` returns HTTP 400 2. no row is persisted |
| TC-CM-05-U | Update cart item quantity to a positive value | FR-CM-VC-03 | Unit | `CartItemsService.updateQuantity()` returns the updated item with the new quantity |
| TC-CM-05-I | Update cart item quantity to a positive value | FR-CM-VC-03 | Integration | 1. `PATCH /carts/:id/items/:itemId` returns HTTP 200 2. `cart_items.quantity` is updated in the DB |
| TC-CM-05-S | Update cart item quantity to a positive value | FR-CM-VC-03 | System | User changes the quantity stepper on web/mobile and the displayed total updates accordingly |
| TC-CM-06-U | Update cart item quantity to a negative value | FR-CM-VC-03 | Unit | 1. `CartItemsService.updateQuantity()` throws a validation error 2. no update issued |
| TC-CM-06-I | Update cart item quantity to a negative value | FR-CM-VC-03 | Integration | 1. `PATCH /carts/:id/items/:itemId` returns HTTP 400 2. stored quantity is unchanged |
| TC-CM-07-I | Remove a cart item | FR-CM-VC-04 | Integration | 1. `DELETE /carts/:id/items/:itemId` returns HTTP 200 2. the row is gone from `cart_items` |
| TC-CM-07-S | Remove a cart item | FR-CM-VC-04 | System | User removes an item on web/mobile and the row disappears from the cart list |
| TC-CM-08-I | Clear all cart items | FR-CM-VC-05 | Integration | 1. `DELETE /carts/:id/items` returns HTTP 200 2. no `cart_items` rows remain for the cart |
| TC-CM-09-I | Non-owner attempts to modify a cart | FR-CM-VC-06 | Integration | 1. Any mutating request from a non-owner token returns HTTP 403 2. cart is unchanged |
| TC-CM-10-U | Total cost computation across two stores | FR-CM-TC-01 | Unit | For each option produced by `compareCart()`, the returned `totalAmount` equals the sum of its `lineTotal` values |
| TC-CM-10-I | Total cost computation across two stores | FR-CM-TC-01 | Integration | Same invariant holds on the response from `GET /carts/:id/compare` against seeded multi-store prices |
| TC-CM-10-S | Total cost computation across two stores | FR-CM-TC-01 | System | User views the compare screen and the total displayed for each option matches the sum of its line items |
| TC-CM-11-U | Cheapest option tie-break by fewer stores | FR-CM-TC-02 | Unit | When two candidate subsets tie on total cost, the ranking function selects the subset with fewer stores as `cheapest` |
| TC-CM-11-I | Cheapest option tie-break by fewer stores | FR-CM-TC-02 | Integration | `GET /carts/:id/compare` returns the fewer-store subset as `cheapest` for a scenario with a deliberate cost tie |
| TC-CM-12-U | Fewest-stops option tie-break by lower cost | FR-CM-TC-03 | Unit | When two subsets tie on store count, the ranking function selects the lower-cost subset as `fewest_stops` |
| TC-CM-12-I | Fewest-stops option tie-break by lower cost | FR-CM-TC-03 | Integration | `GET /carts/:id/compare` returns the lower-cost subset as `fewest_stops` for a scenario with a deliberate store-count tie |
| TC-CM-13-U | Single option optimal across all criteria | FR-CM-TC-04 | Unit | When one subset wins all criteria, the options array contains it once with all applicable labels rather than three duplicates |
| TC-CM-14-U | Store discovery within radius | FR-CM-GD-01 | Unit | `StoresService.findNearby()` returns only stores whose haversine distance is ≤ `radiusKm` from the supplied coordinates |
| TC-CM-14-I | Store discovery within radius | FR-CM-GD-01 | Integration | Stores returned via the compare endpoint are all within `radiusKm` of the supplied `lat`/`lon` |
| TC-CM-14-S | Store discovery within radius | FR-CM-GD-01 | System | User sees only nearby stores on the map view on web/mobile when the radius is set |
| TC-CM-15-U | Nearest-option ranking | FR-CM-GD-02 | Unit | 1. Ranking function minimises the sum of distances 2. ties are resolved by fewer stores, then lower cost |
| TC-CM-15-I | Nearest-option ranking | FR-CM-GD-02 | Integration | `GET /carts/:id/compare` returns the `nearest` option whose summed distance is minimal against seeded coordinates |
| TC-CM-16-U | Branch collapse per supermarket | FR-CM-GD-03 | Unit | Only the closest branch per supermarket chain appears in the subset-generation input |

## 6.4 Financial Aid Management (TC-FA)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-FA-01-I | List eligible products for a program | FR-FA-EI-01 | Integration | `GET /aid/programs/:id/products` returns HTTP 200 with only non-expired eligibility records |
| TC-FA-01-S | List eligible products for a program | FR-FA-EI-01 | System | User views the aid-eligible product list on web/mobile and sees only active records |
| TC-FA-02-I | List eligible products with `includeExpired=true` | FR-FA-EI-01 | Integration | `GET /aid/programs/:id/products?includeExpired=true` additionally includes records whose `expiresAt` is in the past |
| TC-FA-02-S | List eligible products with `includeExpired=true` | FR-FA-EI-01 | System | Admin toggles "include expired" on web and sees expired records appear in the list |
| TC-FA-03-I | List categories containing eligible products | FR-FA-EI-02 | Integration | `GET /aid/programs/:id/eligible-categories` returns only categories that contain at least one eligible product |
| TC-FA-04-I | Create duplicate product eligibility | FR-FA-EI-03 | Integration | 1. `POST /aid/programs/:id/products` with a duplicate `(program, product)` pair returns HTTP 409 2. no duplicate row is inserted |
| TC-FA-05-U | Generate budget-constrained recommendations | FR-FA-SG-01 | Unit | `SaraRecommendationService.generate()` returns a list whose total cost is ≤ budget and whose items match the supplied cooking style, dietary tags, and supermarket preference |
| TC-FA-05-I | Generate budget-constrained recommendations | FR-FA-SG-01 | Integration | `POST /aid/programs/:id/product-recommendations` returns HTTP 200 with the same constraints honoured against seeded products |
| TC-FA-05-S | Generate budget-constrained recommendations | FR-FA-SG-01 | System | User sets budget and preferences on the guidance screen on web/mobile and sees a recommendation list matching those inputs |
| TC-FA-06-U | Recommendations exclude ineligible products | FR-FA-SG-02 | Unit | Recommendation output contains no product whose eligibility record is absent or expired |
| TC-FA-06-I | Recommendations exclude ineligible products | FR-FA-SG-02 | Integration | Same invariant holds on the response from `POST /aid/programs/:id/product-recommendations` |
| TC-FA-07-U | Each recommendation has reasoning | FR-FA-SG-03 | Unit | Every item in the service output carries a non-empty `reasoning` string |
| TC-FA-07-I | Each recommendation has reasoning | FR-FA-SG-03 | Integration | Every item in the HTTP response body carries a non-empty `reasoning` string |
| TC-FA-08-I | List eligible supermarkets for a program | FR-FA-SL-01 | Integration | `GET /aid/programs/:id/supermarkets` returns HTTP 200 with only non-expired supermarket eligibility rows |
| TC-FA-08-S | List eligible supermarkets for a program | FR-FA-SL-01 | System | User views the eligible-supermarket list on web/mobile and sees only active records |
| TC-FA-09-I | Create duplicate supermarket eligibility | FR-FA-SL-02 | Integration | 1. `POST /aid/programs/:id/supermarkets` with a duplicate `(program, supermarket)` pair returns HTTP 409 2. no duplicate row is inserted |
| TC-FA-10-I | Create supermarket eligibility with expiry date | FR-FA-SL-03 | Integration | 1. The row persists with `expiresAt` set 2. `GET /aid/programs/:id/supermarkets` hides the row once the expiry moment passes |

## 6.5 Spendings Analytic Dashboard (TC-SA)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-SA-01-I | Retrieve monthly spending totals | FR-SA-SV-01 | Integration | 1. `GET /spending/analytics/monthly` returns HTTP 200 2. `totalAmount` equals the sum of seeded transaction amounts in the requested date range |
| TC-SA-01-S | Retrieve monthly spending totals | FR-SA-SV-01 | System | User opens the monthly total card on the dashboard on web/mobile and the displayed total matches the summed transactions |
| TC-SA-02-I | Second analytics query within TTL | FR-SA-SV-02 | Integration | 1. A second identical request returns the same body 2. DB query counter is unchanged between calls (cache hit) |
| TC-SA-03-I | Analytics read after a spending write | FR-SA-SV-03 | Integration | 1. After a write to the spending table, the next analytics read returns fresh data 2. DB query counter increments (cache miss) |
| TC-SA-04-I | Spending grouped by category | FR-SA-SN-01 | Integration | 1. `GET /spending/analytics/by-category` returns HTTP 200 with amount and percentage per category 2. percentages sum to 100 ± 0.01 |
| TC-SA-04-S | Spending grouped by category | FR-SA-SN-01 | System | User views the by-category chart on the dashboard on web/mobile and slices total correctly |
| TC-SA-05-I | Spending grouped by store | FR-SA-SN-02 | Integration | 1. `GET /spending/analytics/by-store` returns amount and percentage per supermarket 2. percentages sum to 100 ± 0.01 |
| TC-SA-05-S | Spending grouped by store | FR-SA-SN-02 | System | User views the by-store chart on the dashboard on web/mobile and slices total correctly |
| TC-SA-06-I | Monthly and weekly trends | FR-SA-SN-03 | Integration | `GET /spending/analytics/trends` returns a time series with one bucket per period in the requested range |
| TC-SA-06-S | Monthly and weekly trends | FR-SA-SN-03 | System | User switches between weekly and monthly view on the dashboard and the chart buckets update correctly |
| TC-SA-07-I | Consumer requests another user's data | FR-SA-SN-04 | Integration | 1. `GET /spending/analytics/*` with a consumer token and a `userId` query parameter ignores the parameter 2. only the caller's data is returned |
| TC-SA-08-I | Manager requests another user's data | FR-SA-SN-04 | Integration | 1. `GET /spending/analytics/*` with a manager token honours the `userId` parameter 2. the target user's data is returned |
| TC-SA-09-U | Generate spending recommendations | FR-SA-SR-01 | Unit | 1. `RecommendationsService.generate()` returns up to 8 items 2. each has a priority score and a recommendation type |
| TC-SA-09-I | Generate spending recommendations | FR-SA-SR-01 | Integration | `GET /spending/recommendations` returns HTTP 200 with up to 8 items matching the above shape |
| TC-SA-09-S | Generate spending recommendations | FR-SA-SR-01 | System | User views the recommendations panel on the dashboard on web/mobile and sees personalised items |
| TC-SA-10-U | Recommendation input scoped to 30 days | FR-SA-SR-02 | Unit | Generator output contains no product whose latest transaction is older than 30 days from `now()` |
| TC-SA-10-I | Recommendation input scoped to 30 days | FR-SA-SR-02 | Integration | Same invariant holds on the response from `GET /spending/recommendations` against seeded historical data |
| TC-SA-11-I | Recommendation second request within TTL | FR-SA-SR-03 | Integration | 1. A second identical request returns the same body 2. generator instrumentation confirms no new pass executed (cache hit) |
| TC-SA-12-U | One recommendation generator throws | FR-SA-SR-04 | Unit | When one generator rejects, `Promise.allSettled` swallows it and the service returns the partial list from surviving generators |
| TC-SA-12-I | One recommendation generator throws | FR-SA-SR-04 | Integration | `GET /spending/recommendations` returns HTTP 200 with partial results when one generator is stubbed to throw |

## 6.6 Administrative Management (TC-AM)

| Test Case ID | Test Case | Requirement | Level | Pass Criterion |
| --- | --- | --- | --- | --- |
| TC-AM-01-I | Anonymous request to health endpoint | FR-AM-HM-01 | Integration | `GET /health` returns HTTP 200 without an auth header |
| TC-AM-01-S | Anonymous request to health endpoint | FR-AM-HM-01 | System | External monitoring tool reaches `/health` over the public URL and receives HTTP 200 |
| TC-AM-02-I | Health response dependency statuses | FR-AM-HM-02 | Integration | Response body includes per-dependency entries for database, Redis, and each BullMQ queue |
| TC-AM-03-U | Overall status `ok` when all healthy | FR-AM-HM-03 | Unit | `HealthService.aggregate()` returns `status: "ok"` when all dependency check mocks resolve successfully |
| TC-AM-03-I | Overall status `ok` when all healthy | FR-AM-HM-03 | Integration | `GET /health` returns `status: "ok"` when DB and Redis pings both succeed |
| TC-AM-04-U | Overall status `degraded` when one dependency fails | FR-AM-HM-03 | Unit | `HealthService.aggregate()` returns `status: "degraded"` when exactly one of DB / Redis mocks rejects |
| TC-AM-04-I | Overall status `degraded` when one dependency fails | FR-AM-HM-03 | Integration | `GET /health` returns `status: "degraded"` when exactly one of DB / Redis fails |
| TC-AM-05-U | Overall status `down` when critical deps fail | FR-AM-HM-03 | Unit | `HealthService.aggregate()` returns `status: "down"` when both DB and Redis mocks reject |
| TC-AM-05-I | Overall status `down` when critical deps fail | FR-AM-HM-03 | Integration | `GET /health` returns `status: "down"` when DB and Redis both fail |
| TC-AM-06-I | Health response uptime field | FR-AM-HM-04 | Integration | Response contains a numeric `uptimeSeconds` value greater than 0 |
| TC-AM-07-I | Consumer attempts product eligibility write | FR-AM-IE-01 | Integration | 1. `POST /aid/programs/:id/products` with a consumer token returns HTTP 403 2. no row is mutated |
| TC-AM-07-S | Consumer attempts product eligibility write | FR-AM-IE-01 | System | 1. Consumer UI does not expose the admin eligibility screen 2. direct navigation is blocked |
| TC-AM-08-I | Staff creates product eligibility | FR-AM-IE-02 | Integration | 1. `POST /aid/programs/:id/products` with a staff token returns HTTP 202 2. `approval_requests` row is created 3. no eligibility row exists until approval |
| TC-AM-08-S | Staff creates product eligibility | FR-AM-IE-02 | System | Staff submits a new eligibility on the web admin and sees a "pending approval" state |
| TC-AM-09-I | Manager approves the staff request | FR-AM-IE-02 | Integration | After manager approval, eligibility row is persisted and approval request transitions to `approved` |
| TC-AM-09-S | Manager approves the staff request | FR-AM-IE-02 | System | 1. Manager clicks "approve" on the web admin 2. the eligibility appears live and the request is marked approved |
| TC-AM-10-I | Manager creates product eligibility directly | FR-AM-IE-02 | Integration | 1. `POST /aid/programs/:id/products` with a manager token returns HTTP 201 2. eligibility row is persisted immediately 3. no approval request is created |
| TC-AM-10-S | Manager creates product eligibility directly | FR-AM-IE-02 | System | Manager submits a new eligibility on the web admin and it appears live immediately |
| TC-AM-11-I | Batch sync with external aid registry | FR-AM-IE-03 | Integration | 1. `POST /aid/programs/:id/sync/sara` queries every product with a barcode via the MyKasih stub 2. eligibility rows are upserted to match responses |
| TC-AM-11-S | Batch sync with external aid registry | FR-AM-IE-03 | System | Admin runs the sync from the web admin and sees the result summary with counts |
| TC-AM-12-I | Sync summary payload | FR-AM-IE-04 | Integration | Response body contains `{totalProducts, checked, eligible, ineligible, errors, durationMs}` |
| TC-AM-13-I | Audit record on eligibility change | FR-AM-IE-05 | Integration | `audit_logs` row is written with `userId`, `action`, `entityType`, `oldValue`, `newValue`, and timestamp after any eligibility mutation |
| TC-AM-14-I | Consumer attempts supermarket eligibility write | FR-AM-SE-01 | Integration | 1. `POST /aid/programs/:id/supermarkets` with a consumer token returns HTTP 403 2. no row is mutated |
| TC-AM-14-S | Consumer attempts supermarket eligibility write | FR-AM-SE-01 | System | 1. Consumer UI does not expose the supermarket-eligibility admin screen 2. direct navigation is blocked |
| TC-AM-15-I | Staff creates supermarket eligibility | FR-AM-SE-02 | Integration | 1. `POST /aid/programs/:id/supermarkets` with a staff token returns HTTP 202 2. approval request is created 3. no eligibility row exists until approval |
| TC-AM-15-S | Staff creates supermarket eligibility | FR-AM-SE-02 | System | Staff submits a new supermarket eligibility on the web admin and sees a "pending approval" state |
| TC-AM-16-I | Supermarket eligibility with expiry | FR-AM-SE-03 | Integration | 1. The row persists with `expiresAt` 2. listing hides it after the expiry moment |
| TC-AM-17-I | Audit record on supermarket eligibility change | FR-AM-SE-04 | Integration | `audit_logs` row is written with `userId`, `action`, `entityType`, `oldValue`, `newValue`, and timestamp after any supermarket-eligibility mutation |

## 6.7 Suite-Level Exit Gates

A release cannot proceed while any of the following is true:

- Any Critical-severity defect is open.
- Any test case marked Critical priority in section 3.0 is failing.
- Line or branch coverage on core services falls below 80 %.
- Any security test case in [section-3-features-to-be-tested.md](section-3-features-to-be-tested.md) section 3.7 is failing.

---

## 6.8 Test Cases by Level

The same test cases from 6.1–6.6 regrouped by execution level. This view mirrors how the suites are actually run and reported in CI: unit tests run first on every commit, integration tests run in the nightly pipeline against a disposable Postgres and Redis, and system tests run against the deployed staging environment before each release.

### 6.8.1 Unit Level

Run in-process with all collaborators mocked. No network, no database, no Redis.

| Test Case ID | Test Case | Requirement | Pass Criterion |
| --- | --- | --- | --- |
| TC-PM-01-U | Send verification code to a new email | FR-PM-UR-01 | 1. `AuthService.sendVerificationCode()` returns success 2. Redis `set` mock invoked with a hashed code and 600 s TTL 3. mailer mock invoked once with the target address |
| TC-PM-02-U | Verify a correct verification code within TTL | FR-PM-UR-02 | `AuthService.verifyCode()` returns success for a code whose hash matches the Redis mock value |
| TC-PM-03-U | Verify an incorrect verification code | FR-PM-UR-02 | 1. `AuthService.verifyCode()` throws a generic validation error 2. Redis mock state unchanged |
| TC-PM-04-U | Verify an expired verification code | FR-PM-UR-02 | `AuthService.verifyCode()` throws a validation error when the Redis mock returns no code |
| TC-PM-05-U | Register with a verified code | FR-PM-UR-03 | 1. `AuthService.register()` returns a user object 2. `usersRepository.insert` mock called once with a bcrypt-hashed password 3. Redis `del` mock called for the code key |
| TC-PM-06-U | Register without verifying the code first | FR-PM-UR-03 | 1. `AuthService.register()` throws a validation error 2. `usersRepository.insert` mock is never called |
| TC-PM-08-U | Log in with valid credentials | FR-PM-UR-05 | 1. `AuthService.login()` returns an access token and refresh token 2. bcrypt `compare` mock returns `true` 3. JWT sign mock called with the correct role claim |
| TC-PM-09-U | Log in with an invalid password | FR-PM-UR-05 | 1. `AuthService.login()` throws a generic auth error 2. no JWT sign call occurs |
| TC-PM-10-U | Log in with an unknown email | FR-PM-UR-05 | `AuthService.login()` throws the same generic auth error as TC-PM-09-U (no branch-specific leak) |
| TC-PM-11-U | Request password reset for a known email | FR-PM-AR-01 | 1. `AuthService.forgotPassword()` returns success 2. `usersRepository.update` mock called with SHA-256 `resetTokenHash` and 1 h expiry 3. mailer mock invoked once |
| TC-PM-13-U | Reset password with a valid, unexpired token | FR-PM-AR-03 | 1. `AuthService.resetPassword()` returns success 2. `usersRepository.update` mock called with a new bcrypt hash and null `resetTokenHash` |
| TC-PM-14-U | Reset password with an expired token | FR-PM-AR-04 | 1. `AuthService.resetPassword()` throws a validation error when the expiry timestamp is in the past 2. no update is issued |
| TC-PM-15-U | Reset password with a tampered token | FR-PM-AR-04 | `AuthService.resetPassword()` throws a validation error when the hash comparison fails |
| TC-PR-01-U | Compare a cart with at least one priced subset | FR-PR-PC-01 | `CartItemsService.compareCart()` returns up to three option objects tagged `cheapest`, `nearest`, `fewest_stops` for a seeded in-memory cart |
| TC-PR-02-U | Compare a cart with no supermarket in radius | FR-PR-PC-02 | `CartItemsService.compareCart()` returns an empty options array when `StoresService.findNearby` mock returns no stores |
| TC-PR-03-U | Compare a cart where no subset can fulfil all items | FR-PR-PC-03 | Subset evaluator excludes any supermarket subset whose union of products is a proper subset of the cart |
| TC-PR-04-U | Verify line totals in each option | FR-PR-PC-04 | For each option object, `totalAmount` equals the sum of `lineTotal`, and each `lineTotal` equals `unitPrice × quantity` |
| TC-PR-15-U | Create an alert rule | FR-PR-PA-01 | `AlertRulesService.create()` returns a rule object with direction, target price, and default cooldown 1440 minutes |
| TC-PR-18-U | Trigger an alert within the cooldown window | FR-PR-PA-04 | 1. `AlertProcessor.evaluate()` marks the event as `SUPPRESSED` when the last sent timestamp is inside the cooldown window 2. FCM mock is not called |
| TC-CM-03-U | Add a valid item to the cart | FR-CM-VC-02 | `CartItemsService.addItem()` returns the new cart item with the supplied product id and positive quantity |
| TC-CM-04-U | Add an item with quantity 0 | FR-CM-VC-02 | 1. `CartItemsService.addItem()` throws a validation error 2. repository mock is not called |
| TC-CM-05-U | Update cart item quantity to a positive value | FR-CM-VC-03 | `CartItemsService.updateQuantity()` returns the updated item with the new quantity |
| TC-CM-06-U | Update cart item quantity to a negative value | FR-CM-VC-03 | 1. `CartItemsService.updateQuantity()` throws a validation error 2. no update issued |
| TC-CM-10-U | Total cost computation across two stores | FR-CM-TC-01 | For each option produced by `compareCart()`, the returned `totalAmount` equals the sum of its `lineTotal` values |
| TC-CM-11-U | Cheapest option tie-break by fewer stores | FR-CM-TC-02 | When two candidate subsets tie on total cost, the ranking function selects the subset with fewer stores as `cheapest` |
| TC-CM-12-U | Fewest-stops option tie-break by lower cost | FR-CM-TC-03 | When two subsets tie on store count, the ranking function selects the lower-cost subset as `fewest_stops` |
| TC-CM-13-U | Single option optimal across all criteria | FR-CM-TC-04 | When one subset wins all criteria, the options array contains it once with all applicable labels rather than three duplicates |
| TC-CM-14-U | Store discovery within radius | FR-CM-GD-01 | `StoresService.findNearby()` returns only stores whose haversine distance is ≤ `radiusKm` from the supplied coordinates |
| TC-CM-15-U | Nearest-option ranking | FR-CM-GD-02 | 1. Ranking function minimises the sum of distances 2. ties are resolved by fewer stores, then lower cost |
| TC-CM-16-U | Branch collapse per supermarket | FR-CM-GD-03 | Only the closest branch per supermarket chain appears in the subset-generation input |
| TC-FA-05-U | Generate budget-constrained recommendations | FR-FA-SG-01 | `SaraRecommendationService.generate()` returns a list whose total cost is ≤ budget and whose items match the supplied cooking style, dietary tags, and supermarket preference |
| TC-FA-06-U | Recommendations exclude ineligible products | FR-FA-SG-02 | Recommendation output contains no product whose eligibility record is absent or expired |
| TC-FA-07-U | Each recommendation has reasoning | FR-FA-SG-03 | Every item in the service output carries a non-empty `reasoning` string |
| TC-SA-09-U | Generate spending recommendations | FR-SA-SR-01 | 1. `RecommendationsService.generate()` returns up to 8 items 2. each has a priority score and a recommendation type |
| TC-SA-10-U | Recommendation input scoped to 30 days | FR-SA-SR-02 | Generator output contains no product whose latest transaction is older than 30 days from `now()` |
| TC-SA-12-U | One recommendation generator throws | FR-SA-SR-04 | When one generator rejects, `Promise.allSettled` swallows it and the service returns the partial list from surviving generators |
| TC-AM-03-U | Overall status `ok` when all healthy | FR-AM-HM-03 | `HealthService.aggregate()` returns `status: "ok"` when all dependency check mocks resolve successfully |
| TC-AM-04-U | Overall status `degraded` when one dependency fails | FR-AM-HM-03 | `HealthService.aggregate()` returns `status: "degraded"` when exactly one of DB / Redis mocks rejects |
| TC-AM-05-U | Overall status `down` when critical deps fail | FR-AM-HM-03 | `HealthService.aggregate()` returns `status: "down"` when both DB and Redis mocks reject |

### 6.8.2 Integration Level

Run against a disposable PostgreSQL instance and real Redis, with the NestJS module bootstrapped. HTTP is driven via Supertest; external services (SMTP, FCM, MyKasih) are stubbed.

| Test Case ID | Test Case | Requirement | Pass Criterion |
| --- | --- | --- | --- |
| TC-PM-01-I | Send verification code to a new email | FR-PM-UR-01 | 1. `POST /auth/send-verification-code` returns HTTP 200 2. a hashed code key exists in real Redis with TTL ≈ 600 s 3. SMTP stub records one outbound message |
| TC-PM-02-I | Verify a correct verification code within TTL | FR-PM-UR-02 | 1. `POST /auth/verify-code` returns HTTP 200 2. the verified flag is set in real Redis |
| TC-PM-03-I | Verify an incorrect verification code | FR-PM-UR-02 | 1. `POST /auth/verify-code` returns HTTP 400 with a generic error body 2. real Redis state unchanged |
| TC-PM-04-I | Verify an expired verification code | FR-PM-UR-02 | 1. `POST /auth/verify-code` returns HTTP 400 after the TTL elapses 2. no `users` row is created |
| TC-PM-05-I | Register with a verified code | FR-PM-UR-03 | 1. `POST /auth/register` returns HTTP 201 with user id 2. `users` row persists with a bcrypt hash (cost ≥ 12) 3. code key is absent from real Redis |
| TC-PM-06-I | Register without verifying the code first | FR-PM-UR-03 | 1. `POST /auth/register` returns HTTP 400 2. no `users` row is created |
| TC-PM-07-I | Register with an email that already exists | FR-PM-UR-04 | 1. `POST /auth/register` returns HTTP 409 2. existing `users` row is unchanged 3. no duplicate is created |
| TC-PM-08-I | Log in with valid credentials | FR-PM-UR-05 | 1. `POST /auth/login` returns HTTP 200 2. access token (exp ≤ 15 min) and refresh token (exp ≤ 7 days) present 3. role claim matches the DB row |
| TC-PM-09-I | Log in with an invalid password | FR-PM-UR-05 | 1. `POST /auth/login` returns HTTP 401 with a generic error body 2. no tokens are issued |
| TC-PM-10-I | Log in with an unknown email | FR-PM-UR-05 | `POST /auth/login` returns HTTP 401 with the same body as TC-PM-09-I |
| TC-PM-11-I | Request password reset for a known email | FR-PM-AR-01 | 1. `POST /auth/forgot-password` returns HTTP 200 2. `resetTokenHash` and `resetTokenExpiresAt` are set on the real `users` row 3. SMTP stub records one reset email |
| TC-PM-12-I | Request password reset for an unknown email | FR-PM-AR-02 | 1. `POST /auth/forgot-password` returns HTTP 200 with the same body as TC-PM-11-I 2. no user row is mutated 3. no email is dispatched |
| TC-PM-13-I | Reset password with a valid, unexpired token | FR-PM-AR-03 | 1. `POST /auth/reset-password` returns HTTP 200 2. `users.passwordHash` is updated 3. `resetTokenHash` is null 4. a subsequent `POST /auth/login` with the new password returns HTTP 200 |
| TC-PM-14-I | Reset password with an expired token | FR-PM-AR-04 | 1. `POST /auth/reset-password` returns HTTP 400 2. password hash is unchanged |
| TC-PM-15-I | Reset password with a tampered token | FR-PM-AR-04 | 1. `POST /auth/reset-password` returns HTTP 400 2. password hash is unchanged |
| TC-PR-01-I | Compare a cart with at least one priced subset | FR-PR-PC-01 | 1. `GET /carts/:id/compare` returns HTTP 200 with up to three labelled options 2. every option includes a full line-item assignment against the seeded stores |
| TC-PR-02-I | Compare a cart with no supermarket in radius | FR-PR-PC-02 | `GET /carts/:id/compare` returns HTTP 200 with an empty options array and a clear empty-state payload |
| TC-PR-03-I | Compare a cart where no subset can fulfil all items | FR-PR-PC-03 | `GET /carts/:id/compare` omits any subset that cannot price every cart item in the seeded scenario |
| TC-PR-04-I | Verify line totals in each option | FR-PR-PC-04 | Same invariant holds on the response from `GET /carts/:id/compare` against seeded prices |
| TC-PR-05-I | Fetch price history by product and date range | FR-PR-PH-01 | 1. `GET /price-histories` returns HTTP 200 2. results paginated (default limit 20) 3. every record's `observedAt` falls within the requested range |
| TC-PR-06-I | Fetch daily-aggregated prices | FR-PR-PH-02 | 1. `GET /price-histories/daily` returns one row per calendar day 2. aggregation matches the mean of raw observations on that day |
| TC-PR-07-I | Bulk-insert price history (happy path) | FR-PR-PH-03 | 1. `POST /price-histories/batch` returns HTTP 201 2. all rows persist 3. the operation runs in a single transaction (verified via query log) |
| TC-PR-08-I | Bulk-insert price history (one bad row) | FR-PR-PH-03 | 1. `POST /price-histories/batch` returns HTTP 400 when one row fails validation 2. no rows are persisted (transaction rolled back) |
| TC-PR-09-I | Consumer attempts to write price history | FR-PR-PH-04 | 1. `POST /price-histories` with a consumer token returns HTTP 403 2. no rows are written |
| TC-PR-10-I | Manager triggers a forecast run | FR-PR-PP-01 | 1. `POST /price-predictions/forecast/trigger` with a manager token returns HTTP 202 with a job id 2. a BullMQ job exists on the `forecast` queue |
| TC-PR-11-I | Staff triggers a forecast run | FR-PR-PP-02 | 1. `POST /price-predictions/forecast/trigger` with a staff token returns HTTP 202 2. `approval_requests` row is created with status `pending` 3. no BullMQ job is enqueued |
| TC-PR-12-I | Retrieve latest prediction for a product | FR-PR-PP-03 | `GET /price-predictions/product/:id/latest` returns HTTP 200 with predicted price, confidence bounds, horizon, and model type |
| TC-PR-13-I | Retrieve prediction for specific horizon | FR-PR-PP-04 | 1. `GET /price-predictions/product/:id/horizon/:days` returns HTTP 200 2. returned record's `horizonDays` equals the requested value |
| TC-PR-14-I | Stop an in-progress forecast run | FR-PR-PP-05 | 1. `POST /price-predictions/forecast/stop` writes the stop-request key to Redis 2. the Python worker terminates cleanly at the next checkpoint |
| TC-PR-15-I | Create an alert rule | FR-PR-PA-01 | 1. `POST /alerts/rules` returns HTTP 201 2. `alert_rules` row persists with the supplied fields and default cooldown |
| TC-PR-16-I | Create an 11th active alert rule | FR-PR-PA-02 | 1. `POST /alerts/rules` returns HTTP 400 when 10 rules are already active 2. count remains at 10 |
| TC-PR-17-I | Record a price that matches an active rule | FR-PR-PA-03 | Ingesting a matching price enqueues a `check-price` job on the `alert` queue for the affected product |
| TC-PR-18-I | Trigger an alert within the cooldown window | FR-PR-PA-04 | 1. Processing a matching price creates an `alert_events` row with status `SUPPRESSED` 2. no FCM message is dispatched |
| TC-PR-19-I | Trigger an alert outside the cooldown window | FR-PR-PA-05 | 1. Processing a matching price creates an `alert_events` row with status `SENT` 2. FCM stub records a message for every device token of the user |
| TC-PR-20-I | Fetch event history for an alert rule | FR-PR-PA-06 | 1. `GET /alerts/rules/:ruleId/events` returns HTTP 200 with paginated events 2. a consumer cannot see another user's rule events (HTTP 403 or filtered empty) |
| TC-CM-01-I | First-time cart retrieval creates a cart | FR-CM-VC-01 | 1. `POST /carts` returns HTTP 200 2. exactly one `carts` row exists for the user |
| TC-CM-02-I | Subsequent cart retrieval returns the same cart | FR-CM-VC-01 | 1. `POST /carts` returns HTTP 200 2. returned cart id matches the id returned by TC-CM-01-I |
| TC-CM-03-I | Add a valid item to the cart | FR-CM-VC-02 | 1. `POST /carts/:id/items` returns HTTP 201 2. `cart_items` row persists with the supplied product and quantity |
| TC-CM-04-I | Add an item with quantity 0 | FR-CM-VC-02 | 1. `POST /carts/:id/items` returns HTTP 400 2. no row is persisted |
| TC-CM-05-I | Update cart item quantity to a positive value | FR-CM-VC-03 | 1. `PATCH /carts/:id/items/:itemId` returns HTTP 200 2. `cart_items.quantity` is updated in the DB |
| TC-CM-06-I | Update cart item quantity to a negative value | FR-CM-VC-03 | 1. `PATCH /carts/:id/items/:itemId` returns HTTP 400 2. stored quantity is unchanged |
| TC-CM-07-I | Remove a cart item | FR-CM-VC-04 | 1. `DELETE /carts/:id/items/:itemId` returns HTTP 200 2. the row is gone from `cart_items` |
| TC-CM-08-I | Clear all cart items | FR-CM-VC-05 | 1. `DELETE /carts/:id/items` returns HTTP 200 2. no `cart_items` rows remain for the cart |
| TC-CM-09-I | Non-owner attempts to modify a cart | FR-CM-VC-06 | 1. Any mutating request from a non-owner token returns HTTP 403 2. cart is unchanged |
| TC-CM-10-I | Total cost computation across two stores | FR-CM-TC-01 | Same invariant holds on the response from `GET /carts/:id/compare` against seeded multi-store prices |
| TC-CM-11-I | Cheapest option tie-break by fewer stores | FR-CM-TC-02 | `GET /carts/:id/compare` returns the fewer-store subset as `cheapest` for a scenario with a deliberate cost tie |
| TC-CM-12-I | Fewest-stops option tie-break by lower cost | FR-CM-TC-03 | `GET /carts/:id/compare` returns the lower-cost subset as `fewest_stops` for a scenario with a deliberate store-count tie |
| TC-CM-14-I | Store discovery within radius | FR-CM-GD-01 | Stores returned via the compare endpoint are all within `radiusKm` of the supplied `lat`/`lon` |
| TC-CM-15-I | Nearest-option ranking | FR-CM-GD-02 | `GET /carts/:id/compare` returns the `nearest` option whose summed distance is minimal against seeded coordinates |
| TC-FA-01-I | List eligible products for a program | FR-FA-EI-01 | `GET /aid/programs/:id/products` returns HTTP 200 with only non-expired eligibility records |
| TC-FA-02-I | List eligible products with `includeExpired=true` | FR-FA-EI-01 | `GET /aid/programs/:id/products?includeExpired=true` additionally includes records whose `expiresAt` is in the past |
| TC-FA-03-I | List categories containing eligible products | FR-FA-EI-02 | `GET /aid/programs/:id/eligible-categories` returns only categories that contain at least one eligible product |
| TC-FA-04-I | Create duplicate product eligibility | FR-FA-EI-03 | 1. `POST /aid/programs/:id/products` with a duplicate `(program, product)` pair returns HTTP 409 2. no duplicate row is inserted |
| TC-FA-05-I | Generate budget-constrained recommendations | FR-FA-SG-01 | `POST /aid/programs/:id/product-recommendations` returns HTTP 200 with the same constraints honoured against seeded products |
| TC-FA-06-I | Recommendations exclude ineligible products | FR-FA-SG-02 | Same invariant holds on the response from `POST /aid/programs/:id/product-recommendations` |
| TC-FA-07-I | Each recommendation has reasoning | FR-FA-SG-03 | Every item in the HTTP response body carries a non-empty `reasoning` string |
| TC-FA-08-I | List eligible supermarkets for a program | FR-FA-SL-01 | `GET /aid/programs/:id/supermarkets` returns HTTP 200 with only non-expired supermarket eligibility rows |
| TC-FA-09-I | Create duplicate supermarket eligibility | FR-FA-SL-02 | 1. `POST /aid/programs/:id/supermarkets` with a duplicate `(program, supermarket)` pair returns HTTP 409 2. no duplicate row is inserted |
| TC-FA-10-I | Create supermarket eligibility with expiry date | FR-FA-SL-03 | 1. The row persists with `expiresAt` set 2. `GET /aid/programs/:id/supermarkets` hides the row once the expiry moment passes |
| TC-SA-01-I | Retrieve monthly spending totals | FR-SA-SV-01 | 1. `GET /spending/analytics/monthly` returns HTTP 200 2. `totalAmount` equals the sum of seeded transaction amounts in the requested date range |
| TC-SA-02-I | Second analytics query within TTL | FR-SA-SV-02 | 1. A second identical request returns the same body 2. DB query counter is unchanged between calls (cache hit) |
| TC-SA-03-I | Analytics read after a spending write | FR-SA-SV-03 | 1. After a write to the spending table, the next analytics read returns fresh data 2. DB query counter increments (cache miss) |
| TC-SA-04-I | Spending grouped by category | FR-SA-SN-01 | 1. `GET /spending/analytics/by-category` returns HTTP 200 with amount and percentage per category 2. percentages sum to 100 ± 0.01 |
| TC-SA-05-I | Spending grouped by store | FR-SA-SN-02 | 1. `GET /spending/analytics/by-store` returns amount and percentage per supermarket 2. percentages sum to 100 ± 0.01 |
| TC-SA-06-I | Monthly and weekly trends | FR-SA-SN-03 | `GET /spending/analytics/trends` returns a time series with one bucket per period in the requested range |
| TC-SA-07-I | Consumer requests another user's data | FR-SA-SN-04 | 1. `GET /spending/analytics/*` with a consumer token and a `userId` query parameter ignores the parameter 2. only the caller's data is returned |
| TC-SA-08-I | Manager requests another user's data | FR-SA-SN-04 | 1. `GET /spending/analytics/*` with a manager token honours the `userId` parameter 2. the target user's data is returned |
| TC-SA-09-I | Generate spending recommendations | FR-SA-SR-01 | `GET /spending/recommendations` returns HTTP 200 with up to 8 items matching the above shape |
| TC-SA-10-I | Recommendation input scoped to 30 days | FR-SA-SR-02 | Same invariant holds on the response from `GET /spending/recommendations` against seeded historical data |
| TC-SA-11-I | Recommendation second request within TTL | FR-SA-SR-03 | 1. A second identical request returns the same body 2. generator instrumentation confirms no new pass executed (cache hit) |
| TC-SA-12-I | One recommendation generator throws | FR-SA-SR-04 | `GET /spending/recommendations` returns HTTP 200 with partial results when one generator is stubbed to throw |
| TC-AM-01-I | Anonymous request to health endpoint | FR-AM-HM-01 | `GET /health` returns HTTP 200 without an auth header |
| TC-AM-02-I | Health response dependency statuses | FR-AM-HM-02 | Response body includes per-dependency entries for database, Redis, and each BullMQ queue |
| TC-AM-03-I | Overall status `ok` when all healthy | FR-AM-HM-03 | `GET /health` returns `status: "ok"` when DB and Redis pings both succeed |
| TC-AM-04-I | Overall status `degraded` when one dependency fails | FR-AM-HM-03 | `GET /health` returns `status: "degraded"` when exactly one of DB / Redis fails |
| TC-AM-05-I | Overall status `down` when critical deps fail | FR-AM-HM-03 | `GET /health` returns `status: "down"` when DB and Redis both fail |
| TC-AM-06-I | Health response uptime field | FR-AM-HM-04 | Response contains a numeric `uptimeSeconds` value greater than 0 |
| TC-AM-07-I | Consumer attempts product eligibility write | FR-AM-IE-01 | 1. `POST /aid/programs/:id/products` with a consumer token returns HTTP 403 2. no row is mutated |
| TC-AM-08-I | Staff creates product eligibility | FR-AM-IE-02 | 1. `POST /aid/programs/:id/products` with a staff token returns HTTP 202 2. `approval_requests` row is created 3. no eligibility row exists until approval |
| TC-AM-09-I | Manager approves the staff request | FR-AM-IE-02 | After manager approval, eligibility row is persisted and approval request transitions to `approved` |
| TC-AM-10-I | Manager creates product eligibility directly | FR-AM-IE-02 | 1. `POST /aid/programs/:id/products` with a manager token returns HTTP 201 2. eligibility row is persisted immediately 3. no approval request is created |
| TC-AM-11-I | Batch sync with external aid registry | FR-AM-IE-03 | 1. `POST /aid/programs/:id/sync/sara` queries every product with a barcode via the MyKasih stub 2. eligibility rows are upserted to match responses |
| TC-AM-12-I | Sync summary payload | FR-AM-IE-04 | Response body contains `{totalProducts, checked, eligible, ineligible, errors, durationMs}` |
| TC-AM-13-I | Audit record on eligibility change | FR-AM-IE-05 | `audit_logs` row is written with `userId`, `action`, `entityType`, `oldValue`, `newValue`, and timestamp after any eligibility mutation |
| TC-AM-14-I | Consumer attempts supermarket eligibility write | FR-AM-SE-01 | 1. `POST /aid/programs/:id/supermarkets` with a consumer token returns HTTP 403 2. no row is mutated |
| TC-AM-15-I | Staff creates supermarket eligibility | FR-AM-SE-02 | 1. `POST /aid/programs/:id/supermarkets` with a staff token returns HTTP 202 2. approval request is created 3. no eligibility row exists until approval |
| TC-AM-16-I | Supermarket eligibility with expiry | FR-AM-SE-03 | 1. The row persists with `expiresAt` 2. listing hides it after the expiry moment |
| TC-AM-17-I | Audit record on supermarket eligibility change | FR-AM-SE-04 | `audit_logs` row is written with `userId`, `action`, `entityType`, `oldValue`, `newValue`, and timestamp after any supermarket-eligibility mutation |

### 6.8.3 System Level

Run end-to-end against deployed staging: real web browser (Playwright) or mobile device (Expo test build) driving a live API with real Postgres, Redis, SMTP sandbox, and FCM sandbox.

| Test Case ID | Test Case | Requirement | Pass Criterion |
| --- | --- | --- | --- |
| TC-PM-01-S | Send verification code to a new email | FR-PM-UR-01 | 1. User submits the registration form on web/mobile 2. success feedback is shown 3. the verification email is received in the test inbox |
| TC-PM-05-S | Register with a verified code | FR-PM-UR-03 | 1. User completes the signup form on web/mobile and lands on the authenticated home screen 2. the account exists in the database |
| TC-PM-06-S | Register without verifying the code first | FR-PM-UR-03 | 1. The signup form surfaces a validation error and does not navigate away 2. no account is created |
| TC-PM-08-S | Log in with valid credentials | FR-PM-UR-05 | 1. User logs in on web/mobile and is routed to the authenticated home screen 2. tokens are persisted in secure storage |
| TC-PM-11-S | Request password reset for a known email | FR-PM-AR-01 | 1. User submits the forgot-password form on web/mobile 2. success message is shown 3. reset email is received |
| TC-PM-13-S | Reset password with a valid, unexpired token | FR-PM-AR-03 | User completes the reset flow from the email link on web/mobile and can log in with the new password |
| TC-PR-01-S | Compare a cart with at least one priced subset | FR-PR-PC-01 | User views the cart comparison screen on web/mobile and sees three option cards with line-item breakdowns |
| TC-PR-05-S | Fetch price history by product and date range | FR-PR-PH-01 | User opens the price history view on web/mobile and sees a chart/table bounded by the selected date range |
| TC-PR-06-S | Fetch daily-aggregated prices | FR-PR-PH-02 | User views the daily price chart on web/mobile with one point per day |
| TC-PR-10-S | Manager triggers a forecast run | FR-PR-PP-01 | 1. Manager clicks "Run forecast" on the web admin 2. a confirmation with job id is shown and predictions appear after the run completes |
| TC-PR-11-S | Staff triggers a forecast run | FR-PR-PP-02 | 1. Staff triggers a forecast on the web admin 2. UI shows "pending manager approval" and no job runs until approved |
| TC-PR-12-S | Retrieve latest prediction for a product | FR-PR-PP-03 | User views the product detail screen on web/mobile and sees the latest forecast |
| TC-PR-13-S | Retrieve prediction for specific horizon | FR-PR-PP-04 | User selects a horizon on the forecast chart and the chart updates to show that horizon |
| TC-PR-15-S | Create an alert rule | FR-PR-PA-01 | 1. User creates an alert from the product detail screen on web/mobile 2. the rule appears in the alerts list |
| TC-PR-17-S | Record a price that matches an active rule | FR-PR-PA-03 | An ingestion run that matches a user's rule results in the user receiving a push notification on the device |
| TC-PR-19-S | Trigger an alert outside the cooldown window | FR-PR-PA-05 | The user's mobile device receives the push notification and an in-app entry appears in the alerts feed |
| TC-PR-20-S | Fetch event history for an alert rule | FR-PR-PA-06 | User opens the alert history screen on web/mobile and sees only their own events |
| TC-CM-01-S | First-time cart retrieval creates a cart | FR-CM-VC-01 | User opens the cart screen on web/mobile for the first time and sees an empty cart |
| TC-CM-02-S | Subsequent cart retrieval returns the same cart | FR-CM-VC-01 | User returns to the cart screen and the previously added items are still visible |
| TC-CM-03-S | Add a valid item to the cart | FR-CM-VC-02 | User taps "Add to cart" on web/mobile and the item appears in the cart with the chosen quantity |
| TC-CM-05-S | Update cart item quantity to a positive value | FR-CM-VC-03 | User changes the quantity stepper on web/mobile and the displayed total updates accordingly |
| TC-CM-07-S | Remove a cart item | FR-CM-VC-04 | User removes an item on web/mobile and the row disappears from the cart list |
| TC-CM-10-S | Total cost computation across two stores | FR-CM-TC-01 | User views the compare screen and the total displayed for each option matches the sum of its line items |
| TC-CM-14-S | Store discovery within radius | FR-CM-GD-01 | User sees only nearby stores on the map view on web/mobile when the radius is set |
| TC-FA-01-S | List eligible products for a program | FR-FA-EI-01 | User views the aid-eligible product list on web/mobile and sees only active records |
| TC-FA-02-S | List eligible products with `includeExpired=true` | FR-FA-EI-01 | Admin toggles "include expired" on web and sees expired records appear in the list |
| TC-FA-05-S | Generate budget-constrained recommendations | FR-FA-SG-01 | User sets budget and preferences on the guidance screen on web/mobile and sees a recommendation list matching those inputs |
| TC-FA-08-S | List eligible supermarkets for a program | FR-FA-SL-01 | User views the eligible-supermarket list on web/mobile and sees only active records |
| TC-SA-01-S | Retrieve monthly spending totals | FR-SA-SV-01 | User opens the monthly total card on the dashboard on web/mobile and the displayed total matches the summed transactions |
| TC-SA-04-S | Spending grouped by category | FR-SA-SN-01 | User views the by-category chart on the dashboard on web/mobile and slices total correctly |
| TC-SA-05-S | Spending grouped by store | FR-SA-SN-02 | User views the by-store chart on the dashboard on web/mobile and slices total correctly |
| TC-SA-06-S | Monthly and weekly trends | FR-SA-SN-03 | User switches between weekly and monthly view on the dashboard and the chart buckets update correctly |
| TC-SA-09-S | Generate spending recommendations | FR-SA-SR-01 | User views the recommendations panel on the dashboard on web/mobile and sees personalised items |
| TC-AM-01-S | Anonymous request to health endpoint | FR-AM-HM-01 | External monitoring tool reaches `/health` over the public URL and receives HTTP 200 |
| TC-AM-07-S | Consumer attempts product eligibility write | FR-AM-IE-01 | 1. Consumer UI does not expose the admin eligibility screen 2. direct navigation is blocked |
| TC-AM-08-S | Staff creates product eligibility | FR-AM-IE-02 | Staff submits a new eligibility on the web admin and sees a "pending approval" state |
| TC-AM-09-S | Manager approves the staff request | FR-AM-IE-02 | 1. Manager clicks "approve" on the web admin 2. the eligibility appears live and the request is marked approved |
| TC-AM-10-S | Manager creates product eligibility directly | FR-AM-IE-02 | Manager submits a new eligibility on the web admin and it appears live immediately |
| TC-AM-11-S | Batch sync with external aid registry | FR-AM-IE-03 | Admin runs the sync from the web admin and sees the result summary with counts |
| TC-AM-14-S | Consumer attempts supermarket eligibility write | FR-AM-SE-01 | 1. Consumer UI does not expose the supermarket-eligibility admin screen 2. direct navigation is blocked |
| TC-AM-15-S | Staff creates supermarket eligibility | FR-AM-SE-02 | Staff submits a new supermarket eligibility on the web admin and sees a "pending approval" state |

---

# 7.0 Entry Criteria

Testing for a given release cycle may begin only when **all** of the following are satisfied:

| # | Entry Criterion | Evidence |
| --- | --- | --- |
| E-01 | Functional and quality requirements are approved and under version control | `documentation/test/functional-requirements-by-module.md` and `documentation/test/quality-requirements-by-category.md` are merged on `master` |
| E-02 | Release branch is created and code-complete for the scope of this cycle | Git branch exists; PR is opened; no `WIP` commits remain |
| E-03 | The build compiles and packages successfully across all workspaces | `pnpm install && pnpm -r build` exits with code 0 |
| E-04 | Database schema is up to date with the release branch | `pnpm --filter @valuetrack/api db:migrate` runs cleanly on a fresh database |
| E-05 | Docker Compose stack starts cleanly | `docker compose up` brings API, worker, forecast, Postgres, and Redis to healthy state |
| E-06 | Unit test suite passes on the release branch | CI unit job is green; coverage report generated |
| E-07 | Test data and fixtures are available | Seed scripts load without error; retailer scrape fixtures present |
| E-08 | Test environment credentials and secrets are configured | `.env.test` is present; no secrets missing |
| E-09 | Test cases for the in-scope features are designed and reviewed | Test case documents under `documentation/test/3-test-design/` cover every FR in scope for this cycle |
| E-10 | Traceability matrix is up to date | `documentation/test/functional-requirements-traceability.md` maps each in-scope FR to its implementation |
| E-11 | Known blocking defects from prior cycle are resolved | No Critical or High defects remain open from the previous release |
| E-12 | Test team and environment access are confirmed | QA engineers have credentials to the test environment; pgAdmin and RedisInsight are reachable |

If any entry criterion is not met, testing is deferred and the unmet criterion is logged on the release readiness tracker.

---

# 8.0 Exit Criteria

Testing for a given release cycle is complete only when **all** of the following are satisfied:

| # | Exit Criterion | Measurement |
| --- | --- | --- |
| X-01 | Every in-scope test case has a recorded outcome (pass, fail, blocked, or skipped with justification) | Test execution tracker shows 100 % accounted |
| X-02 | All test cases with Critical or High priority are passing | No Critical or High test case is in fail or blocked state |
| X-03 | No Critical defects are open | Defect tracker shows zero open Critical |
| X-04 | No High defects are open without an approved waiver | Defect tracker entries either closed or carry a signed waiver |
| X-05 | Line and branch coverage on core API services and BullMQ processors is at or above 80 % | CI coverage report |
| X-06 | Critical-path branch coverage is 100 % | Coverage report for authentication, approval workflow, alert cooldown, and cart ranking modules |
| X-07 | API latency meets the documented SLA at representative load | p95 < 200 ms for CRUD; p95 < 500 ms for comparison and recommendations |
| X-08 | Security test cases pass with zero critical findings | Section 3.7 security attribute row shows pass; dependency audit has zero critical advisories |
| X-09 | Data integrity test cases pass | Section 3.7 data integrity row shows pass; no orphaned or duplicate records remain after the run |
| X-10 | Observability is verified | Audit logs present for every administrative action exercised during testing; `job_runs` transitions are consistent |
| X-11 | Regression suite is green on the release branch | CI regression job passes end-to-end |
| X-12 | Test summary report and defect list are signed off by the QA Lead | Report filed under `documentation/test/4-test-execution/` |
| X-13 | All test artefacts and evidence are archived | Logs, screenshots, coverage reports, and test execution records are committed or uploaded to the release folder |

If any exit criterion is not met, the release is held and the unmet criterion is escalated to the release owner for a go / no-go decision.
