# View Price Prediction — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Product Screen
    participant API as API Server
    participant Store as Prediction Store

    Consumer->>UI: Open product
    UI->>API: Request price prediction
    API->>Store: Fetch prediction records
    Store->>API: Return prediction records

    alt No prediction available
        API->>UI: No forecast data
        UI->>Consumer: Show unavailable message
    else Prediction available
        API->>UI: Return prediction data
        UI->>Consumer: Display price forecast
    end
```

## Explanation

Figure 4.4 shows the sequence diagram of the View Price Prediction use case. The Consumer or Admin opens a product on the Product Screen, which sends a request to the API Server for the product's price prediction. The server retrieves the pre-computed forecast records from the Prediction Store. If no prediction is available for that product, the screen informs the user accordingly. Otherwise, the prediction data is returned and the screen displays the price forecast to the user.
