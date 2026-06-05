# View Spending Analysis — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Analytics Screen
    participant API as API Server
    participant Cache as Cache
    participant Store as Spending Store

    Consumer->>UI: Open spending analysis
    UI->>API: Request spending recommendations

    API->>Cache: Check for cached result
    alt Cache hit
        Cache->>API: Return cached recommendations
    else Cache miss
        Cache->>API: No result found
        API->>Store: Fetch spending history & price data
        Store->>API: Return data
        API->>API: Generate personalised recommendations
        API->>Cache: Store result in cache
    end

    API->>UI: Return recommendations
    UI->>Consumer: Display savings insights & suggestions
```

## Explanation

Figure 4.16 shows the sequence diagram of the View Spending Analysis use case. The Consumer or Admin opens the Analytics Screen, which sends a request to the API Server for personalised spending recommendations. The server first checks the Cache for a matching result. If a cached result exists, it is returned immediately.

Otherwise, the server fetches the user's spending history and current price data from the Spending Store, then generates a set of personalised recommendations — such as cheaper store options, similar product alternatives, predicted price drops, and budget insights. The result is stored in the Cache and returned to the screen, which displays the savings insights and suggestions to the user.
