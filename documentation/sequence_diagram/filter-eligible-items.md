# Filter Eligible Items — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Aid Program Screen
    participant API as API Server
    participant Store as Eligibility Store

    Consumer->>UI: Apply filters (category, dietary tags, supermarket)
    UI->>API: Request filtered eligible items
    API->>Store: Fetch eligible items matching filters
    Store->>API: Return filtered results

    alt No items match filters
        API->>UI: No items available
        UI->>Consumer: Show empty message
    else Items found
        API->>UI: Return filtered item list
        UI->>Consumer: Display filtered eligible items
    end
```

## Explanation

Figure 4.14 shows the sequence diagram of the Filter Eligible Items use case. The Consumer or Admin applies one or more filters — such as category, dietary tags, or supermarket — on the Aid Program Screen. The screen sends the request with the selected filters to the API Server, which retrieves only the eligible items that match from the Eligibility Store. If no items match the applied filters, the screen shows an empty message. Otherwise, the filtered list is returned and displayed to the user.
