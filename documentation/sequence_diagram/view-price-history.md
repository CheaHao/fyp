# View Price History — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Product Screen
    participant API as API Server
    participant Store as Price Store

    Consumer->>UI: Open product & select a store listing
    UI->>API: Request price history
    API->>Store: Fetch price records
    Store->>API: Return price records
    API->>UI: Return price history data
    UI->>Consumer: Display price history chart
```

## Explanation

Figure 4.3 shows the sequence diagram of the View Price History use case. The Consumer or Admin opens a product on the Product Screen and selects a store listing to view its price history. The screen sends a request to the API Server, which retrieves the price records from the Price Store and returns them. The screen then displays the data as a price history chart for the user.
