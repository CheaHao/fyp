# TC-AUTH: Authentication & Authorization

**Document ID**: TD-001
**Version**: 1.0
**Module Code**: AUTH
**Coverage Target**: 85% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count | Requirement Reference              |
|-------------|-------|------------------------------------|
| Unit        | 25    | AUTH-001–AUTH-010, SEC-005         |
| Integration | 15    | AUTH-001–AUTH-006, AUTH-009        |
| E2E         | 8     | AUTH-001, AUTH-005, AUTH-007       |
| **Total**   | **48**|                                    |

---

## Unit Tests

### TC-AUTH-001: Login — Valid Credentials

| Field       | Value                              |
|-------------|------------------------------------|
| Priority    | CRITICAL                           |
| Type        | Unit                               |
| Requirement | AUTH-001                           |

**Pre-conditions**
- User exists: `email=user@test.com`, password hashed with `bcrypt(cost=12, "correct123")`
- `JWT_SECRET` configured

**Test Steps**
1. Call `authService.login({ email: "user@test.com", password: "correct123" })`
2. Service queries user from mock DB
3. Service compares password with bcrypt

**Expected Results**
- Returns `{ accessToken, refreshToken, user }`
- `accessToken` is a valid JWT containing `{ userId, role, iat, exp }`
- `accessToken` expires in 15 minutes
- `refreshToken` expires in 7 days
- `user` object contains `{ id, email, role }` — no password field

**Test Data**
```json
{ "id": "user-001", "email": "user@test.com", "role": "consumer" }
```

---

### TC-AUTH-002: Login — Invalid Password

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `authService.login({ email: "user@test.com", password: "wrong123" })`
2. `bcrypt.compare` returns `false`

**Expected Results**
- Throws `UnauthorizedException`
- Message: `"Invalid email or password"`
- No tokens returned

---

### TC-AUTH-003: Login — User Not Found

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `authService.login({ email: "notfound@test.com", password: "anypass" })`
2. Mock DB returns `null`

**Expected Results**
- Throws `UnauthorizedException`
- Message: `"Invalid email or password"` (same wording as TC-AUTH-002 to prevent email enumeration)

---

### TC-AUTH-004: Registration — Valid Data

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | AUTH-001 |

**Pre-conditions**
- `email=newuser@test.com` does not exist in the database
- Password meets policy (≥8 chars, uppercase, special character)

**Test Steps**
1. Call `authService.register({ email: "newuser@test.com", password: "Password1!" })`
2. Service validates email format
3. Service hashes password with bcrypt
4. Service inserts user record

**Expected Results**
- Returns `{ id, email, role, createdAt }` — no tokens, no password
- `role` defaults to `"consumer"`
- Password stored as bcrypt hash with cost = 12

---

### TC-AUTH-005: Registration — Email Already Exists

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `authService.register({ email: "existing@test.com", password: "Password1!" })`
2. Mock DB check finds existing user

**Expected Results**
- Throws `ConflictException`
- Message: `"Email already registered"`

---

### TC-AUTH-006: Registration — Invalid Email Format

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Data**
- `"notanemail"` (missing `@`)
- `"user@"` (missing domain)
- `"user@.com"` (missing domain name)

**Expected Results**
- Throws `BadRequestException`
- Message: `"Invalid email format"`

---

### TC-AUTH-007: Registration — Weak Password

| Field       | Value            |
|-------------|------------------|
| Priority    | MEDIUM           |
| Type        | Unit             |
| Requirement | SEC-002          |

**Test Data**
- `"short"` — only 5 characters
- `"onlynum123"` — no uppercase or special character
- `"nouppercase123!"` — no uppercase letter

**Expected Results**
- Throws `BadRequestException`
- Message: `"Password must be 8+ characters, contain uppercase and special character"`

---

### TC-AUTH-008: Refresh Token — Valid Token

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Pre-conditions**
- `refreshToken` issued 2 days ago; expires in 7 days (not expired)

**Test Steps**
1. Call `authService.refreshToken(refreshToken)`
2. Service verifies JWT signature and expiry

**Expected Results**
- Returns new `{ accessToken }` and the same `refreshToken` (not rotated; reused)
- New `accessToken` has updated `iat`/`exp`
- Refresh token expiry unchanged (still based on original issuance)

---

### TC-AUTH-009: Refresh Token — Expired Token

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Expected Results**
- `jwt.verify()` throws `TokenExpiredError`
- Service throws `UnauthorizedException`, message: `"Token expired"`
- No new tokens returned

---

### TC-AUTH-010: Refresh Token — Invalid Signature

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `authService.refreshToken(tamperedToken)` where token was signed with a different secret

**Expected Results**
- `jwt.verify()` throws `JsonWebTokenError`
- Service throws `UnauthorizedException`, message: `"Invalid token"`

---

### TC-AUTH-011: Token Verification — Valid Token

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Token signed with correct `JWT_SECRET`, not expired

**Expected Results**
- Returns decoded payload: `{ userId, role, iat, exp }`
- No exception thrown

---

### TC-AUTH-012: Token Verification — Malformed Token

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- `"not.jwt.token"` (invalid structure)
- `"xxx.yyy"` (missing signature segment)
- `""` (empty string)

**Expected Results**
- Throws `UnauthorizedException`, message: `"Invalid token format"`

---

### TC-AUTH-013: Token Verification — Missing Token

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Call `authService.verifyToken(null)` or `verifyToken(undefined)`

**Expected Results**
- Throws `UnauthorizedException`, message: `"Token required"`

---

### TC-AUTH-014: Password Reset Request — Valid Email

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- User exists; email service mocked

**Test Steps**
1. Call `authService.requestPasswordReset({ email: "user@test.com" })`
2. Service generates 32-byte random reset token with 1h expiry
3. Service saves token (hashed) to DB and sends email

**Expected Results**
- Returns `{ message: "Reset email sent" }`
- Reset token saved in DB (hashed)
- Email sent to user

---

### TC-AUTH-015: Password Reset Request — User Not Found

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Expected Results**
- Returns `{ message: "Reset email sent" }` regardless of whether user exists (security: no enumeration)
- No email sent; error logged internally

---

### TC-AUTH-016: Password Reset Confirmation — Valid Token

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Reset token generated <1h ago, not yet used

**Test Steps**
1. Call `authService.resetPassword({ token: "reset-token-123", newPassword: "NewPass1!" })`
2. Service validates token (not expired, hash matches)
3. Service validates new password policy
4. Service updates password hash and invalidates token

**Expected Results**
- Password updated in DB
- Token marked as used/expired
- Returns `{ message: "Password reset successfully" }`

---

### TC-AUTH-017: Password Reset Confirmation — Expired Token

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Expected Results**
- Throws `UnauthorizedException`, message: `"Reset token expired"`
- Password not changed

---

### TC-AUTH-018: Password Reset Confirmation — Token Already Used

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Expected Results**
- Throws `UnauthorizedException`, message: `"Reset token already used"`

---

### TC-AUTH-019: Change Password — Valid Current Password

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- User authenticated; current password correct

**Test Steps**
1. Call `authService.updatePassword(userId, { currentPassword: "Old123!", newPassword: "New456!" })`
2. Service verifies current password and validates new password policy
3. Service updates hash in DB

**Expected Results**
- Returns `{ message: "Password updated" }`
- Old password no longer accepted

---

### TC-AUTH-020: Change Password — Incorrect Current Password

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Expected Results**
- Throws `UnauthorizedException`, message: `"Current password incorrect"`
- Password not changed

---

### TC-AUTH-021: Change Password — Same as Current

| Field    | Value |
|----------|-------|
| Priority | LOW   |
| Type     | Unit  |

**Expected Results**
- Throws `BadRequestException`, message: `"New password must be different from current password"`

---

### TC-AUTH-022: Logout — Client-Side Token Discard

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- User holds valid `accessToken` and `refreshToken`

**Note**: Token blacklisting on logout is not implemented (AUTH). Logout relies on access token expiry (15 min TTL). Client is responsible for discarding stored tokens.

**Test Steps**
1. Call `authService.logout(userId)`
2. Verify no server-side state is mutated

**Expected Results**
- Returns `{ message: "Logged out successfully" }`
- No Redis blacklist entry created
- Token remains technically valid until natural expiry (15 min)

---

### TC-AUTH-023: Post-Logout Token — Still Valid Until Expiry

| Field    | Value |
|----------|-------|
| Priority | LOW   |
| Type     | Unit  |

**Note**: Because token blacklisting is not implemented, a discarded access token can still be used until it expires. This test documents the known behaviour.

**Expected Results**
- A previously-issued `accessToken` used after logout returns HTTP 200 (not rejected server-side)
- Mitigation: short 15-minute TTL limits window of misuse

---

### TC-AUTH-024: JWT Claims — Missing Role

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- JWT payload: `{ userId, iat, exp }` — role claim absent

**Expected Results**
- Throws `UnauthorizedException`, message: `"Missing role in token"`

---

### TC-AUTH-025: JWT Claims — Invalid Role Value

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- JWT payload: `{ userId, role: "superadmin", iat, exp }` — not in `[consumer, staff, manager, admin]`

**Expected Results**
- Throws `UnauthorizedException`, message: `"Invalid role in token"`

---

## Integration Tests

### TC-AUTH-026: Login — Full Database Flow

| Field       | Value                    |
|-------------|--------------------------|
| Priority    | CRITICAL                 |
| Type        | Integration              |
| Requirement | AUTH-001                 |

**Pre-conditions**
- Real PostgreSQL test DB with seeded user (`email=user@test.com`, hashed password)

**Test Steps**
1. `POST /api/auth/login` `{ email: "user@test.com", password: "correct123" }`

**Expected Results**
- HTTP 200
- Body: `{ accessToken, refreshToken, user: { id, email, role } }`
- Both tokens are valid JWTs
- User record in DB unchanged

---

### TC-AUTH-027: Registration — Full Database Flow

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Pre-conditions**
- `user@newtest.com` does not exist in DB

**Test Steps**
1. `POST /api/auth/register` `{ email: "user@newtest.com", password: "Password1!" }`

**Expected Results**
- HTTP 201
- User row inserted: `role="consumer"`, bcrypt hash stored, `createdAt` set
- `POST /api/auth/login` with new credentials succeeds

---

### TC-AUTH-028: Refresh Token — Concurrent Requests

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- User holds a valid `refreshToken`

**Test Steps**
1. Send two simultaneous `POST /api/auth/refresh` requests with the same token

**Expected Results**
- Both requests succeed (HTTP 200) since the refresh token is reused and not rotated (AUTH-003)
- Both return a new `accessToken`; the same `refreshToken` remains valid
- No race condition errors or duplicate issuance issues

---

### TC-AUTH-029: Password Reset — Email Delivery

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Pre-conditions**
- Email service mocked with capture; user exists in DB

**Test Steps**
1. `POST /api/auth/forgot-password` `{ email: "user@test.com" }`

**Expected Results**
- HTTP 200
- Email captured: subject `"Password Reset Request"`, body contains reset link and expiry
- Reset token stored in DB (hashed), expires in 1 hour

---

### TC-AUTH-030: Logout — Response and Token Lifecycle

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Pre-conditions**
- User logged in with valid token

**Note**: Token blacklisting is not implemented. Logout response is HTTP 200 but the access token remains usable until natural expiry.

**Test Steps**
1. `POST /api/auth/logout` with valid `accessToken`
2. Re-use the same token on a protected endpoint within the 15-minute window

**Expected Results**
- Logout: HTTP 200, body `{ message: "Logged out successfully" }`
- Subsequent request with same token: HTTP 200 (token still technically valid)
- No `blacklist:{token}` key in Redis

---

### TC-AUTH-031: JWT Key Rotation — Old Tokens Rejected

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- Token signed with `JWT_SECRET = "old-secret"`
- `JWT_SECRET` rotated to `"new-secret"`

**Expected Results**
- Request with old token returns HTTP 401, message: `"Invalid token"`
- User must re-authenticate

---

### TC-AUTH-032–035: RBAC — Endpoint Access by Role

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |
| Requirement | AUTH-002 |

| Test ID      | Role     | Endpoint                | Expected     |
|--------------|----------|-------------------------|--------------|
| TC-AUTH-032  | Consumer | `GET /products`         | HTTP 200     |
| TC-AUTH-033  | Staff    | `POST /admin/products`  | HTTP 201     |
| TC-AUTH-034  | Manager  | `POST /admin/approvals` | HTTP 200     |
| TC-AUTH-035  | Admin    | `GET /admin/users`      | HTTP 200     |

Consumers attempting staff/admin endpoints receive HTTP 403.

---

## E2E Tests

### TC-AUTH-036: Register → Email Verification → Login → Dashboard

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Note**: OAuth2 (Google/social login) is not implemented. Authentication is email + password only. Email verification is required before login (AUTH-007).

**Test Steps**
1. Navigate to `/register`
2. Complete form: email, password, confirm password → submit
3. Check mock email service for 6-digit verification code
4. Submit verification code
5. Navigate to `/login`, enter credentials → submit
6. Verify redirect to `/dashboard`

**Expected Results**
- Registration: HTTP 201; verification code emailed
- Verification: account activated; redirect to login
- Login: HTTP 200, `accessToken` + `refreshToken` returned
- Dashboard loads with authenticated user's email visible

---

### TC-AUTH-037: Forgot Password → Reset → Login with New Password

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. Navigate to `/forgot-password`, enter email, submit
2. Capture reset link from test email service
3. Navigate to reset link, enter new password, submit
4. Verify redirect to `/login`
5. Login with new password

**Expected Results**
- Confirmation message displayed after step 1
- Reset link opens valid reset page
- New password accepted at login; old password rejected

---

### TC-AUTH-038–040: Role-Based Page Access

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

| Test ID     | User Role | Navigates To       | Expected Result       |
|-------------|-----------|--------------------|-----------------------|
| TC-AUTH-038 | Consumer  | `/admin`           | Redirect to 403 page  |
| TC-AUTH-039 | Staff     | Approval action    | Action blocked (403)  |
| TC-AUTH-040 | Admin     | All sections       | Full access granted   |
