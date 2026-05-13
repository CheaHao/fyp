# ValueTrack — System Design

## Overview

ValueTrack is a Malaysian consumer price-tracking platform. It helps users monitor grocery prices across major supermarket chains, receive price-drop alerts, track personal spending, and access government aid (SARA) eligibility information. The system is built as a **pnpm + Turborepo monorepo** containing five applications that communicate through a shared PostgreSQL database and a Redis-backed job queue.

---

## System Design Diagram

```mermaid
graph TB
    %% ── Clients ──────────────────────────────────────────────────────────────
    subgraph Clients["👤 Clients"]
        WEB["Web App<br/>(Next.js 15 · Port 3001)"]
        MOB["Mobile App<br/>(Expo / React Native)"]
    end

    %% ── API Layer ────────────────────────────────────────────────────────────
    subgraph API["🖥️ API Server (NestJS 11 · Port 3000)"]
        direction TB
        AUTH["Auth Module<br/>JWT · bcrypt · RBAC"]
        PROD["Products Module<br/>Catalog · Search · Categories"]
        PRICE["Pricing Module<br/>Current Prices · History · Predictions"]
        CART["Cart Module"]
        SPEND["Spending Module<br/>Transactions · Analytics"]
        ALERT["Alerts Module<br/>Rules · Events"]
        AID["Aid Module<br/>SARA Eligibility"]
        ING["Ingestion Module<br/>Scraping Trigger"]
        IMP["Imports Module<br/>OpenDOSM Parquet"]
        NOTIF["Notifications Module<br/>Push · In-App"]
        APPR["Approvals Module<br/>Admin Workflow"]
        AUDIT["Audit Module<br/>Change Logs"]
        HEALTH["Health Module<br/>DB · Redis · Queues"]
    end

    %% ── Message Broker ───────────────────────────────────────────────────────
    subgraph BROKER["⚡ Redis 7 (BullMQ)"]
        Q_IMP["Queue: import"]
        Q_ING["Queue: ingestion"]
        Q_ALERT["Queue: alert<br/>(cron · 15 min)"]
        Q_FORE["Queue: forecast<br/>(cron · weekly)"]
    end

    %% ── Worker ───────────────────────────────────────────────────────────────
    subgraph WORKER["⚙️ NestJS Worker (BullMQ Processors)"]
        W_IMP["OpendosmImportProcessor<br/>Parquet → price_histories"]
        W_ING["IngestionProcessor<br/>Retailer Adapters"]
        W_ALERT["AlertProcessor<br/>Threshold Evaluation"]
        W_FORE_EV["ForecastEventsListener<br/>Job Status Observer"]

        subgraph ADAPTERS["Retailer Adapters"]
            A_JG["JayaGrocer<br/>(Shopify JSON)"]
            A_LT["Lotus<br/>(BFF REST)"]
            A_AE["AEON<br/>(Playwright + Xvfb)"]
            A_MY["Mydin<br/>(GraphQL + Magento)"]
            A_PM["PandanMidasMart<br/>(OpenCart CSS)"]
        end
    end

    %% ── Forecast Service ─────────────────────────────────────────────────────
    subgraph FORECAST["🔮 Forecast Service (Python 3.12)"]
        F_WORK["BullMQ Worker<br/>(concurrency: 1)"]
        F_DATA["data.py<br/>Price History Extraction"]
        F_MODEL["Prophet Model<br/>(MCMC · confidence intervals)"]
        F_WRITE["writer.py<br/>Batch Prediction Write-back"]
    end

    %% ── Data Layer ───────────────────────────────────────────────────────────
    subgraph DB["🗄️ PostgreSQL 17"]
        direction LR
        T_USERS["users<br/>device_tokens"]
        T_PROD["products<br/>categories<br/>product_listings"]
        T_STORES["supermarkets<br/>stores"]
        T_PRICE["price_histories<br/>current_prices<br/>price_predictions"]
        T_CART["carts<br/>cart_items"]
        T_SPEND["spending_transactions<br/>spending_items"]
        T_ALERT["alert_rules<br/>alert_events"]
        T_AID["aid_programs<br/>aid_eligibility"]
        T_ADMIN["discovered_products<br/>approval_requests<br/>audit_logs"]
        T_NOTIF["notifications<br/>job_runs"]
        T_DOSM["opendosm_items<br/>opendosm_prices<br/>opendosm_mappings"]
    end

    %% ── External Services ────────────────────────────────────────────────────
    subgraph EXT["🌐 External Services"]
        FCM["Firebase Cloud Messaging<br/>(Push Notifications)"]
        SMTP["SMTP / Gmail<br/>(Email)"]
        GMAPS["Google Maps API<br/>(Geocoding · Places)"]
        MYKASIH["MyKasih API<br/>(SARA Eligibility)"]
        DOSM["OpenDOSM<br/>(Parquet Price Data)"]
        RETAILERS["Retailer Websites<br/>(JayaGrocer · Lotus · AEON · Mydin · PandanMidasMart)"]
    end

    %% ── Shared Packages ──────────────────────────────────────────────────────
    subgraph PKGS["📦 Shared Packages"]
        PKG_TYPES["@valuetrack/shared-types<br/>Enums · Interfaces"]
        PKG_CFG["@valuetrack/config<br/>Zod Env Validation"]
        PKG_ESL["@valuetrack/eslint-config"]
        PKG_TEST["@valuetrack/testing-utils"]
    end

    %% ── Connections ──────────────────────────────────────────────────────────

    %% Clients → API
    WEB -->|"HTTPS REST"| API
    MOB -->|"HTTPS REST"| API

    %% API → DB
    API -->|"Drizzle ORM"| DB

    %% API → Redis (enqueue)
    IMP -->|"enqueue"| Q_IMP
    ING -->|"enqueue"| Q_ING
    ALERT -->|"enqueue"| Q_ALERT
    PRICE -->|"enqueue"| Q_FORE

    %% Redis → Workers
    Q_IMP -->|"dequeue"| W_IMP
    Q_ING -->|"dequeue"| W_ING
    Q_ALERT -->|"dequeue"| W_ALERT
    Q_FORE -->|"dequeue"| F_WORK
    Q_FORE -->|"events"| W_FORE_EV

    %% Worker → DB
    W_IMP -->|"write"| T_DOSM
    W_IMP -->|"write"| T_PRICE
    W_ING -->|"write"| T_ADMIN
    W_ALERT -->|"read"| T_ALERT
    W_ALERT -->|"write"| T_ALERT

    %% Worker → Adapters
    W_ING --> ADAPTERS

    %% Adapters → Retailer Websites
    ADAPTERS -->|"HTTP / Playwright"| RETAILERS

    %% Forecast → DB
    F_WORK --> F_DATA
    F_DATA -->|"read"| T_PRICE
    F_DATA --> F_MODEL
    F_MODEL --> F_WRITE
    F_WRITE -->|"write"| T_PRICE

    %% API → External
    NOTIF -->|"FCM SDK"| FCM
    AUTH -->|"SMTP"| SMTP
    WEB -->|"JS SDK"| GMAPS
    MOB -->|"SDK"| GMAPS
    AID -->|"REST"| MYKASIH

    %% External → Worker
    DOSM -->|"Parquet files"| W_IMP

    %% Push → Mobile
    FCM -->|"push"| MOB

    %% Shared packages consumed by all apps
    PKGS -.->|"consumed by"| API
    PKGS -.->|"consumed by"| WEB
    PKGS -.->|"consumed by"| MOB

    %% ── Styling ──────────────────────────────────────────────────────────────
    classDef client fill:#dbeafe,stroke:#3b82f6,color:#1e3a5f
    classDef api fill:#dcfce7,stroke:#22c55e,color:#14532d
    classDef broker fill:#fef9c3,stroke:#eab308,color:#713f12
    classDef worker fill:#fce7f3,stroke:#ec4899,color:#831843
    classDef forecast fill:#ede9fe,stroke:#8b5cf6,color:#3b0764
    classDef db fill:#ffedd5,stroke:#f97316,color:#7c2d12
    classDef ext fill:#f1f5f9,stroke:#94a3b8,color:#1e293b
    classDef pkg fill:#e0f2fe,stroke:#0ea5e9,color:#0c4a6e

    class WEB,MOB client
    class AUTH,PROD,PRICE,CART,SPEND,ALERT,AID,ING,IMP,NOTIF,APPR,AUDIT,HEALTH api
    class Q_IMP,Q_ING,Q_ALERT,Q_FORE broker
    class W_IMP,W_ING,W_ALERT,W_FORE_EV,A_JG,A_LT,A_AE,A_MY,A_PM worker
    class F_WORK,F_DATA,F_MODEL,F_WRITE forecast
    class T_USERS,T_PROD,T_STORES,T_PRICE,T_CART,T_SPEND,T_ALERT,T_AID,T_ADMIN,T_NOTIF,T_DOSM db
    class FCM,SMTP,GMAPS,MYKASIH,DOSM,RETAILERS ext
    class PKG_TYPES,PKG_CFG,PKG_ESL,PKG_TEST pkg
```

---

## Component Explanations

### 1. Clients

#### Web App (`apps/web`)
Built with **Next.js 15** and served on port 3001. It targets two user groups:

- **Consumers** — browse products, compare prices across stores, manage carts, track spending, set price alerts, and check SARA aid eligibility.
- **Admins / Staff** — review ingestion results, approve discovered products, manage the product catalog, and monitor background jobs.

State is managed with **TanStack React Query 5** (server-state caching and mutations). Maps are rendered with **React Leaflet** and charts with **Recharts**. Styling uses **Tailwind CSS 4** with **shadcn/ui** components.

#### Mobile App (`apps/mobile`)
Built with **Expo SDK 54 / React Native 0.81.5** using file-based routing via **Expo Router**. It mirrors the consumer-facing web features and adds:

- Barcode scanning for product lookup.
- Native push notifications via **Firebase Cloud Messaging**.
- Map-based store discovery with **React Native Maps**.

Styling is handled by **NativeWind** (Tailwind for React Native) and charts by **Victory Native**.

---

### 2. API Server (`apps/api`)

The central backend, built with **NestJS 11** on Node.js 22. It exposes a REST API consumed by both clients and is responsible for all business logic. Key design decisions:

- **Drizzle ORM** is used for type-safe SQL queries against PostgreSQL 17.
- **BullMQ** is used to enqueue background jobs into Redis queues.
- **Passport JWT** guards protect routes; a `RolesGuard` enforces role-based access (consumer / staff / manager / admin).
- The server runs as two separate processes: the HTTP server (`main.ts`) and the worker processor (`worker.ts`), allowing independent scaling.

#### Module Breakdown

| Module | Responsibility |
|---|---|
| **Auth** | Registration, login, JWT issuance/refresh, email verification, password reset, device token management |
| **Products** | Product catalog CRUD, category hierarchy, dietary tags, barcode lookup |
| **Pricing** | Current prices (materialized), price history time-series, ML predictions |
| **Cart** | Shopping cart creation, item management |
| **Spending** | Recording purchase transactions, analytics (monthly summaries, category breakdowns) |
| **Alerts** | User-defined price-drop rules (max 10/user), alert event history |
| **Aid** | SARA program lookup via MyKasih API, eligibility records |
| **Ingestion** | Triggers retailer scraping jobs, manages discovered products and approval workflow |
| **Imports** | Manages OpenDOSM Parquet file ingestion jobs |
| **Notifications** | Dispatches push notifications via Firebase, stores in-app notifications |
| **Approvals** | Admin review queue for newly discovered products |
| **Audit** | Append-only log of all data mutations |
| **Health** | Liveness/readiness checks for DB, Redis, and queue depths |

---

### 3. Redis / BullMQ (Message Broker)

**Redis 7** acts as both a cache and a message broker via **BullMQ 5**. Four named queues decouple long-running work from the HTTP request cycle:

| Queue | Trigger | Purpose |
|---|---|---|
| `import` | Admin API call | Ingest OpenDOSM Parquet price data |
| `ingestion` | Admin API call | Scrape retailer websites for new prices |
| `alert` | Cron every 15 min | Evaluate price-alert rules and send notifications |
| `forecast` | Cron every Sunday 02:00 | Trigger ML price-prediction jobs |

---

### 4. NestJS Worker (`apps/api` — worker entry point)

Runs as a **separate Docker container** (using a Playwright base image to support headed Chromium). It hosts the BullMQ processors:

#### OpendosmImportProcessor
Reads Parquet files from the `pricecatcher` data store in 1,000-row streaming batches. It matches raw OpenDOSM items to the canonical product catalog and writes records into `price_histories` and `current_prices`.

#### IngestionProcessor
Orchestrates the retailer adapter pipeline. Each adapter implements a common interface but uses a different scraping strategy:

| Adapter | Strategy |
|---|---|
| JayaGrocer | Shopify JSON API |
| Lotus | BFF REST API |
| AEON | Playwright DOM scraping + Xvfb (to bypass DataDome bot protection) |
| Mydin | GraphQL + Magento REST API |
| PandanMidasMart | OpenCart CSS selectors + barcode extraction |

Discovered products are staged in `discovered_products` and require admin approval before entering the live catalog.

#### AlertProcessor
Runs every 15 minutes. Reads all active `alert_rules`, compares thresholds against `current_prices`, creates `alert_events` for triggered rules, and dispatches push notifications via Firebase. A configurable cooldown (default 24 h) prevents notification spam.

#### ForecastEventsListener
Listens to BullMQ job lifecycle events on the `forecast` queue and updates `job_runs` status records so the admin dashboard can track forecast progress.

---

### 5. Forecast Service (`apps/forecast`)

A standalone **Python 3.12** service that consumes the `forecast` BullMQ queue (concurrency: 1, because Prophet is CPU/memory intensive).

**Pipeline per job:**
1. `data.py` extracts price history from PostgreSQL for a given product, selecting one of three data tiers (rich / moderate / sparse) based on record count.
2. `models/prophet_model.py` trains a **Facebook Prophet** MCMC model and generates predictions with upper/lower confidence intervals.
3. `writer.py` batch-writes predictions back to the `price_predictions` table.

Graceful shutdown is implemented via a Redis sentinel key so in-flight jobs complete before the container stops.

---

### 6. PostgreSQL 17 (Data Layer)

The single source of truth for all persistent state. Key design choices:

- **`current_prices`** is a materialized/denormalized table holding the latest price per `product_listing`. This gives O(1) price lookups without scanning `price_histories` (8.97 M+ rows).
- **`price_histories`** is an append-only time-series table indexed on `(product_listing_id, observed_at)`.
- **Full-text search** on `products` uses a `tsvector` column with a GIN index, enabling fast keyword search without a separate search engine.
- **`opendosm_*` staging tables** buffer raw import data before it is matched and promoted to the canonical schema.
- **`audit_logs`** provides a tamper-evident change history for compliance.

---

### 7. External Services

| Service | Used By | Purpose |
|---|---|---|
| **Firebase Cloud Messaging** | API (Notifications module), Worker (AlertProcessor) | Push notifications to mobile devices |
| **SMTP / Gmail** | API (Auth module) | Email verification codes, password resets, approval notifications |
| **Google Maps API** | Web & Mobile clients | Address autocomplete on registration, store geocoding |
| **MyKasih API** | API (Aid module) | Real-time SARA aid eligibility lookup by barcode |
| **OpenDOSM** | Worker (ImportProcessor) | Historical price data as monthly Parquet files (2022–2026) |
| **Retailer Websites** | Worker (Retailer Adapters) | Live price scraping from JayaGrocer, Lotus, AEON, Mydin, PandanMidasMart |

---

### 8. Shared Packages

Four internal packages are published within the monorepo and consumed by the apps:

| Package | Contents |
|---|---|
| `@valuetrack/shared-types` | TypeScript enums (`UserRole`, `QueueName`, `JobStatus`) and shared interfaces |
| `@valuetrack/config` | Zod schema for environment variable validation — ensures all required env vars are present at startup |
| `@valuetrack/eslint-config` | Shared ESLint 9 rules for consistent code style |
| `@valuetrack/testing-utils` | Shared test helpers and fixtures |

---

## Key Data Flows

### Price Ingestion (Retailer Scraping)

```
Admin → POST /ingestion/trigger
  → API enqueues job → Redis (ingestion queue)
    → Worker picks up job → Retailer Adapter
      → Scrapes retailer website
        → Stages in discovered_products
          → Admin approves → product_listings created
            → Prices written to current_prices + price_histories
```

### OpenDOSM Import

```
Admin uploads Parquet file → POST /imports/trigger
  → API enqueues job → Redis (import queue)
    → Worker streams Parquet in 1,000-row batches
      → Matches items to products catalog
        → Writes to opendosm_* staging tables
          → Promotes to price_histories + current_prices
```

### Price Forecast

```
Cron (Sunday 02:00) → API enqueues forecast job → Redis (forecast queue)
  → Python Forecast Worker dequeues job
    → data.py extracts price history from PostgreSQL
      → Prophet model trains + generates predictions
        → writer.py batch-writes to price_predictions
          → ForecastEventsListener updates job_runs status
```

### Price Alert

```
Cron (every 15 min) → Redis (alert queue)
  → AlertProcessor reads alert_rules
    → Compares against current_prices
      → Creates alert_events for triggered rules
        → Sends push notification via Firebase → Mobile device
```

---

## Infrastructure & Deployment

The system runs as **six Docker containers** orchestrated with Docker Compose:

| Container | Image | Role |
|---|---|---|
| `postgres` | postgres:17-alpine | Primary database |
| `redis` | redis:7.4-alpine | Cache + message broker |
| `valuetrack-api` | Custom (Node 22 Alpine) | HTTP API server |
| `valuetrack-worker` | Custom (Playwright base) | Background job processor |
| `valuetrack-forecast` | Custom (Python 3.12 Alpine) | ML forecast worker |
| `pgadmin` | pgadmin4 | Database admin UI (port 5050) |

Three environment tiers exist: `docker-compose.yml` (development), `docker-compose.staging.yml`, and `docker-compose.prod.yml` (with a 2 GB Node.js heap limit).

The **CI/CD pipeline** (GitHub Actions) runs lint → multi-platform Docker build → push to GHCR → SSH deploy to VM → run migrations → health check.
