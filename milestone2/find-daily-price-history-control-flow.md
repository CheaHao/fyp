# (9) findDailyByProductIdAndDateRange

_Table: Pseudocode for findDailyByProductIdAndDateRange_

| Class Name: PriceHistoriesService | |
|---|---|
| **findDailyByProductIdAndDateRange(productId, startDate, endDate)** | **Method Description:** |
| | The method is used to allow users to retrieve daily aggregated price history for a product within a date range. |
| | **Pseudocode:** |
| | 1. Receive productId, startDate and endDate |
| | 2. Query price histories joined to the product's listings |
| | 3. Group rows by calendar day taking the minimum price per day within the date range |
| | 4. If (no rows found) { |
| | 5. &nbsp;&nbsp;&nbsp;&nbsp;Return an empty data list |
| | 6. } |
| | 7. Return the list of daily prices ordered by date |

---

**Control flow graph nodes and edges** (see `find-daily-price-history-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-3 | 1–3 | Receive input, run daily aggregation query |
| 4 | 4 | Decision: rows found? |
| 5 | 5 | Return empty list |
| 7 | 7 | Return daily price list |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-3 → 4 | — |
| b | 4 → 5 | F (no rows) |
| c | 4 → 7 | T (rows found) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for findDailyByProductIdAndDateRange_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | Product with price history inside the range. | Daily minimum prices returned ordered by date. |
| ab | x | x | | Newly added product with no history. | Empty data list returned. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for findDailyByProductIdAndDateRange_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Rows found | **Input** | **Expected Result** |
| ac | T | Product with history in range. | Daily prices returned. |
| ab | F | Product with no history. | Empty list returned. |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for findDailyByProductIdAndDateRange_

| Method | findDailyByProductIdAndDateRange | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: History exists | Product with history in range. | Daily prices returned ordered by date. |
| 2: No history | Product with no history. | Empty list returned. |
