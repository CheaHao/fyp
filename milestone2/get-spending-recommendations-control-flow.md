# (18) getRecommendations

_Table: Pseudocode for getRecommendations_

| Class Name: RecommendationsService | |
|---|---|
| **getRecommendations(userId)** | **Method Description:** |
| | The method is used to allow users to receive personalized spending recommendations based on purchase history and market prices. |
| | **Pseudocode:** |
| | 1. Receive userId |
| | 2. Check the cache for existing recommendations |
| | 3. If (cached recommendations exist) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached response |
| | 5. } |
| | 6. Run the six recommendation generators in parallel (cheaper store, price drop, budget insight, cheaper alternative, aid nudge, optimal cart store) |
| | 7. For each generator result { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;If (generator succeeded) { |
| | 9. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Collect its recommendations |
| | 10. &nbsp;&nbsp;&nbsp;&nbsp;} Else { |
| | 11. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Log a warning |
| | 12. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 13. } |
| | 14. Sort all recommendations by priority and keep the top ones |
| | 15. Cache and return the response |

---

**Control flow graph nodes and edges** (see `get-spending-recommendations-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, check cache |
| 3 | 3 | Decision: cache hit? |
| 4 | 4 | Return cached response |
| 6 | 6 | Run generators in parallel |
| 7 | 7 | Decision: more results to process? (loop) |
| 8 | 8 | Decision: generator succeeded? |
| 9 | 9 | Collect recommendations |
| 11 | 11 | Log warning |
| 14-15 | 14–15 | Sort, cache, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4 | T (cache hit) |
| c | 3 → 6 | F (cache miss) |
| d | 6 → 7 | — |
| e | 7 → 8 | T (more results) |
| f | 7 → 14-15 | F (all processed) |
| g | 8 → 9 | T (succeeded) |
| h | 9 → 7 | — (loop back) |
| i | 8 → 11 | F (failed) |
| j | 11 → 7 | — (loop back) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for getRecommendations_

| Path | Process Link | | | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **i** | **j** | **Input** | **Expected Result** |
| acdeghdeijf | x | | x | x | x | x | x | x | x | x | Cold cache, one generator failing, others succeeding. | Failure logged, remaining recommendations sorted and returned. |
| ab | x | x | | | | | | | | | Repeated request within cache TTL. | Cached recommendations returned. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for getRecommendations_

| Path | Decision | | | Test Cases | |
|---|---|---|---|---|---|
| | Cache hit | More results | Generator succeeded | **Input** | **Expected Result** |
| acdeghdeijf | F | T then F | T and F | Cold cache, mixed generator outcomes. | Top recommendations returned. |
| ab | T | — | — | Repeated request. | Cached recommendations returned. |

---

Number of Test Cases for 100% Path Coverage: 3 (loop tested with all-success, partial-failure and cache-hit runs)

_Table: Path Coverage for getRecommendations_

| Method | getRecommendations | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cache hit | Repeated request. | Cached recommendations returned. |
| 2: All generators succeed | Cold cache, all generators succeed. | Top recommendations from all generators returned. |
| 3: Partial failure | Cold cache, one generator fails. | Warning logged, recommendations from the remaining generators returned. |
