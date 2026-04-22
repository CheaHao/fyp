# TC-SEC: Security & Data Protection

**Document ID**: TD-013
**Version**: 1.0
**Module Code**: SEC
**Coverage Target**: 90% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference         |
|-------------|--------|-------------------------------|
| Unit        | 30     | SEC-001, SEC-002, SEC-005     |
| Integration | 22     | SEC-001, SEC-005              |
| E2E/Security| 20     | USE-CASE-UC-2, PDPA, GDPR     |
| **Total**   | **72** |                               |

Covers: JWT/OAuth2 authentication, bcrypt password hashing, SQL injection prevention, XSS sanitization, CSRF protection, rate limiting, MFA (TOTP), PII encryption, TLS enforcement, secrets management, SAST/DAST scanning, and data privacy compliance.

---

## Unit Tests

### TC-SEC-001: JWT — Token Generation and Validation

| Field       | Value   |
|-------------|---------|
| Priority    | CRITICAL |
| Type        | Unit    |
| Requirement | SEC-001 |

**Test Steps**
1. Generate JWT with user claims `{ userId, role, iat, exp }`
2. Validate signature and expiry

**Expected Results**
- Valid token accepted; claims extracted correctly
- Expired token rejected with `UnauthorizedException`
- Tampered signature rejected

---

### TC-SEC-002: Password Hashing — bcrypt

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Hash password with bcrypt at cost=12
2. Compare plain password against stored hash

**Expected Results**
- Hash created with unique salt
- Correct password comparison returns `true`
- Wrong password comparison returns `false`
- Hash is not reversible (one-way)

---

### TC-SEC-003: API Key — Rotation

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Generate API key for client
2. Call `apiKeyService.rotate(clientId)` — invalidate old, issue new

**Expected Results**
- New key functional immediately
- Old key returns HTTP 401
- Client notified of rotation

---

### TC-SEC-004: SQL Injection — Prevention via Parameterized Queries

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Data**
- Injection attempt: `'; DROP TABLE products; --`
- Injection in search: `' OR '1'='1`

**Expected Results**
- ORM/query builder treats all inputs as parameters (not raw SQL)
- Injection strings stored as literal text or rejected
- No DB schema changes occur

---

### TC-SEC-005: XSS — Content Sanitization

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Data**
- Input: `<script>alert('xss')</script>`
- Input: `<img src=x onerror="alert(1)">`

**Expected Results**
- Script tags removed or escaped before storage
- HTML entities used in rendered output
- No JavaScript executed in browser

---

### TC-SEC-006: CSRF — Token Validation

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. State-changing request submitted without CSRF token
2. State-changing request submitted with invalid CSRF token

**Expected Results**
- Both requests rejected: HTTP 403
- CSRF token refreshed per session
- `SameSite=Strict` or `SameSite=Lax` cookie attribute set

---

### TC-SEC-007: Rate Limiting — Brute Force on Auth Endpoints

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Steps**
1. Send 10 failed login attempts within 1 minute from same IP

**Expected Results**
- Account temporarily locked after threshold (e.g., 5 failures)
- IP-based rate limit applied: 429 Too Many Requests
- User notified of account lock with unlock instructions

---

*Additional unit tests cover: password complexity validation, PII field encryption, secure file upload validation (MIME type, size), environment variable security (secrets not logged), cryptographic randomness for token generation, JWT expiration enforcement. Target: 30 total.*

---

## Integration Tests

### TC-SEC-031: OAuth2 — Google Login Flow

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. User initiates Google OAuth2 flow
2. Mock OAuth server returns authorization code
3. App exchanges code for `access_token` and `id_token`
4. User profile created/updated in DB

**Expected Results**
- OAuth flow completes end-to-end with mock
- User session created; JWT issued
- No tokens stored in logs or responses

---

### TC-SEC-032: MFA — TOTP Verification

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. User with MFA enabled logs in with valid password
2. Prompted for TOTP code from authenticator app
3. Enter valid 6-digit code

**Expected Results**
- Correct code: session created
- Incorrect code: attempt counter incremented; locked after N failures
- Backup codes accepted as fallback

---

### TC-SEC-033: PII Encryption — At Rest

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. Store user data containing email, phone, and address
2. Inspect raw DB values via direct DB query

**Expected Results**
- Sensitive fields encrypted with AES-256 in DB
- Decryption works for authorized application queries
- Encryption key rotation possible without data loss

---

### TC-SEC-034: TLS — HTTPS Enforcement

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. Send request to `http://` endpoint

**Expected Results**
- Redirected to `https://` (301)
- TLS 1.2+ only; TLS 1.0/1.1 rejected
- Certificate valid and not expired

---

### TC-SEC-035: Secrets Management — KeyVault Integration

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Expected Results**
- DB password, API keys, and JWT secret sourced from KeyVault at startup
- No secrets present in config files, environment dumps, or application logs
- Key rotation possible without application redeployment

---

*Additional integration tests cover: audit logging completeness, PII absent from application logs, secure cookie attributes (HttpOnly, Secure, SameSite), permission matrix enforcement, data export compliance (GDPR right-to-access). Target: 22 total.*

---

## E2E and Security Tests

### TC-SEC-056: OWASP ZAP — Automated DAST Scan

| Field    | Value          |
|----------|----------------|
| Priority | CRITICAL       |
| Type     | Security (DAST)|

**Test Steps**
1. Run OWASP ZAP active scan against staging environment

**Expected Results**
- Zero critical or high severity findings
- Medium findings documented with remediation plan
- Scan results archived per release

---

### TC-SEC-057: Dependency Vulnerability Scan

| Field    | Value         |
|----------|---------------|
| Priority | HIGH          |
| Type     | Security      |

**Test Steps**
1. Run `npm audit` and Snyk on all packages

**Expected Results**
- No critical/high CVEs in direct or transitive dependencies
- Dependency versions pinned; patch SLA: critical ≤24h, high ≤7 days

---

### TC-SEC-058: SAST — Semgrep Code Scan

| Field    | Value         |
|----------|---------------|
| Priority | HIGH          |
| Type     | Security (SAST)|

**Test Steps**
1. Run Semgrep ruleset against codebase on each PR

**Expected Results**
- Hardcoded secrets flagged and blocked
- Unsafe deserialization patterns caught
- Common injection patterns detected

---

### TC-SEC-059: User Data Privacy — Export and Delete

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. User requests data export (`GET /api/user/data-export`)
2. User requests account deletion (`DELETE /api/user`)

**Expected Results**
- Export: all personal data returned in JSON; email delivered within 24h (GDPR requirement)
- Deletion: account, orders, alerts, and PII removed (soft-delete with 30-day grace period)
- Audit record retained in anonymized form

---

*Additional E2E tests cover: session timeout enforcement, logout clears all session tokens, secure password reset link expiry, account lockout recovery flow, suspicious login alerting. Target: 20 total.*

---

## Compliance Coverage

| Standard | Requirement                                  | Test Cases              |
|----------|----------------------------------------------|-------------------------|
| PDPA (MY) | Consent for data collection                 | TC-SEC-059              |
| PDPA (MY) | Data minimization                           | TC-SEC-033              |
| GDPR     | Right to access                              | TC-SEC-059              |
| GDPR     | Right to erasure                             | TC-SEC-059              |
| General  | Data residency (Malaysia-based storage)      | TC-SEC-033, TC-SEC-035  |
