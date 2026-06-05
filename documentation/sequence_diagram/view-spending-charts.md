# View Spending Charts — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Analytics Screen
    participant API as API Server
    participant Cache as Cache
    participant Store as Spending Store

    Consumer->>UI: Open spending analytics
    UI->>API: Request spending data

    API->>Cache: Check for cached result
    alt Cache hit
        Cache->>API: Return cached data
    else Cache miss
        Cache->>API: No result found
        API->>Store: Fetch spending records
        Store->>API: Return spending data
        API->>Cache: Store result in cache
    end

    API->>UI: Return spending data
    UI->>Consumer: Display charts and breakdown
```

## Explanation

Figure 4.15 shows the sequence diagram of the View Spending Charts use case. The Consumer or Admin opens the Analytics Screen, which sends a request to the API Server for the user's spending data. The server first checks the Cache for a matching result. If a cached result exists, it is returned immediately. Otherwise, the server fetches the spending records from the Spending Store, caches the result, and returns it to the screen. The screen then displays the data as charts and a breakdown by category, store, and time period.
