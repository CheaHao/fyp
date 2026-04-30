# Feature Flag: Email Verification

A toggle that lets us skip the 6-digit-code step during registration. The full
verification machinery (Redis storage, SMTP send, hash compare) stays in the
codebase — the flag just routes around it. Default is **on**.

## When to use

- **Local dev / e2e tests** — register accounts without round-tripping through
  Gmail SMTP.
- **Demo environments** where reviewers don't have access to the inbox.
- **Outage workaround** if SMTP is broken and we need users to be able to sign up.

Do **not** ship to production with this off — it removes the only check that
the email address is real and reachable.

## Configuration

Set both vars in `.env` (must agree — backend reads the first, Next.js exposes
the second to the client):

```bash
EMAIL_VERIFICATION_ENABLED=false
NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED=false
```

Default (verification on) is what you get if either var is missing.

| Value | Behavior |
|---|---|
| unset / `true` | Normal flow: credentials → 6-digit code → preferences |
| `false` | Skip the code step: credentials → preferences |

Restart the API and rebuild/restart the web app after toggling — `NEXT_PUBLIC_*`
vars are baked into the Next.js build at compile time.

## Behavior when disabled

### Backend (`apps/api/src/modules/users/services/auth.service.ts`)

- `register()` skips the Redis hash check entirely. To still prevent duplicate
  signups (which `sendVerificationCode` normally catches), it does an explicit
  `findByEmail` check before creating the user.
- `sendVerificationCode()` and `verifyCode()` both throw `400 Bad Request`
  ("Email verification is currently disabled.") if called. The frontend
  shouldn't call them when the flag is off, but if something does, the failure
  is loud rather than silent.
- The `RegisterDto.verificationCode` field is now optional — required only when
  the flag is on (enforced inside the service, not the DTO).
- A `WARN`-level log line is emitted at startup when the flag is off so that
  it's visible in any environment running with verification disabled.

### Frontend (`apps/web/app/(auth)/register/page.tsx`)

- Step 1 (credentials) submit handler skips the `/auth/send-verification-code`
  call and jumps straight to step 3 (preferences).
- The progress bar renders 2 segments instead of 3.
- The left timeline panel hides the "Verify your email with a 6-digit code"
  list item.
- Step 2 UI is unreachable but not removed — flipping the flag back on
  restores the full flow without code changes.
- `createAccount()` passes the empty string as the verification code, which
  the backend accepts when the flag is off.

## Re-enabling

1. Set both env vars to `true` (or remove them — `true` is the default).
2. Restart API.
3. Rebuild + restart web app (Next.js inlines `NEXT_PUBLIC_*` at build time).

No DB migration, no Redis cleanup, no schema changes.

## Related files

- [.env.example](../.env.example) — flag documented at the bottom of the email block
- [apps/api/src/modules/users/services/auth.service.ts](../apps/api/src/modules/users/services/auth.service.ts) — backend short-circuit
- [apps/api/src/modules/users/dto/auth.dto.ts](../apps/api/src/modules/users/dto/auth.dto.ts) — `verificationCode` made optional
- [apps/web/app/(auth)/register/page.tsx](../apps/web/app/(auth)/register/page.tsx) — frontend step skip
