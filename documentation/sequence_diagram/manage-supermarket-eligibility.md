# Manage Supermarket Eligibility — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Dashboard
    participant API as API Server
    participant Store as Eligibility Store

    Admin->>UI: Add, update or remove supermarket eligibility
    UI->>UI: Validate inputs

    alt Invalid inputs
        UI->>Admin: Show field errors
    else Valid inputs
        UI->>API: Send eligibility change request

        alt Staff role — requires approval
            API->>UI: Approval request submitted
            UI->>Admin: Awaiting manager approval
        else Manager or above — executes directly
            API->>Store: Apply eligibility change
            Store->>API: Change saved
            API->>UI: Change successful
            UI->>Admin: Show confirmation
        end
    end
```

## Explanation

Figure 4.20 shows the sequence diagram of the Manage Supermarket Eligibility use case. The Admin adds, updates, or removes a supermarket eligibility record from the Admin Dashboard. The screen validates the inputs locally before sending the request to the API Server.

If the user has a staff role, the change is not applied immediately — instead, an approval request is created and the Admin is informed that it is awaiting manager review. If the user is a manager or above, the eligibility change is applied directly to the Eligibility Store and a confirmation is shown.
