# Test Environment Setup

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Approved

---

## Overview

ValueTrack has three application processes:

| Process              | Path              | Runtime       | Description                                |
|----------------------|-------------------|---------------|--------------------------------------------|
| NestJS API           | `apps/api`        | Node.js 22    | HTTP server + BullMQ processors            |
| Python Forecast      | `apps/forecast`   | Python 3.12   | Prophet model training + prediction writer |
| Infrastructure       | `infrastructure/` | Docker Compose| PostgreSQL 17, Redis 7.4, pgAdmin, RedisInsight |

Unit tests (`.spec.ts`) live co-located with source files in `apps/api/src/**/*.spec.ts`.
Integration and E2E tests live in `apps/api/tests/{integration,e2e}/`.
Python tests live in `apps/forecast/tests/`.

---

## Prerequisites

```
Node.js    22 LTS
Python     3.12
Docker     Desktop or Docker CLI with Compose v2
Git
```

---

## Local Development Setup

### 1. Clone and install

```bash
git clone <repo-url>
cd valuetrack

# Node dependencies (run from repo root — workspace setup)
npm install

# Python dependencies for forecast service
pip install -r apps/forecast/requirements.txt
```

### 2. Start infrastructure services

```bash
# From repo root — uses the real docker-compose.yml
docker compose -f infrastructure/docker/docker-compose.yml up postgres redis -d

# Wait for health checks to pass
docker compose -f infrastructure/docker/docker-compose.yml ps
# postgres and redis should show "healthy"
```

Services started:

| Service       | Port (host) | Container port | Notes                        |
|---------------|-------------|----------------|------------------------------|
| PostgreSQL 17 | 5433        | 5432           | DB: valuetrack / user: valuetrack / pw: valuetrack |
| Redis 7.4     | 6379        | 6379           | BullMQ queues + cache        |
| pgAdmin 4     | 5050        | 5050           | Optional; admin@valuetrack.dev / admin |
| RedisInsight  | 5540        | 5540           | Optional; queue inspection   |

### 3. Run database migrations

```bash
cd apps/api
npm run db:migrate
```

This applies all Drizzle migrations from `apps/api/src/database/migrations/` (currently 22 migrations, `0000` through `0022`).

### 4. Environment variables

Create `apps/api/.env` (copy `.env.example` if present, or use the values below for local dev):

```env
# ── Database ──────────────────────────────────────────────────────────────
DATABASE_URL=postgresql://valuetrack:valuetrack@localhost:5433/valuetrack

# ── Cache / Queue ─────────────────────────────────────────────────────────
REDIS_URL=redis://localhost:6379

# ── Auth ──────────────────────────────────────────────────────────────────
JWT_SECRET=local-dev-secret-change-in-prod
JWT_REFRESH_SECRET=local-dev-refresh-secret-change-in-prod
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
BCRYPT_ROUNDS=12

# ── Email (leave blank to use console log mode during dev) ────────────────
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=

# ── Firebase FCM (use test project credentials) ───────────────────────────
FIREBASE_PROJECT_ID=valuetrack-test
FIREBASE_PRIVATE_KEY=<test-key>
FIREBASE_CLIENT_EMAIL=<test-email>

# ── MyKasih API ───────────────────────────────────────────────────────────
MYKASIH_API_BASE_URL=https://wms.dialogasia.com/api/mobile-svc
MYKASIH_PROGRAM_ID=<program-id>
MYKASIH_MERCHANT_ID=<merchant-id>
MYKASIH_REQUEST_DELAY_MS=500

# ── Retailer scrapers ─────────────────────────────────────────────────────
JAYA_GROCER_BASE_URL=https://jayagrocer.com
LOTUS_BASE_URL=https://www.lotuss.com.my
AEON_BASE_URL=https://myaeon2go.com
MYDIN_BASE_URL=https://www.mydin.my
MYDIN_GRAPHQL_URL=https://mymgtbe.mydin.my/graphql

SCRAPE_DRY_RUN=true          # Set true to skip actual writes during local testing
SCRAPE_HEADLESS=true
SCRAPE_MAX_PAGES=5
SCRAPE_BASE_DELAY_MS=800
AEON_BASE_DELAY_MS=3000

# ── Supermarket IDs (values from your DB after seeding) ───────────────────
AEON_SUPERMARKET_ID=<uuid>
JAYA_GROCER_SUPERMARKET_ID=<uuid>
LOTUS_SUPERMARKET_ID=<uuid>
MYDIN_SUPERMARKET_ID=<uuid>

# ── Job schedules ─────────────────────────────────────────────────────────
INGESTION_CRON=0 */6 * * *
FORECAST_CRON=0 2 * * 0
ALERT_CRON=*/15 * * * *
```

For the Python forecast service, create `apps/forecast/.env`:

```env
DATABASE_URL=postgresql://valuetrack:valuetrack@localhost:5433/valuetrack
REDIS_HOST=localhost
REDIS_PORT=6379
DB_HOST=localhost
DB_PORT=5433
DB_USER=valuetrack
DB_PASSWORD=valuetrack
DB_NAME=valuetrack
```

---

## Running Tests

### Unit Tests (Jest, co-located `.spec.ts`)

```bash
cd apps/api

# Run all unit tests
npm test

# With coverage report
npm run test:cov

# Watch mode
npm run test:watch

# Run specific module
npm test -- --testPathPattern=alerts
```

Unit tests use module-level mocks defined in `apps/api/test/__mocks__/`:
- `playwright.ts` — stubs Playwright browser
- `p-queue.ts` — stubs p-queue rate limiter
- `hyparquet.ts` — stubs parquet file parser

### Integration Tests

Integration tests require PostgreSQL and Redis to be running (step 2 above).

```bash
cd apps/api

# Integration tests live in apps/api/tests/integration/
npx jest --config tests/integration/jest.config.js
# (or however the integration jest config is wired — check tests/integration/ for config)
```

> **Note**: If a dedicated integration jest config does not yet exist, integration tests can be added as `.spec.ts` files inside `tests/integration/modules/` and run with a custom Jest config pointing to that directory.

### E2E Tests

E2E tests require a fully running API (including migrations applied and test data seeded).

```bash
cd apps/api

# Start the API in test mode
NODE_ENV=test npm run start &

# Run E2E tests
npm run test:e2e
# (uses apps/api/test/jest-e2e.json — matches *.e2e-spec.ts files)
```

### Python Forecast Tests

```bash
cd apps/forecast

# Run all tests
pytest tests/

# With coverage
pytest tests/ --cov=. --cov-report=term-missing

# Specific module
pytest tests/test_models.py
pytest tests/test_data.py
```

---

## CI/CD Environment (GitHub Actions)

The CI pipeline uses PostgreSQL 17 and Redis 7.4 as GitHub Actions services. The database credentials match the defaults used in docker-compose.yml.

### GitHub Actions workflow example

```yaml
name: Test Suite
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main, develop]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:17-alpine
        env:
          POSTGRES_USER: valuetrack
          POSTGRES_PASSWORD: valuetrack
          POSTGRES_DB: valuetrack
        options: >-
          --health-cmd "pg_isready -U valuetrack -d valuetrack"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5433:5432

      redis:
        image: redis:7.4-alpine
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 6379:6379

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip

      - name: Install Node dependencies
        run: npm install

      - name: Install Python dependencies
        run: pip install -r apps/forecast/requirements.txt

      - name: Run Drizzle migrations
        working-directory: apps/api
        run: npm run db:migrate
        env:
          DATABASE_URL: postgresql://valuetrack:valuetrack@localhost:5433/valuetrack

      - name: Lint
        working-directory: apps/api
        run: npm run lint

      - name: Unit tests + coverage
        working-directory: apps/api
        run: npm run test:cov
        env:
          DATABASE_URL: postgresql://valuetrack:valuetrack@localhost:5433/valuetrack
          REDIS_URL: redis://localhost:6379
          JWT_SECRET: ci-test-secret
          JWT_REFRESH_SECRET: ci-test-refresh-secret

      - name: Python tests
        working-directory: apps/forecast
        run: pytest tests/ --cov=. --cov-report=xml
        env:
          DATABASE_URL: postgresql://valuetrack:valuetrack@localhost:5433/valuetrack
          REDIS_HOST: localhost
          REDIS_PORT: 6379

      - name: Upload coverage
        uses: codecov/codecov-action@v4
        with:
          files: apps/api/coverage/coverage-final.json,apps/forecast/coverage.xml
```

---

## Staging Environment

### Deployment

```bash
# Deploy staging stack (uses docker-compose.staging.yml)
docker compose -f infrastructure/docker/docker-compose.staging.yml up -d

# Or via Kubernetes
kubectl apply -f infrastructure/k8s/staging/
kubectl get pods -n staging
```

### Staging data profile

- ~50,000 products across 4 categories
- ~1,000,000 price history records
- Real Firebase FCM test project (limited to test device tokens)
- Real MyKasih API with test barcodes

### Mock external services (for CI integration tests)

Create a local mock HTTP server to handle retailer API calls:

```bash
# Start mock services (if a mock server is configured)
# AEON: serve HTML fixtures at localhost:3001
# Jaya Grocer: serve JSON fixtures at localhost:3002
# MyKasih: serve fixture responses at localhost:3003

# Override in .env for integration tests:
AEON_BASE_URL=http://localhost:3001
JAYA_GROCER_BASE_URL=http://localhost:3002
MYKASIH_API_BASE_URL=http://localhost:3003
SCRAPE_DRY_RUN=false
```

---

## Drizzle ORM Commands

```bash
cd apps/api

# Generate new migration after schema change
npm run db:generate

# Apply all pending migrations
npm run db:migrate

# Push schema directly (dev only — no migration file)
npm run db:push

# Open Drizzle Studio (visual DB browser)
npm run db:studio
```

---

## Troubleshooting

### PostgreSQL connection refused

```bash
# Check container is running and healthy
docker compose -f infrastructure/docker/docker-compose.yml ps

# Connect manually
psql -h localhost -p 5433 -U valuetrack -d valuetrack

# View container logs
docker logs valuetrack-postgres
```

### Redis connection refused

```bash
redis-cli -h localhost -p 6379 ping
# Expected: PONG

docker logs valuetrack-redis
```

### Migrations fail

```bash
# Verify DATABASE_URL points to correct host/port
echo $DATABASE_URL

# Check migration files exist
ls apps/api/src/database/migrations/
```

### Unit test mocks not applied

Jest module name mapper (`jest.config.js`) maps `playwright`, `p-queue`, and `hyparquet` to stubs in `apps/api/test/__mocks__/`. If a new external dependency needs mocking, add a stub there and register it in `moduleNameMapper`.

### Prophet `stan_backend` error

```
AttributeError: 'Prophet' object has no attribute 'stan_backend'
```

This is caused by `prophet==1.1.x` + `cmdstanpy>=1.2`. Fix: ensure `requirements.txt` pins `prophet==1.2.1` and `cmdstanpy>=1.2,<2`.

### Test flakiness

```bash
# Repeat a test N times to surface flakiness
npx jest --testPathPattern=alerts --passWithNoTests --runInBand -- --count=5

# Run in-band (single thread) to isolate concurrency issues
npx jest --runInBand
```

---

## Environment Checklist

Before running tests locally:

- [ ] Docker Desktop running
- [ ] Node.js 22 LTS installed (`node --version`)
- [ ] Python 3.12 installed (`python --version`)
- [ ] `npm install` completed in repo root
- [ ] `pip install -r apps/forecast/requirements.txt` completed
- [ ] PostgreSQL container running and healthy
- [ ] Redis container running and healthy
- [ ] `npm run db:migrate` applied (inside `apps/api/`)
- [ ] `.env` file present in `apps/api/` with at minimum: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`
- [ ] No other process using ports 5433, 6379, 3000

---

**Last Updated**: April 17, 2026
**Status**: Approved
