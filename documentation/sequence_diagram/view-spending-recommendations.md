# View Spending Recommendations — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Recommendations Screen
    participant API as API Server
    participant Cache as Cache
    participant Store as Spending Store

    Consumer->>UI: Open recommendations
    UI->>API: Request recommendations

    API->>Cache: Check for cached result
    alt Cache hit
        Cache->>API: Return cached recommendations
    else Cache miss
        Cache->>API: No result found
        API->>Store: Fetch spending & price data
        Store->>API: Return data
        API->>API: Generate ranked recommendations
        API->>Cache: Store result in cache
    end

    API->>UI: Return recommendations
    UI->>Consumer: Display savings tips & suggestions
```

## Explanation

Figure 4.17 shows the sequence diagram of the View Spending Recommendations use case. The Consumer or Admin opens the Recommendations Screen, which sends a request to the API Server. The server checks the Cache first. If a cached result is available, it is returned immediately. Otherwise, the server fetches the user's spending and price data from the Spending Store, generates a ranked list of savings recommendations — such as cheaper store options, price drop alerts, and budget nudges — caches the result, and returns it to the screen, which displays the tips and suggestions to the user.
