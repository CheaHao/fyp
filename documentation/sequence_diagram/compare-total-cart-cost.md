# Compare Total Cart Cost — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Cart Screen
    participant API as API Server
    participant Store as Price Store

    Consumer->>UI: Request cart comparison
    UI->>API: Send compare request with location
    API->>Store: Fetch prices from nearby stores
    Store->>API: Return price data

    alt No nearby stores or prices found
        API->>UI: No comparison available
        UI->>Consumer: Show unavailable message
    else Prices found
        API->>API: Calculate cheapest, nearest & fewest stops options
        API->>UI: Return comparison results
        UI->>Consumer: Display cost breakdown by store option
    end
```

## Explanation

Figure 4.8 shows the sequence diagram of the Compare Total Cart Cost use case. The Consumer or Admin requests a cart comparison from the Cart Screen, which sends the request along with the user's location to the API Server. The server fetches current prices from nearby stores in the Price Store.

If no nearby stores or prices are found, the screen informs the user that no comparison is available. Otherwise, the server calculates three shopping options — cheapest, nearest, and fewest stops — and returns the results to the Cart Screen, which displays a cost breakdown for each option.
