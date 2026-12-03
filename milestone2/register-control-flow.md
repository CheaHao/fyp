# (1) register

_Table: Pseudocode for register_

| Class Name: AuthService | |
|---|---|
| **register(dto: RegisterDto)** | **Method Description:** |
| | The method is used to allow a new consumer to create an account by submitting their name, email and password. |
| | **Pseudocode:** |
| | 1. Receive registration input (name, email, password, verificationCode) |
| | 2. Check whether email verification is enabled |
| | 3. If (emailVerificationEnabled is true) { |
| | 4. &nbsp;&nbsp;&nbsp;&nbsp;If (verificationCode is missing) { |
| | 5. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Return error "Verification code is required" |
| | 6. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 7. &nbsp;&nbsp;&nbsp;&nbsp;Retrieve storedHash from Redis; if (storedHash not found) { |
| | 8. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Return error "Verification code expired or not found" |
| | 9. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 10. &nbsp;&nbsp;&nbsp;&nbsp;Hash the provided code; if (hash does not match storedHash) { |
| | 11. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Return error "Invalid verification code" |
| | 12. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 13. &nbsp;&nbsp;&nbsp;&nbsp;Delete the Redis key so the code cannot be reused |
| | 14. } Else { |
| | 15. &nbsp;&nbsp;&nbsp;&nbsp;Query database for an existing user with the same email |
| | 16. &nbsp;&nbsp;&nbsp;&nbsp;If (user already exists) { |
| | 17. &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Return error "Email already registered" |
| | 18. &nbsp;&nbsp;&nbsp;&nbsp;} |
| | 19. } |
| | 20. Create new user record in database |
| | 21. Generate and return access token and refresh token |

---

**Control flow graph nodes and edges** (see `register-cfg.html`):

| Node | Pseudocode lines | Meaning |
|---|---|---|
| 1-2 | 1–2 | Receive input |
| 3 | 3 | Decision: emailVerificationEnabled? |
| 4-5 | 4–5 | Decision: verificationCode missing? (error A) |
| 6-7 | 7–8 | Decision: storedHash found in Redis? (error B) |
| 8-9 | 10–11 | Decision: hash matches? (error C) |
| 10 | 13 | Delete Redis key |
| 16-17 | 15–17 | Decision: email already exists? (error D) |
| 11-12 | 20–21 | Create user, return tokens (success) |

| Edge | From → To | Condition |
|---|---|---|
| a | 1-2 → 3 | — |
| b | 3 → 4-5 | T (verification enabled) |
| c | 3 → 16-17 | F (verification disabled) |
| d | 4-5 → error A | T (code missing) |
| e | 4-5 → 6-7 | F (code present) |
| f | 6-7 → error B | F (storedHash not found) |
| g | 6-7 → 8-9 | T (storedHash found) |
| h | 8-9 → error C | F (hash mismatch) |
| i | 8-9 → 10 | T (hash matches) |
| j | 10 → 11-12 | — |
| k | 16-17 → error D | T (email exists) |
| l | 16-17 → 11-12 | F (new email) |

---

Number of Test Cases for 100% Statement Coverage: 5

_Table: Statement Coverage for register_

| Path | Process Link | | | | | | | | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | **a** | **b** | **c** | **d** | **e** | **f** | **g** | **h** | **i** | **j** | **k** | **l** | **Input** | **Expected Result** |
| abegij | x | x | | | x | | x | | x | x | | | Verification enabled, valid code, new email. | User record created and access token with refresh token returned. |
| abd | x | x | | x | | | | | | | | | Verification enabled, no code submitted. | Error: "Verification code is required." |
| abef | x | x | | | x | x | | | | | | | Verification enabled, Redis key has expired. | Error: "Verification code expired or not found." |
| abegh | x | x | | | x | | x | x | | | | | Verification enabled, wrong code entered. | Error: "Invalid verification code." |
| ack | x | | x | | | | | | | | x | | Verification disabled, email already registered. | Error: "Email already registered." |

---

Number of Test Cases for 100% Decision Coverage: 6

_Table: Decision Coverage for register_

| Path | Decision | | | | | Test Cases | |
|---|---|---|---|---|---|---|---|
| | Verification enabled | Code missing | storedHash found | Hash matches | Email exists | **Input** | **Expected Result** |
| abegij | T | F | T | T | — | Verification enabled, valid code, new email. | User created and tokens returned. |
| abd | T | T | — | — | — | Verification enabled, no code submitted. | Error: "Verification code is required." |
| abef | T | F | F | — | — | Verification enabled, code expired. | Error: "Verification code expired or not found." |
| abegh | T | F | T | F | — | Verification enabled, wrong code. | Error: "Invalid verification code." |
| ack | F | — | — | — | T | Verification disabled, duplicate email. | Error: "Email already registered." |
| acl | F | — | — | — | F | Verification disabled, new email. | User created and tokens returned. |

---

Number of Test Cases for 100% Path Coverage: 6

_Table: Path Coverage for register_

| Method | register | |
|---|---|---|
| **Path** | **Inputs** | **Expected Result** |
| 1: Valid registration (verification on) | Verification enabled, valid code, new email. | User account created and tokens returned. |
| 2: Missing code | Verification enabled, code not submitted. | Error: "Verification code is required." |
| 3: Expired code | Verification enabled, expired or missing Redis code. | Error: "Verification code expired or not found." |
| 4: Wrong code | Verification enabled, incorrect code. | Error: "Invalid verification code." |
| 5: Duplicate email (verification off) | Verification disabled, duplicate email. | Error: "Email already registered." |
| 6: Valid registration (verification off) | Verification disabled, new email. | User account created and tokens returned. |
