# ValueTrack

A Malaysian consumer price tracking platform that monitors grocery and household product prices across multiple retailers.

## Quick Start

```bash
# Prerequisites: Node.js 22 LTS, pnpm 9+, Docker Desktop

pnpm install
cp .env.example .env
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres redis
pnpm --filter @valuetrack/api run db:migrate
pnpm --filter @valuetrack/api run dev
```

Verify: `curl http://localhost:3000/api/v1/health`

## Documentation

- [Architecture](docs/architecture.md)
- [Setup Guide](docs/setup.md)
- [Database Schema](docs/database.md)
- [API Modules](docs/api-modules.md)
- [Workers](docs/workers.md)
- [Testing](docs/testing.md)
- [Phase Status](docs/phase-status.md)

## Project Structure

```
apps/api/       — NestJS backend API
apps/web/       — Next.js web client (Phase 12)
apps/mobile/    — React Native / Expo mobile client (Phase 13)
apps/forecast/  — Python forecast worker (Phase 11e)
packages/       — Shared config, types, eslint
infrastructure/ — Docker, migrations, scripts
docs/           — Architecture docs, C4 diagrams, ERD
```

## Tech Stack

- **Backend**: NestJS 11, Drizzle ORM, PostgreSQL 17, Redis 7.4, BullMQ
- **Web**: Next.js 15, Tailwind CSS 4, TanStack Query 5
- **Mobile**: React Native / Expo SDK 52
- **Forecast**: Python 3.12 (Prophet)
- **Infrastructure**: Docker, pnpm workspaces, Turborepo
