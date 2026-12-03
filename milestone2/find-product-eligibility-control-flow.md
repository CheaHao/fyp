# (12) findProductEligibility

_Table: Pseudocode for findProductEligibility_

| Class Name: AidEligibilityService | |
|---|---|
| **findProductEligibility(programId, options)** | **Method Description:** |
| | The method is used to allow users to retrieve all grocery products eligible under a government aid program. |
| | **Pseudocode:** |
| | 1. Receive programId and includeExpired option |
| | 2. Validate the aid program exists |
| | 3. If (program not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Aid program not found" |
| | 5. } |
| | 6. Build cache key and look it up in Redis |
| | 7. If (cached entry exists) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;If (cached records are complete with product names) { |
| | 9. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Return cached records |
| | 10. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 11. &nbsp;&nbsp;&nbsp;&nbsp;Delete the stale cache entry |
| | 12. } |
| | 13. Query eligibility records and resolve product names |
| | 14. Cache the result and return it |

---

**Control flow graph nodes and edges** (see `find-product-eligibility-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate program |
| 3 | 3 | Decision: program found? (error A) |
| 6-7 | 6–7 | Decision: cache hit? |
| 8 | 8 | Decision: cached records complete? |
| 9 | 9 | Return cached records |
| 11 | 11 | Delete stale cache entry |
| 13-14 | 13–14 | Query, cache, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (program not found) |
| c | 3 → 6-7 | T (program found) |
| d | 6-7 → 8 | T (cache hit) |
| e | 6-7 → 13-14 | F (cache miss) |
| f | 8 → 9 | T (cached records complete) |
| g | 8 → 11 | F (stale cache) |
| h | 11 → 13-14 | — |

---

Number of Test Cases for 100% Statement Coverage: 4

_Table: Statement Coverage for findProductEligibility_

| Path | Process Link | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **Input** | **Expected Result** |
| acdf | x | | x | x | | x | | | Valid program, warm complete cache. | Cached eligible product list returned. |
| ab | x | x | | | | | | | Program ID that does not exist. | Error: "Aid program not found." |
| ace | x | | x | | x | | | | Valid program, cold cache. | List queried from database, cached and returned. |
| acdgh | x | | x | x | | | x | x | Valid program, stale cache missing product names. | Stale entry deleted, fresh list queried and returned. |

---

Number of Test Cases for 100% Decision Coverage: 4

_Table: Decision Coverage for findProductEligibility_

| Path | Decision | | | Test Cases | |
|---|---|---|---|---|---|
| | Program found | Cache hit | Cache complete | **Input** | **Expected Result** |
| acdf | T | T | T | Valid program, warm cache. | Cached list returned. |
| ab | F | — | — | Unknown program. | Error: "Aid program not found." |
| ace | T | F | — | Valid program, cold cache. | Fresh list returned and cached. |
| acdgh | T | T | F | Valid program, stale cache. | Stale entry deleted, fresh list returned. |

---

Number of Test Cases for 100% Path Coverage: 4

_Table: Path Coverage for findProductEligibility_

| Method | findProductEligibility | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Warm cache | Valid program, warm cache. | Cached list returned. |
| 2: Unknown program | Unknown program. | Error: "Aid program not found." |
| 3: Cold cache | Valid program, cold cache. | Fresh list returned and cached. |
| 4: Stale cache | Valid program, stale cache. | Stale entry deleted, fresh list returned. |
