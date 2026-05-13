# Design Overview

## Overview

ValueTrack is a Malaysian consumer price-tracking platform. Users can search for grocery products, compare prices across supermarkets, track spending, set price alerts, and receive AI-generated savings recommendations. The system is composed of three runtime environments — a NestJS REST API, a React Native mobile app, and a Python ML forecast worker — unified in a pnpm monorepo.

This document explains the key design decisions made across the system, the alternatives that were considered, and the reasoning behind each choice.

---

## 1. Monorepo with Turborepo

### Decision
All three apps and four shared packages live in a single pnpm monorepo, orchestrated by Turborepo.

### Alternatives Considered
- **Separate repositories per app** — the most common default for teams that want full autonomy per service. Each app would have its own CI pipeline, versioning, and dependency graph.
- **Nx** — a more opinionated monorepo tool with built-in code generation, module boundaries, and a richer plugin ecosystem.

### Why Turborepo + pnpm
The core problem this project needed to solve was sharing TypeScript types and Zod validation schemas between the NestJS API and the React Native app without duplicating them. Separate repositories would require publishing shared packages to a registry on every change, adding friction to iteration. Turborepo was chosen over Nx because it is lighter and convention-free — it only requires a `turbo.json` task graph and does not impose a project structure. pnpm's `workspace:*` protocol resolves shared packages from the local filesystem, so changes to `@valuetrack/shared-types` are immediately visible to all consumers without a publish step. Turborepo's content-hash caching means unchanged packages are never rebuilt, keeping CI fast even as the codebase grows.

---

## 2. NestJS for the API

### Decision
The backend API is built with NestJS, a TypeScript framework that structures applications as modules, controllers, services, and providers using Angular-style dependency injection.

### Alternatives Considered
- **Express** — minimal and widely understood, but requires manually assembling middleware, validation, DI, and module boundaries.
- **Fastify** — faster than Express and has a plugin system, but still lacks first-class DI and module organisation.
- **tRPC** — type-safe RPC that eliminates the need for a separate API contract, but requires the client to be TypeScript and couples the client and server build.

### Why NestJS
The API has 17 feature modules, each with a repository, service, and controller. NestJS's module system enforces the separation between these layers structurally — a service cannot access another module's repository unless that module explicitly exports it. This makes dependency boundaries visible and prevents the accretion of cross-cutting shortcuts that commonly occur in Express codebases. The global `ValidationPipe` with `class-validator` DTOs means input validation is declared alongside the route handler rather than scattered through service logic. The trade-off is boilerplate: every feature requires a module file, a controller, a service, and a repository. For a project of this scope, that boilerplate is a worthwhile cost for the structural clarity it provides.

---

## 3. Drizzle ORM over Prisma or TypeORM

### Decision
Database access is implemented using Drizzle ORM, with the schema defined in TypeScript and migrations generated from it.

### Alternatives Considered
- **Prisma** — the most popular TypeScript ORM. Schema is defined in a `.prisma` file, and Prisma generates a fully typed client. Excellent developer experience for standard CRUD.
- **TypeORM** — the traditional NestJS-native ORM. Uses decorators on entity classes and supports both Active Record and Data Mapper patterns.
- **Raw SQL with `pg`** — maximum control, no abstraction overhead, but no type safety without manual typing.

### Why Drizzle
Drizzle occupies a middle ground: the schema is defined in TypeScript (not a separate DSL), queries are written as composable builder expressions that map closely to SQL, and the generated types are derived directly from the schema rather than from a separate code-generation step. This means the TypeScript types and the actual database columns are always in sync — there is no intermediate `.prisma` file that can drift from the schema. Prisma's generated client is convenient for simple queries but becomes awkward for complex joins and aggregations, where Drizzle's SQL-like builder is more expressive. TypeORM was ruled out because its decorator-based entity model conflates the database schema with the domain model, making it harder to keep the repository layer clean. The trade-off with Drizzle is that it has a smaller ecosystem and less tooling than Prisma, but for a project where query complexity is high and type safety is critical, the direct schema-to-type mapping was the deciding factor.

---

## 4. BullMQ for Background Jobs

### Decision
All background processing — price ingestion, forecast triggering, alert evaluation, and dataset imports — is handled by BullMQ, a Redis-backed job queue.

### Alternatives Considered
- **Node.js `setInterval` / cron** — simple for periodic tasks but has no persistence, no retry logic, no visibility into job state, and no way to distribute work across multiple workers.
- **pg-boss** — a PostgreSQL-backed job queue that avoids the Redis dependency. Simpler operationally if PostgreSQL is already present.
- **Temporal** — a durable workflow engine with strong guarantees around long-running processes and failure recovery.

### Why BullMQ
The system needs to run long-running jobs (forecast training can take minutes), support graceful cancellation (an admin stop-request mechanism checks a Redis key at three checkpoints), report progress back to the API (via `job.updateProgress()`), and retry failed jobs with backoff. BullMQ provides all of these out of the box. pg-boss was a serious alternative given that PostgreSQL is already in the stack, but BullMQ's job progress API and its native integration with NestJS's `@nestjs/bull` module made it the more practical choice. Temporal was considered for the forecast pipeline but was ruled out as over-engineered for a pipeline with three sequential stages. The Redis dependency is an acceptable operational cost given that Redis is already required for caching and session management.

---

## 5. Facebook Prophet for Price Forecasting

### Decision
Short-term price forecasts (7, 14, and 30-day horizons) are generated using Facebook Prophet, a decomposable time-series model.

### Alternatives Considered
- **ARIMA / SARIMA** — classical statistical models well-suited to stationary time series. Require manual parameter selection (`p`, `d`, `q`) and do not handle missing data or irregular seasonality well.
- **LSTM / Transformer** — deep learning approaches that can capture complex non-linear patterns but require large amounts of training data and significant compute.
- **Simple moving average / linear extrapolation** — trivial to implement and interpret, but produce poor forecasts for products with seasonal or promotional price patterns.

### Why Prophet
Grocery prices exhibit weekly and monthly seasonality (promotions, restocking cycles) and are frequently missing data points (products temporarily out of stock). Prophet is designed for exactly this regime: it handles missing data natively, decomposes the signal into trend, weekly seasonality, and yearly seasonality components, and requires no manual parameter tuning. The MCMC sampling mode used in this implementation produces uncertainty intervals alongside point forecasts, which are surfaced in the mobile app as trend indicators. The trade-off is that Prophet is slower than ARIMA for large product catalogues, which is why the worker uses `ProcessPoolExecutor` to parallelise training across products and classifies products into data-sufficiency tiers — products with insufficient history are skipped rather than producing unreliable forecasts.

---

## 6. React Native with Expo over a Web-First Approach

### Decision
The consumer-facing application is a React Native app built with Expo, targeting iOS and Android.

### Alternatives Considered
- **Progressive Web App (PWA)** — a web application installable on mobile. Shares code with any existing web frontend, avoids app store distribution, but has limited access to native APIs (push notifications, location, secure storage).
- **Flutter** — cross-platform native UI with a single Dart codebase. Strong performance and a rich widget library, but requires learning Dart and has a smaller ecosystem for the specific integrations needed (Expo push notifications, TanStack Query).
- **Native iOS + Android** — maximum platform fidelity but doubles the implementation effort.

### Why React Native + Expo
The application requires push notifications (for price alerts), location access (for store proximity checks), and secure token storage — all of which are first-class Expo APIs. The team's existing TypeScript expertise transfers directly to React Native, and the shared `@valuetrack/shared-types` package means the same domain types used in the API are used in the mobile app without any translation layer. Expo's managed workflow handles the native build configuration, removing the need to maintain `android/` and `ios/` project files manually for most of the development cycle. Flutter was ruled out primarily because it would have required duplicating the type definitions that are shared with the API. The PWA approach was ruled out because push notification support on iOS PWAs was still limited at the time of the design decision.

---

## 7. TanStack React Query for Server State

### Decision
All server state in the mobile app is managed by TanStack React Query, with a single `QueryClient` configured in `lib/query-client.ts`.

### Alternatives Considered
- **Redux Toolkit Query (RTK Query)** — a data-fetching and caching layer built into Redux Toolkit. Tightly integrated with Redux, which is useful if global client state also needs to be managed in Redux.
- **SWR** — a lightweight data-fetching library from Vercel with a similar stale-while-revalidate model.
- **Manual `useEffect` + `useState`** — no library dependency, but requires reimplementing caching, deduplication, background refetching, and loading/error state management for every hook.

### Why React Query
The application has approximately 14 feature-specific data hooks, each wrapping one or more API calls. React Query's `useQuery` and `useMutation` primitives handle loading states, error states, background refetching, cache invalidation, and pagination (via `useInfiniteQuery`) in a consistent way across all of them. The `QueryClient` is configured once with default stale times, so individual hooks do not need to specify caching behaviour unless they deviate from the default. RTK Query was ruled out because the application has no need for Redux's global client state — the only global state is authentication, which is managed by a single React Context. SWR is a viable alternative but has a less expressive mutation API and fewer built-in utilities for pagination and optimistic updates.

---

## 8. Expo Router for Navigation

### Decision
Screen navigation is handled by Expo Router, which uses a file-based routing convention where the directory structure under `app/` maps directly to the navigation hierarchy.

### Alternatives Considered
- **React Navigation** — the most widely used navigation library for React Native. Fully imperative: routes are declared in code, and navigation is triggered by calling `navigation.navigate('ScreenName')`.
- **React Navigation with a typed route map** — adds TypeScript types to React Navigation to catch invalid route names at compile time.

### Why Expo Router
Expo Router is built on top of React Navigation but adds a file-based convention that eliminates the need to maintain a separate route registry. Adding a new screen is as simple as creating a new file in the correct directory — the route is automatically registered. Deep linking is handled automatically from the file structure, which is important for the password reset flow (which arrives via a deep-link token). The trade-off is that Expo Router is more opinionated and has less flexibility for complex nested navigation patterns than a hand-crafted React Navigation setup. For this application's navigation structure — two root stacks (auth and tabs) with modal and stack screens pushed from within tabs — the file-based convention maps cleanly and the reduced boilerplate is a net benefit.

---

## 9. NativeWind + Custom Theme over a UI Component Library

### Decision
The UI is styled using NativeWind (Tailwind CSS utility classes for React Native) combined with a custom design system defined in `lib/theme.ts`. No third-party component library (e.g. React Native Paper, NativeBase) is used.

### Alternatives Considered
- **React Native Paper** — a Material Design component library with a full set of pre-built components and theming support.
- **NativeBase / Gluestack UI** — a utility-first component library with a design system built in.
- **Plain `StyleSheet.create`** — React Native's built-in styling API, with no utility classes or design tokens.

### Why NativeWind + Custom Theme
Third-party component libraries impose their own design language, which requires overriding styles to match the application's brand. For ValueTrack, the design system is intentionally minimal and domain-specific — the `priceDown` and `priceUp` semantic colour tokens, the `price` typography role, and the shadow levels are all specific to the price-tracking use case and would not exist in a general-purpose library. NativeWind allows utility classes to be applied directly in JSX, which speeds up layout work, while the custom theme file provides named tokens that are consumed via a `useTheme` hook. This combination gives the flexibility of a custom design system with the ergonomics of utility-class styling. The trade-off is that common components (buttons, inputs, cards) must be built from scratch, but the resulting components are precisely tailored to the application's needs rather than being adapted from a generic baseline.

---

## 10. Single AuthProvider Context for Authentication State

### Decision
Authentication state (`user`, `isAuthenticated`, tokens) is managed by a single React Context (`AuthProvider`) that wraps the entire application. All other server state is managed by React Query.

### Alternatives Considered
- **Redux** — a global state store that could manage both authentication state and server state in a single place.
- **Zustand** — a lightweight state management library that avoids Redux's boilerplate while still providing a global store.
- **React Query for auth state** — treating the current user as a cached server resource, fetched and invalidated like any other query.

### Why a Single Context
Authentication state is fundamentally different from server state: it is synchronously available after hydration from `expo-secure-store`, it gates the entire navigation tree (unauthenticated users are redirected before any tab screen renders), and it changes infrequently (only on login, logout, and token refresh). These characteristics make it a poor fit for React Query, which is optimised for data that is fetched asynchronously and may become stale. A dedicated context is the simplest structure that satisfies these requirements. Redux and Zustand were ruled out because they would add a dependency and a new mental model for what is ultimately a small, well-defined piece of state. The rest of the application's state is server state, which React Query handles better than any client-side store.

---

## Summary of Key Trade-offs

| Decision | Chosen | Key Trade-off |
|---|---|---|
| Monorepo tooling | Turborepo + pnpm | Less opinionated than Nx; simpler setup at the cost of fewer built-in generators |
| API framework | NestJS | More boilerplate than Express; structural clarity scales better with 17 modules |
| ORM | Drizzle | Smaller ecosystem than Prisma; schema-to-type mapping is more direct |
| Job queue | BullMQ | Requires Redis; richer job lifecycle API than pg-boss |
| Forecasting | Prophet | Slower than ARIMA for large catalogues; handles missing data and seasonality natively |
| Mobile platform | React Native + Expo | Requires app store distribution; shares TypeScript types with the API |
| Server state | React Query | No global client state store; pagination and mutation APIs are more expressive than SWR |
| Navigation | Expo Router | Less flexible than hand-crafted React Navigation; file-based convention reduces boilerplate |
| Styling | NativeWind + custom theme | No pre-built components; full control over design language |
| Auth state | React Context | Simpler than Redux/Zustand for a small, infrequently changing piece of state |
