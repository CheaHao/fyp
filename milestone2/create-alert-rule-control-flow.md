# (5) create (alert rule)

_Table: Pseudocode for create_

| Class Name: AlertRulesService | |
|---|---|
| **create(userId, dto: CreateAlertRuleDto)** | **Method Description:** |
| | The method is used to allow users to create a price alert rule with a target price threshold for a product. |
| | **Pseudocode:** |
| | 1. User submits a new alert rule (productId, targetPrice, direction) |
| | 2. System validates that the product exists |
| | 3. If (product is not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Product not found" |
| | 5. } |
| | 6. System counts the user's active alert rules |
| | 7. If (active count >= maximum rules per user) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Maximum of 10 active alert rules per user reached" |
| | 9. } |
| | 10. System creates the alert rule record with default cooldown (1440 minutes) |
| | 11. Return the created alert rule |

---

**Control flow graph nodes and edges** (see `create-alert-rule-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate product |
| 3 | 3 | Decision: product found? (error A) |
| 6-7 | 6–7 | Decision: rule limit reached? (error B) |
| 10-11 | 10–11 | Create rule, return response (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (product not found) |
| c | 3 → 6-7 | T (product found) |
| d | 6-7 → error B | T (limit reached) |
| e | 6-7 → 10-11 | F (below limit) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for create_

| Path | Process Link | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **Input** | **Expected Result** |
| ace | x | | x | | x | Existing product, user has fewer than 10 active rules. | Alert rule saved into database and returned to the user. |
| ab | x | x | | | | Product ID that does not exist. | Error: "Product not found." |
| acd | x | | x | x | | Existing product, user already has 10 active rules. | Error: "Maximum of 10 active alert rules per user reached." |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for create_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | Product found | Limit reached | **Input** | **Expected Result** |
| ace | T | F | Valid product, under rule limit. | Alert rule created. |
| ab | F | — | Unknown product ID. | Error: "Product not found." |
| acd | T | T | Valid product, at rule limit. | Error: "Maximum of 10 active alert rules per user reached." |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for create_

| Method | create (alert rule) | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid rule | Valid product, under rule limit. | Alert rule created. |
| 2: Unknown product | Unknown product ID. | Error: "Product not found." |
| 3: Rule limit reached | Valid product, at rule limit. | Error: "Maximum of 10 active alert rules per user reached." |
