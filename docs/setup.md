# ValueTrack — Development Setup Guide

> **Last updated**: 2026-03-06 | **Phase**: 11a — Worker Infrastructure

## Prerequisites

| Tool           | Version | Install                                                       |
| -------------- | ------- | ------------------------------------------------------------- |
| Node.js        | 22 LTS  | [nodejs.org](https://nodejs.org/)                             |
| pnpm           | 9+      | `corepack enable && corepack prepare pnpm@latest --activate`  |
| Docker Desktop | Latest  | [docker.com](https://www.docker.com/products/docker-desktop/) |
| Git            | Latest  | [git-scm.com](https://git-scm.com/)                           |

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

| Variable                  | Description                            | Default (Dev)                                                  |
| ------------------------- | -------------------------------------- | -------------------------------------------------------------- |
| `NODE_ENV`                | Environment mode                       | `development`                                                  |
| `PORT`                    | API server port                        | `3000`                                                         |
| `DATABASE_URL`            | PostgreSQL connection string           | `postgresql://valuetrack:valuetrack@localhost:5433/valuetrack` |
| `REDIS_URL`               | Redis connection string                | `redis://localhost:6379`                                       |
| `JWT_SECRET`              | Access token signing secret            | _(must set)_                                                   |
| `JWT_REFRESH_SECRET`      | Refresh token signing secret           | _(must set)_                                                   |
| `JWT_ACCESS_EXPIRY`       | Access token TTL                       | `15m`                                                          |
| `JWT_REFRESH_EXPIRY`      | Refresh token TTL                      | `7d`                                                           |
| `BCRYPT_ROUNDS`           | Password hashing salt rounds           | `12`                                                           |
| `CORS_ORIGINS`            | Allowed CORS origins (comma-separated) | `http://localhost:3001`                                        |
| `UPLOAD_DIR`              | File upload directory path             | `./uploads`                                                    |
| `PRICE_CACHE_TTL_SECONDS` | Redis TTL for price cache              | `300`                                                          |

## Docker Compose

The full development stack is defined in `infrastructure/docker/docker-compose.yml`.

### Start everything

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### Start only infrastructure (DB + Redis)

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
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
```

## Project Ports

| Service        | Port | URL                       |
| -------------- | ---- | ------------------------- |
| API            | 3000 | http://localhost:3000     |
| Web (Next.js)  | 3001 | http://localhost:3001     |
| PostgreSQL     | 5433 | ← host port (avoids 5432) |
| Redis          | 6379 |                           |
| pgAdmin 4      | 5050 | http://localhost:5050     |
| RedisInsight   | 5540 | http://localhost:5540     |
| Drizzle Studio | 4983 | http://localhost:4983     |
| Prometheus     | 9090 | http://localhost:9090     |
| Grafana        | 3002 | http://localhost:3002     |
