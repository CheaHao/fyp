# 1.2.2 In-scope Technical Components

The following table enumerates all technical components within the scope of testing, organised by layer. Modules 1–5 (consumer-facing) are exercised across the web and mobile interfaces; Module 6 (Administrative Management) is validated on the web interface only.

## Backend – REST API (apps/api)

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Runtime | Node.js 22 | JavaScript runtime for API and worker processes |
| Framework | NestJS 11 | REST API server with dependency injection and module system |
| HTTP Platform | Express 5 | Underlying HTTP request/response handling |
| ORM | Drizzle ORM 0.40 | Type-safe database queries and schema definitions |
| Migration Tool | Drizzle Kit 0.30 | Schema migrations and database studio |
| Authentication | NestJS JWT 11 + Passport JWT 4 | Token-based access and refresh token authentication |
| Password Hashing | bcrypt 5 | Secure one-way password hashing |
| Data Validation | Zod 3 + class-validator 0.14 | Runtime schema validation for DTOs and API input |
| Email | Nodemailer 8 | SMTP-based transactional email delivery |
| Push Notifications | Firebase Admin 13 | FCM integration for mobile push notifications |
| File Upload | Multer 2 | Multipart form-data handling for file ingestion |
| Web Scraping | Playwright 1.58 | Headless Chromium for JavaScript-rendered retail sites |
| Concurrency Control | p-queue 9 | Parallel job concurrency limiting |
| Config Management | @nestjs/config 4 | Environment variable loading and validation |
| Reactive Utilities | RxJS 7 | Observable-based async patterns required by NestJS |

## Backend – Worker Service (apps/worker)

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Container Base Image | Playwright Ubuntu v1.50.0-noble | Ubuntu image with system dependencies for Chromium |
| Browser Automation | Playwright 1.58 (Chromium) | Headed browser for anti-bot bypass during scraping |
| Virtual Display | Xvfb | X11 virtual framebuffer enabling headed Chromium in container |
| Job Processor | BullMQ 5 | Distributed queue workers for ingestion, forecast, alert, and import jobs |
| Heap Allocation | Node.js --max-old-space-size=8192 | 8 GB heap for large full-catalogue scraping runs |

## Forecast Service (apps/forecast)

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Language | Python 3.11 | Runtime for time-series forecasting engine |
| Forecasting Library | Prophet 1.2.1 | Bayesian time-series price trend forecasting |
| Bayesian Backend | CmdStanPy >=1.2,<2 | C++ Stan compiler used by Prophet for MCMC sampling |
| Statistical Modelling | statsmodels >=0.14 | ETS model as alternative/fallback forecasting method |
| Data Processing | pandas >=2.1 | Tabular data manipulation and transformation |
| Numerical Computing | numpy >=1.24 | Array operations and numerical utilities |
| Database Client | psycopg2-binary >=2.9 | PostgreSQL driver for Python |
| Queue Consumer | bullmq (Python) >=2.0 | BullMQ client to consume forecast jobs from Redis |
| Config Loading | python-dotenv >=1.0 | Environment variable loading from .env files |

## Frontend – Web Application (apps/web)

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Framework | Next.js 15 | React SSR/SSG web framework served on port 3001 |
| UI Library | React 19 | Component-based UI rendering |
| Styling | Tailwind CSS 4 | Utility-first CSS framework |
| Component Primitives | Base UI React 1.3 | Unstyled, accessible UI component primitives |
| Data Fetching | TanStack Query 5 | Server state management, caching, and synchronisation |
| Form Handling | react-hook-form 7 | Form state management and validation |
| Schema Validation | Zod 3 | Client-side runtime type validation |
| Data Tables | TanStack Table 8 | Headless, composable data table component |
| Charts | Recharts 3 | Declarative charting library for analytics dashboards |
| Maps | Leaflet 1.9 + react-leaflet 5 | Interactive geolocation maps for store discovery |
| Toast Notifications | Sonner 2 | User-facing toast notification UI |
| Theme Support | next-themes 0.4 | Dark mode and theme switching |
| API Proxy | Next.js rewrites | Routes frontend API calls to the backend REST API |

## Frontend – Mobile Application (apps/mobile)

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Framework | Expo 54 | React Native framework with managed workflow and EAS build |
| Native Runtime | React Native 0.81 | Cross-platform iOS and Android native runtime |
| Navigation | Expo Router 6 | File-based routing for mobile screens |
| Styling | NativeWind 4 | Tailwind CSS adapted for React Native |
| Data Fetching | TanStack Query 5 | Server state management and caching |
| Form Handling | react-hook-form 7 | Form state management and validation |
| Charts | Victory Native 41 | Native charting library for analytics visualisation |
| Maps | react-native-maps 1.20 | Native iOS/Android maps for store discovery |
| Location Services | expo-location 19 | GPS and geolocation access |
| Push Notifications | expo-notifications 0.32 | FCM/APNs push notification integration |
| Secure Storage | expo-secure-store 15 | Keychain/Keystore secure credential storage |
| Gestures | react-native-gesture-handler 2.28 | Touch gesture recognition |
| Animations | react-native-reanimated 4.1 | Worklet-based UI animations |
| Bottom Sheet | @gorhom/bottom-sheet 5 | Modal bottom sheet UI component |
| Schema Validation | Zod 3 | Client-side runtime type validation |

## Data Layer

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Primary Database | PostgreSQL 17 (Alpine) | Relational store for users, prices, predictions, and aid programmes |
| Cache / Queue Backend | Redis 7.4 (Alpine) | In-memory cache, BullMQ job queue backend, and pub/sub messaging |
| Queue Library | BullMQ 5 | Distributed job queue connecting API, worker, and forecast services |
| Redis Client (Node) | ioredis 5 | Node.js Redis client used by API and worker |
| DB Driver (Node) | pg 8 | PostgreSQL native driver for Drizzle ORM |

## Infrastructure & Containerisation

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Container Orchestration | Docker Compose | Multi-container local and staging environment orchestration |
| API Container | Node.js 22 Alpine | Minimal image for the REST API service |
| Worker Container | Playwright Ubuntu v1.50.0-noble | Full system dependencies and Chromium for the scraping worker |
| Forecast Container | Python 3.11 Slim | Lightweight Python image for the forecasting service |
| Database Container | PostgreSQL 17 Alpine | Containerised relational database (mapped to host port 5433) |
| Cache Container | Redis 7.4 Alpine | Containerised Redis instance (port 6379) |
| DB Admin UI | pgAdmin 4 | Web-based database browser and management UI (port 5050) |
| Queue Monitor | RedisInsight (latest) | Web-based Redis and BullMQ queue monitor (port 5540) |
| Internal Networking | Docker Bridge Network | Service-to-service communication between all containers |
| Persistent Volumes | Docker Local Volumes | Durable data storage for PostgreSQL, Redis, uploads, and browser data |

## Shared Packages

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Shared Types | @valuetrack/shared-types 0.0.1 | Common TypeScript interfaces and type definitions across apps |
| Shared Config | @valuetrack/config 0.0.1 | Shared Zod-based configuration schemas |
| Shared ESLint Config | @valuetrack/eslint-config | Consistent linting rules across all workspaces |

## Build & Tooling

| Component | Technology | Role / Purpose |
| --- | --- | --- |
| Package Manager | pnpm 9.15.4 | Monorepo package management with workspace support |
| Build Orchestrator | Turborepo 2 | Monorepo task orchestration and incremental build caching |
| Language | TypeScript 5.7–5.9 | Static type checking across API, worker, and web applications |
| Test Runner | Jest 29 + ts-jest 29 | Unit and integration test execution |
| HTTP Test Assertions | supertest 7 | HTTP request assertion library for API endpoint tests |
| Linter | ESLint 9 | Static code analysis and style enforcement |
| Code Formatter | Prettier | Consistent code formatting across all workspaces |
