# Bug: SMTP Environment Variables Not Passed to API Container

**Date:** 2026-04-14  
**Symptom:** Email verification codes never arrive in inbox despite SMTP being configured in `.env`

---

## Symptom

After adding Gmail SMTP credentials to `/root/valuetrack/.env` on the production Droplet and running `docker compose up -d --no-build api`, the register flow on the Vercel frontend still did not deliver verification codes to the Gmail inbox.

The API logs showed:

```
[WARN] [EmailService] [DEV] Verification code for cheahaocheng@gmail.com: 339325
```

The `[DEV]` prefix means `EmailService` detected that `SMTP_USER`/`SMTP_PASS` were blank — it fell back to logging the code instead of sending it.

---

## Initial Thinking

The `.env` file had the correct values. The container was recreated with `docker compose up -d`. The natural assumption was one of:

1. Leading/trailing whitespace in the `.env` values
2. The container was not actually recreated (Docker reused the old one)
3. The app password format was wrong (Gmail app passwords display with spaces: `abcd efgh ijkl mnop`)

---

## Trial Fix 1 — Leading Spaces and App Password Spaces

Inspected the `.env` on the server:

```bash
grep -E 'SMTP|EMAIL_FROM' /root/valuetrack/.env
```

Output revealed leading spaces on every value:

```
SMTP_USER= cheahaocheng@gmail.com
SMTP_PASS= <REDACTED_GMAIL_APP_PASSWORD>
EMAIL_FROM= cheahaocheng@gmail.com
```

Fixed with `sed`:

```bash
sed -i 's|^SMTP_USER= *|SMTP_USER=|' /root/valuetrack/.env
sed -i 's|^SMTP_PASS= *|SMTP_PASS=|' /root/valuetrack/.env
sed -i 's|^EMAIL_FROM= *|EMAIL_FROM=|' /root/valuetrack/.env
# Also removed spaces from the app password (Gmail format has spaces for readability only)
sed -i 's|^SMTP_PASS=<REDACTED_GMAIL_APP_PASSWORD>|SMTP_PASS=<REDACTED_GMAIL_APP_PASSWORD>|' /root/valuetrack/.env
```

Recreated the container:

```bash
docker compose -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build api
```

---

## Trial Fix 1 Failed

The logs still showed `[DEV] Verification code` — SMTP was still not active. Checked whether the container actually got the env vars:

```bash
docker exec valuetrack-api env | grep SMTP
```

Output: **nothing**. No `SMTP_USER`, `SMTP_PASS`, `SMTP_HOST`, `SMTP_PORT`, or `EMAIL_FROM` inside the container at all.

This ruled out the whitespace theory. The variables simply were not being injected into the container.

---

## Second Thinking — How Docker Compose Passes Variables

Docker Compose has two mechanisms for environment variables:

**`env_file:`** — loads a `.env` file into the Compose interpolation context. Variables become available as `${VAR}` substitutions in the Compose YAML. They are **not** automatically passed into the container unless explicitly listed.

**`environment:`** — defines the actual environment variables injected into the container at runtime. Only variables listed here (or their `${VAR}` interpolations) end up inside the container.

The `api` service in `docker-compose.yml` had both:

```yaml
env_file:
  - ../../.env          # makes vars available for ${} interpolation
environment:
  NODE_ENV: ${NODE_ENV:-development}
  JWT_SECRET: ${JWT_SECRET:-...}
  CORS_ORIGINS: ${CORS_ORIGINS:-...}
  # ... other vars explicitly listed ...
```

`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` were **not listed** in the `environment:` block. So even though they existed in `.env` (loaded by `env_file`), they were never forwarded to the container.

---

## Root Cause

`docker-compose.yml` uses an explicit `environment:` block. Variables in `.env` loaded via `env_file:` are available for `${VAR}` interpolation within the YAML file but are **only passed to the container if they appear in the `environment:` block**. SMTP variables were never added to that block when the email feature was built — they existed only in `.env.production.example` as documentation, but were invisible to the running container.

---

## Fix

Added the five SMTP variables to the `environment:` block of the `api` service in `infrastructure/docker/docker-compose.yml`:

```yaml
# Email (SMTP) — leave blank to fall back to dev mode (logs code to console)
SMTP_HOST: ${SMTP_HOST:-}
SMTP_PORT: ${SMTP_PORT:-587}
SMTP_USER: ${SMTP_USER:-}
SMTP_PASS: ${SMTP_PASS:-}
EMAIL_FROM: ${EMAIL_FROM:-}
```

The `:-` (empty default) means: if the variable is not set in `.env`, pass an empty string — which triggers the `EmailService` dev mode fallback gracefully instead of crashing.

Committed and pushed:

```
fix: pass SMTP env vars through to api container

SMTP_USER/SMTP_PASS/etc were in .env but not listed in the
environment block, so the container never received them.
```

---

## Verification

Pulled the fix on prod and force-recreated the container:

```bash
cd /root/valuetrack/repo
git pull origin master
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build --force-recreate api
```

Confirmed the vars are now inside the container:

```bash
docker exec valuetrack-api env | grep SMTP
```

Output:
```
SMTP_PASS=<REDACTED_GMAIL_APP_PASSWORD>
SMTP_PORT=587
SMTP_USER=cheahaocheng@gmail.com
SMTP_HOST=smtp.gmail.com
```

API startup logs no longer show the `[DEV] SMTP_USER/SMTP_PASS not configured` warning.

---

## Second Bug: DigitalOcean Blocks Outbound SMTP

Even after the env fix, email delivery still failed with a new error:

```
[ERROR] [EmailService] Error: Connection timeout
  code: 'ETIMEDOUT',
  command: 'CONN'
```

### Thinking

The SMTP credentials were now correctly inside the container. The timeout on `CONN` (connection, not authentication) meant the container could not reach `smtp.gmail.com` at all — not a credentials problem but a network problem.

Tested all common SMTP ports from the Droplet:

```bash
for port in 25 465 587 2525; do
  timeout 3 bash -c "echo > /dev/tcp/smtp.gmail.com/$port" 2>/dev/null \
    && echo "$port OPEN" || echo "$port BLOCKED"
done
```

Output:
```
25 BLOCKED
465 BLOCKED
587 BLOCKED
2525 BLOCKED
```

All SMTP ports blocked. This is a DigitalOcean policy — all outbound SMTP is blocked by default on new accounts to prevent spam abuse. It is enforced at the network level, not in the Droplet firewall, so there is no config change on the server side that can bypass it.

### Options Considered

| Option | Notes |
|---|---|
| Request DigitalOcean support ticket to unblock SMTP | Approved for legitimate accounts, usually within hours |
| Use Resend (HTTP API, no SMTP ports) | Requires code change to `email.service.ts` |
| Use dev mode workaround | Read verification code from `docker logs valuetrack-api --tail 20` |

### Resolution (Temporary)

Skipped email verification entirely for first user by inserting the admin account directly into the database (see deployment plan Step 11). SMTP unblock to be requested from DigitalOcean support when needed.

---

---

## Third Issue: Changing Postgres Password Breaks the API

### What Happened

While setting up pgAdmin, the connection failed with `password authentication failed`. The fix applied was:

```bash
ALTER USER valuetrack WITH PASSWORD '8edcc2cc...';  # the long POSTGRES_PASSWORD value
```

This fixed pgAdmin but broke the API — login returned 500. The API connects using `DATABASE_URL=postgresql://valuetrack:valuetrack@postgres:5432/valuetrack`, which has password `valuetrack` hardcoded in the container's `environment:` block in `docker-compose.yml`.

### Why DATABASE_URL Has a Different Password

`docker-compose.yml` hardcodes the internal database password as `valuetrack` for simplicity — postgres is never publicly accessible (firewall blocks it, only Docker internal network can reach it). The `POSTGRES_PASSWORD` in `.env` is used to initialize the postgres superuser at first container startup, but `DATABASE_URL` in the container uses `valuetrack` regardless.

Changing the postgres user password via `ALTER USER` to match `POSTGRES_PASSWORD` breaks the API because the container's `DATABASE_URL` still has `valuetrack`.

### Fix

Reset the postgres user password back to `valuetrack`:

```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -c \
  "ALTER USER valuetrack WITH PASSWORD 'valuetrack';"
```

Use `valuetrack` as the pgAdmin connection password too. Never change the postgres user password — it serves no security purpose since the port is not publicly exposed.

---

## Key Lessons

> **`env_file` and `environment` in Docker Compose serve different purposes.**
> `env_file` loads variables for use in `${VAR}` interpolation within the YAML.
> `environment` is what actually gets injected into the container.
> Any variable that the app needs at runtime must be explicitly listed in `environment:`.
> Adding a variable to `.env` alone is not enough — it will not reach the container.

> **DigitalOcean blocks all outbound SMTP on new accounts.**
> Ports 25, 465, 587, and 2525 are all blocked at the network level.
> To use Gmail SMTP, submit a support ticket to request SMTP unblock.
> Alternative: use an HTTP-based email API (Resend, SendGrid) which sends over port 443.
