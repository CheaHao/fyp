# (4) searchProducts

_Table: Pseudocode for searchProducts_

| Class Name: SearchService | |
|---|---|
| **search(dto: SearchQueryDto)** | **Method Description:** |
| | The method is used to allow users to search for grocery products by keyword, category and price range. |
| | **Pseudocode:** |
| | 1. User submits a search keyword and optional filters |
| | 2. System builds search options applying defaults (page 1, limit 20, relevance sort) |
| | 3. System builds a cache key by hashing the options |
| | 4. System looks up the cache key in Redis |
| | 5. If (cached result exists) { |
| | 6. &nbsp;&nbsp;&nbsp;&nbsp;Return the cached result |
| | 7. } |
| | 8. System executes the product search on the search engine |
| | 9. System stores the result in the cache with a TTL |
| | 10. Return the search result |

---

**Control flow graph nodes and edges** (see `search-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-4 | 1–4 | Build options, build cache key, look up cache |
| 5 | 5 | Decision: cache hit? |
| 6 | 6 | Return cached result |
| 8-10 | 8–10 | Execute search, cache result, return |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-4 → 5 | — |
| b | 5 → 6 | T (cache hit) |
| c | 5 → 8-10 | F (cache miss) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for searchProducts_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | First-time search keyword (no cached entry). | Search executed against the database, result cached and returned as a product list. |
| ab | x | x | | Same search keyword repeated within the cache TTL. | Cached product list returned without querying the database. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for searchProducts_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Cache hit | **Input** | **Expected Result** |
| ab | T | Repeated search within TTL. | Cached result returned. |
| ac | F | New search keyword. | Fresh search executed and returned. |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for searchProducts_

| Method | searchProducts | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Cache miss | New search keyword. | Fresh search executed, cached and returned. |
| 2: Cache hit | Repeated search within TTL. | Cached result returned. |
