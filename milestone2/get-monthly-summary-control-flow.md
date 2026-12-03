# (15) getMonthlySummary

_Table: Pseudocode for getMonthlySummary_

| Class Name: SpendingAnalyticsService | |
|---|---|
| **getMonthlySummary(userId, startDate, endDate)** | **Method Description:** |
| | The method is used to allow users to retrieve a monthly summary of their grocery spending. |
| | **Pseudocode:** |
| | 1. Receive userId and optional start and end dates |
| | 2. Build cache key and look it up in Redis |
| | 3. If (cached summary exists) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached summary |
| | 5. } |
| | 6. Build date filters from the given range |
| | 7. Query total amount and transaction count grouped by month |
| | 8. Cache the rows and return them |

---

**Control flow graph nodes and edges** (see `get-monthly-summary-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, look up cache |
| 3 | 3 | Decision: cache hit? |
| 4 | 4 | Return cached summary |
| 6-8 | 6–8 | Query monthly totals, cache, return |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4 | T (cache hit) |
| c | 3 → 6-8 | F (cache miss) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for getMonthlySummary_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | First request for a user with transactions. | Monthly totals queried, cached and returned. |
| ab | x | x | | Repeated request within cache TTL. | Cached summary returned. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for getMonthlySummary_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Cache hit | **Input** | **Expected Result** |
| ab | T | Repeated request. | Cached summary returned. |
| ac | F | First request. | Fresh summary returned and cached. |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for getMonthlySummary_

| Method | getMonthlySummary | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cache miss | First request. | Fresh summary returned and cached. |
| 2: Cache hit | Repeated request. | Cached summary returned. |
