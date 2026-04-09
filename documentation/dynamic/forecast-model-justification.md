# Forecast Model Justification: Why Prophet

> **Document purpose:** Justify the selection of Facebook Prophet as the primary forecasting model for ValueTrack's price prediction engine.
>
> **Audience:** Project supervisor / examiner.

---

## 1. Problem Statement

ValueTrack tracks grocery prices across multiple Malaysian retailers (AEON, Jaya Grocer, etc.) by scraping product pages and ingesting government data (OpenDOSM). The system needs to **forecast future prices** at three horizons — 7, 14, and 30 days — for every tracked product, so consumers can make informed purchasing decisions.

The forecast must produce:

- A **point estimate** (predicted price)
- A **confidence interval** (upper/lower bounds) so users understand the uncertainty
- Forecasts for **hundreds of products** in a single batch run

---

## 2. Evaluation Criteria

Before comparing models, we defined five criteria based on the project's real-world constraints:

| #   | Criterion                            | Why It Matters                                                                                                      |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| 1   | **Handles irregular/missing data**   | Scrapers don't guarantee a price observation every day. Some products have gaps of days or weeks.                   |
| 2   | **Native holiday support**           | Malaysian holidays (Hari Raya, CNY, Deepavali) cause predictable price spikes. The model must account for this.     |
| 3   | **Built-in confidence intervals**    | The frontend displays upper/lower price bounds. Intervals must be statistically grounded, not heuristic.            |
| 4   | **Scalable to hundreds of products** | The pipeline trains one model per product in a batch job. Training time per product must be seconds, not minutes.   |
| 5   | **Minimal tuning required**          | Per-product hyperparameter optimisation is impractical at scale. The model should work well with sensible defaults. |

---

## 3. Candidate Models

We evaluated four widely-used time-series forecasting approaches:

| Model                  | Category                     | Library                  | Typical Use Case                                 |
| ---------------------- | ---------------------------- | ------------------------ | ------------------------------------------------ |
| **Facebook Prophet**   | Bayesian additive regression | `prophet` (Meta)         | Business metrics with seasonality + holidays     |
| **ARIMA / Auto-ARIMA** | Classical statistical        | `pmdarima`               | Stationary or differenced univariate series      |
| **Holt-Winters ETS**   | Exponential smoothing        | `statsmodels`            | Short-term extrapolation with level/trend/season |
| **LSTM**               | Deep learning (RNN)          | `tensorflow` / `pytorch` | Large-scale multivariate sequence modelling      |

---

## 4. Comparison Matrix

| Criterion                      |                              Prophet                              |                           ARIMA                           |                     Holt-Winters ETS                     |                              LSTM                              |
| ------------------------------ | :---------------------------------------------------------------: | :-------------------------------------------------------: | :------------------------------------------------------: | :------------------------------------------------------------: |
| Handles missing/irregular data |         ✅ Treats time as a regressor — gaps are natural          | ❌ Requires evenly-spaced intervals; gaps need imputation |   ⚠️ Tolerates small gaps but assumes regular spacing    |            ❌ Requires fixed-length input sequences            |
| Native holiday effects         | ✅ Built-in country-level holidays (`add_country_holidays("MY")`) |     ❌ Requires manual exogenous regressors (ARIMAX)      |                  ❌ No holiday support                   |             ❌ Must be feature-engineered manually             |
| Confidence intervals           |      ✅ Bayesian posterior sampling — statistically grounded      |      ⚠️ Available but assumes normality of residuals      | ⚠️ Approximated via $\hat{y} \pm z \cdot \sigma\sqrt{h}$ | ❌ Not native; requires Monte Carlo dropout or quantile heads  |
| Training speed at scale        |                    ✅ ~1–3 seconds per product                    |     ❌ Auto-ARIMA stepwise search: 5–30s per product      |               ✅ Milliseconds per product                |       ❌ Minutes per product (CPU); needs GPU for speed        |
| Minimal tuning needed          |             ✅ Good defaults for daily business data              |   ❌ Order selection $(p,d,q)$ is the entire challenge    |            ✅ Few parameters; auto-selectable            | ❌ Architecture, learning rate, epochs, layers all need tuning |
| Interpretability               |         ✅ Decomposes into trend + seasonality + holidays         |        ⚠️ AR/MA lag coefficients are non-intuitive        |     ✅ Level + trend + seasonal components are clear     |           ❌ Black-box; no explainable decomposition           |
| Data volume required           |              ✅ Works with as few as 20 daily points              |                 ✅ Works with ~30+ points                 |                 ✅ Works with ~5+ points                 |    ❌ Needs thousands of observations to avoid overfitting     |

**Legend:** ✅ Strong fit &nbsp; ⚠️ Partial fit &nbsp; ❌ Poor fit

---

## 5. Why Prophet Wins

### 5.1 Built for Exactly This Problem

Prophet was designed at Meta for forecasting business metrics that exhibit **trend, seasonality, and holiday effects** — which is precisely the pattern grocery prices follow. Prices drift over time (inflation, supply changes), spike around festive seasons, and react to public holidays.

Prophet models this as:

$$y(t) = g(t) + s(t) + h(t) + \epsilon_t$$

| Component    | Meaning                    | Grocery Price Example                  |
| ------------ | -------------------------- | -------------------------------------- |
| $g(t)$       | Piecewise-linear trend     | Gradual price inflation over months    |
| $s(t)$       | Fourier-series seasonality | Annual patterns (e.g., Ramadan demand) |
| $h(t)$       | Holiday effects            | Hari Raya, CNY price spikes            |
| $\epsilon_t$ | Noise                      | Day-to-day price fluctuations          |

This decomposition maps directly to business intuition, making results explainable to stakeholders.

### 5.2 Irregular Data Is Not a Problem

Our scraping pipeline collects prices from multiple retailers, but not every product is observed every day. Some products have gaps of several days. Prophet treats the time-series as a **regression on timestamps** rather than requiring fixed-interval observations, so missing days are handled naturally without imputation.

ARIMA and LSTM, by contrast, assume evenly-spaced sequences. Handling gaps with these models requires explicit imputation (forward-fill, interpolation, etc.), which introduces bias and adds preprocessing complexity.

### 5.3 Malaysian Holidays Out of the Box

A single line of code enables Malaysian public holiday effects:

```python
model.add_country_holidays(country_name="MY")
```

This automatically accounts for Hari Raya Aidilfitri, Chinese New Year, Deepavali, Thaipusam, and other holidays that significantly impact grocery shopping patterns. With ARIMA or LSTM, we would need to manually build and maintain a holiday calendar and encode it as feature columns — error-prone and time-consuming.

### 5.4 Statistically Grounded Confidence Intervals

Prophet generates confidence intervals through **Bayesian posterior sampling** (MCMC via CmdStanPy). The 80% interval we display to users represents a genuine probabilistic range, not a crude heuristic.

Holt-Winters ETS approximates intervals using $\hat{y} \pm 1.28 \times \sigma_{\text{residual}} \times \sqrt{h}$, which assumes normally distributed residuals and grows unreliably over longer horizons. LSTM has no native interval support at all.

### 5.5 Practical at Scale

Our pipeline forecasts **hundreds of products** in a single batch run. Prophet trains in ~1–3 seconds per product on CPU, making a full batch run completable in under an hour with parallel processing.

| Model      | Time per Product | Full Batch (~200 products, 4 workers) |
| ---------- | :--------------: | :-----------------------------------: |
| Prophet    |      1–3 s       |               ~2–3 min                |
| Auto-ARIMA |      5–30 s      |               ~5–25 min               |
| ETS        |     < 0.1 s      |                < 10 s                 |
| LSTM       |  30–120 s (CPU)  |              ~25–100 min              |

Auto-ARIMA's stepwise order search is 5–10× slower. LSTM is impractical without GPU infrastructure that our lightweight Docker deployment does not include.

---

## 6. Why Not the Others?

### 6.1 Why Not ARIMA?

ARIMA is a strong classical model, but three factors disqualify it for our use case:

1. **Irregular data handling.** ARIMA requires evenly-spaced time series. Our scraping data has natural gaps, and imputation adds bias.
2. **No native holidays.** Incorporating Malaysian holidays requires manual ARIMAX regressors — more code to maintain, more opportunities for bugs.
3. **Slow at scale.** Auto-ARIMA's $(p,d,q)$ search takes 5–30 seconds per product. Over hundreds of products, this significantly extends batch run times.

### 6.2 Why Not LSTM?

LSTM is a powerful deep learning model, but it is the wrong tool for this problem:

1. **Insufficient data.** Most products have 20–200 daily observations. LSTMs need thousands of data points to learn meaningful patterns; with our data volume, they would overfit severely.
2. **No native uncertainty.** Confidence intervals require architectural additions (Monte Carlo dropout, quantile regression), adding complexity for a feature Prophet provides natively.
3. **Infrastructure overhead.** LSTMs benefit from GPU acceleration. Our forecast worker runs in a CPU-only Docker container. Adding GPU infrastructure would increase cost and operational complexity disproportionate to any accuracy gain.
4. **Black-box results.** LSTMs cannot explain _why_ a price is predicted to rise. Prophet can — "the trend component is increasing and a holiday effect is expected."

### 6.3 Why Not Holt-Winters ETS Alone?

ETS is fast and simple, which is why we use it as a **companion/benchmark model** alongside Prophet. However, it falls short as a primary model:

1. **No holiday support.** ETS has no concept of holidays. Malaysian festive seasons are a major price driver that ETS simply ignores.
2. **Weaker confidence intervals.** ETS intervals are analytically approximated and tend to grow too wide or too narrow over our 30-day horizon.
3. **Less flexible trend modelling.** ETS uses a single exponential trend. Prophet's piecewise-linear trend with automatic changepoint detection better captures structural price shifts (e.g., a subsidy change or a supply disruption).

We retain ETS as a lightweight benchmark so we can compare its output against Prophet. When both models agree, confidence in the forecast is higher. When they diverge, it signals uncertainty.

---

## 7. Our Configuration Choices

These are the specific Prophet settings we use, and why:

| Parameter              | Value                                  | Rationale                                                                                            |
| ---------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `yearly_seasonality`   | ON for ≥ 90 data points; OFF otherwise | Annual patterns need ~3 months of data to estimate reliably                                          |
| `weekly_seasonality`   | OFF                                    | Grocery prices in Malaysia don't show meaningful day-of-week variation                               |
| `daily_seasonality`    | OFF                                    | Observations are daily aggregates — no intra-day data                                                |
| `add_country_holidays` | `"MY"` (Malaysia)                      | Festive seasons are a primary price driver                                                           |
| `interval_width`       | 0.80                                   | 80% CI is actionable; 95% CI tends to be too wide for price forecasting                              |
| `uncertainty_samples`  | 200                                    | Reduced from default 1000 — ~80% faster with <5% quality loss at 80% CI                              |
| `n_changepoints`       | 15                                     | Reduced from default 25 — grocery prices have fewer structural breakpoints; reduces overfitting risk |

---

## 8. Data Sufficiency Strategy

Not all products have enough history for Prophet. We classify products into tiers:

| Tier             | Data Points | Model Applied                           | Rationale                                                          |
| ---------------- | :---------: | --------------------------------------- | ------------------------------------------------------------------ |
| **Rich**         |  ≥ 90 days  | Prophet (with yearly seasonality) + ETS | Enough data for full model including annual patterns               |
| **Moderate**     |  ≥ 20 days  | Prophet (trend + holidays only) + ETS   | Sufficient for trend and holiday estimation, but not annual cycles |
| **Sparse**       |  ≥ 5 days   | Prophet (trend + holidays only)         | Minimal viable data for a basic forecast                           |
| **Insufficient** |  < 5 days   | Skipped                                 | No meaningful forecast possible                                    |

This tiered approach ensures we never force a complex model onto insufficient data, while still extracting value from products with limited history.

---

## 9. Summary

| Decision            | Choice           | Key Reason                                                                          |
| ------------------- | ---------------- | ----------------------------------------------------------------------------------- |
| **Primary model**   | Facebook Prophet | Best balance of accuracy, holiday support, irregular data handling, and scalability |
| **Benchmark model** | Holt-Winters ETS | Fast, lightweight, provides model-agreement confidence signal                       |
| **Rejected**        | ARIMA            | Requires regular intervals; no native holidays; slow at scale                       |
| **Rejected**        | LSTM             | Insufficient data volume; no native CI; needs GPU; black-box                        |

Prophet is the right choice for ValueTrack because it was **purpose-built for exactly this type of problem** — daily business time-series with seasonality, holidays, and irregular observations — and it works well at scale with minimal configuration. The alternative models either require more data than we have (LSTM), more preprocessing than is practical (ARIMA), or lack critical features like holiday effects (ETS).
