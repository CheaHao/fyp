# View Supermarket Locations — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Store Locator Screen
    participant API as API Server
    participant Store as Store Locator Store

    Consumer->>UI: Open store locator
    UI->>UI: Get user location
    UI->>API: Request nearby stores with location
    API->>Store: Fetch stores within radius
    Store->>API: Return store list

    alt No stores found nearby
        API->>UI: No stores available
        UI->>Consumer: Show no results message
    else Stores found
        API->>UI: Return nearby stores
        UI->>Consumer: Display stores on map
    end
```

## Explanation

Figure 4.9 shows the sequence diagram of the View Supermarket Locations use case. The Consumer or Admin opens the Store Locator Screen, which retrieves the user's current location and sends it to the API Server along with a search radius. The server fetches matching stores from the Store Locator Store. If no stores are found within the radius, the screen informs the user. Otherwise, the list of nearby stores is returned and displayed on a map.
