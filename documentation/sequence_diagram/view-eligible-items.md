# View Eligible Items — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Aid Program Screen
    participant API as API Server
    participant Store as Eligibility Store

    Consumer->>UI: Open aid program
    UI->>API: Request eligible items
    API->>Store: Fetch eligible products
    Store->>API: Return eligible products

    alt No eligible items found
        API->>UI: No items available
        UI->>Consumer: Show empty message
    else Items found
        API->>UI: Return eligible item list
        UI->>Consumer: Display eligible products
    end
```

## Explanation

Figure 4.11 shows the sequence diagram of the View Eligible Items use case. The Consumer or Admin opens an aid program on the Aid Program Screen, which sends a request to the API Server for the list of eligible products. The server retrieves the eligibility records from the Eligibility Store. If no eligible items are found for the program, the screen shows an empty message. Otherwise, the list of eligible products is returned and displayed to the user.
