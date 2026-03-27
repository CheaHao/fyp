# Prediction Engine Architecture

> **Scope:** How ValueTrack forecasts grocery prices — model selection, threshold-based tiering, prediction pipeline, and rationale behind every design decision.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Model Stack](#2-model-stack)
   - [Facebook Prophet (Primary)](#facebook-prophet-primary)
   - [Holt-Winters ETS (Baseline / Fallback)](#holt-winters-ets-baseline--fallback)
3. [Data Sufficiency Tiers & Thresholds](#3-data-sufficiency-tiers--thresholds)
4. [Why This Strategy](#4-why-this-strategy)
5. [Alternative Models Considered](#5-alternative-models-considered)
   - [ARIMA / Auto-ARIMA](#arima--auto-arima)
   - [LSTM (Long Short-Term Memory)](#lstm-long-short-term-memory)
6. [Why We Use Existing Libraries Instead of Training From Scratch](#6-why-we-use-existing-libraries-instead-of-training-from-scratch)

---

## 1. Overview

The prediction engine forecasts future grocery prices for each tracked product at three horizons — **7, 14, and 30 days**. It runs as a standalone Python worker (`apps/forecast/`) that consumes jobs from a BullMQ queue, trains models per-product, and writes results back to the `price_predictions` table.

```
Historical Price Data                Model Training                    Output
─────────────────────               ──────────────                    ──────
                                  ┌─────────────────┐
  product_listings ──┐            │  Prophet Model   │──▶ yhat, yhat_lower, yhat_upper
                     │   daily    │  (Bayesian GAM)  │    per horizon (7d, 14d, 30d)
  price_histories ───┼──median──▶├─────────────────┤
                     │   agg.    │  ETS Model       │──▶ yhat, yhat_lower, yhat_upper
  products ──────────┘            │  (Holt-Winters)  │    per horizon (7d, 14d, 30d)
                                  └─────────────────┘
                                          │
                                          ▼
                                  price_predictions table
                                  (DELETE old + INSERT new per run)
```

---

## 2. Model Stack

### Facebook Prophet (Primary)

| Property                | Value                                                                             |
| ----------------------- | --------------------------------------------------------------------------------- |
| **Library**             | `prophet==1.2.1` (Meta / Facebook)                                                |
| **Type**                | Bayesian additive regression model (trend + seasonality + holidays)               |
| **Backend**             | CmdStanPy (MCMC sampling)                                                         |
| **Confidence Interval** | 80% (`interval_width=0.80`)                                                       |
| **Seasonality**         | `yearly_seasonality` = ON for rich tier (≥ 90 points); `weekly` and `daily` = OFF |
| **Holidays**            | Malaysian public holidays via `model.add_country_holidays("MY")`                  |

**How it works:** Prophet decomposes the price time-series into three additive components:

$$y(t) = g(t) + s(t) + h(t) + \epsilon_t$$

| Component    | Meaning                                                                |
| ------------ | ---------------------------------------------------------------------- |
| $g(t)$       | **Trend** — piecewise linear growth capturing long-term price drift    |
| $s(t)$       | **Seasonality** — Fourier-series periodic effects (yearly for grocery) |
| $h(t)$       | **Holidays** — Malaysian public holidays that cause price spikes/drops |
| $\epsilon_t$ | **Residual noise**                                                     |

Prophet produces native upper/lower bounds (`yhat_upper`, `yhat_lower`) directly from posterior sampling, making the confidence intervals statistically grounded.

### Holt-Winters ETS (Baseline / Fallback)

| Property                | Value                                                                            |
| ----------------------- | -------------------------------------------------------------------------------- |
| **Library**             | `statsmodels>=0.14`                                                              |
| **Type**                | Exponential Smoothing (Error / Trend / Seasonality)                              |
| **Trend**               | Additive if ≥ 5 data points, else None                                           |
| **Seasonality**         | Additive with period = 7 (weekly) if ≥ 14 data points, else None                 |
| **Confidence Interval** | Approximated: $\hat{y} \pm 1.28 \times \sigma_{\text{residual}} \times \sqrt{h}$ |
| **Fallback**            | Degrades to simple exponential smoothing if convergence fails                    |

**How it works:** ETS maintains three smoothing equations that are updated with each observation:

$$\hat{y}_{t+h} = l_t + h \cdot b_t + s_{t+h-m}$$

| Component | Meaning                                            |
| --------- | -------------------------------------------------- |
| $l_t$     | **Level** — smoothed estimate of the current value |
| $b_t$     | **Trend** — smoothed estimate of growth rate       |
| $s_t$     | **Seasonal** — periodic adjustment (period $m$)    |

ETS serves as both a **baseline comparator** and a **fallback** when Prophet fails (e.g., convergence issues, insufficient data for Bayesian sampling).

---

## 3. Data Sufficiency Tiers & Thresholds

Not all products have the same amount of historical price data. The engine classifies each product into a **tier** based on how many daily data points are available, then selects which models to apply:

| Tier             | Threshold | Models Applied   | Rows Written              |
| ---------------- | --------- | ---------------- | ------------------------- |
| **Rich**         | ≥ 90 days | Prophet + ETS    | 6 (3 horizons × 2 models) |
| **Moderate**     | ≥ 20 days | Prophet + ETS    | 6                         |
| **Sparse**       | ≥ 2 days  | ETS only         | 3                         |
| **Insufficient** | < 2 days  | Skipped entirely | 0                         |

**Why these thresholds:**

- **90 days (rich):** Prophet's yearly seasonality (Fourier terms) needs at least ~3 months of data to detect meaningful periodic patterns. Below this, yearly seasonality is disabled and only the trend + holiday components are fitted.
- **20 days (moderate):** Prophet's piecewise-linear trend fitting requires a minimum amount of history to place changepoints. Below ~20 points, the Bayesian sampler often fails to converge or produces degenerate posteriors.
- **2 days (sparse):** ETS can mathematically fit with as few as 2 observations (a level and one update), so it acts as the last resort.
- **< 2 days (insufficient):** No meaningful forecast is possible — the product is skipped.

On **rich** and **moderate** tiers, both models run so that the frontend can display **Prophet vs. ETS side-by-side**, letting users see if the models agree (high confidence) or diverge (uncertainty). If Prophet fails for any reason (convergence, numerical error), ETS results are still written — so the system is never left without a prediction for a product that meets the sparse threshold.

---

## 4. Why This Strategy

### Why Prophet as the primary model?

1. **Designed for business time-series.** Prophet was purpose-built at Meta for forecasting metrics with strong seasonal effects and holidays — exactly the pattern grocery prices follow (festive spikes, Ramadan demand shifts, post-harvest dips).

2. **Handles missing data gracefully.** Our scraping pipeline does not guarantee a price observation every single day for every product. Prophet treats the time-series as a regression problem on timestamps (not a fixed-interval sequence), so gaps do not break the model.

3. **Automatic holiday effects.** Malaysian public holidays (Hari Raya, CNY, Deepavali, etc.) cause predictable price movements. Prophet has built-in country-level holiday support — one line of code instead of manual feature engineering.

4. **Interpretable uncertainty intervals.** The 80% confidence band comes directly from the Bayesian posterior, not from a crude standard-deviation approximation. This matters because our frontend displays upper/lower price bounds to users.

5. **Minimal tuning required.** Prophet's default hyperparameters work well out of the box for daily-frequency business data. For a system that forecasts thousands of products in batch, per-product hyperparameter tuning is not practical — Prophet's "good defaults" philosophy fits perfectly.

### Why ETS as the companion model?

1. **Lightweight and fast.** ETS trains in milliseconds versus Prophet's seconds-per-product. This makes it viable even for the sparse tier where data is limited.

2. **No external dependencies.** Prophet requires CmdStan (a C++ MCMC sampler). ETS lives entirely in `statsmodels` — pure Python with NumPy. This reduces deployment complexity and provides a fallback if Stan has issues.

3. **Classical benchmark.** ETS (Holt-Winters) is the most established baseline in time-series forecasting. Including it lets us validate that Prophet is actually adding value — if ETS consistently matches Prophet, it signals that the data may not have enough complexity to justify the heavier model.

### Why a dual-model approach?

Running two models per product (where data allows) gives us **model agreement as a proxy for confidence**. When Prophet and ETS produce similar forecasts, the prediction is robust. When they diverge significantly, it flags uncertainty — useful for both the end user and for future model evaluation.

---

## 5. Alternative Models Considered

### ARIMA / Auto-ARIMA

**What it is:** Auto-Regressive Integrated Moving Average — the classic statistical time-series model. Auto-ARIMA (e.g., `pmdarima` library) automates the selection of $(p, d, q)$ order parameters via stepwise AIC minimization.

**Why we did not choose it:**

1. **Requires regular intervals.** ARIMA assumes evenly-spaced observations. Our scraping data has irregular gaps (retailer downtime, scraper failures, new products added mid-stream). Handling missing values with ARIMA requires explicit imputation as a preprocessing step, adding complexity and introducing imputation bias.

2. **No native holiday support.** ARIMA has no built-in concept of holidays. Incorporating holiday effects requires manual creation of exogenous regressors (ARIMAX), which shifts the burden to us to maintain a Malaysian holiday calendar and encode it correctly — Prophet does this out of the box.

3. **Expensive hyperparameter search at scale.** Auto-ARIMA's stepwise search over $(p, d, q) \times (P, D, Q, m)$ can take 5–30 seconds per product. With thousands of products in a batch job, this adds up to hours of compute — significantly slower than Prophet's fixed-structure fitting.

4. **Less interpretable decomposition.** ARIMA coefficients (AR/MA lags) are hard to explain to non-technical stakeholders. Prophet's "trend + seasonality + holidays" decomposition maps directly to business intuition.

### LSTM (Long Short-Term Memory)

**What it is:** A deep-learning recurrent neural network architecture designed to learn long-range temporal dependencies. Commonly used in NLP and increasingly applied to time-series forecasting (e.g., via TensorFlow/Keras or PyTorch).

**Why we did not choose it:**

1. **Data hunger.** LSTMs need large volumes of training data (typically thousands of observations per series, or a large corpus of related series for transfer learning). Most of our products have 20–200 daily observations — far too few for a neural network to learn meaningful patterns without severe overfitting.

2. **No native uncertainty quantification.** Standard LSTMs output a point forecast. Producing confidence intervals requires additional techniques (Monte Carlo dropout, quantile regression heads, or ensemble methods), each adding architectural complexity. Prophet and ETS provide intervals natively.

3. **Training infrastructure overhead.** LSTMs benefit from GPU acceleration. Our forecast worker runs on a lightweight Docker container — adding GPU requirements would significantly increase infrastructure cost and operational complexity for marginal (if any) accuracy improvement on our data volume.

4. **Black-box nature.** LSTM learned representations are not interpretable. We cannot explain _why_ the model predicts a price increase in terms of trend, seasonality, or holiday effects. For a consumer-facing app where trust matters, interpretability is important.

5. **Diminishing returns on univariate series.** LSTMs shine when modelling complex multivariate relationships (e.g., stock prices influenced by dozens of correlated features). Our task is **univariate** — one price series per product — where classical statistical models (Prophet, ETS) are well-established to perform comparably or better than deep learning.

---

## 6. Why We Use Existing Libraries Instead of Training From Scratch

A natural question is: _why call `prophet` and `statsmodels` instead of implementing our own forecasting model from scratch?_

### 1. Solved-problem domain

Time-series forecasting for daily business metrics is a **well-studied problem** with decades of statistical research behind it. The mathematical foundations — Bayesian structural time-series (Prophet), exponential smoothing state-space models (ETS), Box-Jenkins methodology (ARIMA) — are mature and stable. Reimplementing these algorithms would not yield better results; it would only introduce bugs.

### 2. Production-hardened code

`prophet` has been battle-tested at Meta across millions of time-series (ad revenue, user growth, capacity planning). `statsmodels` is a 15+ year-old project with thousands of contributors and comprehensive test suites. Our own implementation would lack:

- **Numerical stability** — edge-case handling for near-constant series, series with single spikes, or extreme outliers.
- **Convergence safeguards** — Prophet's Stan backend has built-in diagnostics for divergent transitions and degenerate posteriors.
- **Performance optimization** — C/Fortran backends for linear algebra operations that pure Python cannot match.

### 3. Development velocity

ValueTrack is a **final-year project** with a fixed timeline. The forecast engine is one module in a larger system (scraping, matching, admin dashboard, mobile app). Spending weeks implementing and debugging a custom MCMC sampler or state-space optimizer would divert effort from features that differentiate the product — the multi-retailer comparison, admin workflow, and mobile experience.

### 4. Maintainability

Using established libraries means:

- **Bug fixes and improvements come for free** via `pip upgrade`.
- **Documentation and community support** — Stack Overflow, GitHub issues, academic papers — are readily available.
- **New team members** (or future maintainers) can understand the model by reading the library's documentation rather than reverse-engineering custom code.

### 5. Our value-add is in the pipeline, not the math

The engineering challenge in ValueTrack's prediction engine is not the forecasting algorithm itself — it is:

- **Data aggregation** — joining multi-retailer price histories into a clean daily median series.
- **Tier classification** — dynamically selecting the right model combination based on data sufficiency.
- **Fault tolerance** — graceful fallback from Prophet → ETS → skip, with structured logging at every stage.
- **Pipeline orchestration** — BullMQ job management, Redis-based stop signals, progress tracking, and atomic database writes.

This is where our custom engineering lives. The statistical models are commodity building blocks — powerful, proven, and best consumed as libraries.
