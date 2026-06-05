# Register Account — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor User
    participant UI as Register Screen
    participant API as API Server
    participant Email as Email Service

    User->>UI: Enter email & request verification code
    UI->>API: Send verification code request
    API->>Email: Send 6-digit code
    Email->>User: Deliver verification code

    User->>UI: Enter code, password & submit
    UI->>UI: Validate inputs

    alt Invalid inputs
        UI->>User: Show field errors
    else Valid inputs
        UI->>API: Send registration request
        alt Invalid or expired code
            API->>UI: Registration failed
            UI->>User: Show error message
        else Code valid
            API->>API: Create account & generate tokens
            API->>UI: Registration successful — tokens & user info
            UI->>UI: Save tokens, set auth state
            UI->>User: Redirect to app
        end
    end
```

## How the Registration Flow Works

The user enters their email and requests a verification code. The API Server sends a six-digit code to the user's email, and the screen prompts the user to enter it along with their password.

Once submitted, the screen validates the inputs locally. If valid, the registration request is sent to the API Server. If the code is invalid or expired, an error is shown. If the code is valid, the server creates the account, generates tokens, and returns them to the screen. The screen saves the tokens and redirects the user into the app.
