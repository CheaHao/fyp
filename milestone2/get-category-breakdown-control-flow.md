# (16) getCategoryBreakdown

_Table: Pseudocode for getCategoryBreakdown_

| Class Name: SpendingAnalyticsService | |
|---|---|
| **getCategoryBreakdown(userId, startDate, endDate)** | **Method Description:** |
| | The method is used to allow users to retrieve a breakdown of their spending grouped by product category. |
| | **Pseudocode:** |
| | 1. Receive userId and optional start and end dates |
| | 2. Build cache key and look it up in Redis |
| | 3. If (cached breakdown exists) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached breakdown |
| | 5. } |
| | 6. Build date filters from the given range |
| | 7. Join spending items to products and categories, compute totals and percentage share per category |
| | 8. Cache the rows and return them |

---

**Control flow graph nodes and edges** (see `get-category-breakdown-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, look up cache |
| 3 | 3 | Decision: cache hit? |
| 4 | 4 | Return cached breakdown |
| 6-8 | 6–8 | Query category totals, cache, return |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4 | T (cache hit) |
| c | 3 → 6-8 | F (cache miss) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for getCategoryBreakdown_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | First request for a user with itemized transactions. | Category totals with percentage shares returned and cached. |
| ab | x | x | | Repeated request within cache TTL. | Cached breakdown returned. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for getCategoryBreakdown_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Cache hit | **Input** | **Expected Result** |
| ab | T | Repeated request. | Cached breakdown returned. |
| ac | F | First request. | Fresh breakdown returned and cached. |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for getCategoryBreakdown_

| Method | getCategoryBreakdown | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cache miss | First request. | Fresh breakdown returned and cached. |
| 2: Cache hit | Repeated request. | Cached breakdown returned. |
