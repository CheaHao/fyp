# Architecture Decisions

---

## What Is the Architecture?

ValueTrack is a **modular monolith** deployed as **multiple containers on a single host**.

```
Single DigitalOcean Droplet
├── valuetrack-api        (NestJS — HTTP, business logic, DB access)
├── valuetrack-worker     (NestJS — BullMQ jobs, scraping, ingestion)
├── valuetrack-forecast   (Python — Prophet/ETS predictions)
├── valuetrack-postgres   (PostgreSQL — single shared database)
└── valuetrack-redis      (Redis — job queues + cache)
```

### Classification

| Term | Applies? | Why |
|---|---|---|
| **Monolith** | Partially | Single shared database, deployed together as a unit |
| **Microservices** | No | Services share a database, not independently deployable to different hosts |
| **Modular monolith** | Yes | Code split into focused modules but tightly coupled through shared DB |
| **Multi-container app** | Yes | Each concern runs in its own container |
| **Single-host deployment** | Yes | All containers on one VM |

The correct term for this pattern is a **"majestic monolith"** — a single logical application split across a few focused processes, sharing one database, deployed as a unit. This is a deliberate architectural choice, not a limitation.

---

## Why Separate `api` from `worker`

### The Scraping Problem

The worker runs Playwright + Chromium (a full headless browser) to scrape retailer websites. Chromium is:

- **Memory-heavy** — ~500 MB per browser instance
- **CPU-intensive** — during page rendering and JavaScript execution
- **Long-running** — a full scrape job takes several minutes
- **Crash-prone** — browsers can crash due to memory pressure, network timeouts, or anti-bot defenses

If scraping ran inside the API process:

- A stuck scrape job would block API request handling — Node.js is single-threaded, so one CPU-bound job stalls everything else
- A Chromium crash would bring down the entire API, making the app unavailable
- Memory spikes from scraping would cause API response latency

### The Solution

Separate processes connected by a Redis queue (BullMQ).

```
API  ──enqueue job──▶  Redis (BullMQ)  ──pick up──▶  Worker
                                                          │
                                                    Playwright + Chromium
                                                    writes to PostgreSQL
```

The API enqueues a job and returns immediately. The worker picks it up independently. The API stays responsive regardless of what the worker is doing. If the worker crashes, the API keeps serving requests — they are isolated from each other's failures.

---

## Why Separate `forecast` from Everything Else

### The Python Problem

Prophet (the forecasting library) is Python-only. There is no equivalent Node.js library. The entire ML/statistics ecosystem that ValueTrack uses — Prophet, statsmodels, pandas, numpy — lives in Python. Running Python from inside a Node.js process would require shelling out to a subprocess, which is fragile and difficult to manage in production.

### The CmdStan Problem

Prophet compiles a C++ Stan model at runtime during its first use. This compilation takes ~40 minutes on ARM (the Oracle/DigitalOcean VM architecture). It requires:

- A C++ toolchain (gcc, make)
- CmdStan (the Stan compiler)
- Specific native library versions

Mixing these dependencies into the API or worker Docker image would significantly bloat the image size and risk dependency conflicts with Node.js native modules.

### The Solution

A separate Python container listens on the same BullMQ `forecast` queue. The worker enqueues forecast jobs after ingestion completes. Python picks them up, runs Prophet and ETS models, and writes predictions to `price_predictions`.

```
Worker  ──enqueue forecast job──▶  Redis (BullMQ)  ──pick up──▶  Forecast (Python)
                                                                       │
                                                               Prophet + statsmodels
                                                               writes to price_predictions
```

Each language stays in its own environment with its own dependencies. No cross-language process spawning.

---

## Why a Single Shared Database

The alternative — a separate database per service — is the microservices pattern. It would introduce:

- **Distributed transactions** — how do you atomically update `products` and `price_histories` across two databases if one write fails?
- **Data consistency challenges** — the forecast service reading stale product data from its own copy
- **More infrastructure** — 3 separate PostgreSQL instances, separate connection pooling, separate backup strategies
- **Cross-service joins become API calls** — instead of a SQL join, you make an HTTP request, handle network failures, and deal with partial data

The services are not independent enough to justify separate databases. Their data is deeply interrelated:

| Service | Reads | Writes |
|---|---|---|
| `worker` | `supermarkets`, `products` | `products`, `price_histories`, `product_listings` |
| `api` | Everything | `users`, `carts`, `alert_rules`, `notifications` |
| `forecast` | `price_histories` | `price_predictions` |

All three need to see each other's data. One database with clear table ownership is simpler and correct for this scale.

---

## Why a Single Host

**Cost and scale.** The application serves a university FYP with a small number of users — there is no horizontal scaling requirement.

Running everything on one Droplet:
- Keeps costs at **$24/month** (vs. $24/month per service on separate VMs)
- Keeps operations simple — one server to SSH into, one set of logs to check, one deployment to manage
- Container-to-container communication stays on the Docker internal network — fast, no network latency, no TLS certificates between services

### The Migration Path Is Already Built In

If traffic grew and required scaling, the architecture supports it without a rewrite:

| Scale requirement | Migration |
|---|---|
| Worker needs more CPU | Move `worker` container to a separate VM — point BullMQ at the same Redis URL |
| Forecast needs a GPU | Move `forecast` to a GPU instance — same BullMQ queue |
| API needs horizontal scaling | Put multiple `api` containers behind a load balancer — stateless, shares DB and Redis |
| Database becomes a bottleneck | Move PostgreSQL to a managed service (RDS, Supabase) — just change `DATABASE_URL` |

The container boundary is the important abstraction — it makes each service independently movable even while they currently live on the same host.

---

## Why BullMQ (Redis Queues) as the Communication Layer

The API, worker, and forecast service need to coordinate work without being directly coupled to each other. The options were:

**Direct HTTP calls between services** — rejected. If the worker is slow or crashed, the API call would fail or time out. Tight coupling between availability of services.

**Shared database polling** — rejected. Services would poll a jobs table in PostgreSQL. Adds load on the database and introduces polling delays.

**Message queue (BullMQ on Redis)** — chosen. Reasons:
- **Decoupled** — producer (API) and consumer (worker/forecast) don't need to know about each other
- **Durable** — jobs survive if the worker crashes and restarts (Redis persistence)
- **Observable** — RedisInsight shows queue depth, job status, failed jobs in real time
- **Rate limiting** — BullMQ supports concurrency limits, delays, and retries natively
- **Already using Redis** — Redis was already needed for JWT token blacklisting and caching; BullMQ reuses the same instance

---

## Summary

| Decision | Reason |
|---|---|
| API separate from Worker | Chromium crashes and memory spikes must not affect API availability |
| Forecast in Python | Prophet and the ML ecosystem only exist in Python; CmdStan needs isolated native dependencies |
| Single shared database | Services are too data-coupled to justify distributed data stores at this scale |
| BullMQ as the bridge | Decouples producers from consumers without tight coupling; durable, observable, rate-limited |
| Single host deployment | FYP scale — no horizontal scaling needed, cost kept at $24/month |
| Container per service | Isolates dependencies, enables future migration to separate hosts without code changes |
