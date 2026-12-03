# (6) addItem

_Table: Pseudocode for addItem_

| Class Name: CartItemsService | |
|---|---|
| **addItem(cartId, dto: AddCartItemDto)** | **Method Description:** |
| | The method is used to allow users to add a selected product into their virtual shopping cart. |
| | **Pseudocode:** |
| | 1. User selects a product and submits it with a quantity |
| | 2. System validates that the product exists |
| | 3. If (product is not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Product not found" |
| | 5. } |
| | 6. System inserts the item into the cart, or increases the quantity if it already exists |
| | 7. Return the saved cart item |

---

**Control flow graph nodes and edges** (see `add-item-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate product |
| 3 | 3 | Decision: product found? (error A) |
| 6-7 | 6–7 | Upsert cart item, return response (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (product not found) |
| c | 3 → 6-7 | T (product found) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for addItem_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | Existing product with quantity 2. | Item saved into the cart and the cart item count increases. |
| ab | x | x | | Product ID that does not exist. | Error: "Product not found." |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for addItem_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Product found | **Input** | **Expected Result** |
| ac | T | Existing product. | Item added to cart. |
| ab | F | Unknown product ID. | Error: "Product not found." |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for addItem_

| Method | addItem | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid product | Existing product. | Item added to cart. |
| 2: Unknown product | Unknown product ID. | Error: "Product not found." |
