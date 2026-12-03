# (19) triggerIngestion

_Table: Pseudocode for triggerIngestion_

| Class Name: IngestionController | |
|---|---|
| **triggerIngestion(dto, user)** | **Method Description:** |
| | The method is used to allow administrators to trigger a web scraping job to collect the latest product prices from retailer websites. |
| | **Pseudocode:** |
| | 1. Staff or manager submits a scrape trigger with an optional supermarket |
| | 2. If (requester's role is below manager) { |
| | 3. &nbsp;&nbsp;&nbsp;&nbsp;Create an approval request for a manager to review |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return "Approval request created" with the request ID |
| | 5. } |
| | 6. Create a job run record with pending status |
| | 7. Enqueue the ingestion job into the BullMQ queue |
| | 8. Link the queue job ID to the job run record |
| | 9. Return "Ingestion job queued" with the job IDs |

---

**Control flow graph nodes and edges** (see `trigger-ingestion-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1 | 1 | Receive trigger request |
| 2 | 2 | Decision: role below manager? |
| 3-4 | 3–4 | Create approval request, return request ID |
| 6-9 | 6–9 | Create job run, enqueue job, return job IDs |

| Edge | From → To | Condition |
|---|---|---|
| a | 1 → 2 | — |
| b | 2 → 3-4 | T (below manager) |
| c | 2 → 6-9 | F (manager or above) |

---

Number of Test Cases for 100% Statement Coverage: 2

_Table: Statement Coverage for triggerIngestion_

| Path | Process Link | | | Test Cases | |
|---|---|---|---|---|---|
| | **a** | **b** | **c** | **Input** | **Expected Result** |
| ac | x | | x | Manager triggers a scrape for one supermarket. | Job run created, ingestion job queued, job IDs returned. |
| ab | x | x | | Staff member triggers a scrape. | Approval request created and request ID returned (202 Accepted). |

---

Number of Test Cases for 100% Decision Coverage: 2

_Table: Decision Coverage for triggerIngestion_

| Path | Decision | Test Cases | |
|---|---|---|---|
| | Role below manager | **Input** | **Expected Result** |
| ab | T | Staff member. | Approval request created. |
| ac | F | Manager or admin. | Ingestion job queued directly. |

---

Number of Test Cases for 100% Path Coverage: 2

_Table: Path Coverage for triggerIngestion_

| Method | triggerIngestion | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Manager trigger | Manager or admin. | Ingestion job queued directly. |
| 2: Staff trigger | Staff member. | Approval request created for review. |
