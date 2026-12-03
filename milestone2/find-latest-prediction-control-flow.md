# (10) findLatestByProductId

_Table: Pseudocode for findLatestByProductId_

| Class Name: PricePredictionsService | |
|---|---|
| **findLatestByProductId(productId)** | **Method Description:** |
| | The method is used to allow users to retrieve the most recent price prediction for a selected product. |
| | **Pseudocode:** |
| | 1. Receive productId |
| | 2. Validate the product exists |
| | 3. If (product not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Product not found" |
| | 5. } |
| | 6. Query the most recent prediction for the product ordered by prediction time |
| | 7. If (no prediction exists) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return error "No predictions found for product" |
| | 9. } |
| | 10. Return the latest prediction |

---

**Control flow graph nodes and edges** (see `find-latest-prediction-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate product |
| 3 | 3 | Decision: product found? (error A) |
| 6-7 | 6–7 | Decision: prediction exists? (error B) |
| 10 | 10 | Return latest prediction (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (product not found) |
| c | 3 → 6-7 | T (product found) |
| d | 6-7 → error B | F (no prediction) |
| e | 6-7 → 10 | T (prediction exists) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for findLatestByProductId_

| Path | Process Link | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **Input** | **Expected Result** |
| ace | x | | x | | x | Product with at least one generated forecast. | Latest prediction returned with horizon and predicted price. |
| ab | x | x | | | | Product ID that does not exist. | Error: "Product not found." |
| acd | x | | x | x | | Existing product never forecast. | Error: "No predictions found for product." |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for findLatestByProductId_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | Product found | Prediction exists | **Input** | **Expected Result** |
| ace | T | T | Product with forecasts. | Latest prediction returned. |
| ab | F | — | Unknown product ID. | Error: "Product not found." |
| acd | T | F | Product without forecasts. | Error: "No predictions found for product." |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for findLatestByProductId_

| Method | findLatestByProductId | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Forecast exists | Product with forecasts. | Latest prediction returned. |
| 2: Unknown product | Unknown product ID. | Error: "Product not found." |
| 3: No forecast | Product without forecasts. | Error: "No predictions found for product." |
