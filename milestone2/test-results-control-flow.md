# 2.2.2 Test Result for Control Flow-Based Testing

_Table: Test Results for register_

| Method | register | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | abegij | User record created and access token with refresh token returned. | Pass |
| | abd | Error message: "Verification code is required." | Pass |
| | abef | Error message: "Verification code expired or not found." | Pass |
| | abegh | Error message: "Invalid verification code." | Pass |
| | ack | Error message: "Email already registered." | Pass |
| Decision Coverage | abegij | User created and tokens returned. | Pass |
| | abd | Error message: "Verification code is required." | Pass |
| | abef | Error message: "Verification code expired or not found." | Pass |
| | abegh | Error message: "Invalid verification code." | Pass |
| | ack | Error message: "Email already registered." | Pass |
| | acl | User created and tokens returned. | Pass |
| Path Coverage | 1: Valid registration (verification on) | User account created and tokens returned. | Pass |
| | 2: Missing code | Error message: "Verification code is required." | Pass |
| | 3: Expired code | Error message: "Verification code expired or not found." | Pass |
| | 4: Wrong code | Error message: "Invalid verification code." | Pass |
| | 5: Duplicate email (verification off) | Error message: "Email already registered." | Pass |
| | 6: Valid registration (verification off) | User account created and tokens returned. | Pass |

---

_Table: Test Results for login_

| Method | login | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ace | Access token and refresh token returned, user redirected to dashboard. | Pass |
| | ab | Error message: "Invalid credentials." | Pass |
| | acd | Error message: "Invalid credentials." | Pass |
| Decision Coverage | ace | Tokens returned, login succeeds. | Pass |
| | ab | Error message: "Invalid credentials." | Pass |
| | acd | Error message: "Invalid credentials." | Pass |
| Path Coverage | 1: Valid credentials | Tokens returned, login succeeds. | Pass |
| | 2: Unknown email | Error message: "Invalid credentials." | Pass |
| | 3: Wrong password | Error message: "Invalid credentials." | Pass |

---

_Table: Test Results for resetPassword_

| Method | resetPassword | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ace | Password updated, reset token cleared, success message returned. | Pass |
| | ab | Error message: "Invalid or expired reset token." | Pass |
| | acd | Error message: "Invalid or expired reset token." | Pass |
| Decision Coverage | ace | Password updated successfully. | Pass |
| | ab | Error message: "Invalid or expired reset token." | Pass |
| | acd | Error message: "Invalid or expired reset token." | Pass |
| Path Coverage | 1: Valid token | Password updated successfully. | Pass |
| | 2: Unknown token | Error message: "Invalid or expired reset token." | Pass |
| | 3: Expired token | Error message: "Invalid or expired reset token." | Pass |

---

_Table: Test Results for searchProducts_

| Method | searchProducts | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Search executed, result cached and returned as a product list. | Pass |
| | ab | Cached product list returned without querying the database. | Pass |
| Decision Coverage | ab | Cached result returned. | Pass |
| | ac | Fresh search executed and returned. | Pass |
| Path Coverage | 1: Cache miss | Fresh search executed, cached and returned. | Pass |
| | 2: Cache hit | Cached result returned. | Pass |

---

_Table: Test Results for create (alert rule)_

| Method | create (alert rule) | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ace | Alert rule saved into database and returned to the user. | Pass |
| | ab | Error message: "Product not found." | Pass |
| | acd | Error message: "Maximum of 10 active alert rules per user reached." | Pass |
| Decision Coverage | ace | Alert rule created. | Pass |
| | ab | Error message: "Product not found." | Pass |
| | acd | Error message: "Maximum of 10 active alert rules per user reached." | Pass |
| Path Coverage | 1: Valid rule | Alert rule created. | Pass |
| | 2: Unknown product | Error message: "Product not found." | Pass |
| | 3: Rule limit reached | Error message: "Maximum of 10 active alert rules per user reached." | Pass |

---

_Table: Test Results for addItem_

| Method | addItem | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Item saved into the cart and the cart item count increases. | Pass |
| | ab | Error message: "Product not found." | Pass |
| Decision Coverage | ac | Item added to cart. | Pass |
| | ab | Error message: "Product not found." | Pass |
| Path Coverage | 1: Valid product | Item added to cart. | Pass |
| | 2: Unknown product | Error message: "Product not found." | Pass |

---

_Table: Test Results for compare_

| Method | compare | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | abcef | Response returned with no comparison options. | Pass |
| | adegh | Response returned with no comparison options. | Pass |
| | adegij | Response returned with no comparison options. | Pass |
| | adegikl | Response returned with no comparison options. | Pass |
| | adegikm | Cheapest, nearest and fewest-stops options returned with totals per retailer. | Pass |
| Decision Coverage | abcef | No options returned. | Pass |
| | adegh | No options returned. | Pass |
| | adegij | No options returned. | Pass |
| | adegikl | No options returned. | Pass |
| | adegikm | Comparison options returned. | Pass |
| Path Coverage | 1: Empty cart (preference radius) | No options returned. | Pass |
| | 2: No nearby stores (preference radius) | No options returned. | Pass |
| | 3: No prices (preference radius) | No options returned. | Pass |
| | 4: No covering subset (preference radius) | No options returned. | Pass |
| | 5: Valid cart (preference radius) | Comparison options returned. | Pass |
| | 6: Empty cart (radius given) | No options returned. | Pass |
| | 7: No nearby stores (radius given) | No options returned. | Pass |
| | 8: No prices (radius given) | No options returned. | Pass |
| | 9: No covering subset (radius given) | No options returned. | Pass |
| | 10: Valid cart (radius given) | Comparison options returned. | Pass |

---

_Table: Test Results for forgotPassword_

| Method | forgotPassword | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | acf | Reset token stored, email sent, generic message returned. | Pass |
| | ab | Generic message returned, no token stored. | Pass |
| | acde | Error logged, generic message still returned. | Pass |
| Decision Coverage | acf | Reset email sent, generic message returned. | Pass |
| | ab | Generic message returned. | Pass |
| | acde | Error logged, generic message returned. | Pass |
| Path Coverage | 1: Registered email | Reset email sent, generic message returned. | Pass |
| | 2: Unregistered email | Generic message returned, no token stored. | Pass |
| | 3: Mail failure | Error logged, generic message returned. | Pass |

---

_Table: Test Results for findDailyByProductIdAndDateRange_

| Method | findDailyByProductIdAndDateRange | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Daily minimum prices returned ordered by date. | Pass |
| | ab | Empty data list returned. | Pass |
| Decision Coverage | ac | Daily prices returned. | Pass |
| | ab | Empty list returned. | Pass |
| Path Coverage | 1: History exists | Daily prices returned ordered by date. | Pass |
| | 2: No history | Empty list returned. | Pass |

---

_Table: Test Results for findLatestByProductId_

| Method | findLatestByProductId | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ace | Latest prediction returned with horizon and predicted price. | Pass |
| | ab | Error message: "Product not found." | Pass |
| | acd | Error message: "No predictions found for product." | Pass |
| Decision Coverage | ace | Latest prediction returned. | Pass |
| | ab | Error message: "Product not found." | Pass |
| | acd | Error message: "No predictions found for product." | Pass |
| Path Coverage | 1: Forecast exists | Latest prediction returned. | Pass |
| | 2: Unknown product | Error message: "Product not found." | Pass |
| | 3: No forecast | Error message: "No predictions found for product." | Pass |

---

_Table: Test Results for findNearby_

| Method | findNearby | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | abdfbec | Only the in-radius store returned, sorted by distance. | Pass |
| | ac | Empty nearby list returned. | Pass |
| Decision Coverage | abdfbec | In-radius store returned sorted. | Pass |
| | ac | Empty list returned. | Pass |
| Path Coverage | 1: No stores (0 iterations) | Empty list returned. | Pass |
| | 2: One qualifying store (1 iteration) | One store returned with its distance. | Pass |
| | 3: Mixed stores (many iterations) | Only in-radius stores returned, sorted by distance. | Pass |

---

_Table: Test Results for findProductEligibility_

| Method | findProductEligibility | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | acdf | Cached eligible product list returned. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | ace | List queried from database, cached and returned. | Pass |
| | acdgh | Stale entry deleted, fresh list queried and returned. | Pass |
| Decision Coverage | acdf | Cached list returned. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | ace | Fresh list returned and cached. | Pass |
| | acdgh | Stale entry deleted, fresh list returned. | Pass |
| Path Coverage | 1: Warm cache | Cached list returned. | Pass |
| | 2: Unknown program | Error message: "Aid program not found." | Pass |
| | 3: Cold cache | Fresh list returned and cached. | Pass |
| | 4: Stale cache | Stale entry deleted, fresh list returned. | Pass |

---

_Table: Test Results for findSupermarketEligibility_

| Method | findSupermarketEligibility | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ace | Eligible supermarket list queried, cached and returned. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Cached supermarket list returned. | Pass |
| Decision Coverage | ace | Fresh list returned and cached. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Cached list returned. | Pass |
| Path Coverage | 1: Cold cache | Fresh list returned and cached. | Pass |
| | 2: Unknown program | Error message: "Aid program not found." | Pass |
| | 3: Warm cache | Cached list returned. | Pass |

---

_Table: Test Results for getProductRecommendations_

| Method | getProductRecommendations | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ab | Cached basket returned. | Pass |
| | acdeg | Empty basket with eligible supermarkets returned. | Pass |
| | acfhi | Empty basket with eligible supermarkets returned. | Pass |
| | acfhj | Scored basket allocated within budget returned and cached. | Pass |
| Decision Coverage | ab | Cached basket returned. | Pass |
| | acdeg | Empty basket returned. | Pass |
| | acfhi | Empty basket returned. | Pass |
| | acfhj | Recommended basket returned. | Pass |
| Path Coverage | 1: Cache hit | Cached basket returned. | Pass |
| | 2: Selection filters all out | Empty basket returned. | Pass |
| | 3: Selection valid, no prices | Empty basket returned. | Pass |
| | 4: Selection valid with prices | Recommended basket returned. | Pass |
| | 5: No categories for style | Empty basket returned. | Pass |
| | 6: No selection, no prices | Empty basket returned. | Pass |
| | 7: No selection with prices | Recommended basket returned. | Pass |

---

_Table: Test Results for getMonthlySummary_

| Method | getMonthlySummary | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Monthly totals queried, cached and returned. | Pass |
| | ab | Cached summary returned. | Pass |
| Decision Coverage | ab | Cached summary returned. | Pass |
| | ac | Fresh summary returned and cached. | Pass |
| Path Coverage | 1: Cache miss | Fresh summary returned and cached. | Pass |
| | 2: Cache hit | Cached summary returned. | Pass |

---

_Table: Test Results for getCategoryBreakdown_

| Method | getCategoryBreakdown | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Category totals with percentage shares returned and cached. | Pass |
| | ab | Cached breakdown returned. | Pass |
| Decision Coverage | ab | Cached breakdown returned. | Pass |
| | ac | Fresh breakdown returned and cached. | Pass |
| Path Coverage | 1: Cache miss | Fresh breakdown returned and cached. | Pass |
| | 2: Cache hit | Cached breakdown returned. | Pass |

---

_Table: Test Results for getStoreBreakdown_

| Method | getStoreBreakdown | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Store totals with supermarket names returned and cached. | Pass |
| | ab | Cached breakdown returned. | Pass |
| Decision Coverage | ab | Cached breakdown returned. | Pass |
| | ac | Fresh breakdown returned and cached. | Pass |
| Path Coverage | 1: Cache miss | Fresh breakdown returned and cached. | Pass |
| | 2: Cache hit | Cached breakdown returned. | Pass |

---

_Table: Test Results for getRecommendations_

| Method | getRecommendations | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | acdeghdeijf | Failure logged, remaining recommendations sorted and returned. | Pass |
| | ab | Cached recommendations returned. | Pass |
| Decision Coverage | acdeghdeijf | Top recommendations returned. | Pass |
| | ab | Cached recommendations returned. | Pass |
| Path Coverage | 1: Cache hit | Cached recommendations returned. | Pass |
| | 2: All generators succeed | Top recommendations from all generators returned. | Pass |
| | 3: Partial failure | Warning logged, recommendations from the remaining generators returned. | Pass |

---

_Table: Test Results for triggerIngestion_

| Method | triggerIngestion | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Job run created, ingestion job queued, job IDs returned. | Pass |
| | ab | Approval request created and request ID returned (202 Accepted). | Pass |
| Decision Coverage | ab | Approval request created. | Pass |
| | ac | Ingestion job queued directly. | Pass |
| Path Coverage | 1: Manager trigger | Ingestion job queued directly. | Pass |
| | 2: Staff trigger | Approval request created for review. | Pass |

---

_Table: Test Results for uploadPricecatcher_

| Method | uploadPricecatcher | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | ac | Import record created, background job enqueued, record returned. | Pass |
| | ab | Error message: "File is required." | Pass |
| Decision Coverage | ac | Import enqueued and record returned. | Pass |
| | ab | Error message: "File is required." | Pass |
| Path Coverage | 1: Valid file | Import enqueued and record returned. | Pass |
| | 2: Missing file | Error message: "File is required." | Pass |

---

_Table: Test Results for createProductEligibility_

| Method | createProductEligibility | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | aceg | Eligibility record created, cache invalidated, record returned. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Error message: "Product not found." | Pass |
| | acef | Error message: "Product already has eligibility for program." | Pass |
| Decision Coverage | aceg | Record created. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Error message: "Product not found." | Pass |
| | acef | Error message: "Product already has eligibility for program." | Pass |
| Path Coverage | 1: Valid new record | Record created and returned. | Pass |
| | 2: Unknown program | Error message: "Aid program not found." | Pass |
| | 3: Unknown product | Error message: "Product not found." | Pass |
| | 4: Duplicate record | Error message: "Product already has eligibility for program." | Pass |

---

_Table: Test Results for createSupermarketEligibility_

| Method | createSupermarketEligibility | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | aceg | Eligibility record created, cache invalidated, record returned. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Error message: "Supermarket not found." | Pass |
| | acef | Error message: "Supermarket already has eligibility for program." | Pass |
| Decision Coverage | aceg | Record created. | Pass |
| | ab | Error message: "Aid program not found." | Pass |
| | acd | Error message: "Supermarket not found." | Pass |
| | acef | Error message: "Supermarket already has eligibility for program." | Pass |
| Path Coverage | 1: Valid new record | Record created and returned. | Pass |
| | 2: Unknown program | Error message: "Aid program not found." | Pass |
| | 3: Unknown supermarket | Error message: "Supermarket not found." | Pass |
| | 4: Duplicate record | Error message: "Supermarket already has eligibility for program." | Pass |

---

_Table: Test Results for getHealth_

| Method | getHealth | | |
|---|---|---|---|
| **Types of coverage** | **Path** | **Actual Result** | **Status** |
| Statement Coverage | abf | Status "ok" returned with uptime and queue stats. | Pass |
| | acdg | Status "degraded" returned. | Pass |
| | aceh | Status "down" returned. | Pass |
| Decision Coverage | abf | Status "ok". | Pass |
| | acdg | Status "degraded". | Pass |
| | aceh | Status "down". | Pass |
| Path Coverage | 1: All healthy | Status "ok" with component health and uptime. | Pass |
| | 2: Partially healthy | Status "degraded". | Pass |
| | 3: All down | Status "down". | Pass |
