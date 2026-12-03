# (23) getHealth

_Table: Pseudocode for getHealth_

| Class Name: HealthService | |
|---|---|
| **check()** | **Method Description:** |
| | The method is used to allow administrators to monitor the connectivity, uptime and health status of all system services. |
| | **Pseudocode:** |
| | 1. Admin requests the system health status |
| | 2. Check database connectivity (run SELECT 1) |
| | 3. Check Redis connectivity (run PING) |
| | 4. Collect queue statistics for the four job queues |
| | 5. If (database and Redis are both healthy) { |
| | 6. &nbsp;&nbsp;&nbsp;&nbsp;Set status to "ok" |
| | 7. } Else if (either database or Redis is healthy) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Set status to "degraded" |
| | 9. } Else { |
| | 10. &nbsp;&nbsp;&nbsp;&nbsp;Set status to "down" |
| | 11. } |
| | 12. Return status, component health, uptime and queue stats |

---

**Control flow graph nodes and edges** (see `get-health-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-4 | 1–4 | Run all health checks in parallel |
| 5 | 5 | Decision: both healthy? |
| 6 | 6 | Set status "ok" |
| 7 | 7 | Decision: one healthy? |
| 8 | 8 | Set status "degraded" |
| 10 | 10 | Set status "down" |
| 12 | 12 | Return health response |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-4 → 5 | — |
| b | 5 → 6 | T (both healthy) |
| c | 5 → 7 | F |
| d | 7 → 8 | T (one healthy) |
| e | 7 → 10 | F (none healthy) |
| f | 6 → 12 | — |
| g | 8 → 12 | — |
| h | 10 → 12 | — |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for getHealth_

| Path | Process Link | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **Input** | **Expected Result** |
| abf | x | x | | | | x | | | Database and Redis both reachable. | Status "ok" returned with uptime and queue stats. |
| acdg | x | | x | x | | | x | | Redis down, database up (or the reverse). | Status "degraded" returned. |
| aceh | x | | x | | x | | | x | Database and Redis both unreachable. | Status "down" returned. |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for getHealth_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | Both healthy | One healthy | **Input** | **Expected Result** |
| abf | T | — | All services up. | Status "ok". |
| acdg | F | T | One service down. | Status "degraded". |
| aceh | F | F | All services down. | Status "down". |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for getHealth_

| Method | getHealth | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: All healthy | All services up. | Status "ok" with component health and uptime. |
| 2: Partially healthy | One of database/Redis down. | Status "degraded". |
| 3: All down | Both database and Redis down. | Status "down". |
