# (14) getProductRecommendations

_Table: Pseudocode for getProductRecommendations_

| Class Name: SaraRecommendationService | |
|---|---|
| **getRecommendations(programId, userId, dto)** | **Method Description:** |
| | The method is used to allow users to retrieve a budget-constrained product basket based on aid eligibility. |
| | **Pseudocode:** |
| | 1. Receive programId, userId, budget and preferences (cooking style, categories, supermarket) |
| | 2. Check the cache for an existing basket |
| | 3. If (cached basket exists) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached basket |
| | 5. } |
| | 6. Resolve eligible categories for the cooking style |
| | 7. If (user selected specific categories) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Keep only the selected categories |
| | 9. } |
| | 10. If (no categories remain) { |
| | 11. &nbsp;&nbsp;&nbsp;&nbsp;Return an empty basket with the eligible supermarkets |
| | 12. } |
| | 13. Fetch candidate eligible products with current prices |
| | 14. If (no candidates found) { |
| | 15. &nbsp;&nbsp;&nbsp;&nbsp;Return an empty basket with the eligible supermarkets |
| | 16. } |
| | 17. Fetch scoring signals (price trends, purchase affinity, popularity) |
| | 18. Score candidates and allocate the budget across categories |
| | 19. Cache and return the recommended basket |

---

**Control flow graph nodes and edges** (see `get-product-recommendations-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, check cache |
| 3 | 3 | Decision: cache hit? |
| 4 | 4 | Return cached basket |
| 6-7 | 6–7 | Resolve categories; decision: user selected categories? |
| 8 | 8 | Filter to selected categories |
| 10 | 10 | Decision: categories empty? (return A) |
| 13-14 | 13–14 | Fetch candidates; decision: candidates empty? (return B) |
| 17-19 | 17–19 | Score, allocate, cache, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4 | T (cache hit) |
| c | 3 → 6-7 | F (cache miss) |
| d | 6-7 → 8 | T (categories selected) |
| e | 8 → 10 | — |
| f | 6-7 → 10 | F (no selection) |
| g | 10 → return A | T (no categories) |
| h | 10 → 13-14 | F (categories exist) |
| i | 13-14 → return B | T (no candidates) |
| j | 13-14 → 17-19 | F (candidates exist) |

---

Number of Test Cases for 100% Statement Coverage: 4

_Table: Statement Coverage for getProductRecommendations_

| Path | Process Link | | | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **i** | **j** | **Input** | **Expected Result** |
| ab | x | x | | | | | | | | | Repeated request within cache TTL. | Cached basket returned. |
| acdeg | x | | x | x | x | | x | | | | Selected categories that match no eligible category. | Empty basket with eligible supermarkets returned. |
| acfhi | x | | x | | | x | | x | x | | Valid categories but no priced eligible products. | Empty basket with eligible supermarkets returned. |
| acfhj | x | | x | | | x | | x | | x | Budget with eligible priced products available. | Scored basket allocated within budget returned and cached. |

---

Number of Test Cases for 100% Decision Coverage: 4

_Table: Decision Coverage for getProductRecommendations_

| Path | Decision | | | | Test Cases | |
|---|---|---|---|---|---|---|
| | Cache hit | Categories selected | Categories empty | Candidates empty | **Input** | **Expected Result** |
| ab | T | — | — | — | Repeated request. | Cached basket returned. |
| acdeg | F | T | T | — | Non-matching category selection. | Empty basket returned. |
| acfhi | F | F | F | T | No priced products. | Empty basket returned. |
| acfhj | F | F | F | F | Valid request. | Recommended basket returned. |

---

Number of Test Cases for 100% Path Coverage: 7

_Table: Path Coverage for getProductRecommendations_

| Method | getProductRecommendations | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cache hit | Repeated request. | Cached basket returned. |
| 2: Selection filters all out | Selection filters out all categories. | Empty basket returned. |
| 3: Selection valid, no prices | Selection valid but no priced products. | Empty basket returned. |
| 4: Selection valid with prices | Selection valid with priced products. | Recommended basket returned. |
| 5: No categories for style | Cooking style resolves to no categories. | Empty basket returned. |
| 6: No selection, no prices | No selection, no priced products. | Empty basket returned. |
| 7: No selection with prices | No selection, priced products available. | Recommended basket returned. |
