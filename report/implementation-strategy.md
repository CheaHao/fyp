# User Implementation Strategy

## Overview

ValueTrack is a Malaysian consumer price-tracking platform built as a **pnpm monorepo** orchestrated by **Turborepo**. The codebase spans three distinct runtime environments — a NestJS REST API, a React Native mobile app, and a Python ML worker — unified by four shared packages. The implementation strategy across all three apps follows a consistent **bottom-up** approach: foundational infrastructure and data layers are established first, domain logic is built on top of them, and user-facing interfaces are assembled last from those stable building blocks.

---

## 1. Monorepo Foundation (Bottom Layer)

Before any application code runs, the workspace establishes shared contracts and tooling that every app depends on.

### Shared Packages (`packages/`)

| Package | Purpose |
|---|---|
| `@valuetrack/shared-types` | TypeScript interfaces shared between the API and mobile app (e.g. `UserRole`, `AuthUser`) |
| `@valuetrack/config` | Zod-based environment variable validation schemas, consumed by both the API and forecast worker |
| `@valuetrack/eslint-config` | Unified linting rules across all JavaScript/TypeScript apps |
| `@valuetrack/testing-utils` | Shared test helpers and fixtures |

These packages are declared as `workspace:*` dependencies and are built before any app, enforced by Turborepo's `"dependsOn": ["^build"]` task graph. No application can compile without them resolving first.

### Build Orchestration (Turborepo)

```
turbo build
  └── packages/* build first (^build dependency)
      └── apps/api build
      └── apps/mobile build
```

Turborepo caches build artifacts in `.turbo/cache/`, so unchanged packages are never rebuilt. The `dev` task disables caching and runs persistently for hot-reload during development.

---

## 2. API — Bottom-Up Layered Architecture

The NestJS API (`apps/api`) is the most structurally explicit example of bottom-up implementation. Every feature is built through four ascending layers before it is exposed to clients.

### Layer 1 — Database Schema (Drizzle ORM)

All implementation starts with the PostgreSQL schema defined in `src/database/schema/`. Each domain has its own schema file:

```
schema/
  users.ts          → users table
  products.ts       → products, categories, barcodes
  pricing.ts        → price_records, price_predictions
  retailers.ts      → retailers, store_locations
  carts.ts          → carts, cart_items
  spending.ts       → spending_records
  alerts.ts         → price_alerts
  aid.ts            → government aid programmes
  notifications.ts  → push notifications
  jobs.ts           → job_runs, job_logs
  audit-logs.ts     → audit trail
  relations.ts      → cross-table Drizzle relations (isolated to avoid circular imports)
  ...
```

Migrations are generated from this schema and applied before the application starts. The schema is the single source of truth — services and repositories derive their TypeScript types directly from it.

### Layer 2 — Repository (Data Access)

Repositories sit directly above the schema and are the only layer that issues SQL. They receive a `DrizzleDB` instance via NestJS dependency injection and expose typed CRUD methods:

```typescript
// Example: UsersRepository
@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async findByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.db.select().from(users)
      .where(eq(users.email, email)).limit(1);
    return user;
  }
}
```

This layer has no business logic — it only translates method calls into type-safe SQL queries.

### Layer 3 — Service (Business Logic)

Services are injected with one or more repositories and implement all domain rules: password hashing, role validation, conflict detection, pagination, and cross-entity orchestration. They never touch the database directly.

```typescript
// Example: UsersService
@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly configService: ConfigService,
  ) {}

  async create(dto: CreateUserDto): Promise<UserResponseDto> {
    const existing = await this.usersRepository.findByEmail(dto.email);
    if (existing) throw new ConflictException('Email already registered');
    const passwordHash = await bcrypt.hash(dto.password, this.bcryptRounds);
    return this.usersRepository.create({ email: dto.email, passwordHash });
  }
}
```

### Layer 4 — Controller (HTTP Interface)

Controllers are the topmost layer. They declare routes, apply guards and decorators, validate incoming DTOs via NestJS's global `ValidationPipe`, and delegate all logic to services. They contain no business rules.

```
Controller  →  Service  →  Repository  →  Database
(HTTP)         (Logic)      (SQL)          (PostgreSQL)
```

### Cross-Cutting Infrastructure

Two infrastructure concerns are established globally before any feature module loads:

- **`DatabaseModule`** — Provides the `DrizzleDB` and `Redis` instances as global singletons, injected into any module that needs them.
- **`BullModule`** — Configures the Redis-backed job queue globally; individual worker modules register their own queues on top.

Authentication guards (`JwtAuthGuard`, `RolesGuard`) and the global `ValidationPipe` are applied at the application level in `main.ts`, so every route inherits them without per-module configuration.

### Feature Module Inventory

The API exposes 17 feature modules, each following the same four-layer pattern:

`Users` · `Products` · `Retailers` · `Pricing` · `Cart` · `Search` · `Spending` · `Aid` · `Alerts` · `Jobs` · `Imports` · `Ingestion` · `Preferences` · `Approvals` · `Audit` · `Notifications` · `Health`

---

## 3. Forecast Worker — Pipeline Bottom-Up

The Python forecast worker (`apps/forecast`) implements a linear data pipeline where each stage depends on the output of the one below it.

```
Stage 1 — Data Extraction   (data.py)
  └── psycopg2 queries → product price history, tiered by data sufficiency

Stage 2 — Model Training    (models/prophet_model.py)
  └── Facebook Prophet MCMC → prediction rows per product per horizon

Stage 3 — Write Predictions (writer.py)
  └── psycopg2 batch INSERT → price_predictions table
```

Configuration (`config.py`) is the absolute foundation: database credentials, Redis address, forecast horizons (`[7, 14, 30]` days), model version, and data-sufficiency tier thresholds are all resolved from environment variables at import time. Every other module imports from `config.py` rather than reading the environment directly.

The worker is triggered by a BullMQ job enqueued by the NestJS API. Progress is reported back via `job.updateProgress()` at pipeline milestones (5% → 95% → 100%), and an admin stop-request mechanism checks a Redis key at three checkpoints, allowing graceful cancellation of long-running jobs.

---

## 4. Mobile App — Component Hierarchy Bottom-Up

The React Native app (`apps/mobile`) is structured so that low-level utilities and data-fetching hooks are built first, then composed into components, then assembled into screens.

### Foundation Layer — `lib/`

```
lib/
  api-client.ts       → fetch wrapper with JWT auto-refresh, error classes
  query-client.ts     → TanStack React Query singleton with default stale times
  constants.ts        → API base URL, cache durations
  theme.ts            → design tokens (colours, spacing)
  notifications.ts    → Expo push notification registration
  utils.ts            → shared formatting helpers
```

The `api-client` handles all token lifecycle: tokens are persisted to `expo-secure-store`, loaded on app start, and silently refreshed on 401 responses. All higher layers call `apiClient.get/post/patch/delete` without worrying about auth.

### State Layer — Contexts and Hooks

**Auth state** is managed by `AuthProvider` (React Context), which wraps the entire app and exposes `user`, `isAuthenticated`, `login`, `register`, and `logout`. It is the only context in the app; all other server state is managed by React Query.

**Server state** is encapsulated in feature-specific custom hooks, each wrapping one or more React Query calls:

```
hooks/
  use-products.ts          → product listings, detail, categories
  use-pricing.ts           → price history, predictions
  use-carts.ts             → cart CRUD, item management
  use-spending.ts          → spending records
  use-spending-analytics.ts → aggregated analytics
  use-alerts.ts            → price alert management
  use-aid.ts               → government aid data
  use-search.ts            → product search
  use-recommendations.ts   → personalised recommendations
  use-retailers.ts         → store listings
  use-notifications.ts     → notification inbox
  use-preferences.ts       → user preferences
  use-categories.ts        → product categories
```

These hooks are the stable interface between data and UI — screens never call `apiClient` directly.

### Component Layer — `components/`

Reusable UI components are organised by feature domain, mirroring the API module structure:

```
components/
  products/    → ProductCard, PriceChart, CategoryPill
  cart/        → CartItem, CartSummary
  spending/    → SpendingChart, SpendingBreakdown
  alerts/      → AlertCard, AlertForm
  aid/         → AidCard, AidList
  search/      → SearchBar, SearchResults
  stores/      → StoreCard, StoreMap
  ui/          → shared primitives (Button, Input, Badge, etc.)
```

Components receive data as props from screens; they do not call hooks or the API client directly.

### Screen Layer — `app/` (Expo Router)

Screens sit at the top of the hierarchy. They call feature hooks to get data and pass it down to components. Expo Router's file-based routing maps the directory structure directly to navigation:

```
app/
  (auth)/        → login, register, forgot-password (unauthenticated group)
  (tabs)/        → home, products, cart, spending, profile (tab bar)
  product/       → product detail (stack modal)
  products/      → product list (stack)
  cart/          → cart detail (stack)
  carts/         → cart list (stack)
  spending/      → spending detail (stack)
  stores/        → store map and list (stack)
  alerts/        → alert management (stack)
  aid/           → aid programme detail (stack)
  search.tsx     → search screen
  notifications.tsx → notification inbox
  preferences.tsx   → user preferences
```

The root `_layout.tsx` wraps everything in `QueryClientProvider` and `AuthProvider`, then uses `useAuth` to redirect unauthenticated users to `(auth)/login` before any tab screen renders.

---

## 5. Summary

| Layer | API (NestJS) | Forecast (Python) | Mobile (React Native) |
|---|---|---|---|
| **Foundation** | Database schema + shared packages | `config.py` + env vars | `lib/` utilities + `api-client` |
| **Data** | Repositories (Drizzle SQL) | `data.py` (psycopg2) | React Query hooks |
| **Logic** | Services (business rules) | `worker.py` (pipeline orchestration) | Custom hooks + `AuthProvider` |
| **Interface** | Controllers (REST endpoints) | BullMQ job handler | Screens (Expo Router) |

Across all three apps, the pattern is consistent: **infrastructure and data contracts are established first, business logic is layered on top, and user-facing surfaces are composed last from stable lower-level building blocks.** This bottom-up approach means each layer can be developed, tested, and reasoned about independently before the layers above it are assembled.

---

## 6. Implementation Plan

### Phase 1 — Shared Foundation

The implementation begins at the monorepo level before any application code is written. The four shared packages — `@valuetrack/shared-types`, `@valuetrack/config`, `@valuetrack/eslint-config`, and `@valuetrack/testing-utils` — are established first because every app depends on them at compile time. Turborepo's `"dependsOn": ["^build"]` task graph enforces this order mechanically: no app build can start until all upstream packages have produced their `dist/` artifacts. In practice this means the TypeScript interfaces that describe domain entities like `UserRole` and `AuthUser`, and the Zod schemas that validate environment variables at startup, are agreed upon and locked before a single API route or mobile screen is written. This shared contract prevents the type drift that commonly occurs when a backend and a frontend evolve independently.

### Phase 2 — Database Schema and Infrastructure

With shared types in place, the next step is defining the PostgreSQL schema using Drizzle ORM. The initial migration (`0000_robust_switch.sql`) establishes the entire core domain in a single pass: users, products, categories, product listings, supermarkets, stores, price histories, price predictions, carts, cart items, alert rules, alert events, spending transactions, spending items, aid programmes, job runs, and import records. All foreign key relationships and cascade rules are declared at this stage, so the data model is structurally complete before any business logic is written. Subsequent migrations then refine the schema incrementally — adding unique constraints, new columns, new tables like `user_preferences` (migration 0015) and `notifications` (migration 0020), and enum values like the `stopped` job status (migration 0010) — reflecting features that were added after the initial build rather than designed upfront.

Alongside the schema, the two global infrastructure providers are initialised: the `DatabaseModule` creates a pooled `DrizzleDB` instance and a `Redis` client, both marked `@Global()` so they are available to every feature module without re-declaration. The `BullModule` is configured at the root `AppModule` level with the same Redis connection, establishing the job queue infrastructure before any worker registers its own queue on top of it. Environment variable validation via `@valuetrack/config` runs at this point too — the application refuses to start if any required variable is absent, catching misconfiguration before it reaches runtime.

### Phase 3 — API Feature Modules

With infrastructure stable, the 17 feature modules are built one at a time, each following the same four-layer sequence. The repository is written first, containing only Drizzle queries against the already-defined schema. The service is written next, injecting the repository and encoding all business rules — uniqueness checks, password hashing, role enforcement, pagination logic, cross-entity orchestration. The controller is written last, declaring HTTP routes, applying `JwtAuthGuard` and `RolesGuard` via decorators, and delegating entirely to the service. DTOs with `class-validator` decorators are defined alongside each layer and validated automatically by the global `ValidationPipe` configured in `main.ts`.

The module dependency order follows the data model's foreign key graph. `UsersModule` is implemented first because users are referenced by nearly every other table. `ProductsModule` and `RetailersModule` follow, since products and supermarkets are the core entities that pricing, carts, alerts, and spending all reference. `PricingModule` comes next, depending on both products and retailers. Higher-level consumer features — `CartModule`, `SpendingModule`, `AlertsModule`, `AidModule` — are built once their underlying entities are stable. Cross-cutting operational modules — `JobsModule`, `ImportsModule`, `IngestionModule`, `ApprovalsModule`, `AuditModule`, `NotificationsModule` — are implemented last, as they depend on the full domain being in place to track and act upon.

### Phase 4 — Background Job Workers

Background processing is layered on top of the feature modules rather than built alongside them, because workers depend on services that must already exist. The abstract `BaseWorkerProcessor` class is implemented first, providing lifecycle tracking (active → completed → failed) backed by the `JobsService`. All concrete processors extend this base class and inherit stale-run recovery, progress logging, and stop-request handling without reimplementing them. Four processors are registered: `IngestionProcessor` for scraping retailer price data, `OpendosmImportProcessor` for loading government statistical datasets, `AlertProcessor` for evaluating price alert rules against incoming prices, and `ForecastProcessor` for bridging the NestJS queue to the Python worker. The `QueueAdminModule` exposes HTTP endpoints for operators to trigger, monitor, and stop jobs, completing the operational surface.

### Phase 5 — Python Forecast Worker

The Python forecast worker is developed in parallel with the later API phases but is deployed as a separate process. Its implementation follows the same bottom-up sequence as the API. `config.py` is written first, centralising all environment variable reads so every other module imports constants rather than calling `os.getenv` directly. `data.py` is written next, implementing the psycopg2 queries that extract product price histories and classify products into data-sufficiency tiers (rich, moderate, sparse, insufficient). `models/prophet_model.py` is written once the data contract is stable, implementing Facebook Prophet training and producing typed `PredictionRow` objects. `writer.py` is written last, performing batch inserts of prediction rows back into PostgreSQL. `worker.py` then orchestrates these three stages as a BullMQ job handler, adding progress reporting, stop-request checkpoints, and parallelisation via `ProcessPoolExecutor`. `main.py` is the final entry point, starting the worker and blocking on an asyncio event for graceful shutdown.

### Phase 6 — Mobile Application

The mobile app is built after the API is sufficiently stable to provide real endpoints, following the same bottom-up hierarchy. The `lib/` layer is implemented first: `api-client.ts` establishes the fetch wrapper with JWT auto-refresh and a typed `ApiError` class; `query-client.ts` configures the TanStack React Query singleton with default stale times; `constants.ts` pins the API base URL and cache durations; `theme.ts` defines design tokens. These utilities have no dependencies on screens or components and can be tested in isolation.

The state layer is built next. `AuthProvider` is implemented as a React Context wrapping the entire app, handling token persistence to `expo-secure-store`, session restoration on mount, login, registration, logout, and push notification device token registration. Feature-specific custom hooks are then written one by one, each wrapping React Query `useQuery` and `useMutation` calls against the corresponding API endpoints. These hooks become the stable data interface that all UI layers consume.

Reusable components are assembled once the hooks are stable, organised by feature domain to mirror the API module structure. Each component receives data as props and emits callbacks, with no direct API or hook calls inside them. This makes components straightforward to test and reuse across multiple screens. Finally, screens are composed at the top of the hierarchy using Expo Router's file-based routing. Each screen calls the relevant feature hook, passes the resulting data down to components, and handles navigation. The root `_layout.tsx` wraps the entire tree in `QueryClientProvider` and `AuthProvider`, and uses `useAuth` to enforce the authentication gate before any tab screen renders.

### Phase 7 — Incremental Refinement

After the initial end-to-end implementation is complete, the schema and feature set are refined iteratively. The migration history reflects this clearly: constraints are tightened, columns are added, new tables like `user_preferences` and `notifications` are introduced, and enum values are extended as operational needs emerge. On the mobile side, new hooks, components, and screens are added following the same layered pattern without disrupting existing ones. The monorepo structure supports this incremental approach well — Turborepo's build cache means that changes to one module only trigger rebuilds of the packages that depend on it, keeping iteration cycles fast even as the codebase grows.
