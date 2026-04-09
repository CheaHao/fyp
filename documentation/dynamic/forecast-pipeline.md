# Price Forecast Pipeline

## Overview

The forecast pipeline generates multi-horizon price predictions for all active products using [Facebook Prophet](https://facebook.github.io/prophet/), a Bayesian additive regression model. Predictions are stored in the `price_predictions` table and surfaced to consumers via REST.

The pipeline is built on a **split-worker pattern** — two independent processes cooperate over a shared BullMQ queue:

| Component | Language | Role |
|---|---|---|
| **NestJS API** (`PricePredictionsController`) | TypeScript | Accepts trigger requests, creates `job_runs` record, enqueues BullMQ job |
| **NestJS Worker** (`ForecastEventsListener`) | TypeScript | Observes BullMQ queue events — updates `job_runs` (active/completed/failed) without processing any jobs |
| **Python Forecast Worker** (`worker.py`) | Python | Sole job consumer — runs data extraction, model training, and DB write-back |

> **Why a split-worker?**  Python owns the Prophet model (CmdStan/MCMC). NestJS owns the admin dashboard, job lifecycle tracking, and REST API. The split avoids wrapping a CPU/memory-heavy Python process in Node.js and lets each language do what it's best at.

---

## Trigger Sources

| Source | Endpoint / Schedule | Auth | Flow |
|---|---|---|---|
| Manual (admin) | `POST /api/v1/price-predictions/forecast/trigger` | Manager+ role | Creates `job_runs` → enqueues immediately |
| Manual (staff) | Same endpoint | Staff role | Creates approval request → manager approves → enqueues |
| Scheduled cron | `FORECAST_CRON` env var (default: `0 2 * * 0` = Sunday 2 AM) | Automatic | BullMQ repeatable job |

---

## Pipeline Stages

| Stage | Module | Description |
|---|---|---|
| **0 — Trigger** | NestJS API | HTTP request or cron → `job_runs` record → BullMQ job |
| **1 — Data Extraction** | `data.py` | psycopg2 query → daily median price per product → `ProductData` + tier |
| **2 — Model Training** | `models/prophet_model.py` | Prophet fit → 7/14/30-day forecasts → `PredictionRow[]` per product |
| **3 — Write-back** | `writer.py` | DELETE old rows + batch INSERT new predictions → `price_predictions` table |
| **4 — Lifecycle Tracking** | `ForecastEventsListener` | BullMQ events → `job_runs` transitions (pending → running → completed/failed) |
| **5 — Read** | `PricePredictionsController` | REST GET endpoints serve prediction rows to the app |

---

## Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User as Admin/Cron
    participant Ctrl as PricePredictionsController<br/>(NestJS API)
    participant JobsSVC as JobsService
    participant Queue as BullMQ forecast queue<br/>(Redis)
    participant Listener as ForecastEventsListener<br/>(NestJS Worker — observe only)
    participant PythonWorker as Python Worker<br/>(worker.py)
    participant Data as data.py<br/>Data Extraction
    participant Model as prophet_model.py<br/>Model Training
    participant Writer as writer.py<br/>DB Write-back
    participant JobLog as job_logger.py<br/>Structured Logging
    participant StopReq as Redis<br/>Stop Request Keys
    participant DB as PostgreSQL

    rect rgb(230, 248, 230)
        Note over User,DB: Stage 0 — Trigger (Manager+ direct path)
        User->>+Ctrl: POST /price-predictions/forecast/trigger<br/>{ productIds?: string[] }
        Ctrl->>+JobsSVC: createRun({ jobType:'forecast', status:'pending', userId })
        JobsSVC->>DB: INSERT INTO job_runs (status='pending')
        DB-->>JobsSVC: { jobRunId }
        JobsSVC-->>-Ctrl: run
        Ctrl->>+Queue: add('forecast-manual', { productIds, jobRunId, userId })
        Queue-->>-Ctrl: { jobId }
        Ctrl->>JobsSVC: updateRunBullmqJobId(jobRunId, jobId)
        JobsSVC->>DB: UPDATE job_runs SET bullmq_job_id = jobId
        Ctrl-->>-User: 200 { jobId, jobRunId, products: N | "all" }
    end

    rect rgb(245, 235, 255)
        Note over Listener,DB: Stage 0b — Lifecycle: job goes active
        Queue-->>Listener: QueueEvent 'active' { jobId }
        Listener->>Queue: getJob(jobId) — fetch jobRunId from job data
        Listener->>JobsSVC: startRun(jobRunId, jobId)
        JobsSVC->>DB: UPDATE job_runs SET status='running', started_at=now()
    end

    rect rgb(255, 248, 220)
        Note over PythonWorker,DB: Stage 1 — Data Extraction (Python)
        Queue-->>PythonWorker: job dequeued (concurrency=1)
        PythonWorker->>StopReq: check stop request key<br/>jobs:stop-request:forecast:{jobId}
        PythonWorker->>Queue: updateProgress(5)
        PythonWorker->>JobLog: log_to_job(jobRunId, 'info', 'Stage 1: Extracting...')
        JobLog->>DB: INSERT INTO job_logs
        PythonWorker->>+Data: extract_all_products(productIds?)
        Data->>DB: SELECT p.product_id, DATE(ph.observed_at),<br/>PERCENTILE_CONT(0.5)... price<br/>FROM products JOIN product_listings JOIN price_histories<br/>WHERE is_active = true
        DB-->>Data: rows (product_id, ds, y) — one row per (product, date)
        Data->>Data: Build DataFrame, filter by productIds if specified
        Data->>Data: GROUP BY product_id → ProductData per product
        Data->>Data: classify_tier(data_points):<br/>≥90 → rich | ≥20 → moderate | ≥5 → sparse | <5 → insufficient
        Data-->>-PythonWorker: Dict[product_id, ProductData]
    end

    rect rgb(230, 248, 255)
        Note over PythonWorker,DB: Stage 2 — Model Training (Prophet, parallel)
        PythonWorker->>PythonWorker: separate eligible (tier != insufficient) from skipped
        PythonWorker->>StopReq: check stop request (between batches)

        loop For each batch of products (ProcessPoolExecutor, max 8 workers)
            PythonWorker->>+Model: train_prophet(product, predicted_at) [in subprocess]
            Model->>Model: configure Prophet:<br/>yearly_seasonality = (tier == 'rich')<br/>weekly/daily seasonality OFF<br/>interval_width=0.80, uncertainty_samples=200
            Model->>Model: model.add_country_holidays('MY')<br/>(Hari Raya, CNY, Deepavali, etc.)
            Model->>Model: model.fit(product.df) — CmdStanPy MCMC
            Model->>Model: future = make_future_dataframe(max_horizon=30 days)
            Model->>Model: forecast = model.predict(future)
            loop For each horizon in [7, 14, 30]
                Model->>Model: target_date = last_observation + horizon days
                Model->>Model: extract yhat, yhat_lower, yhat_upper from forecast
                Model->>Model: compute pct_change = ((yhat - base_price) / base_price) × 100
                Model->>Model: append PredictionRow to results
            end
            Model-->>-PythonWorker: PredictionRow[] (3 rows per product)
            PythonWorker->>Queue: updateProgress(5 + processed/eligible × 90)
            PythonWorker->>JobLog: log_to_job(jobRunId, 'info', 'Trained N/total products')
            JobLog->>DB: INSERT INTO job_logs
        end
    end

    rect rgb(255, 240, 230)
        Note over PythonWorker,DB: Stage 3 — DB Write-back (psycopg2, single transaction)
        PythonWorker->>StopReq: final stop-request check before writing
        PythonWorker->>Queue: updateProgress(95)
        PythonWorker->>+Writer: write_predictions(all_predictions[])
        loop For each unique (product_id, model_name)
            Writer->>DB: DELETE FROM price_predictions<br/>WHERE product_id = X AND model_name = 'prophet'
        end
        Writer->>DB: INSERT INTO price_predictions (...) VALUES (...)<br/>(execute_values batch — single multi-row INSERT)
        DB-->>Writer: rows written
        Writer->>DB: COMMIT
        Writer-->>-PythonWorker: rows_written (N)
        PythonWorker->>Queue: updateProgress(100)
        PythonWorker->>JobLog: log_to_job(jobRunId, 'info', 'Forecast complete: N rows written')
        JobLog->>DB: INSERT INTO job_logs
        PythonWorker-->>Queue: return summary { total, predicted, skipped, failed, rows_written }
    end

    rect rgb(245, 235, 255)
        Note over Listener,DB: Stage 4 — Lifecycle: job completes
        Queue-->>Listener: QueueEvent 'completed' { jobId, returnvalue }
        Listener->>Queue: getJob(jobId) — fetch jobRunId, timings
        Listener->>JobsSVC: completeRun(jobRunId, durationMs)
        JobsSVC->>DB: UPDATE job_runs SET status='completed', duration_ms=..., finished_at=now()
        Listener->>JobsSVC: clearStopRequest(QueueName.FORECAST, jobId)
    end

    rect rgb(245, 245, 245)
        Note over User,DB: Stage 5 — Read predictions (client app)
        User->>+Ctrl: GET /price-predictions/product/:id/horizon/7
        Ctrl->>DB: SELECT FROM price_predictions<br/>WHERE product_id = X AND horizon_days = 7<br/>ORDER BY predicted_at DESC
        DB-->>Ctrl: predictions[]
        Ctrl-->>-User: [{ yhat, yhat_lower, yhat_upper, pct_change, ... }]
    end
```

---

### Stop Request Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Ctrl as PricePredictionsController
    participant StopSVC as JobStopRequestsService
    participant Redis as Redis<br/>(stop request keys)
    participant PythonWorker as Python Worker<br/>(worker.py)

    Admin->>+Ctrl: POST /price-predictions/forecast/stop
    Ctrl->>Queue: getJobs(['active'])
    Queue-->>Ctrl: activeJobs[]
    Ctrl->>+StopSVC: requestStop(FORECAST, jobId)
    StopSVC->>Redis: SET jobs:stop-request:forecast:{jobId} 1
    StopSVC-->>-Ctrl: ok
    Ctrl-->>-Admin: { message: 'Stop requested', jobIds: [...] }

    Note over PythonWorker,Redis: Python worker polls between product batches
    PythonWorker->>Redis: EXISTS jobs:stop-request:forecast:{jobId}
    Redis-->>PythonWorker: 1 (key found)
    PythonWorker->>Redis: DEL jobs:stop-request:forecast:{jobId}
    PythonWorker->>PythonWorker: raise StopRequestedError
    PythonWorker-->>Queue: job fails with "stopped by admin request"
    Queue-->>ForecastEventsListener: QueueEvent 'failed' { failedReason: 'stopped by admin...' }
    ForecastEventsListener->>JobsService: stopRun(jobRunId, durationMs, reason)
    JobsService->>DB: UPDATE job_runs SET status='stopped'
```

---

## Flowchart

```mermaid
flowchart TD
    TRIG([Trigger Source]) --> TRIG_TYPE{Who is triggering?}

    TRIG_TYPE -->|"POST /forecast/trigger\nManager+ role"| CREATE_RUN[JobsService.createRun\njob_runs status=pending]
    TRIG_TYPE -->|"POST /forecast/trigger\nStaff role"| APPROVAL[ApprovalsService\ncreatRequest pending_review]
    TRIG_TYPE -->|FORECAST_CRON env var\nSunday 2AM default| CRON[BullMQ repeatable job\nauto-enqueue]
    APPROVAL --> WAIT[Wait for manager approval]
    WAIT --> CREATE_RUN
    CRON --> ENQUEUE

    CREATE_RUN --> ENQUEUE[forecastQueue.add\nforecast-manual\nwith jobRunId in payload]
    ENQUEUE --> LISTENER[ForecastEventsListener\nQueueEvents active event]
    LISTENER --> START_RUN[jobsService.startRun\njob_runs status=running]

    ENQUEUE --> PYTHON[Python Worker picks up job\nconcurrency=1 no parallel jobs]
    PYTHON --> STOP_CHECK1{Stop request\nin Redis?}
    STOP_CHECK1 -->|Yes| STOP[raise StopRequestedError\njob_runs status=stopped]
    STOP_CHECK1 -->|No| EXTRACT[Stage 1: data.py\nextract_all_products]

    EXTRACT --> SQL[psycopg2 EXTRACTION_QUERY\nproducts JOIN product_listings\nJOIN price_histories\nPERCENTILE_CONT 0.5 daily median]
    SQL --> DATAFRAME[Build pandas DataFrame\nds=date y=median_price]
    DATAFRAME --> FILTER{productIds\nspecified?}
    FILTER -->|Yes| SUBSET[Filter to requested\nproduct_ids]
    FILTER -->|No| ALL[All active products]
    SUBSET --> TIER
    ALL --> TIER[classify_tier per product\nbased on data_points count]
    TIER --> RICH{">= 90 days?"}
    RICH -->|Yes| T_RICH[tier = rich\nProphet + yearly seasonality]
    RICH -->|No| MOD{">= 20 days?"}
    MOD -->|Yes| T_MOD[tier = moderate\nProphet no yearly seasonality]
    MOD -->|No| SPARSE{">= 5 days?"}
    SPARSE -->|Yes| T_SPARSE[tier = sparse\nProphet no yearly seasonality]
    SPARSE -->|No| T_INSUFF[tier = insufficient\nskipped entirely]

    T_RICH --> ELIGIBLE
    T_MOD --> ELIGIBLE
    T_SPARSE --> ELIGIBLE[Eligible for Prophet training]
    T_INSUFF --> LOG_SKIP[log: not enough data\nskipped++]

    ELIGIBLE --> PARALLEL[ProcessPoolExecutor\nmax 8 workers\nbatch_size = workers × 4]
    PARALLEL --> BATCH_LOOP[For each product batch]
    BATCH_LOOP --> STOP_CHECK2{Stop request\nbetween batches?}
    STOP_CHECK2 -->|Yes| STOP
    STOP_CHECK2 -->|No| TRAIN[train_prophet per product\nin subprocess]

    TRAIN --> PROPHET_CONFIG[Configure Prophet:\nyearly_seasonality = rich only\nweekly/daily OFF\ninterval_width=0.80\nuncertainty_samples=200\nn_changepoints=15]
    PROPHET_CONFIG --> HOLIDAYS[add_country_holidays MY\nHari Raya CNY Deepavali etc]
    HOLIDAYS --> FIT[model.fit df\nCmdStanPy MCMC sampling]
    FIT --> PREDICT[make_future_dataframe 30 days\nmodel.predict future]
    PREDICT --> HORIZONS[For each horizon: 7 14 30 days]
    HORIZONS --> EXTRACT_ROW[Extract yhat yhat_lower yhat_upper\nfrom forecast row at target_date]
    EXTRACT_ROW --> PCT[Compute pct_change =\nyhat - base_price / base_price × 100]
    PCT --> PREDICTION_ROW[Create PredictionRow]
    PREDICTION_ROW --> MORE_HORIZONS{More horizons?}
    MORE_HORIZONS -->|Yes| HORIZONS
    MORE_HORIZONS -->|No| MORE_PRODUCTS{More products\nin batch?}
    MORE_PRODUCTS -->|Yes| TRAIN
    MORE_PRODUCTS -->|No| PROGRESS[updateProgress\nlog_to_job DB insert]
    PROGRESS --> MORE_BATCHES{More batches?}
    MORE_BATCHES -->|Yes| BATCH_LOOP
    MORE_BATCHES -->|No| WRITE

    WRITE[Stage 3: writer.py\nwrite_predictions] --> DELETE_OLD[For each unique product+model:\nDELETE FROM price_predictions]
    DELETE_OLD --> INSERT_NEW[psycopg2 execute_values\nbatch INSERT all rows\nsingle transaction]
    INSERT_NEW --> COMMIT[conn.commit]
    COMMIT --> COMPLETE_EVENT[BullMQ completes job\nreturns summary dict]

    COMPLETE_EVENT --> LISTENER2[ForecastEventsListener\nQueueEvents completed event]
    LISTENER2 --> COMPLETE_RUN[jobsService.completeRun\njob_runs status=completed]

    COMPLETE_EVENT --> READ[App reads predictions\nGET /price-predictions/product/:id]
    READ --> DONE([Predictions served to users])
    LOG_SKIP --> ELIGIBLE_DONE{All products\nprocessed?}
    ELIGIBLE_DONE -->|No| ELIGIBLE
    ELIGIBLE_DONE -->|Yes| WRITE
```

---

## Phase-by-Phase Explanation

### Phase 0 — Trigger & Job Run Setup

**Files:** `PricePredictionsController.triggerForecast()`, `JobsService`

The trigger endpoint enforces a two-tier RBAC:
- **Staff** cannot trigger directly — a call creates an `approval_requests` record for manager review. The approval workflow mirrors the ingestion controller's pattern.
- **Manager+** executes immediately: creates a `job_runs` record with `status='pending'`, enqueues the BullMQ job, then updates `job_runs` with the BullMQ-assigned `jobId`.

The `jobRunId` is embedded in the BullMQ job payload. This is the bridge between BullMQ's job identity and ValueTrack's internal tracking — the `ForecastEventsListener` extracts it from the job data on every lifecycle event.

**Why pass `jobRunId` in the payload?** BullMQ's `QueueEventsListener` receives only `{ jobId }` in event callbacks. To look up the internal `job_runs` record, the listener fetches the full job from Redis with `forecastQueue.getJob(jobId)` and extracts `job.data.jobRunId`.

---

### Phase 1 — Data Extraction

**File:** `apps/forecast/data.py`

The extraction runs a single PostgreSQL query via psycopg2 (not ORM) to fetch all price history in one round-trip:

```sql
SELECT
    p.product_id,
    DATE(ph.observed_at) AS ds,
    PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ph.price::float) AS y
FROM products p
JOIN product_listings pl ON pl.product_id = p.product_id
JOIN price_histories ph  ON ph.product_listing_id = pl.product_listing_id
WHERE p.is_active = true
GROUP BY p.product_id, DATE(ph.observed_at)
ORDER BY p.product_id, ds
```

**Key design choices:**
- **Daily median** (`PERCENTILE_CONT 0.5`): A product scraped from multiple retailers on the same day gets one canonical price — the median across all retailers. This prevents outlier retailer prices from skewing forecasts.
- **Single round-trip**: All products are fetched together, then split by `groupby('product_id')`. Per-product queries would multiply DB round-trips by the number of products.
- **`DATE(ph.observed_at)`**: Collapses multiple intra-day scrapes (retailers may be scraped several times per day) into a single daily observation.

**Data sufficiency tiers** classify each product based on `len(df)` (unique observation days):

| Tier | Threshold | Model | Yearly Seasonality |
|---|---|---|---|
| `rich` | ≥ 90 days | Prophet | ✅ Enabled |
| `moderate` | ≥ 20 days | Prophet | ❌ Disabled |
| `sparse` | ≥ 5 days | Prophet | ❌ Disabled |
| `insufficient` | < 5 days | — | Skipped |

The tier is stored in `ProductData.tier` and influences Prophet configuration in Stage 2.

---

### Phase 2 — Prophet Model Training

**File:** `apps/forecast/models/prophet_model.py`

Prophet is trained per product in a `ProcessPoolExecutor` (max 8 workers). Products are processed in batches so the worker can check stop requests and report progress between batches.

**Prophet configuration per tier:**
- **Yearly seasonality**: Only enabled for `rich` tier (≥ 90 days). Annual patterns require at least a full year of data to estimate reliably. Enabling it on sparse data causes overfitting.
- **Weekly/daily seasonality**: Always disabled — grocery prices in Malaysia don't have meaningful day-of-week patterns (unlike web traffic or retail foot traffic).
- **Malaysian holidays**: Added via `model.add_country_holidays('MY')` — Hari Raya Aidilfitri, Chinese New Year, Deepavali, and other public holidays significantly impact grocery shopping patterns and prices.
- **`interval_width=0.80`**: 80% confidence interval. Industry standard for price forecasting — 95% CI tends to be too wide to be actionable.
- **`uncertainty_samples=200`**: Reduced from Prophet's default of 1000. The 80% CI estimation is ~80% faster with only 5% quality loss.
- **`n_changepoints=15`**: Reduced from default 25. Grocery prices have few genuine structural breakpoints; overfitting to noise in the training data is a bigger risk than missing real changepoints.

**Horizon generation**: For each of the 3 horizons (7, 14, 30 days), the model produces one `PredictionRow` containing:
- `yhat` — point forecast (MYR)
- `yhat_lower` / `yhat_upper` — 80% CI bounds
- `pct_change` — `(yhat - base_price) / base_price × 100`
- `base_price` — last observed median daily price (the denominator for % change)

**Output**: Typically **3 rows per product** × ~72 eligible products = ~216 prediction rows per run.

---

### Phase 3 — Database Write-back

**File:** `apps/forecast/writer.py`

**Write strategy: DELETE-then-INSERT** (not upsert).

For each unique `(product_id, model_name)` pair:
1. `DELETE FROM price_predictions WHERE product_id = X AND model_name = 'prophet'`
2. Batch INSERT all new rows via `psycopg2.extras.execute_values()` (single multi-row `INSERT INTO ... VALUES (...)`)
3. `COMMIT` — atomicity ensures either all new rows appear or none

**Why DELETE-then-INSERT instead of upsert?**
- Horizons may change between runs (e.g. adding a 60-day horizon). An upsert would leave old horizon rows that no longer exist.
- The `price_predictions` table always reflects the **latest forecast run only** — no historical prediction rows are kept.
- `execute_values()` is significantly faster than `executemany()` for large batches — sends a single multi-row `INSERT` statement rather than N individual statements.

**Connection management**: `writer.py` opens a fresh psycopg2 connection for each `write_predictions()` call and closes it in the `finally` block. This avoids holding a long-lived connection during the potentially long model-training phase.

---

### Phase 4 — Lifecycle Tracking (NestJS)

**File:** `apps/api/src/workers/listeners/forecast-events.listener.ts`

`ForecastEventsListener` uses BullMQ's `QueueEventsHost` / `@QueueEventsListener` pattern — it **subscribes to Redis pub/sub events** but does NOT register as a job worker. This is the key architectural difference from the `IngestionProcessor`:

| Component | Pattern | Consumes jobs? |
|---|---|---|
| `IngestionProcessor` | `@Processor` / `@WorkerHost` | ✅ Yes — processes ingestion jobs |
| `ForecastEventsListener` | `@QueueEventsListener` / `QueueEventsHost` | ❌ No — only observes events |
| Python `worker.py` | BullMQ Python SDK `Worker` | ✅ Yes — the only forecast job consumer |

When BullMQ marks a job active, completed, or failed, it publishes to a Redis pub/sub channel. `ForecastEventsListener` receives these events and transitions the `job_runs` record accordingly:

| BullMQ Event | `job_runs.status` transition | Method called |
|---|---|---|
| `active` | `pending` → `running` | `jobsService.startRun()` |
| `completed` | `running` → `completed` | `jobsService.completeRun()` |
| `failed` (stop) | `running` → `stopped` | `jobsService.stopRun()` |
| `failed` (error) | `running` → `failed` | `jobsService.failRun()` |

Stop detection: if `failedReason` contains `'stopped by admin'` (the message raised by `StopRequestedError` in Python), the listener calls `stopRun()` instead of `failRun()`.

---

### Phase 5 — Stop Request Mechanism

When an admin calls `POST /price-predictions/forecast/stop`:
1. The controller fetches all active BullMQ jobs from the `forecast` queue.
2. For each active job, `JobStopRequestsService.requestStop()` writes a Redis key:
   `jobs:stop-request:forecast:{jobId}` = `1`
3. The Python worker calls `ensure_job_not_stopped(job_id)` at three checkpoints:
   - Before Stage 1 (data extraction)
   - Between product batches during Stage 2 (training)
   - Before Stage 3 (write-back)
4. When the key is found, the worker deletes it and raises `StopRequestedError`.
5. BullMQ marks the job as failed with the stop reason in `failedReason`.
6. `ForecastEventsListener.onFailed()` detects the stop pattern and calls `jobsService.stopRun()`.

---

### Phase 6 — Job Logging

**File:** `apps/forecast/job_logger.py`

Throughout the job, the Python worker calls `log_to_job(job_run_id, level, message)` to write structured log rows to the `job_logs` table. These appear in the admin dashboard under the job's log view.

A **module-level persistent psycopg2 connection** is reused across all log calls within a worker process. This avoids paying TCP + auth overhead (~30ms) on every log entry. If the connection drops, the module reconnects on the next call.

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| **Split-worker (NestJS + Python)** | Prophet requires Python (CmdStan/MCMC). NestJS owns REST + lifecycle tracking. Splitting avoids Python subprocess management from Node.js. |
| **`concurrency: 1` in Python worker** | Prophet is CPU and memory-intensive (MCMC sampling). Running two jobs concurrently risks OOM inside the container. |
| **`lockDuration: 7200000` (2 hours)** | A full forecast run over all products can take 40+ minutes. The default lock duration (30s) would cause BullMQ to mark the job as stalled. |
| **ProcessPoolExecutor for Prophet** | Prophet's Stan MCMC is CPU-bound. Python's GIL prevents true parallelism with threads. `ProcessPoolExecutor` gives real parallel CPU cores. |
| **Daily median price aggregation** | A product has multiple retailer listings. Using PERCENTILE_CONT(0.5) produces one canonical daily price per product, avoiding retailer-specific outliers in the training data. |
| **DELETE-then-INSERT write strategy** | Keeps `price_predictions` as a "latest run only" table. No historical predictions accumulate. Avoids stale horizon rows when HORIZONS config changes. |
| **jobRunId in BullMQ payload** | BullMQ's QueueEvents callbacks only provide `jobId`. The NestJS listener must re-fetch the job to find the ValueTrack-internal `jobRunId` that links to `job_runs`. |
| **`uncertainty_samples=200` (vs 1000)** | ~80% faster CI estimation with <5% quality loss for 80% confidence intervals. Acceptable trade-off for weekly-cadence forecasts. |
| **Malaysian holidays regressor** | DOSM PriceCatcher data shows clear price spikes around Hari Raya, CNY, and Deepavali. Adding holidays significantly improves forecast accuracy for these periods. |

---

## Data Model

```
products
  product_id     PK
  is_active      bool — only active products are forecasted
  name           used for context in admin views

price_histories                ← Stage 1 input data source
  product_listing_id  FK
  observed_at         timestamp
  price               decimal
  (joined via product_listings → products)

price_predictions              ← Stage 3 output (written by Python worker)
  price_prediction_id  PK UUID (fresh UUID per row, generated in writer.py)
  product_id           FK → products
  horizon_days         int — 7 | 14 | 30
  predicted_at         timestamp — shared across the entire batch run
  target_date          date — last_observation + horizon_days
  yhat                 decimal — point forecast (MYR)
  yhat_lower           decimal — 80% CI lower bound
  yhat_upper           decimal — 80% CI upper bound
  model_name           'prophet'
  model_version        '1.0.0' (from config.MODEL_VERSION)
  dataset_version      'ds-YYYY-MM-DD' (from predicted_at date)
  base_price           decimal — most recent observed price
  pct_change           decimal — (yhat - base_price) / base_price × 100
  pct_change_lower     decimal — pct_change for yhat_lower
  pct_change_upper     decimal — pct_change for yhat_upper

job_runs                       ← lifecycle tracking
  job_run_id    PK
  status        pending → running → completed | failed | stopped
  bullmq_job_id BullMQ-assigned ID (links to Redis queue)

job_logs                       ← structured log stream (written by job_logger.py)
  job_run_id    FK → job_runs
  timestamp     UTC
  level         info | warn | error
  message       text
```

---

## Draw.io Compatible Diagrams

Paste each block separately into draw.io via **Extras → Edit Diagram → Mermaid**.

### A — Trigger and Lifecycle Flow

```
%% Forecast Pipeline — Trigger and Lifecycle
flowchart TD
    TRIG([Trigger]) --> ROLE{User role?}
    ROLE -->|Manager+| CREATE_RUN[JobsService.createRun\njob_runs status=pending]
    ROLE -->|Staff| APPROVAL[ApprovalsService\ncreate approval_request]
    ROLE -->|Cron FORECAST_CRON| CRON_JOB[BullMQ repeatable job]
    APPROVAL --> WAIT[Pending manager review]
    WAIT --> CREATE_RUN
    CRON_JOB --> ENQUEUE

    CREATE_RUN --> ENQUEUE[forecastQueue.add\nforecast-manual\npayload includes jobRunId]
    ENQUEUE --> LISTENER_ACTIVE[ForecastEventsListener\nonActive event]
    LISTENER_ACTIVE --> START_RUN[jobsService.startRun\njob_runs status=running]

    ENQUEUE --> PYTHON[Python Worker dequeues job\nconcurrency=1]
    PYTHON --> CHECK_STOP1{Stop request\nin Redis?}
    CHECK_STOP1 -->|Yes| STOPPED[StopRequestedError\njob_runs status=stopped]
    CHECK_STOP1 -->|No| S1[Stage 1 Data Extraction]
    S1 --> S2[Stage 2 Model Training]
    S2 --> S3[Stage 3 Write-back]
    S3 --> COMPLETED[Job completes normally]

    COMPLETED --> LISTENER_COMPLETE[ForecastEventsListener\nonCompleted event]
    LISTENER_COMPLETE --> COMPLETE_RUN[jobsService.completeRun\njob_runs status=completed]

    classDef api fill:#c8f0c8
    classDef worker fill:#fff0c0
    classDef python fill:#d0d8ff
    classDef lifecycle fill:#f0e0ff
    class TRIG,ROLE,CREATE_RUN,APPROVAL,WAIT,ENQUEUE api
    class PYTHON,CHECK_STOP1,S1,S2,S3,COMPLETED,STOPPED python
    class LISTENER_ACTIVE,LISTENER_COMPLETE,START_RUN,COMPLETE_RUN lifecycle
```

### B — Python Data Extraction (Stage 1)

```
%% Forecast Pipeline — Stage 1 Data Extraction
flowchart TD
    S1([Stage 1: extract_all_products]) --> DB_QUERY[psycopg2 EXTRACTION_QUERY\nproducts JOIN product_listings\nJOIN price_histories\nPERCENTILE_CONT 0.5 daily median]
    DB_QUERY --> DATAFRAME[pandas DataFrame\nds=date y=median_price_MYR]
    DATAFRAME --> FILTER{productIds\nspecified?}
    FILTER -->|Yes| SUBSET[Filter rows to\nrequested product_ids]
    FILTER -->|No| GROUPBY
    SUBSET --> GROUPBY[groupby product_id]
    GROUPBY --> TIER_CHECK{data_points count}
    TIER_CHECK -->|>= 90| RICH[tier=rich\nProphet + yearly seasonality]
    TIER_CHECK -->|>= 20| MOD[tier=moderate\nProphet no yearly seasonality]
    TIER_CHECK -->|>= 5| SPARSE[tier=sparse\nProphet no yearly seasonality]
    TIER_CHECK -->|< 5| INSUFF[tier=insufficient\nSkipped entirely]
    RICH --> PRODUCT_DATA[ProductData: product_id df tier base_price data_points]
    MOD --> PRODUCT_DATA
    SPARSE --> PRODUCT_DATA
    PRODUCT_DATA --> DONE([Dict product_id to ProductData])
    INSUFF --> LOG_SKIP[log warn: not enough data\nskipped++]

    classDef s1 fill:#fff0c0
    class S1,DB_QUERY,DATAFRAME,FILTER,SUBSET,GROUPBY,TIER_CHECK,RICH,MOD,SPARSE,INSUFF,PRODUCT_DATA,DONE,LOG_SKIP s1
```

### C — Prophet Training (Stage 2)

```
%% Forecast Pipeline — Stage 2 Prophet Training
flowchart TD
    S2([Stage 2: Train Prophet]) --> EXECUTOR[ProcessPoolExecutor\nmax 8 workers\nbatch_size = workers × 4]
    EXECUTOR --> BATCH_LOOP[For each product batch]
    BATCH_LOOP --> STOP_CHECK{Stop request\nin Redis?}
    STOP_CHECK -->|Yes| STOP[raise StopRequestedError]
    STOP_CHECK -->|No| TRAIN[train_prophet product predicted_at\nruns in subprocess]
    TRAIN --> CONFIG[Configure Prophet:\nyearly_seasonality = rich only\nweekly daily OFF\ninterval_width=0.80\nuncertainty_samples=200\nn_changepoints=15]
    CONFIG --> HOLIDAYS[add_country_holidays MY\nHari Raya CNY Deepavali etc]
    HOLIDAYS --> FIT[model.fit df\nCmdStanPy MCMC sampling]
    FIT --> FUTURE[make_future_dataframe 30 days]
    FUTURE --> PREDICT_CALL[model.predict future]
    PREDICT_CALL --> HORIZON_LOOP[For each horizon: 7 14 30 days]
    HORIZON_LOOP --> EXTRACT[target_date = last_obs + horizon\nyhat yhat_lower yhat_upper from forecast]
    EXTRACT --> PCT[pct_change = yhat - base_price / base_price × 100]
    PCT --> ROW[PredictionRow created\n3 rows per product]
    ROW --> MORE_H{More horizons?}
    MORE_H -->|Yes| HORIZON_LOOP
    MORE_H -->|No| GATHER[asyncio.gather results from batch]
    GATHER --> PROGRESS[updateProgress\nlog_to_job DB]
    PROGRESS --> MORE_B{More batches?}
    MORE_B -->|Yes| BATCH_LOOP
    MORE_B -->|No| DONE([all_predictions list\n~216 rows for ~72 products])

    classDef s2 fill:#d0d8ff
    class S2,EXECUTOR,BATCH_LOOP,STOP_CHECK,TRAIN,CONFIG,HOLIDAYS,FIT,FUTURE,PREDICT_CALL,HORIZON_LOOP,EXTRACT,PCT,ROW,MORE_H,GATHER,PROGRESS,MORE_B,DONE s2
```

### D — Write-back (Stage 3)

```
%% Forecast Pipeline — Stage 3 Write-back
flowchart TD
    S3([Stage 3: write_predictions]) --> CONN[psycopg2.connect DATABASE_URL]
    CONN --> DELETE_LOOP[For each unique product_id + model_name]
    DELETE_LOOP --> DELETE[DELETE FROM price_predictions\nWHERE product_id = X AND model_name = Y]
    DELETE --> MORE_DEL{More pairs?}
    MORE_DEL -->|Yes| DELETE_LOOP
    MORE_DEL -->|No| BUILD[Build values list\nnew UUID per row]
    BUILD --> INSERT[execute_values\nINSERT INTO price_predictions\nsingle multi-row statement]
    INSERT --> COMMIT[conn.commit]
    COMMIT --> DONE([rows_written returned])
    COMMIT -.->|exception| ROLLBACK[conn.rollback\nre-raise]

    classDef s3 fill:#ffe0c0
    class S3,CONN,DELETE_LOOP,DELETE,MORE_DEL,BUILD,INSERT,COMMIT,DONE,ROLLBACK s3
```
