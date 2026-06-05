# View Eligible Supermarkets — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Aid Program Screen
    participant API as API Server
    participant Store as Eligibility Store

    Consumer->>UI: Open aid program
    UI->>API: Request eligible supermarkets
    API->>Store: Fetch eligible supermarkets
    Store->>API: Return eligible supermarkets

    alt No eligible supermarkets found
        API->>UI: No supermarkets available
        UI->>Consumer: Show empty message
    else Supermarkets found
        API->>UI: Return eligible supermarket list
        UI->>Consumer: Display eligible supermarkets
    end
```

## Explanation

Figure 4.12 shows the sequence diagram of the View Eligible Supermarkets use case. The Consumer or Admin opens an aid program on the Aid Program Screen, which sends a request to the API Server for the list of eligible supermarkets. The server retrieves the eligibility records from the Eligibility Store. If no eligible supermarkets are found for the program, the screen shows an empty message. Otherwise, the list of eligible supermarkets is returned and displayed to the user.
