# 2.0 Test Items

Test items are the concrete software artefacts — applications, services, and shared packages — that are delivered by the ValueTrack project and subjected to the testing activities described in this test plan.

## 2.1 Applications

| ID | Test Item | Version / Build | Description | Test Interface |
| --- | --- | --- | --- | --- |
| TI-01 | Web Application (`apps/web`) | Next.js 15.3 build | Consumer and admin web interface covering Modules 1–6 | Web browser (Chromium, Firefox, WebKit) |
| TI-02 | Mobile Application (`apps/mobile`) | Expo 54 / React Native 0.81 | Consumer-facing mobile application covering Modules 1–5 | iOS Simulator and Android Emulator |

## 2.2 Backend Services

| ID | Test Item | Version / Build | Description | Test Interface |
| --- | --- | --- | --- | --- |
| TI-03 | REST API Service (`apps/api`) | NestJS 11 build | HTTP API exposing all business logic for web and mobile clients | Postman, Supertest, Jest integration suite |
| TI-04 | Background Worker Service (`apps/worker`) | NestJS + BullMQ 5 | Processor for ingestion, alert, import, and forecast-trigger jobs | BullMQ queue fixtures, Jest integration suite |
| TI-05 | Forecast Service (`apps/forecast`) | Python 3.11 + Prophet 1.2.1 | Price prediction engine consuming the `forecast` queue | Python unit tests, BullMQ job fixtures |

## 2.3 Shared Packages

| ID | Test Item | Version / Build | Description | Test Interface |
| --- | --- | --- | --- | --- |
| TI-06 | Shared Types (`@valuetrack/shared-types`) | Workspace 0.0.1 | Cross-app TypeScript interfaces and DTO contracts | TypeScript compiler, Jest unit tests |
| TI-07 | Shared Config (`@valuetrack/config`) | Workspace 0.0.1 | Zod-based environment and runtime configuration schemas | Jest unit tests |

## 2.4 Data and Integration Layer

| ID | Test Item | Version / Build | Description | Test Interface |
| --- | --- | --- | --- | --- |
| TI-08 | PostgreSQL Schema & Migrations | Drizzle ORM 0.40 | Database schema, constraints, and Drizzle Kit migrations | Integration tests against a disposable Postgres instance |
| TI-09 | BullMQ Queues (import, ingestion, alert, forecast) | BullMQ 5 on Redis 7.4 | Distributed job queues linking API, worker, and forecast service | Queue inspection and end-to-end job tests |
| TI-10 | External Integrations | Live clients | AEON, Jaya Grocer, Lotus, and Mydin scrapers; Firebase FCM; MyKasih API; OpenDOSM parquet import | Mocked in unit tests; live in staging integration tests |

## 2.5 Supporting Deliverables

| ID | Test Item | Version / Build | Description | Test Interface |
| --- | --- | --- | --- | --- |
| TI-11 | Docker Compose Stack | Compose v2 | Local and staging multi-container orchestration | Smoke test via `docker compose up` |
| TI-12 | API Reference Documentation | Markdown + OpenAPI | Endpoint documentation in `apps/api` | Manual review and contract tests |
