# Add Item to Cart — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Product Screen
    participant API as API Server
    participant Store as Cart Store

    Consumer->>UI: Tap add to cart
    UI->>API: Send add item request
    API->>API: Verify product exists

    alt Product not found
        API->>UI: Request failed
        UI->>Consumer: Show error message
    else Product found
        API->>Store: Save item to cart
        Store->>API: Item saved
        API->>UI: Item added successfully
        UI->>Consumer: Show confirmation
    end
```

## Explanation

Figure 4.7 shows the sequence diagram of the Add Item to Cart use case. The Consumer or Admin taps the add to cart button on the Product Screen, which sends a request to the API Server. The server verifies that the product exists. If it does not, an error is returned and displayed on the screen. If the product is valid, the item is saved to the Cart Store and the screen shows a confirmation to the user.
