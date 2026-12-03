# (7) compare

_Table: Pseudocode for compare_

| Class Name: CartItemsService | |
|---|---|
| **compare(cartId, cartName, lat, lon, radiusKm, userId)** | **Method Description:** |
| | The method is used to allow users to compare the total cart cost across multiple retailers and receive the cheapest, nearest and fewest-stops shopping options. |
| | **Pseudocode:** |
| | 1. Receive cart, location (lat, lon) and optional search radius |
| | 2. If (radius not provided and user is known) { |
| | 3. &nbsp;&nbsp;&nbsp;&nbsp;Load the user's preferred search radius |
| | 4. } |
| | 5. Default the radius to 15 km if still unset |
| | 6. Retrieve all cart items |
| | 7. If (cart is empty) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return response with no options |
| | 9. } |
| | 10. Find nearby stores within the radius and keep the nearest store per supermarket |
| | 11. If (no stores found nearby) { |
| | 12. &nbsp;&nbsp;&nbsp;&nbsp;Return response with no options |
| | 13. } |
| | 14. Build a price matrix of each cart product per supermarket |
| | 15. If (no supermarket has any cart item priced) { |
| | 16. &nbsp;&nbsp;&nbsp;&nbsp;Return response with no options |
| | 17. } |
| | 18. Generate supermarket subsets that cover all cart products |
| | 19. If (no valid subset exists) { |
| | 20. &nbsp;&nbsp;&nbsp;&nbsp;Return response with no options |
| | 21. } |
| | 22. Score each subset by total cost, travel distance and store count |
| | 23. Select the cheapest, nearest and fewest-stops options |
| | 24. Return the comparison response |

---

**Control flow graph nodes and edges** (see `compare-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1 | 1 | Receive input |
| 2 | 2 | Decision: radius missing and user known? |
| 3 | 3 | Load preferred radius |
| 5-6 | 5–6 | Default radius, fetch cart items |
| 7 | 7 | Decision: cart empty? (return A) |
| 10-11 | 10–11 | Decision: stores found nearby? (return B) |
| 14-15 | 14–15 | Decision: any cart item priced? (return C) |
| 18-19 | 18–19 | Decision: valid subset exists? (return D) |
| 22-24 | 22–24 | Score, select options, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1 → 2 | — |
| b | 2 → 3 | T (radius missing, user known) |
| c | 3 → 5-6 | — |
| d | 2 → 5-6 | F (radius provided) |
| e | 5-6 → 7 | — |
| f | 7 → return A | T (cart empty) |
| g | 7 → 10-11 | F (cart has items) |
| h | 10-11 → return B | F (no stores nearby) |
| i | 10-11 → 14-15 | T (stores found) |
| j | 14-15 → return C | F (no items priced) |
| k | 14-15 → 18-19 | T (items priced) |
| l | 18-19 → return D | F (no covering subset) |
| m | 18-19 → 22-24 | T (valid subset) |

---

Number of Test Cases for 100% Statement Coverage: 5

_Table: Statement Coverage for compare_

| Path | Process Link | | | | | | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **i** | **j** | **k** | **l** | **m** | **Input** | **Expected Result** |
| abcef | x | x | x | | x | x | | | | | | | | No radius given, logged-in user, empty cart. | Response returned with no comparison options. |
| adegh | x | | | x | x | | x | x | | | | | | Radius given, cart has items, no stores within radius. | Response returned with no comparison options. |
| adegij | x | | | x | x | | x | | x | x | | | | Stores nearby but no cart item has a current price. | Response returned with no comparison options. |
| adegikl | x | | | x | x | | x | | x | | x | x | | Prices exist but no supermarket combination covers every product. | Response returned with no comparison options. |
| adegikm | x | | | x | x | | x | | x | | x | | x | Cart with items, stores nearby, all products priced. | Cheapest, nearest and fewest-stops options returned with totals per retailer. |

---

Number of Test Cases for 100% Decision Coverage: 5

_Table: Decision Coverage for compare_

| Path | Decision | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | Radius missing | Cart empty | Stores found | Items priced | Subset exists | **Input** | **Expected Result** |
| abcef | T | T | — | — | — | No radius, logged-in user, empty cart. | No options returned. |
| adegh | F | F | F | — | — | Radius given, no nearby stores. | No options returned. |
| adegij | F | F | T | F | — | Stores nearby, no prices. | No options returned. |
| adegikl | F | F | T | T | F | No covering combination. | No options returned. |
| adegikm | F | F | T | T | T | Valid cart, stores and prices. | Comparison options returned. |

---

Number of Test Cases for 100% Path Coverage: 10

_Table: Path Coverage for compare_

| Method | compare | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Empty cart (preference radius) | No radius, user known, empty cart. | No options returned. |
| 2: No nearby stores (preference radius) | No radius, user known, no nearby stores. | No options returned. |
| 3: No prices (preference radius) | No radius, user known, no prices. | No options returned. |
| 4: No covering subset (preference radius) | No radius, user known, no covering subset. | No options returned. |
| 5: Valid cart (preference radius) | No radius, user known, valid cart. | Comparison options returned. |
| 6: Empty cart (radius given) | Radius given, empty cart. | No options returned. |
| 7: No nearby stores (radius given) | Radius given, no nearby stores. | No options returned. |
| 8: No prices (radius given) | Radius given, no prices. | No options returned. |
| 9: No covering subset (radius given) | Radius given, no covering subset. | No options returned. |
| 10: Valid cart (radius given) | Radius given, valid cart. | Comparison options returned. |
