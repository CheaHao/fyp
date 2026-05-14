# Bugfix Requirements Document

## Introduction

All transactional email functionality is broken in production because DigitalOcean (the hosting provider) blocks outbound connections to Gmail SMTP (`smtp.gmail.com:587`). This affects every email the application sends: email verification codes during registration, password reset links, and approval workflow notifications. The fix replaces Gmail SMTP with Brevo's SMTP relay (`smtp-relay.brevo.com:587`), which is not blocked by DigitalOcean, requires no DNS/domain ownership, supports sending to any recipient domain (including `@gmail.com` and `@student.usm.my`), and is permanently free up to 300 emails/day.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the application attempts to send a verification code email via `smtp.gmail.com:587` on DigitalOcean THEN the system fails with a connection error because DigitalOcean blocks outbound port 587 to Gmail SMTP

1.2 WHEN the application attempts to send a password reset email via `smtp.gmail.com:587` on DigitalOcean THEN the system fails with a connection error and the user never receives the reset link

1.3 WHEN the application attempts to send an approval request notification email via `smtp.gmail.com:587` on DigitalOcean THEN the system fails with a connection error and the manager(s) are not notified

1.4 WHEN the application attempts to send an approval outcome notification email via `smtp.gmail.com:587` on DigitalOcean THEN the system fails with a connection error and the requester is not notified of the decision

### Expected Behavior (Correct)

2.1 WHEN the application sends a verification code email via Brevo SMTP (`smtp-relay.brevo.com:587`) on DigitalOcean THEN the system SHALL successfully deliver the 6-digit OTP to the recipient's inbox without a connection error

2.2 WHEN the application sends a password reset email via Brevo SMTP on DigitalOcean THEN the system SHALL successfully deliver the reset link to the recipient's inbox without a connection error

2.3 WHEN the application sends an approval request notification email via Brevo SMTP on DigitalOcean THEN the system SHALL successfully deliver the notification to all manager recipients without a connection error

2.4 WHEN the application sends an approval outcome notification email via Brevo SMTP on DigitalOcean THEN the system SHALL successfully deliver the outcome notification to the requester without a connection error

2.5 WHEN `SMTP_USER` or `SMTP_PASS` environment variables are absent or empty THEN the system SHALL fall back to dev mode, logging email content to the console instead of attempting SMTP delivery

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `sendVerificationCodeEmail(to, code)` is called with a valid recipient and code THEN the system SHALL CONTINUE TO send an HTML email containing the 6-digit code with the subject "ValueTrack - Email Verification Code"

3.2 WHEN `sendPasswordResetEmail(to, resetLink)` is called with a valid recipient and reset link THEN the system SHALL CONTINUE TO send an HTML email containing the clickable reset link with the subject "ValueTrack - Password Reset"

3.3 WHEN `sendApprovalRequestEmail(to[], data)` is called with one or more manager recipients THEN the system SHALL CONTINUE TO send an HTML email to all recipients listing the requester, action, item, and submission timestamp

3.4 WHEN `sendApprovalReviewedEmail(to, data)` is called with the requester's address and review outcome THEN the system SHALL CONTINUE TO send an HTML email indicating the approved or rejected status with the reviewer's note if provided

3.5 WHEN `SMTP_USER` and `SMTP_PASS` are not set THEN the system SHALL CONTINUE TO operate in dev mode, logging email details to the console without throwing errors

3.6 WHEN a recipient address uses the `@gmail.com` domain THEN the system SHALL CONTINUE TO deliver email successfully to that address

3.7 WHEN a recipient address uses the `@student.usm.my` domain THEN the system SHALL CONTINUE TO deliver email successfully to that address without requiring DNS configuration for that domain
