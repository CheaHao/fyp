# TC-FORECAST: Price Forecasting

**Document ID**: TD-009
**Version**: 1.0
**Module Code**: FORECAST
**Coverage Target**: 70% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference   |
|-------------|--------|-------------------------|
| Unit        | 20     | FORECAST-001            |
| Integration | 20     | FORECAST-001            |
| E2E         | 11     | USE-CASE-UC-10          |
| **Total**   | **51** |                         |

Covers: Prophet model training, 7-day/14-day/30-day forecast generation, seasonal and holiday adjustment, confidence intervals, scheduled pipeline, and UI visualization.

**Not in scope (not implemented)**: ETS model, model auto-selection/comparison, forecast accuracy tracking (`FORECAST-011` planned but not in codebase).

---

## Unit Tests

### TC-FORECAST-001: Train Prophet Model — Valid History

| Field       | Value        |
|-------------|--------------|
| Priority    | CRITICAL     |
| Type        | Unit         |
| Requirement | FORECAST-001 |

**Pre-conditions**
- 90+ days of daily price history available for the product

**Test Steps**
1. Call `forecastService.trainModel(productId, historicalData, modelType: "prophet")`

**Expected Results**
- Model trained successfully; serialized and stored
- Training metrics logged: RMSE, MAE

---

### TC-FORECAST-002: Generate Forecast — 7-Day Ahead

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Test Steps**
1. Call `forecastService.forecast(modelId, periods: 7)`

**Expected Results**
- Returns 7 daily forecast points
- Each point includes: `date`, `yhat`, `yhat_lower`, `yhat_upper` (80% confidence interval for both bounds — FORECAST-005)
- `pct_change` field present relative to `base_price` (most recent price)
- Response is JSON serializable

---

### TC-FORECAST-003: Seasonal Adjustment

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Product has strong weekly seasonality (e.g., weekend price spikes)

**Expected Results**
- Seasonal component extracted from model
- Deseasonalized trend distinguishable in output

---

### TC-FORECAST-004: Holiday/Event Adjustment

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Data**
- Holidays: Ramadan, Chinese New Year, Malaysia Day

**Expected Results**
- Holiday impact coefficients calculated
- Forecast reflects adjusted values during holiday windows

---

### TC-FORECAST-005: Data Tier Classification

| Field       | Value        |
|-------------|--------------|
| Priority    | HIGH         |
| Type        | Unit         |
| Requirement | FORECAST-002 |

**Note**: ETS model is not implemented. Only Prophet is used (FORECAST-001). Model comparison tests have been removed.

**Test Steps**
1. Call forecast service with product having 95 data points → expect `Rich` tier
2. Call with product having 30 data points → expect `Moderate` tier
3. Call with product having 8 data points → expect `Sparse` tier (no yearly seasonality)
4. Call with product having 3 data points → expect `"Insufficient data"` response

**Expected Results**
- Tier `Rich` (≥90 pts): Prophet trained with yearly seasonality enabled
- Tier `Moderate` (≥20 pts): Prophet trained without yearly seasonality
- Tier `Sparse` (≥5 pts): Prophet trained without yearly seasonality
- `<5` pts: service returns `"Insufficient data"` — no model trained

---

*Additional unit tests cover: confidence interval width validation, extrapolation handling, missing data imputation, outlier removal, model degradation detection with insufficient data. Target: 20 total.*

---

## Integration Tests

### TC-FORECAST-031: Scheduled Forecast Pipeline

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Pre-conditions**
- Weekly cron job (default: Sunday 2 AM — FORECAST-012); DB seeded with historical prices
- Python forecast worker consuming BullMQ `forecast` queue

**Test Steps**
1. Job runs; `data.py` extracts daily median price history per product
2. `prophet_model.py` trains per product in parallel (ProcessPoolExecutor — FORECAST-008)
3. `writer.py` batch-inserts results into `price_predictions` table

**Expected Results**
- Forecasts generated for all products with ≥5 data points
- Job completes within SLA (<60 min for all active products — QRS PERF worker target)
- `price_predictions` rows inserted with fields: `yhat`, `yhat_lower`, `yhat_upper`, `pct_change`, `model_version`
- Job progress reported 0–100% via `job.updateProgress()` (FORECAST-010)

---

### TC-FORECAST-032: Multi-Horizon Forecast Stored Correctly

| Field       | Value        |
|-------------|--------------|
| Priority    | HIGH         |
| Type        | Integration  |
| Requirement | FORECAST-006 |

**Note**: Forecast accuracy tracking (`forecast_accuracy` table, MAPE/RMSE storage) is planned but not yet implemented (FORECAST-011). This test has been replaced with multi-horizon validation.

**Test Steps**
1. Trigger forecast job for a `Rich`-tier product
2. Query `price_predictions` for all stored horizons

**Expected Results**
- Rows exist for 7-day, 14-day, and 30-day ahead forecasts
- Each row contains: `yhat`, `yhat_lower`, `yhat_upper`, `pct_change`, `model_version`
- `pct_change` is relative to the most recent price (`base_price`)

---

### TC-FORECAST-033: Forecast API — DB-Backed Response

| Field       | Value        |
|-------------|--------------|
| Priority    | HIGH         |
| Type        | Integration  |
| Requirement | FORECAST-001, PRICE-011 |

**Note**: Forecasts are stored in the `price_predictions` DB table (not Redis-cached). The QRS caching table lists Prophet forecasts as "Stored in DB; not Redis" with a 24h effective TTL based on nightly generation (QRS caching targets).

**Test Steps**
1. `GET /price-predictions?productListingId={id}` (first request)
2. `GET /price-predictions?productListingId={id}` (second request, same data)

**Expected Results**
- Both requests return HTTP 200 with the same `price_predictions` rows
- Response schema: `{ yhat, yhat_lower, yhat_upper, pct_change, model_version, forecastDate }`
- Response time <500ms (DB index query)

---

### TC-FORECAST-034: Forecast Job Stop Mechanism

| Field       | Value        |
|-------------|--------------|
| Priority    | MEDIUM       |
| Type        | Integration  |
| Requirement | FORECAST-009 |

**Pre-conditions**
- Forecast BullMQ job running; Redis available

**Test Steps**
1. Manager sends stop request for the running forecast job (`POST /jobs/:id/stop`)
2. Job checks Redis key between product batches

**Expected Results**
- Job exits gracefully at the next batch boundary
- `job_runs.status` transitions to `stopped`
- Partially generated forecasts already written to `price_predictions` are preserved

---

*Additional integration tests cover: parallelization with ProcessPoolExecutor, batch forecast with configurable horizon (7/14/30), stop mechanism under load, holiday effects integration, forecast job chaining after ingestion. Target: 20 total.*

---

## E2E Tests

### TC-FORECAST-051: Price Forecast Chart on Product Page

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. User navigates to a product detail page
2. Opens "Price Forecast" tab
3. Chart renders: historical prices + 7-day forecast with confidence bands

**Expected Results**
- Forecast line visually distinct from historical (different color)
- Confidence band shaded correctly
- Tooltips show date, predicted price, and confidence range
- Chart load time <2s

---

### TC-FORECAST-052: Insufficient Data — Graceful UI Handling

| Field       | Value        |
|-------------|--------------|
| Priority    | MEDIUM       |
| Type        | E2E          |
| Requirement | FORECAST-002 |

**Note**: Forecast accuracy badge/tracking is not yet implemented (FORECAST-011 — planned). This test covers the `Sparse`/`Insufficient` data tier UI behaviour instead.

**Test Steps**
1. User navigates to a product detail page for a product with <5 data points
2. Opens "Price Forecast" tab

**Expected Results**
- "Price Forecast" tab shows "Insufficient data for forecast" message (not a chart)
- No error thrown; page remains functional
- Other tabs (Price History, Comparison) unaffected

---

*Additional E2E tests cover: cross-retailer forecast comparison, forecast used in PRICE_DROP_TIMING recommendation card, seasonal forecast patterns, holiday impact visualization, mobile forecast view. Target: 11 total.*
