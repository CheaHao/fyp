# Time-Series Forecasting Model Comparison

**Context:** Daily grocery price forecasting for the Malaysian market (ValueTrack).  
Forecast horizons: 7, 14, and 30 days. Data tiers range from sparse (≥ 5 days) to rich (≥ 90 days). Malaysian public holidays (Hari Raya, CNY, Deepavali, etc.) are a meaningful signal.

---

## Models Compared

| Criterion | **Prophet** *(current)* | **SARIMA / SARIMAX** | **LightGBM (ML-based)** |
|---|---|---|---|
| **Type** | Bayesian additive regression (trend + seasonality + holidays) | Statistical autoregressive model with seasonal differencing | Gradient-boosted decision trees with engineered lag features |
| **Holiday / external regressors** | Native `add_country_holidays()` + custom regressors | SARIMAX supports exogenous variables; requires manual encoding | Any feature can be added as a column |
| **Sparse data (5–19 pts)** | Works but CI is wide; yearly seasonality disabled | Unreliable — needs at least 2× seasonal period | Poor — insufficient rows to learn lag patterns |
| **Rich data (≥ 90 pts)** | Full model with yearly seasonality | Best statistical fit | Strongest performance; benefits most from more data |
| **Confidence intervals** | Native 80% / 95% CI via MCMC sampling | Analytical CI from ARIMA theory | Requires quantile regression or conformal prediction |
| **Handles missing dates** | Tolerant of gaps in the time series | Requires a complete, evenly-spaced series | Gaps handled via feature engineering |
| **Training speed** | ~0.5–1 s per product (Stan MCMC) | Slow with auto-ARIMA grid search per product | Very fast once features are built |
| **Interpretability** | Decomposable trend + seasonality + holiday plots | Coefficients are statistically interpretable | Black-box; SHAP values needed for explanation |
| **Typical MAPE (grocery / retail price)** | 3–8% | 4–10% | 2–6% (with sufficient data) |

---

## Model Summaries

### Prophet (Meta / Facebook)
Prophet decomposes a time series into trend, seasonality, and holiday components using a Bayesian framework backed by Stan. It is designed to be robust to missing data, outliers, and irregular changepoints — all common in scraped retail price data. The `add_country_holidays('MY')` call directly encodes Malaysian public holidays as additive effects, which is a strong fit for this domain. The main trade-off is training speed (~1 s per product via MCMC) and wide confidence intervals on sparse series.

### SARIMA / SARIMAX
Seasonal ARIMA is the classical benchmark for univariate time-series forecasting. It models autocorrelation and seasonal patterns through autoregressive and moving-average terms with explicit seasonal differencing. SARIMAX extends this with exogenous regressors (e.g., holiday dummies). It produces tight, analytically derived confidence intervals and is highly interpretable. The key weaknesses for this use case are: it requires a complete, evenly-spaced series; it needs at least two full seasonal cycles to estimate seasonal parameters reliably; and per-product order selection (`auto_arima`) is computationally expensive at scale.

### LightGBM (Gradient Boosted Trees)
LightGBM reframes forecasting as a supervised regression problem: lag features (price 1, 7, 14, 30 days ago), rolling statistics (7-day mean, 14-day std), and calendar features (day-of-week, month, is-holiday) become the input matrix. A single global model can be trained across all products simultaneously, which dramatically reduces training time and allows the model to learn cross-product patterns. It consistently achieves the lowest MAPE on rich datasets. The downsides are: it requires careful feature engineering, produces no native confidence intervals (quantile regression or conformal prediction must be added separately), and performs poorly on sparse series where lag features are unavailable.

---

## Recommendation

For the current ValueTrack pipeline, **Prophet remains the most pragmatic choice** given:

- The mix of sparse, moderate, and rich data tiers (Prophet degrades gracefully; SARIMA and LightGBM do not).
- The importance of Malaysian holiday effects (Prophet handles these natively).
- The per-product independent training model (no cross-product data sharing needed).

**LightGBM** is worth evaluating as a complementary model for the `rich` tier (≥ 90 data points) once the product catalogue grows, as it typically outperforms Prophet on longer series and trains faster at scale.

**SARIMA** is a useful statistical baseline for validating Prophet's outputs on individual products but is not recommended as a primary model due to its sensitivity to data gaps and the cost of per-product order selection.
