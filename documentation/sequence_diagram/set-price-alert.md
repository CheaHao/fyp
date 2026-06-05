# Set Price Alert — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Alert Screen
    participant API as API Server
    participant Store as Alert Store

    Consumer->>UI: Select product, set target price & direction
    UI->>UI: Validate inputs

    alt Invalid inputs
        UI->>Consumer: Show field errors
    else Valid inputs
        UI->>API: Send create alert request
        API->>API: Check product exists & alert limit

        alt Limit reached or product not found
            API->>UI: Request failed
            UI->>Consumer: Show error message
        else Checks passed
            API->>Store: Save alert rule
            Store->>API: Alert rule saved
            API->>UI: Alert created successfully
            UI->>Consumer: Show confirmation
        end
    end
```

## Explanation

Figure 4.5 shows the sequence diagram of the Set Price Alert use case. The Consumer or Admin selects a product on the Alert Screen, sets a target price and a direction (above or below), and submits the form. The screen validates the inputs locally before sending the request to the API Server.

The server checks that the product exists and that the user has not exceeded their alert limit. If either check fails, an error is returned and displayed on the screen. If both checks pass, the alert rule is saved to the Alert Store and the screen shows a confirmation to the user.
