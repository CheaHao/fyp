# Reset Password — Sequence Diagram

## Diagram

```mermaid
sequenceDiagram
    actor Consumer as Consumer / Admin
    participant UI as Reset Password Screen
    participant API as API Server
    participant Email as Email Service

    Consumer->>UI: Enter email & request password reset
    UI->>API: Send reset request
    API->>Email: Send reset link to email
    Email->>Consumer: Deliver reset link

    Consumer->>UI: Open link & enter new password
    UI->>UI: Validate inputs

    alt Invalid inputs
        UI->>Consumer: Show field errors
    else Valid inputs
        UI->>API: Submit new password with reset token
        alt Invalid or expired token
            API->>UI: Reset failed
            UI->>Consumer: Show error message
        else Token valid
            API->>API: Update password
            API->>UI: Password reset successful
            UI->>Consumer: Redirect to login
        end
    end
```

## Explanation

Figure 4.1 shows the sequence diagram of the Reset Password use case. The Consumer or Admin enters their email on the Reset Password Screen and requests a password reset. The API Server sends a reset link to the provided email address, and the Email Service delivers it to the user.

The user opens the link and enters a new password. The screen validates the input locally before sending the new password along with the reset token to the API Server. If the token is invalid or has expired, an error is shown. If the token is valid, the server updates the password and notifies the screen, which then redirects the user to the login page.
