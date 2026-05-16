# Point Mobile + Web Dev Clients at Production API

**Status:** Approved
**Date:** 2026-05-16
**Scope:** Local dev workflow only. No production infrastructure changes.

## Problem

When running `expo start` (mobile) and `next dev` (web) locally, both clients call the
local API on `http://localhost:3000/api/v1`, which reads from local postgres
(port 5433). We want them to read/write production data instead, without removing
or stopping the local postgres/API stack.

## Architecture Note

Neither the mobile app nor the web app connects to postgres directly — both call the
NestJS API over HTTP. The production API at `https://valuetrack.duckdns.org/api/v1`
is what reads production postgres. So "use the production database" means "point the
dev clients at the production API URL."

Production postgres remains on the Oracle VM's internal Docker network and is **not**
exposed externally. This is by design and is not changed.

## Changes

### 1. `apps/mobile/.env.local` (new)

```
EXPO_PUBLIC_API_URL=https://valuetrack.duckdns.org/api/v1
```

- Expo CLI auto-loads `.env.local` for `expo start`.
- `apps/mobile/lib/constants.ts:5` reads `EXPO_PUBLIC_API_URL` and, when present,
  short-circuits the `__DEV__` LAN-IP auto-detect.
- Matches `apps/mobile/.gitignore` pattern `.env*.local`, so it is not committed.

### 2. `apps/web/.env.local` (new)

```
API_URL=https://valuetrack.duckdns.org
NEXT_PUBLIC_API_URL=https://valuetrack.duckdns.org/api/v1
```

- Next.js auto-loads `.env.local` for `next dev`.
- `apps/web/next.config.ts:8` uses `API_URL` for the server-side `/api/*` rewrite
  proxy. `apps/web/lib/constants.ts:1` uses `NEXT_PUBLIC_API_URL` for client-side
  direct calls. Both must be set, or some requests still route to `localhost:3000`.
- Matches `apps/web/.gitignore` pattern `.env*`, so it is not committed.

## Not Changing

- `apps/mobile/eas.json` — production APK build profile is already pointed at the
  prod API.
- Root `.env` — the local API keeps using local postgres on port 5433.
- `infrastructure/docker/docker-compose.yml` — local containers keep running.
- Production CORS, server config, or postgres networking.

## Revert

Delete both `apps/mobile/.env.local` and `apps/web/.env.local`, then restart the
dev servers. Mobile returns to LAN auto-detect; web returns to `localhost:3000`.

## Caveats

- Auth uses production user tables. Local accounts will not work — production
  credentials are required to log in.
- Any writes (orders, carts, alert rules, etc.) performed from dev mobile/web land
  in production postgres. Treat the dev session as production access.
- Env files are not hot-reloaded. After creating them, stop and restart
  `expo start` and `next dev`.

## Verification

- Web: open the dev server in a browser, check DevTools → Network. Requests should
  go to `valuetrack.duckdns.org`, not `localhost:3000`.
- Mobile: launch `expo start`, open the app, hit a screen backed by live data
  (e.g., product list). Data shown should match what the production web app shows.
