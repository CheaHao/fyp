# (2) login

_Table: Pseudocode for login_

| Class Name: AuthService | |
|---|---|
| **login(dto: LoginDto)** | **Method Description:** |
| | The method is used to allow users to authenticate their credentials and receive an access token. |
| | **Pseudocode:** |
| | 1. User submits email and password |
| | 2. System retrieves the user record by email from the database |
| | 3. If (user is not found) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Invalid credentials" |
| | 5. } |
| | 6. System compares the submitted password with the stored bcrypt hash |
| | 7. If (password does not match) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;Return error "Invalid credentials" |
| | 9. } |
| | 10. System generates an access token and a refresh token |
| | 11. Return tokens and user details |

---

**Control flow graph nodes and edges** (see `login-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input, fetch user by email |
| 3 | 3 | Decision: user found? (error A) |
| 6-7 | 6–7 | Decision: password matches? (error B) |
| 10-11 | 10–11 | Generate tokens, return response (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → error A | F (user not found) |
| c | 3 → 6-7 | T (user found) |
| d | 6-7 → error B | F (password mismatch) |
| e | 6-7 → 10-11 | T (password matches) |

---

Number of Test Cases for 100% Statement Coverage: 3

_Table: Statement Coverage for login_

| Path | Process Link | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **Input** | **Expected Result** |
| ace | x | | x | | x | Registered email with correct password. | Access token and refresh token returned, user redirected to dashboard. |
| ab | x | x | | | | Email that is not registered. | Error: "Invalid credentials." |
| acd | x | | x | x | | Registered email with wrong password. | Error: "Invalid credentials." |

---

Number of Test Cases for 100% Decision Coverage: 3

_Table: Decision Coverage for login_

| Path | Decision | | Test Cases | |
|---|---|---|---|---|
| | User found | Password matches | **Input** | **Expected Result** |
| ace | T | T | Registered email, correct password. | Tokens returned, login succeeds. |
| ab | F | — | Unregistered email. | Error: "Invalid credentials." |
| acd | T | F | Registered email, wrong password. | Error: "Invalid credentials." |

---

Number of Test Cases for 100% Path Coverage: 3

_Table: Path Coverage for login_

| Method | login | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid credentials | Registered email, correct password. | Tokens returned, login succeeds. |
| 2: Unknown email | Unregistered email. | Error: "Invalid credentials." |
| 3: Wrong password | Registered email, wrong password. | Error: "Invalid credentials." |
