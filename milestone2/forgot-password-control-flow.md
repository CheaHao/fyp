# (8) forgotPassword

_Table: Pseudocode for forgotPassword_

| Class Name: AuthService | |
|---|---|
| **forgotPassword(email)** | **Method Description:** |
| | The method is used to allow users to initiate a password reset by submitting their registered email. |
| | **Pseudocode:** |
| | 1. User submits their registered email address |
| | 2. System looks up the user by email |
| | 3. If (user is not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return message "If that email is registered, a reset link has been sent" (prevents email enumeration) |
| | 5. } |
| | 6. Generate a random reset token and hash it |
| | 7. Store the hashed token with a one-hour expiry on the user record |
| | 8. Build the reset link and attempt to send the email |
| | 9. If (email sending fails) { |
| | 10. &nbsp;&nbsp;&nbsp;&nbsp;Log the error without exposing it to the caller |
| | 11. } |
| | 12. Return message "If that email is registered, a reset link has been sent" |

---

**Control flow graph nodes and edges** (see `forgot-password-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive email, look up user |
| 3 | 3 | Decision: user found? |
| 4 | 4 | Return generic message (user not found) |
| 6-9 | 6–9 | Generate and store token, send email; decision: send failed? |
| 10 | 10 | Log the send failure |
| 12 | 12 | Return generic message (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4 | F (user not found) |
| c | 3 → 6-9 | T (user found) |
| d | 6-9 → 10 | T (email send failed) |
| e | 10 → 12 | — |
| f | 6-9 → 12 | F (email sent) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for forgotPassword_

| Path | Process Link | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **Input** | **Expected Result** |
| acf | x | | x | | | x | Registered email, mail service working. | Reset token stored, email sent, generic message returned. |
| ab | x | x | | | | | Email not registered. | Generic message returned, no token stored. |
| acde | x | | x | x | x | | Registered email, mail service down. | Error logged, generic message still returned. |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for forgotPassword_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | User found | Send failed | **Input** | **Expected Result** |
| acf | T | F | Registered email, mail working. | Reset email sent, generic message returned. |
| ab | F | — | Unregistered email. | Generic message returned. |
| acde | T | T | Registered email, mail down. | Error logged, generic message returned. |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for forgotPassword_

| Method | forgotPassword | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Registered email | Registered email, mail working. | Reset email sent, generic message returned. |
| 2: Unregistered email | Unregistered email. | Generic message returned, no token stored. |
| 3: Mail failure | Registered email, mail down. | Error logged, generic message returned. |
