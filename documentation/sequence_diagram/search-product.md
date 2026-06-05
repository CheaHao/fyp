# Search Product — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Search Screen
    participant API as API Server
    participant Cache as Cache
    participant Store as Product Store

    Consumer->>UI: Enter search keyword & filters
    UI->>API: Send search request

    API->>Cache: Check for cached results
    alt Cache hit
        Cache->>API: Return cached results
    else Cache miss
        Cache->>API: No results found
        API->>Store: Fetch matching products
        Store->>API: Return product list
        API->>Cache: Store results in cache
    end

    API->>UI: Return search results
    UI->>Consumer: Display product list
```

## Explanation

Figure 4.2 shows the sequence diagram of the Search Product use case. The Consumer or Admin enters a search keyword and optional filters on the Search Screen, which sends the request to the API Server.

The server first checks the Cache for a matching result. If a cached result exists, it is returned immediately. Otherwise, the server fetches matching products from the Product Store, stores the result in the Cache for future requests, and returns the product list to the Search Screen, which then displays it to the user.
