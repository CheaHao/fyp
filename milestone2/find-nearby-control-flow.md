# (11) findNearby

_Table: Pseudocode for findNearby_

| Class Name: StoresService | |
|---|---|
| **findNearby(lat, lon, radiusKm)** | **Method Description:** |
| | The method is used to allow users to retrieve supermarket store locations within a specified proximity radius. |
| | **Pseudocode:** |
| | 1. Receive latitude, longitude and radius |
| | 2. Retrieve all stores from the database |
| | 3. While (more stores to check) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Take the next store |
| | 5. &nbsp;&nbsp;&nbsp;&nbsp;If (store has coordinates and its distance to the user <= radius) { |
| | 6. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Add the store with its distance to the nearby list |
| | 7. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 8. } |
| | 9. Sort the nearby list by distance ascending |
| | 10. Return the nearby list |

---

**Control flow graph nodes and edges** (see `find-nearby-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, fetch all stores |
| 3 | 3 | Decision: more stores to check? (loop) |
| 4-5 | 4–5 | Decision: store qualifies (has coordinates, within radius)? |
| 6 | 6 | Add store to nearby list |
| 9-10 | 9–10 | Sort and return nearby list |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4-5 | T (more stores) |
| c | 3 → 9-10 | F (no more stores) |
| d | 4-5 → 6 | T (qualifies) |
| e | 4-5 → 3 | F (does not qualify, loop back) |
| f | 6 → 3 | — (loop back) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for findNearby_

| Path | Process Link | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **Input** | **Expected Result** |
| abdfbec | x | x | x | x | x | x | Store list containing one store within radius and one outside. | Only the in-radius store returned, sorted by distance. |
| ac | x | | x | | | | Empty store list. | Empty nearby list returned. |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for findNearby_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | More stores | Store qualifies | **Input** | **Expected Result** |
| abdfbec | T then F | T and F | Mixed list (one in radius, one out). | In-radius store returned sorted. |
| ac | F | — | Empty store list. | Empty list returned. |

---

Number of Test Cases for 100% Path Coverage: 3 (loop tested with 0, 1 and many iterations)

_Table: Path Coverage for findNearby_

| Method | findNearby | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: No stores (0 iterations) | Empty store list. | Empty list returned. |
| 2: One qualifying store (1 iteration) | Single store within radius. | One store returned with its distance. |
| 3: Mixed stores (many iterations) | Stores both inside and outside radius. | Only in-radius stores returned, sorted by distance. |
