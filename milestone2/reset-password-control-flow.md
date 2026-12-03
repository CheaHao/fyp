# (3) resetPassword

_Table: Pseudocode for resetPassword_

| Class Name: AuthService | |
|---|---|
| **resetPassword(token, newPassword)** | **Method Description:** |
| | The method is used to allow users to set a new password using a valid reset token received by email. |
| | **Pseudocode:** |
| | 1. User submits the reset token and a new password |
| | 2. System hashes the provided token |
| | 3. System searches for a user holding the hashed reset token |
| | 4. If (no user is found) { |
| | 5. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Invalid or expired reset token" |
| | 6. } |
| | 7. If (token expiry time is missing or already passed) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Invalid or expired reset token" |
| | 9. } |
| | 10. System encrypts the new password |
| | 11. System updates the password and clears the reset token |
| | 12. Return success message |

---

**Control flow graph nodes and edges** (see `reset-password-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-3 | 1–3 | Receive input, hash token, look up user |
| 4 | 4 | Decision: user found? (error A) |
| 7 | 7 | Decision: token still valid? (error B) |
| 10-12 | 10–12 | Encrypt password, update record, return success |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-3 → 4 | — |
| b | 4 → error A | F (no user found) |
| c | 4 → 7 | T (user found) |
| d | 7 → error B | T (token expired) |
| e | 7 → 10-12 | F (token valid) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for resetPassword_

| Path | Process Link | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **Input** | **Expected Result** |
| ace | x | | x | | x | Valid unexpired reset token with a new password. | Password updated, reset token cleared, success message returned. |
| ab | x | x | | | | Token that does not match any user. | Error: "Invalid or expired reset token." |
| acd | x | | x | x | | Valid token but submitted after the one-hour expiry. | Error: "Invalid or expired reset token." |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for resetPassword_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | User found | Token expired | **Input** | **Expected Result** |
| ace | T | F | Valid unexpired token, new password. | Password updated successfully. |
| ab | F | — | Unknown or tampered token. | Error: "Invalid or expired reset token." |
| acd | T | T | Token used after expiry. | Error: "Invalid or expired reset token." |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for resetPassword_

| Method | resetPassword | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid token | Valid unexpired token, new password. | Password updated successfully. |
| 2: Unknown token | Unknown token. | Error: "Invalid or expired reset token." |
| 3: Expired token | Expired token. | Error: "Invalid or expired reset token." |
