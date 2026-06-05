# View Eligible Item Spending Guides — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Aid Program Screen
    participant API as API Server
    participant Cache as Cache
    participant Store as Eligibility Store

    Consumer->>UI: Set budget, cooking style & preferences
    UI->>API: Request spending guide

    API->>Cache: Check for cached result
    alt Cache hit
        Cache->>API: Return cached guide
    else Cache miss
        Cache->>API: No result found
        API->>Store: Fetch eligible products & prices
        Store->>API: Return product data
        API->>API: Score & assemble recommended basket
        API->>Cache: Store result in cache
    end

    API->>UI: Return spending guide
    UI->>Consumer: Display recommended basket & cost breakdown
```

## Explanation

Figure 4.13 shows the sequence diagram of the View Eligible Item Spending Guides use case. The Consumer or Admin sets a budget, cooking style, and preferences on the Aid Program Screen, which sends a request to the API Server. The server first checks the Cache for a matching result. If a cached guide exists, it is returned immediately.

Otherwise, the server fetches eligible products and their current prices from the Eligibility Store, scores each product based on price, price trend, and the user's purchase history, then assembles a recommended basket that fits within the budget. The result is stored in the Cache for future requests and returned to the screen, which displays the recommended basket along with a cost breakdown.
