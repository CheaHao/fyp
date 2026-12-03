# (22) createSupermarketEligibility

_Table: Pseudocode for createSupermarketEligibility_

| Class Name: AidEligibilityService | |
|---|---|
| **createSupermarketEligibility(programId, dto)** | **Method Description:** |
| | The method is used to allow administrators to mark a supermarket as an approved financial aid partner store. |
| | **Pseudocode:** |
| | 1. Receive programId and the supermarket eligibility input |
| | 2. Validate the aid program exists |
| | 3. If (program not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Aid program not found" |
| | 5. } |
| | 6. Validate the supermarket exists |
| | 7. If (supermarket not found) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Supermarket not found" |
| | 9. } |
| | 10. Check whether the supermarket already has eligibility for the program |
| | 11. If (record already exists) { |
| | 12. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Supermarket already has eligibility for program" |
| | 13. } |
| | 14. Create the eligibility record (default eligible = true) |
| | 15. Invalidate the program's supermarket cache and return the record |

---

**Control flow graph nodes and edges** (see `create-supermarket-eligibility-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, validate program |
| 3 | 3 | Decision: program found? (error A) |
| 6-7 | 6–7 | Decision: supermarket found? (error B) |
| 10-11 | 10–11 | Decision: duplicate record? (error C) |
| 14-15 | 14–15 | Create record, invalidate cache, return (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (program not found) |
| c | 3 → 6-7 | T (program found) |
| d | 6-7 → error B | F (supermarket not found) |
| e | 6-7 → 10-11 | T (supermarket found) |
| f | 10-11 → error C | T (duplicate exists) |
| g | 10-11 → 14-15 | F (no duplicate) |

---

Number of Test Cases for 100% Statement Coverage: 4

_Table: Statement Coverage for createSupermarketEligibility_

| Path | Process Link | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **Input** | **Expected Result** |
| aceg | x | | x | | x | | x | Valid program and supermarket, no existing record. | Eligibility record created, cache invalidated, record returned. |
| ab | x | x | | | | | | Program ID that does not exist. | Error: "Aid program not found." |
| acd | x | | x | x | | | | Valid program, unknown supermarket ID. | Error: "Supermarket not found." |
| acef | x | | x | | x | x | | Supermarket already eligible under the program. | Error: "Supermarket already has eligibility for program." |

---

Number of Test Cases for 100% Decision Coverage: 4

_Table: Decision Coverage for createSupermarketEligibility_

| Path | Decision | | | Test Cases | |
|---|---|---|---|---|---|
| | Program found | Supermarket found | Duplicate exists | **Input** | **Expected Result** |
| aceg | T | T | F | Valid new eligibility. | Record created. |
| ab | F | — | — | Unknown program. | Error: "Aid program not found." |
| acd | T | F | — | Unknown supermarket. | Error: "Supermarket not found." |
| acef | T | T | T | Duplicate record. | Error: "Supermarket already has eligibility for program." |

---

Number of Test Cases for 100% Path Coverage: 4

_Table: Path Coverage for createSupermarketEligibility_

| Method | createSupermarketEligibility | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid new record | Valid new eligibility. | Record created and returned. |
| 2: Unknown program | Unknown program. | Error: "Aid program not found." |
| 3: Unknown supermarket | Unknown supermarket. | Error: "Supermarket not found." |
| 4: Duplicate record | Duplicate record. | Error: "Supermarket already has eligibility for program." |
