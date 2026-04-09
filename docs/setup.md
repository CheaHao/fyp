# ValueTrack — Development Setup Guide

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker

## Prerequisites

| Tool           | Version | Install                                                       |
| -------------- | ------- | ------------------------------------------------------------- |
| Node.js        | 22 LTS  | [nodejs.org](https://nodejs.org/)                             |
| pnpm           | 9+      | `corepack enable && corepack prepare pnpm@latest --activate`  |
| Docker Desktop | Latest  | [docker.com](https://www.docker.com/products/docker-desktop/) |
| Git            | Latest  | [git-scm.com](https://git-scm.com/)                           |
| Python         | 3.12    | Required only for the Forecast Worker (`apps/forecast/`)      |

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/CHENGCHEAHAO/fyp.git
cd valuetrack

# 2. Install dependencies
pnpm install

# 3. Copy environment file
cp .env.example .env
# Edit .env with your local values (defaults work with Docker Compose)

# 4. Start infrastructure (PostgreSQL + Redis)
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis

# 5. Run database migrations
pnpm --filter @valuetrack/api run db:migrate

# 6. Start the API in development mode
pnpm --filter @valuetrack/api run dev

# 7. Verify
curl http://localhost:3000/api/v1/health
```

## Environment Variables

All configuration is loaded from environment variables. See `.env.example` for the full list.

| Variable                           | Description                            | Default (Dev)                                                  |
| ---------------------------------- | -------------------------------------- | -------------------------------------------------------------- |
| `NODE_ENV`                         | Environment mode                       | `development`                                                  |
| `PORT`                             | API server port                        | `3000`                                                         |
| `DATABASE_URL`                     | PostgreSQL connection string           | `postgresql://valuetrack:valuetrack@localhost:5433/valuetrack` |
| `REDIS_URL`                        | Redis connection string                | `redis://localhost:6379`                                       |
| `JWT_SECRET`                       | Access token signing secret            | _(must set)_                                                   |
| `JWT_REFRESH_SECRET`               | Refresh token signing secret           | _(must set)_                                                   |
| `JWT_ACCESS_EXPIRY`                | Access token TTL                       | `15m`                                                          |
| `JWT_REFRESH_EXPIRY`               | Refresh token TTL                      | `7d`                                                           |
| `BCRYPT_ROUNDS`                    | Password hashing salt rounds           | `12`                                                           |
| `CORS_ORIGINS`                     | Allowed CORS origins (comma-separated) | `http://localhost:3001`                                        |
| `UPLOAD_DIR`                       | File upload directory path             | `./uploads`                                                    |
| `PRICE_CACHE_TTL_SECONDS`          | Redis TTL for price cache              | `300`                                                          |
| **Ingestion (Phase 11c)**          |                                        |                                                                |
| `PANDAN_SUPERMARKET_ID`            | UUID of Pandan Midas Mart supermarket  | _(must set to enable Pandan adapter)_                          |
| `PANDAN_BASE_URL`                  | Pandan e-store URL                     | `https://pandan-jb.estore.midas.com.my`                        |
| **SARA Sync (Phase 11c-4)**        |                                        |                                                                |
| `MYKASIH_API_BASE_URL`             | MyKasih SARA API base URL              | _(must set)_                                                   |
| `MYKASIH_PROGRAM_ID`               | MyKasih program identifier             | _(must set)_                                                   |
| `MYKASIH_MERCHANT_ID`              | MyKasih merchant identifier            | _(must set)_                                                   |
| `SARA_AID_PROGRAM_ID`              | UUID of the SARA aid program in DB     | _(must set)_                                                   |
| `MYKASIH_REQUEST_DELAY_MS`         | Rate limit delay between API calls     | `500`                                                          |
| **OpenDOSM Pipeline (Phase 11b+)** |                                        |                                                                |
| `GEMINI_API_KEY`                   | Google Gemini API key for translation  | _(optional — pipeline falls back to Malay names)_              |
| **Forecast Worker (Phase 11e)**    |                                        |                                                                |
| `DB_HOST`                          | PostgreSQL host (Python worker)        | `localhost`                                                    |
| `DB_PORT`                          | PostgreSQL port (Python worker)        | `5432`                                                         |
| `DB_USER`                          | PostgreSQL user (Python worker)        | `valuetrack`                                                   |
| `DB_PASSWORD`                      | PostgreSQL password (Python worker)    | `valuetrack`                                                   |
| `DB_NAME`                          | PostgreSQL database (Python worker)    | `valuetrack`                                                   |
| `REDIS_HOST`                       | Redis host (Python worker)             | `localhost`                                                    |
| `REDIS_PORT`                       | Redis port (Python worker)             | `6379`                                                         |
| `FORECAST_CRON`                    | BullMQ repeatable cron schedule        | Weekly Sunday 2 AM                                             |

## Docker Compose

The full development stack is defined in `infrastructure/docker/docker-compose.yml`.

### Rebuild api container.

docker compose -f infrastructure/docker/docker-compose.yml up -d --build api

### Start everything

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### Start only infrastructure (DB + Redis)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
```

### Start API + Worker + Forecast

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis api worker forecast
```

### View logs

```bash
docker compose -f infrastructure/docker/docker-compose.yml logs -f api
```

### Start with admin UIs (pgAdmin + RedisInsight)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis pgadmin redisinsight
```

### Connecting pgAdmin 4

1. Open **http://localhost:5050**
2. Login: `admin@valuetrack.dev` / `admin`
3. **Add New Server** → Connection tab:
   - Host: `postgres` (Docker network name)
   - Port: `5432`
   - Username: `valuetrack`
   - Password: `valuetrack`
   - Database: `valuetrack`

### Connecting RedisInsight

1. Open **http://localhost:5540**
2. **Add Redis Database**:
   - Host: `redis` (if accessing from the Docker network) or `localhost` (if accessing from your machine — since port 6379 is mapped)
   - Port: `6379`
   - No password

RedisInsight lets you:

- **Browse all Redis keys** (cache entries, BullMQ queue data)
- **Inspect BullMQ queues** — keys like `bull:import:*`, `bull:ingestion:*`, `bull:alert:*`, `bull:forecast:*`
- **Monitor commands** in real-time (like `MONITOR` in redis-cli)
- **View memory usage** and performance metrics

### Stop all

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

### Reset database (destructive)

```bash
docker compose -f infrastructure/docker/docker-compose.yml down -v
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
pnpm --filter @valuetrack/api run db:migrate
```

## Drizzle ORM Commands

All Drizzle commands run from the `apps/api` directory:

```bash
# Generate migration from schema changes
pnpm --filter @valuetrack/api run db:generate

# Apply pending migrations
pnpm --filter @valuetrack/api run db:migrate

# Push schema directly (dev only, no migration files)
pnpm --filter @valuetrack/api run db:push

# Open Drizzle Studio (visual DB browser)
pnpm --filter @valuetrack/api run db:studio
```

## Turborepo Commands

```bash
# Build all packages and apps
pnpm run build

# Run all tests
pnpm run test

# Lint all packages and apps
pnpm run lint

# Dev mode for API only
pnpm --filter @valuetrack/api run dev

# Dev mode for web only
pnpm --filter @valuetrack/web run dev

# Dev mode for mobile (Expo)
pnpm --filter @valuetrack/mobile run start
```

## Web Admin Dashboard

The admin dashboard is a Next.js 15 app located in `apps/web/`.

### Prerequisites

Make sure the API server is running first (see Quick Start above), since the
web app proxies all `/api/*` requests to `http://localhost:3000`.

### Run the web dev server

```bash
pnpm --filter @valuetrack/web run dev
```

Open **http://localhost:3001** in your browser. Log in with the admin
credentials seeded by the API (default: check your `.env` or seed script).

### Build for production

```bash
pnpm --filter @valuetrack/web run build
pnpm --filter @valuetrack/web run start
```

### Key details

- **Port**: 3001 (Next.js default)
- **API proxy**: `/api/:path*` → `http://localhost:3000/api/:path*` (configured in `apps/web/next.config.ts`)
- **UI framework**: shadcn/ui (base-nova style) with Tailwind CSS 4
- **State management**: TanStack Query for server state, React Hook Form + Zod for forms

## Mobile App (Expo)

The consumer-facing mobile app is an Expo SDK 55 app located in `apps/mobile/`.

### Prerequisites

- **Expo Go** app installed on your iOS or Android device, OR an Android emulator / iOS simulator
- The API server must be running (see Quick Start above)
- For physical devices, update the `API_BASE_URL` in `apps/mobile/lib/constants.ts` to point to your machine's local IP instead of `localhost`

### Install dependencies

```bash
pnpm install --filter @valuetrack/mobile
```

> **Note (Windows):** If `@shopify/react-native-skia` postinstall fails, run with `--ignore-scripts` flag and the app will still work.

### Start the dev server

```bash
pnpm --filter @valuetrack/mobile run start
```

This opens the Expo dev tools. From there:

- Press **a** to open on Android emulator
- Press **i** to open on iOS simulator
- Scan the QR code with Expo Go on a physical device

### Platform-specific commands

```bash
# Start directly on Android
pnpm --filter @valuetrack/mobile run android

# Start directly on iOS
pnpm --filter @valuetrack/mobile run ios

# Type-check
pnpm --filter @valuetrack/mobile run type-check
```

### Build for production (EAS)

Before building for Android, upload your `google-services.json` as an EAS file secret (one-time setup):

```bash
cd apps/mobile
eas env:create --scope project --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json
```

> If it already exists, update it with:
> ```bash
> eas env:update --scope project --name GOOGLE_SERVICES_JSON --value ./google-services.json
> ```

Then trigger a build:

```bash
# Android
pnpm --filter @valuetrack/mobile run build:android

# iOS
pnpm --filter @valuetrack/mobile run build:ios
```

The `eas-build-post-install` script in `package.json` automatically copies the secret file into place before `expo prebuild` runs.

### Key details

- **Expo SDK**: 54 (React Native 0.81, React 19)
- **Routing**: Expo Router (file-based) with bottom tabs + stack navigation
- **API connection**: Configured via `API_BASE_URL` in `apps/mobile/lib/constants.ts` (default: `http://localhost:3000/api/v1`)
- **State management**: TanStack Query for server state
- **Auth**: JWT with secure token storage via `expo-secure-store`
- **Design system**: Green-themed (#2B8A3E), light + dark mode support

## Test Accounts

These accounts are seeded in the local development database for testing.

| Email                     | Password        | Role     |
| ------------------------- | --------------- | -------- |
| `consumer@valuetrack.dev` | `Consumer1234!` | consumer |

> **Note:** The admin account (`admin@valuetrack.local`) is used for internal scripts only and is not registered through the public auth endpoint.

## Project Ports

| Service         | Port | URL                            |
| --------------- | ---- | ------------------------------ |
| API             | 3000 | http://localhost:3000          |
| Web (Next.js)   | 3001 | http://localhost:3001          |
| Mobile (Expo)   | 8081 | Expo dev server                |
| PostgreSQL      | 5433 | ← host port (avoids 5432)      |
| Redis           | 6379 |                                |
| pgAdmin 4       | 5050 | http://localhost:5050          |
| RedisInsight    | 5540 | http://localhost:5540          |
| Drizzle Studio  | 4983 | http://localhost:4983          |
| Prometheus      | 9090 | http://localhost:9090          |
| Grafana         | 3002 | http://localhost:3002          |
| Forecast Worker | —    | No HTTP port (BullMQ consumer) |
