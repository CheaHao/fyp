# View API Health Status — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Dashboard
    participant API as API Server
    participant Store as Data Store
    participant Cache as Cache
    participant Queue as Job Queues

    Admin->>UI: Open health status page
    UI->>API: Request health check
    API->>Store: Ping data store
    API->>Cache: Ping cache
    API->>Queue: Check queue stats
    Store->>API: Status response
    Cache->>API: Status response
    Queue->>API: Queue stats

    alt Any component unavailable
        API->>UI: Degraded or down
        UI->>Admin: Show warning status
    else All components healthy
        API->>UI: All systems operational
        UI->>Admin: Show healthy status
    end
```

## Explanation

Figure 4.18 shows the sequence diagram of the View API Health Status use case. The Admin opens the health status page on the Admin Dashboard, which sends a health check request to the API Server. The server simultaneously pings the Data Store, Cache, and Job Queues to verify each component is responsive. Once all responses are received, the server evaluates the overall status. If any component is unavailable, a degraded or down status is returned and the dashboard shows a warning. If all components are healthy, the dashboard displays a healthy status to the Admin.
