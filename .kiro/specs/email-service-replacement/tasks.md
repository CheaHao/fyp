# Implementation Plan

## Overview

Fix the broken transactional email delivery by replacing the hardcoded Gmail SMTP default with Brevo SMTP relay, update environment template files, and validate the fix with property-based and unit tests.

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "2"] },
    { "wave": 2, "tasks": ["3.1"] },
    { "wave": 3, "tasks": ["3.2", "3.3", "3.4", "3.5", "3.6"] },
    { "wave": 4, "tasks": ["4.1", "4.2", "4.3", "4.4", "4.5", "4.6"] },
    { "wave": 5, "tasks": ["5"] }
  ]
}
```

## Tasks

- [x] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Gmail Default Host Causes Connection Failure
  - **CRITICAL**: This test MUST FAIL on unfixed code — failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior — it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate that `EmailService` defaults to `smtp.gmail.com` when `SMTP_HOST` is not set
  - **Scoped PBT Approach**: The bug is deterministic — scope the property to the concrete failing case: `SMTP_HOST` absent, `SMTP_USER` and `SMTP_PASS` present
  - Create test file `apps/api/src/common/services/email.service.spec.ts`
  - Install `fast-check` as a dev dependency: `pnpm add -D fast-check --filter @valuetrack/api`
  - Mock `nodemailer` using `jest.mock('nodemailer')` and capture the argument passed to `createTransport`
  - **Test case 1 — default host is Gmail (the bug)**:
    - Instantiate `EmailService` via `Test.createTestingModule` with `ConfigService` providing `SMTP_USER=user@example.com`, `SMTP_PASS=secret`, but NO `SMTP_HOST`
    - Assert `nodemailer.createTransport` was called with `host: 'smtp.gmail.com'`
    - Run on UNFIXED code → **EXPECTED OUTCOME: PASSES** (confirms the bug condition is present)
    - After fix this assertion will FAIL — that is the signal to invert it (see task 3.5)
  - **Test case 2 — connection error propagates (simulates DigitalOcean block)**:
    - Use `fc.property(fc.emailAddress(), fc.string())` to generate arbitrary `(to, code)` pairs
    - Configure mock transporter's `sendMail` to reject with `{ code: 'ECONNREFUSED' }`
    - Assert `sendVerificationCodeEmail(to, code)` throws `'Failed to send email via SMTP'`
    - Repeat for `sendPasswordResetEmail`, `sendApprovalRequestEmail`, `sendApprovalReviewedEmail`
    - Run on UNFIXED code → **EXPECTED OUTCOME: PASSES** (confirms error propagation)
  - Document counterexamples found (e.g., `createTransport` called with `host: 'smtp.gmail.com'` when `SMTP_HOST` is absent)
  - Mark task complete when test is written, run, and the default-host assertion is documented
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Email Content and Behavior Unchanged
  - **IMPORTANT**: Follow observation-first methodology — run the UNFIXED code with non-buggy inputs and record actual outputs before writing assertions
  - **Non-buggy inputs**: any call where `SMTP_HOST` is explicitly set (so `isBugCondition` is false), OR any call in dev mode (`SMTP_USER`/`SMTP_PASS` absent)
  - Add to `apps/api/src/common/services/email.service.spec.ts`
  - **Observe on unfixed code** (explicit `SMTP_HOST=smtp-relay.brevo.com` or any non-Gmail host):
    - `sendVerificationCodeEmail('test@example.com', '123456')` → `sendMail` called with `subject: 'ValueTrack - Email Verification Code'` and HTML containing `'123456'`
    - `sendPasswordResetEmail('test@example.com', 'https://example.com/reset')` → `sendMail` called with `subject: 'ValueTrack - Password Reset'` and HTML containing the link
    - `sendApprovalRequestEmail(['a@x.com', 'b@x.com'], data)` → `sendMail` called with `to` containing both addresses
    - `sendApprovalReviewedEmail('test@example.com', { ...data, status: 'approved' })` → HTML contains `'Approved'`
    - Dev mode (no `SMTP_USER`/`SMTP_PASS`) → no `sendMail` call, `logger.warn` called, no error thrown
  - **Write property-based tests** using `fast-check` capturing the observed patterns:
    - `fc.property(fc.emailAddress(), fc.string({ minLength: 6, maxLength: 6 }), (to, code) => ...)` — assert subject is always `'ValueTrack - Email Verification Code'` and HTML contains `code`
    - `fc.property(fc.emailAddress(), fc.webUrl(), (to, link) => ...)` — assert subject is always `'ValueTrack - Password Reset'` and HTML contains `link`
    - `fc.property(fc.array(fc.emailAddress(), { minLength: 1, maxLength: 5 }), (recipients) => ...)` — assert all addresses appear in the `to` field passed to `sendMail`
    - `fc.property(fc.constantFrom('approved', 'rejected'), (status) => ...)` — assert HTML contains `'Approved'` or `'Rejected'` matching the status
    - `fc.property(fc.string(), (smtpHost) => ...)` — assert `createTransport` is called with exactly the provided `SMTP_HOST` value (no override)
  - Run tests on UNFIXED code → **EXPECTED OUTCOME: All PASS** (confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 3. Fix the hardcoded Gmail SMTP default and update environment templates

  - [x] 3.1 Change the default SMTP host in `EmailService`
    - Open `apps/api/src/common/services/email.service.ts`
    - On the line inside the `else` branch of the constructor, change:
      ```typescript
      // Before
      host: this.configService.get<string>('SMTP_HOST', 'smtp.gmail.com'),
      // After
      host: this.configService.get<string>('SMTP_HOST', 'smtp-relay.brevo.com'),
      ```
    - No other changes to `email.service.ts` are required — all templates, subjects, recipient logic, dev-mode detection, and error handling remain byte-for-byte identical
    - _Bug_Condition: `isBugCondition(config)` where `config.smtpHost = 'smtp.gmail.com'` AND `config.runningOnDigitalOcean = true`_
    - _Expected_Behavior: `createTransport` is called with `host: 'smtp-relay.brevo.com'` when `SMTP_HOST` is absent from the environment_
    - _Preservation: All email subjects, HTML bodies, recipient handling, dev-mode console logging, and `formatLabel` behavior remain unchanged_
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 3.2 Update `.env.example` to document Brevo SMTP
    - Change the SMTP section comment from `# Email (Gmail SMTP)` to `# Email (Brevo SMTP relay)`
    - Replace Gmail App Password instructions with Brevo SMTP credential instructions
    - Change `SMTP_HOST=smtp.gmail.com` to `SMTP_HOST=smtp-relay.brevo.com`
    - Keep `SMTP_PORT=587`, `SMTP_USER=`, `SMTP_PASS=`, `EMAIL_FROM=` values unchanged
    - _Requirements: 2.1_

  - [x] 3.3 Add missing SMTP block to `.env.production.example`
    - Add the following block so production operators have a complete template:
      ```
      # Email (Brevo SMTP relay)
      SMTP_HOST=smtp-relay.brevo.com
      SMTP_PORT=587
      SMTP_USER=CHANGE_ME_BREVO_SMTP_USER
      SMTP_PASS=CHANGE_ME_BREVO_SMTP_KEY
      EMAIL_FROM=CHANGE_ME_SENDER_ADDRESS
      ```
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 3.4 Add missing SMTP block to `.env.staging.example`
    - Add the same SMTP block structure as production, with staging-appropriate placeholder values:
      ```
      # Email (Brevo SMTP relay)
      SMTP_HOST=smtp-relay.brevo.com
      SMTP_PORT=587
      SMTP_USER=CHANGE_ME_STAGING_BREVO_SMTP_USER
      SMTP_PASS=CHANGE_ME_STAGING_BREVO_SMTP_KEY
      EMAIL_FROM=CHANGE_ME_STAGING_SENDER_ADDRESS
      ```
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 3.5 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - Brevo SMTP Host Resolves Connection
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - Update the assertion in test case 1 to assert `host: 'smtp-relay.brevo.com'` (the expected behavior after fix)
    - Run the bug condition exploration test from task 1
    - **EXPECTED OUTCOME: PASSES** (confirms the default host is now `smtp-relay.brevo.com`)
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 3.6 Verify preservation tests still pass
    - **Property 2: Preservation** - Email Content and Behavior Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run all preservation property tests from task 2 against the fixed code
    - **EXPECTED OUTCOME: All PASS** (confirms no regressions in email content, subjects, recipient handling, or dev mode)
    - Confirm that switching the default host from `smtp.gmail.com` to `smtp-relay.brevo.com` changed nothing in `sendMail` arguments other than the host in `createTransport`

- [x] 4. Write additional unit and integration tests

  - [x] 4.1 Add unit tests for constructor configuration
    - Test: `SMTP_HOST` explicitly set → `createTransport` called with that exact host (not the default)
    - Test: `SMTP_USER` empty → `devMode = true`, `transporter = null`, `logger.warn` called at construction
    - Test: `SMTP_PASS` empty → `devMode = true`, `transporter = null`
    - Test: both `SMTP_USER` and `SMTP_PASS` present → `devMode = false`, `createTransport` called
    - Test: `EMAIL_FROM` set → `fromAddress` equals `EMAIL_FROM` value
    - Test: `EMAIL_FROM` absent → `fromAddress` falls back to `SMTP_USER`
    - _Requirements: 2.5, 3.5_

  - [x] 4.2 Add unit tests for dev-mode send methods
    - Test: `sendVerificationCodeEmail` in dev mode → `logger.warn` called with recipient and code, no `sendMail` call, no error thrown
    - Test: `sendPasswordResetEmail` in dev mode → `logger.warn` called, no `sendMail` call
    - Test: `sendApprovalRequestEmail` in dev mode → `logger.warn` called, no `sendMail` call
    - Test: `sendApprovalReviewedEmail` in dev mode → `logger.warn` called, no `sendMail` call
    - _Requirements: 2.5, 3.5_

  - [x] 4.3 Add unit tests for `sendApprovalRequestEmail` recipient handling
    - Test: single string recipient → `sendMail` called with `to` equal to that address
    - Test: array of two recipients → `sendMail` called with `to` equal to `'addr1, addr2'`
    - Test: array of five recipients → all five addresses present in `to` field
    - _Requirements: 3.3_

  - [x] 4.4 Add unit test for `sendApprovalReviewedEmail` optional note
    - Test: `reviewNote` provided → HTML contains a `<td>` with the note text
    - Test: `reviewNote` absent → HTML does NOT contain a `Note` table row
    - _Requirements: 3.4_

  - [x] 4.5 Add integration test for end-to-end send flow with Brevo host
    - Instantiate `EmailService` via `Test.createTestingModule` with `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_USER`, `SMTP_PASS` all set
    - Use a mock transporter that resolves successfully
    - Call all four send methods with representative inputs
    - Assert `sendMail` is called once per method with the correct `subject`, `html` (containing key content), `to`, and `from` fields
    - Assert no errors are thrown
    - _Requirements: 2.1, 2.2, 2.3, 2.4_

  - [x] 4.6 Add integration test verifying host isolation
    - Instantiate two `EmailService` instances: one with `SMTP_HOST=smtp.gmail.com`, one with `SMTP_HOST=smtp-relay.brevo.com` (or no `SMTP_HOST` after fix)
    - Call `sendVerificationCodeEmail` on both with identical inputs
    - Assert that `sendMail` arguments (`subject`, `html`, `to`, `from`) are identical between the two instances
    - Assert only the `host` argument to `createTransport` differs
    - _Requirements: 2.1, 3.1, 3.2, 3.3, 3.4_

- [x] 5. Checkpoint — Ensure all tests pass
  - Run `pnpm test --filter @valuetrack/api` and confirm all tests pass with no failures
  - Confirm the bug condition exploration test (task 1, updated in 3.5) passes — `createTransport` receives `host: 'smtp-relay.brevo.com'` when `SMTP_HOST` is absent
  - Confirm all preservation property tests (task 2) still pass — no regressions in email content or behavior
  - Confirm all unit and integration tests (task 4) pass
  - Ask the user if any questions arise before closing the spec

## Notes

- `fast-check` must be installed before running tasks 1 and 2: `pnpm add -D fast-check --filter @valuetrack/api`
- Jest config (`apps/api/jest.config.js`) uses `rootDir: 'src'` and `testRegex: '.*\\.spec\\.ts$'` — place the spec file at `apps/api/src/common/services/email.service.spec.ts`
- The bug is infrastructure-level (DigitalOcean network policy blocks `smtp.gmail.com:587`), so all tests mock `nodemailer` — no real SMTP connections are made
- The one-line fix in task 3.1 is the only change to `email.service.ts`; tasks 3.2–3.4 are documentation-only changes to example env files
- Run tests with `pnpm test --filter @valuetrack/api` (single run) rather than `--watch` mode
