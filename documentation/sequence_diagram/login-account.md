# Login Account — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor User
    participant UI as Login Screen
    participant API as API Server
    participant Store as User Store

    User->>UI: Submit email & password
    UI->>UI: Validate inputs

    alt Invalid inputs
        UI->>User: Show field errors
    else Valid inputs
        UI->>API: Send login request

        API->>Store: Find user by email
        Store->>API: User record (or not found)

        alt Invalid credentials
            API->>UI: Login failed
            UI->>User: Show error message
        else Valid credentials
            API->>API: Generate access & refresh tokens
            API->>UI: Login successful — tokens & user info
            UI->>UI: Save tokens, set auth state
            UI->>User: Redirect to app
        end
    end
```

## How the Login Flow Works

The user enters their email and password on the Login Screen. The screen validates the inputs first — if anything is missing or malformed, field errors are shown immediately without contacting the server.

Once the inputs are valid, the Login Screen sends a login request to the API Server. The server checks the credentials against the User Store. If the credentials are invalid, the server responds with a login failed message and the screen displays an error to the user.

If the credentials are valid, the server generates an access token and a refresh token, then returns them to the Login Screen along with the user's information. The screen saves the tokens, updates the auth state, and redirects the user into the app.
