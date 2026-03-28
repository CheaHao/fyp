# Plan: Auth Validation, Sign-Up, Password Recovery & Preference Management

## TL;DR

Upgrade auth forms (web + mobile) with proper zod validation, add password recovery via Nodemailer, build mobile preference onboarding, integrate dietary preferences into the AID_NUDGE recommendation engine, and ensure the comparison/availability endpoints read radius from the DB preferences instead of relying solely on client-passed params.

---

## Phase 1 — Backend Auth Hardening (Steps 1–4)

### Step 1: Strengthen password validation in backend DTOs ✅ DONE

- **File**: `apps/api/src/modules/users/dto/auth.dto.ts`
- `@Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)` applied to `RegisterDto.password`
- Also applied to `CreateUserDto.password` and `UpdateUserDto.password` in `apps/api/src/modules/users/dto/user.dto.ts`
- Also applied to `ResetPasswordDto.newPassword` in `password-reset.dto.ts`

### Step 2: Add password recovery endpoints ✅ DONE

- **New file**: `apps/api/src/modules/users/dto/password-reset.dto.ts` — `ForgotPasswordDto` + `ResetPasswordDto` with `@Matches` on newPassword
- **New columns** on `users` table (`apps/api/src/database/schema/users.ts`): `resetToken: varchar(255)`, `resetTokenExpiresAt: timestamp`
- Migration generated and applied
- **New methods** in `AuthService`: `forgotPassword(email)` + `resetPassword(token, newPassword)`
- **New repository method**: `UsersRepository.findByResetToken(hashedToken)`
- **New endpoints**: `POST /auth/forgot-password` + `POST /auth/reset-password` in `AuthController`
- Both return generic success messages (no email existence leak)

### Step 3: Add email service (Resend SDK) ✅ DONE

- **New file**: `apps/api/src/common/services/email.service.ts`
- Uses **Resend SDK** (not Nodemailer) — configured via `RESEND_API_KEY` env var
- Methods: `sendVerificationCodeEmail(to, code)` + `sendPasswordResetEmail(to, resetLink)` — both with HTML templates
- Gracefully degrades to console-only logging if `RESEND_API_KEY` is not set
- `FRONTEND_URL` env var controls the reset link base URL (default `http://localhost:3001`; set to production domain on deploy)

### Step 4: Confirm-password validation ✅ DONE

- **Decision**: Client-only confirm-password validation (backend only validates password strength)

---

## Phase 2 — Web App Auth Forms (Steps 5–8)

### Step 5: Migrate login form to react-hook-form + zod ✅ DONE

- **File**: `apps/web/app/(auth)/login/page.tsx`
- Uses `useForm` + `zodResolver`; field-level error messages; link to forgot-password page

### Step 6: Migrate register form to react-hook-form + zod ✅ DONE

- **File**: `apps/web/app/(auth)/register/page.tsx`
- Schema with password strength regex + confirmPassword refine; field-level errors

### Step 7: Build forgot-password page ✅ DONE

- **File**: `apps/web/app/(auth)/forgot-password/page.tsx`
- `useForm` + `zodResolver`; POST `/auth/forgot-password`; success message state

### Step 8: Build reset-password page ✅ DONE

- **File**: `apps/web/app/(auth)/reset-password/page.tsx`
- Reads token from URL query param; `useForm` + `zodResolver`; POST `/auth/reset-password`; redirects to login on success

---

## Phase 3 — Mobile App Auth Forms (Steps 9–12)

### Step 9: Upgrade login form validation ✅ DONE

- **File**: `apps/mobile/app/(auth)/login.tsx` — `useForm` + `zodResolver`; field-level errors via `Input` error prop

### Step 10: Upgrade register form validation ✅ DONE

- **File**: `apps/mobile/app/(auth)/register.tsx` — `useForm` + `zodResolver`; password strength regex; confirmPassword refine; field-level errors
- **Extras added**: 30-second resend cooldown with countdown UI; "Halal" dietary option in step 3; radius chips 5/10/20 km + free-text custom input

### Step 11: Build forgot-password screen ✅ DONE

- **File**: `apps/mobile/app/(auth)/forgot-password.tsx`
- `useForm` + `zodResolver`; POST `/auth/forgot-password`; success state
- Footer "Sign In" link uses direct `<Link>` styling (`colors.primary[500]`, underline) — **not** `asChild`+`<Text>` which clobbers color on native

### Step 12: Build reset-password screen ✅ DONE

- **File**: `apps/mobile/app/(auth)/reset-password.tsx`
- `useForm` + `zodResolver`; newPassword + confirmPassword; POST `/auth/reset-password`; navigates to login on success

---

## Phase 4 — Validate Other User-Facing Forms (Steps 13–14)

### Step 13: Upgrade mobile forms to zod ✅ DONE

- **File**: `apps/mobile/app/alerts/create.tsx` — zod schema for productId (required), direction (enum), targetPrice (positive number)
- **File**: `apps/mobile/app/spending/add.tsx` — zod schema for storeId (required), date, items array with quantity/price validation

### Step 14: Review web consumer forms ✅ DONE

- Admin CRUD forms confirmed already using zod
- No changes needed for admin forms

---

## Phase 5 — Preference Onboarding (Mobile Only) (Steps 15–18)

### Step 15: Build preference onboarding screen ✅ DONE

- **File**: `apps/mobile/app/(auth)/onboarding.tsx`
- Dietary multi-select + radius chips (5/10/20 km) + custom radius input
- "Skip" + "Save" buttons; calls `PATCH /preferences` on save
- Options: Halal, Vegetarian, Pescatarian, No pork, No beef

### Step 16: Onboarding navigation flow ✅ DONE

- Register success → onboarding → main app (or skip)

### Step 17: Build preference management screen ✅ DONE

- **File**: `apps/mobile/app/preferences.tsx`
- Same fields as onboarding; pre-populated from `GET /preferences`
- Radius chips 5/10/20 km + custom input (detects if saved radius is not in [5,10,20] and pre-fills custom field)

### Step 18: Add preference hooks for mobile ✅ DONE

- **File**: `apps/mobile/hooks/use-preferences.ts`
- `usePreferences()` — GET /preferences (React Query)
- `useUpdatePreferences()` — PATCH /preferences (mutation, invalidates query)
- **Additional**: SARA filter bar (`SaraRecommendations.tsx`) pre-selects dietary tags from user preferences on first mount using a `useRef` guard

---

## Phase 6 — Wire Preferences into Backend Logic (Steps 19–21)

### Step 19: Availability check reads user's saved radius ✅ DONE

- **File**: `apps/api/src/modules/cart/services/cart-items.service.ts`
- If `radiusKm` not provided in request, falls back to `parseFloat(prefs.searchRadiusKm) || 15`
- **File**: `apps/api/src/modules/cart/cart.module.ts` — `PreferencesModule` imported

### Step 20: Comparison endpoint reads user's saved radius ✅ DONE

- Same file as Step 19 — same fallback pattern in the compare method

### Step 21: Integrate dietary preferences into AID_NUDGE recommendations ✅ DONE

- **File**: `apps/api/src/modules/spending/services/recommendations.service.ts`
- Fetches user preferences; filters products whose `dietary_tags` arr don't contain required tags
- `VALID_TAGS = new Set(['vegetarian', 'pescatarian', 'no_pork', 'no_beef', 'halal'])` (halal added)
- **File**: `apps/api/src/modules/spending/spending.module.ts` — `PreferencesModule` imported
- **Note**: `dietary_tags` column exists on products table but is currently empty for all products — SARA filter will only have effect once products are tagged via the ingestion pipeline

### Additional Changes (not in original plan)

- **`DietaryTag` enum** (`packages/shared-types/src/index.ts`) — added `HALAL = 'halal'`; `npx tsc` run to rebuild dist
- **Mobile types** (`apps/mobile/types/index.ts`) — `DietaryTag` union extended with `'halal'`
- **Auth link styling fix** (`login.tsx`, `forgot-password.tsx`, `register.tsx`) — expo-router `Link` must be styled directly (no `asChild`+`<Text>`) to prevent color being clobbered on native; final style: `colors.primary[500]` (#2B8A3E) + `typography.bodySemibold` + underline
- **"Forgot your password?" link** (`login.tsx`) — `typography.captionMedium` (13px), left-aligned

---

## Relevant Files

### Modified ✅ All done

| File                                                                | Change                             |
| ------------------------------------------------------------------- | ---------------------------------- |
| `apps/api/src/modules/users/dto/auth.dto.ts`                        | Password regex ✅                  |
| `apps/api/src/modules/users/dto/user.dto.ts`                        | Password regex ✅                  |
| `apps/api/src/modules/users/controllers/auth.controller.ts`         | +2 endpoints ✅                    |
| `apps/api/src/modules/users/services/auth.service.ts`               | +forgot/reset logic ✅             |
| `apps/api/src/database/schema/users.ts`                             | +resetToken columns ✅             |
| `apps/api/src/modules/users/users.module.ts`                        | register email service ✅          |
| `apps/api/src/modules/cart/services/cart-items.service.ts`          | Radius fallback ✅                 |
| `apps/api/src/modules/cart/cart.module.ts`                          | Import PreferencesModule ✅        |
| `apps/api/src/modules/spending/services/recommendations.service.ts` | Dietary filter + halal ✅          |
| `apps/api/src/modules/spending/spending.module.ts`                  | Import PreferencesModule ✅        |
| `apps/web/app/(auth)/login/page.tsx`                                | Migrate to zod ✅                  |
| `apps/web/app/(auth)/register/page.tsx`                             | Migrate to zod ✅                  |
| `apps/mobile/app/(auth)/login.tsx`                                  | zod + link styling ✅              |
| `apps/mobile/app/(auth)/register.tsx`                               | zod + cooldown + radius + halal ✅ |
| `apps/mobile/app/alerts/create.tsx`                                 | zod validation ✅                  |
| `apps/mobile/app/spending/add.tsx`                                  | zod validation ✅                  |
| `packages/shared-types/src/index.ts`                                | DietaryTag + halal ✅              |
| `apps/mobile/types/index.ts`                                        | DietaryTag + halal ✅              |

### New ✅ All created

| File                                                   | Purpose                     |
| ------------------------------------------------------ | --------------------------- |
| `apps/api/src/common/services/email.service.ts`        | Resend SDK email service ✅ |
| `apps/api/src/modules/users/dto/password-reset.dto.ts` | Forgot/reset DTOs ✅        |
| `apps/web/app/(auth)/forgot-password/page.tsx`         | Forgot password page ✅     |
| `apps/web/app/(auth)/reset-password/page.tsx`          | Reset password page ✅      |
| `apps/mobile/app/(auth)/forgot-password.tsx`           | Forgot password screen ✅   |
| `apps/mobile/app/(auth)/reset-password.tsx`            | Reset password screen ✅    |
| `apps/mobile/app/(auth)/onboarding.tsx`                | Preference onboarding ✅    |
| `apps/mobile/app/preferences.tsx`                      | Preference management ✅    |
| `apps/mobile/hooks/use-preferences.ts`                 | Preference hooks ✅         |

### Database ✅

- Migration generated and applied for `reset_token` + `reset_token_expires_at` columns on `users`

---

## Verification

1. Register with weak passwords (e.g., "abcdefgh", "Abcdefgh", "12345678") → backend rejects with clear message
2. `POST /auth/forgot-password` with valid email → Mailtrap shows reset email with link
3. Use reset token → `POST /auth/reset-password` → login works with new password; expired token fails
4. Web login/register: submit empty → field-level errors; invalid email → "Invalid email"; weak password → strength message
5. Mobile same: field-level errors via `Input` error prop instead of Alert popups
6. New user registers on mobile → onboarding screen appears → set radius to 25km + "Halal" → verify `GET /preferences` returns `{ searchRadiusKm: 25, dietaryPreferences: ["halal"] }`
7. Preference page: change radius → run availability check without passing radiusKm → verify API uses saved value
8. Set dietary pref "Halal" → call recommendations → AID_NUDGE results exclude pork-tagged products
9. Alert create with empty productId → zod error; spending add with negative price → zod error

---

## Decisions

- **Confirm password**: Client-only validation (not sent to backend)
- **Email delivery**: Nodemailer + SMTP (Mailtrap for dev)
- **Onboarding**: Mobile only, after registration, skippable, no DB flag
- **Dietary preferences**: Auto-applied in AID_NUDGE (user doesn't re-select at recommendation time)
- **Dietary → tag mapping**: Sensible defaults provided, user reviews during implementation
- **Radius fallback**: Backend reads from user_preferences if not passed in request; client can still override via query param
- **Password rules**: Min 8 chars + at least 1 uppercase + at least 1 number

## Further Considerations

1. **Rate limiting on auth endpoints**: Consider adding `@nestjs/throttler` on forgot-password and login to prevent brute-force. Recommend follow-up task.
2. **Password reset on mobile**: Email link opens the web reset-password page in mobile browser (avoids deep link complexity).
