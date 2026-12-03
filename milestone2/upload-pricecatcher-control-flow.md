# (20) uploadPricecatcher

_Table: Pseudocode for uploadPricecatcher_

| Class Name: ImportsController / ImportsService | |
|---|---|
| **uploadPricecatcher(userId, file, datasetVersion)** | **Method Description:** |
| | The method is used to allow administrators to upload an OpenDOSM pricecatcher data file for batch price import. |
| | **Pseudocode:** |
| | 1. Admin uploads a pricecatcher parquet file |
| | 2. If (file is missing) { |
| | 3. &nbsp;&nbsp;&nbsp;&nbsp;Return error "File is required" |
| | 4. } |
| | 5. Create an import record with processing status, file path and dataset version |
| | 6. Enqueue the background import job in the import queue |
| | 7. Return the import record so progress can be tracked |

---

**Control flow graph nodes and edges** (see `upload-pricecatcher-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1 | 1 | Receive uploaded file |
| 2 | 2 | Decision: file present? (error A) |
| 5-7 | 5–7 | Create import record, enqueue job, return record |

| Edge | From → To | Condition |
|---|---|---|
| a | 1 → 2 | — |
| b | 2 → error A | F (file missing) |
| c | 2 → 5-7 | T (file present) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for uploadPricecatcher_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | Valid pricecatcher parquet file. | Import record created, background job enqueued, record returned. |
| ab | x | x | | Request without a file attached. | Error: "File is required." |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for uploadPricecatcher_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | File present | **Input** | **Expected Result** |
| ac | T | Valid parquet file. | Import enqueued and record returned. |
| ab | F | No file attached. | Error: "File is required." |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for uploadPricecatcher_

| Method | uploadPricecatcher | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid file | Valid parquet file. | Import enqueued and record returned. |
| 2: Missing file | No file attached. | Error: "File is required." |
