# ValueTrack — Project Status

> High-level summary of completed and pending work.

---

## Completed

- API (NestJS) — all modules: auth, catalog, pricing, cart, search, spending, aid, alerts, jobs
- Web admin dashboard (Next.js)
- Web consumer app (Next.js)
- Mobile UI (Expo / React Native)
- Web scraping pipeline — 5 retailer adapters (Jaya Grocer, Lotus, AEON, Mydin, Pandan Midas Mart)
- OpenDOSM import pipeline — Parquet ingestion, Gemini-assisted matching, price loading
- Price forecasting — Prophet + ETS dual-model, 7/14/30-day horizons
- Spending analytics and recommendation engine — 6 personalised recommendation types
- MyKasih eligibility pipeline — SARA subsidy sync via government API
- Geolocation — store map, GPS, nearby store radius search (mobile)

---

## Pending

- Alert & notification worker — rules are stored but no worker evaluates or fires push notifications yet
- Automated scraping schedule — currently manual-trigger only
- Observability — OpenTelemetry, Prometheus, Grafana
