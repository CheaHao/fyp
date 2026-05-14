# Email Service Replacement Bugfix Design

## Overview

All transactional emails in the ValueTrack application are broken in production because DigitalOcean blocks outbound TCP connections to `smtp.gmail.com:587`. The `EmailService` in `apps/api/src/common/services/email.service.ts` hardcodes Gmail SMTP as the default host, which makes every email attempt fail with a connection error on DigitalOcean.

The fix is a targeted one-line change to the default SMTP host — replacing `smtp.gmail.com` with `smtp-relay.brevo.com` — plus corresponding updates to the `.env.example`, `.env.production.example`, and `.env.staging.example` files to document the new provider. No email template, subject line, recipient logic, or dev-mode fallback behavior changes.

## Glossary

- **Bug_Condition (C)**: The condition that triggers the bug — `SMTP_HOST` resolves to `smtp.gmail.com` (either explicitly or via the hardcoded default) while running on DigitalOcean infrastructure, causing all outbound SMTP connections to fail
- **Property (P)**: The desired behavior when the bug condition holds — the SMTP transporter connects to `smtp-relay.brevo.com:587` and delivers email without a connection error
- **Preservation**: All existing email content (subjects, HTML bodies, recipient handling, dev-mode console logging) that must remain byte-for-byte identical after the fix
- **EmailService**: The NestJS injectable service in `apps/api/src/common/services/email.service.ts` that owns all transactional email logic
- **devMode**: The operational mode when `SMTP_USER` or `SMTP_PASS` is absent/empty — the transporter is `null` and email content is logged to the console instead of sent
- **transporter**: The `nodemailer.Transporter` instance created in the `EmailService` constructor, configured with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`
- **Brevo SMTP relay**: The replacement SMTP provider at `smtp-relay.brevo.com:587`, not blocked by DigitalOcean, free up to 300 emails/day, no DNS/domain ownership required

## Bug Details

### Bug Condition

The bug manifests whenever the application attempts to send any transactional email on DigitalOcean. The `EmailService` constructor calls `nodemailer.createTransport` with `host` defaulting to `'smtp.gmail.com'`. DigitalOcean blocks outbound port 587 to Gmail SMTP at the network level, so the TCP handshake never completes and `transporter.sendMail` throws a connection error.

**Formal Specification:**
```
FUNCTION isBugCondition(config)
  INPUT: config of type { smtpHost: string, runningOnDigitalOcean: boolean }
  OUTPUT: boolean

  RETURN config.smtpHost = 'smtp.gmail.com'
         AND config.runningOnDigitalOcean = true
END FUNCTION
```

### Examples

- **Verification code email**: User submits their email during registration → `sendVerificationCodeEmail` is called → `transporter.sendMail` throws `ECONNREFUSED` or `ETIMEDOUT` → `AuthService.sendVerificationCode` catches the error and throws `BadRequestException('Failed to send verification email. Please try again.')` → user cannot complete registration
- **Password reset email**: User requests a password reset → `sendPasswordResetEmail` is called → connection error → reset link is never delivered → user cannot recover their account
- **Approval request notification**: A manager-approval workflow is triggered → `sendApprovalRequestEmail` is called → connection error → manager(s) are never notified → approval queue stalls silently
- **Approval outcome notification**: A manager approves or rejects a request → `sendApprovalReviewedEmail` is called → connection error → requester is never informed of the decision
- **Dev mode (not affected)**: When `SMTP_USER`/`SMTP_PASS` are absent, `devMode = true`, `transporter = null`, and no SMTP connection is attempted — this path is unaffected by the bug

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- `sendVerificationCodeEmail(to, code)` must continue to send an HTML email with subject `"ValueTrack - Email Verification Code"` containing the 6-digit code in the styled `<span>` block
- `sendPasswordResetEmail(to, resetLink)` must continue to send an HTML email with subject `"ValueTrack - Password Reset"` containing the clickable reset button and fallback plain-text link
- `sendApprovalRequestEmail(to[], data)` must continue to send an HTML email to all recipients in the array, listing requester, action, item, and submission timestamp
- `sendApprovalReviewedEmail(to, data)` must continue to send an HTML email indicating approved/rejected status with the reviewer's note when provided
- Dev mode (no `SMTP_USER`/`SMTP_PASS`) must continue to log email details to the console via `logger.warn` without throwing errors
- All recipient domains (`@gmail.com`, `@student.usm.my`, any other domain) must continue to be passed through to the transporter unchanged

**Scope:**
All inputs that do NOT involve the SMTP host configuration are completely unaffected by this fix. This includes:
- Email template HTML and inline styles
- Email subject lines
- Recipient address handling (single string or array)
- The `formatLabel` helper method
- The `devMode` detection logic (`!smtpUser || !smtpPass`)
- The `sendEmail` private method's error handling and logging
- The `fromAddress` resolution from `EMAIL_FROM` or `SMTP_USER`

## Hypothesized Root Cause

The root cause is a single hardcoded default value in the `EmailService` constructor:

```typescript
// apps/api/src/common/services/email.service.ts, line ~29
host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
```

When `SMTP_HOST` is not set in the environment (which is the case in the current production `.env`), `ConfigService.get` returns the fallback `'smtp.gmail.com'`. DigitalOcean's network policy blocks outbound connections to `smtp.gmail.com:587`, so every `sendMail` call fails at the TCP connection stage.

**Contributing factors:**
1. **Missing `SMTP_HOST` in production `.env`**: The `.env.production.example` file does not include `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, or `EMAIL_FROM` at all — operators have no template to follow when configuring email in production
2. **Hardcoded Gmail default**: The fallback value `'smtp.gmail.com'` was appropriate for local development but becomes the active value in production when the env var is absent
3. **No connection validation at startup**: The service does not test the SMTP connection on initialization, so the misconfiguration is only discovered when the first email is attempted

## Correctness Properties

Property 1: Bug Condition - Brevo SMTP Host Resolves Connection

_For any_ `EmailService` instance where `SMTP_HOST` is set to `smtp-relay.brevo.com` (or defaults to it), `SMTP_USER` and `SMTP_PASS` are non-empty, and a send method is called with a valid recipient and payload, the fixed `EmailService` SHALL invoke `transporter.sendMail` with `host: 'smtp-relay.brevo.com'` and SHALL NOT throw a connection error due to DigitalOcean's network policy.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

Property 2: Preservation - Email Content and Behavior Unchanged

_For any_ call to `sendVerificationCodeEmail`, `sendPasswordResetEmail`, `sendApprovalRequestEmail`, or `sendApprovalReviewedEmail` with the same inputs, the fixed `EmailService` SHALL produce exactly the same `sendMail` arguments (subject, HTML body, recipient list, from address) as the original `EmailService`, and SHALL preserve dev-mode console-logging behavior when `SMTP_USER`/`SMTP_PASS` are absent.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**

## Fix Implementation

### Changes Required

**File 1**: `apps/api/src/common/services/email.service.ts`

**Function**: `EmailService` constructor

**Specific Changes**:
1. **Change default SMTP host**: Replace the hardcoded fallback `'smtp.gmail.com'` with `'smtp-relay.brevo.com'`
   ```typescript
   // Before
   host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
   // After
   host: this.configService.get<string>('SMTP_HOST', 'smtp-relay.brevo.com'),
   ```
   No other changes to `email.service.ts` are required.

---

**File 2**: `.env.example`

**Specific Changes**:
1. **Update the SMTP comment block** to document Brevo instead of Gmail:
   - Change the section comment from `# Email (Gmail SMTP)` to `# Email (Brevo SMTP relay)`
   - Replace the Gmail App Password instructions with Brevo SMTP credential instructions
   - Change `SMTP_HOST=smtp.gmail.com` to `SMTP_HOST=smtp-relay.brevo.com`
   - Keep `SMTP_PORT=587`, `SMTP_USER=`, `SMTP_PASS=`, `EMAIL_FROM=` unchanged

---

**File 3**: `.env.production.example`

**Specific Changes**:
1. **Add the missing SMTP block** so production operators have a template:
   ```
   # Email (Brevo SMTP relay)
   SMTP_HOST=smtp-relay.brevo.com
   SMTP_PORT=587
   SMTP_USER=CHANGE_ME_BREVO_SMTP_USER
   SMTP_PASS=CHANGE_ME_BREVO_SMTP_KEY
   EMAIL_FROM=CHANGE_ME_SENDER_ADDRESS
   ```

---

**File 4**: `.env.staging.example`

**Specific Changes**:
1. **Add the missing SMTP block** (same structure as production example, with staging-appropriate placeholder values)

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate the bug on unfixed code (wrong host default), then verify the fix works correctly and preserves all existing email behavior.

Because the bug is infrastructure-level (DigitalOcean network policy), unit tests mock the nodemailer transporter. The bug condition is verified by asserting the host value passed to `createTransport`, not by making real SMTP connections.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix. Confirm that the root cause is the hardcoded `'smtp.gmail.com'` default.

**Test Plan**: Instantiate `EmailService` without setting `SMTP_HOST` in the environment and inspect the `host` argument passed to `nodemailer.createTransport`. Assert that it equals `'smtp.gmail.com'` — this confirms the bug condition is present on unfixed code.

**Test Cases**:
1. **No SMTP_HOST env var**: Instantiate `EmailService` with `SMTP_USER` and `SMTP_PASS` set but `SMTP_HOST` absent → assert `createTransport` was called with `host: 'smtp.gmail.com'` (will fail on fixed code, confirming the fix)
2. **sendVerificationCodeEmail on Gmail host**: Call `sendVerificationCodeEmail` with a mock transporter that rejects with `ECONNREFUSED` → assert the error propagates (simulates DigitalOcean behavior)
3. **sendPasswordResetEmail on Gmail host**: Same as above for password reset
4. **sendApprovalRequestEmail on Gmail host**: Same as above for approval request
5. **sendApprovalReviewedEmail on Gmail host**: Same as above for approval outcome

**Expected Counterexamples**:
- `createTransport` is called with `host: 'smtp.gmail.com'` when `SMTP_HOST` is not set
- All four send methods propagate the connection error thrown by the mock transporter

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds (no `SMTP_HOST` env var), the fixed `EmailService` uses `smtp-relay.brevo.com` as the host.

**Pseudocode:**
```
FOR ALL config WHERE isBugCondition(config) DO
  service := new EmailService(configWithoutSmtpHost)
  ASSERT transporterCreatedWith(host = 'smtp-relay.brevo.com')
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold (explicit `SMTP_HOST` set, or dev mode), the fixed `EmailService` produces exactly the same behavior as the original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT originalEmailService.sendX(input) = fixedEmailService.sendX(input)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many arbitrary email addresses, codes, reset links, and approval data objects automatically
- It catches edge cases like empty strings, special characters in email content, and multi-recipient arrays
- It provides strong guarantees that subject lines, HTML content, and recipient handling are unchanged across the full input domain

**Test Cases**:
1. **Subject line preservation**: For any `(to, code)`, `sendVerificationCodeEmail` must call `sendMail` with `subject: 'ValueTrack - Email Verification Code'`
2. **Verification code in HTML**: For any `(to, code)`, the HTML body passed to `sendMail` must contain the code string
3. **Password reset subject preservation**: For any `(to, resetLink)`, subject must be `'ValueTrack - Password Reset'`
4. **Reset link in HTML**: For any `(to, resetLink)`, the HTML body must contain the reset link
5. **Approval request all recipients**: For any array of recipients `to[]`, `sendMail` must be called with all addresses joined in the `to` field
6. **Approval reviewed status in HTML**: For any `(to, data)` where `data.status` is `'approved'` or `'rejected'`, the HTML must reflect the correct status label and color
7. **Dev mode no-throw**: For any call to any send method when `SMTP_USER`/`SMTP_PASS` are absent, no error is thrown and `logger.warn` is called

### Unit Tests

- Test that `EmailService` constructor calls `nodemailer.createTransport` with `host: 'smtp-relay.brevo.com'` when `SMTP_HOST` is not set
- Test that `EmailService` constructor calls `nodemailer.createTransport` with the explicit `SMTP_HOST` value when it is set
- Test that `devMode` is `true` when `SMTP_USER` is empty, and `transporter` is `null`
- Test that `devMode` is `true` when `SMTP_PASS` is empty
- Test that each send method calls `logger.warn` in dev mode and does not call `sendMail`
- Test that `sendApprovalRequestEmail` joins multiple recipients with `', '` in the `to` field
- Test that `sendApprovalReviewedEmail` omits the `Note` table row when `reviewNote` is absent

### Property-Based Tests

- Generate arbitrary `(to: string, code: string)` pairs and verify `sendVerificationCodeEmail` always passes `subject: 'ValueTrack - Email Verification Code'` and HTML containing `code` to `sendMail`
- Generate arbitrary `(to: string, resetLink: string)` pairs and verify `sendPasswordResetEmail` always passes `subject: 'ValueTrack - Password Reset'` and HTML containing `resetLink` to `sendMail`
- Generate arbitrary recipient arrays `(to: string[])` and verify `sendApprovalRequestEmail` always passes all addresses to `sendMail`
- Generate arbitrary `status: 'approved' | 'rejected'` values and verify `sendApprovalReviewedEmail` HTML always contains the correct status label
- Generate arbitrary `SMTP_HOST` values and verify the transporter is always created with exactly that host (no override by the fix)

### Integration Tests

- Instantiate `EmailService` with `SMTP_HOST=smtp-relay.brevo.com` and a mock transporter; call all four send methods and assert `sendMail` is called with the correct arguments end-to-end
- Verify that switching from `SMTP_HOST=smtp.gmail.com` to `SMTP_HOST=smtp-relay.brevo.com` (or removing `SMTP_HOST`) changes only the host in `createTransport` and nothing else in the service behavior
- Verify that the `AuthService` integration (calling `emailService.sendVerificationCodeEmail` and `emailService.sendPasswordResetEmail`) continues to work correctly after the fix
