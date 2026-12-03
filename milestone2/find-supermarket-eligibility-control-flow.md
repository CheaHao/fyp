# (13) findSupermarketEligibility

_Table: Pseudocode for findSupermarketEligibility_

| Class Name: AidEligibilityService | |
|---|---|
| **findSupermarketEligibility(programId, options)** | **Method Description:** |
| | The method is used to allow users to retrieve all supermarkets approved as financial aid partner stores. |
| | **Pseudocode:** |
| | 1. Receive programId and includeExpired option |
| | 2. Validate the aid program exists |
| | 3. If (program not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Aid program not found" |
| | 5. } |
| | 6. Build cache key and look it up in Redis |
| | 7. If (cached entry exists) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached records |
| | 9. } |
| | 10. Query supermarket eligibility records for the program |
| | 11. Cache the result and return it |

---

**Control flow graph nodes and edges** (see `find-supermarket-eligibility-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate program |
| 3 | 3 | Decision: program found? (error A) |
| 6-7 | 6–7 | Decision: cache hit? |
| 8 | 8 | Return cached records |
| 10-11 | 10–11 | Query, cache, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (program not found) |
| c | 3 → 6-7 | T (program found) |
| d | 6-7 → 8 | T (cache hit) |
| e | 6-7 → 10-11 | F (cache miss) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for findSupermarketEligibility_

| Path | Process Link | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **Input** | **Expected Result** |
| ace | x | | x | | x | Valid program, cold cache. | Eligible supermarket list queried, cached and returned. |
| ab | x | x | | | | Program ID that does not exist. | Error: "Aid program not found." |
| acd | x | | x | x | | Valid program, warm cache. | Cached supermarket list returned. |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for findSupermarketEligibility_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | Program found | Cache hit | **Input** | **Expected Result** |
| ace | T | F | Valid program, cold cache. | Fresh list returned and cached. |
| ab | F | — | Unknown program. | Error: "Aid program not found." |
| acd | T | T | Valid program, warm cache. | Cached list returned. |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for findSupermarketEligibility_

| Method | findSupermarketEligibility | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cold cache | Valid program, cold cache. | Fresh list returned and cached. |
| 2: Unknown program | Unknown program. | Error: "Aid program not found." |
| 3: Warm cache | Valid program, warm cache. | Cached list returned. |
