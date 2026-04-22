# 4.0 Features not to be Tested

The following features, components, and behaviours are explicitly out of scope for this test plan. Exclusions fall into four categories: third-party dependencies, infrastructure outside the application boundary, internal tooling not exposed to end users, and capabilities that are not yet implemented in the codebase.

## 4.1 Third-party Service Internals

| Excluded Feature | Reason for Exclusion |
| --- | --- |
| Prophet / CmdStan forecasting algorithm correctness | Third-party open-source libraries; internal algorithm correctness is the vendor's responsibility. Only the integration surface (inputs, outputs, and job lifecycle) is tested |
| Firebase Cloud Messaging (FCM) push delivery | Delivery across carrier and device networks is vendor-managed; only FCM request dispatch from our service is tested |
| Apple Push Notification Service (APNs) delivery | iOS notification delivery is vendor-managed; only the client registration surface is tested |
| MyKasih public API correctness | Third-party government API; only our request/response handling and error paths are tested |
| OpenDOSM parquet dataset correctness | Third-party government dataset; only our parser and ingestion logic are tested |
| SMTP mail server deliverability | External email infrastructure; only our send-request code path is tested |
| Retailer website anti-scraping behaviour | External and hostile; live retailer responses are mocked during tests |

## 4.2 Infrastructure Outside the Application Boundary

| Excluded Feature | Reason for Exclusion |
| --- | --- |
| Docker Engine and container runtime reliability | Host infrastructure provided by DevOps / operations team |
| Docker Hub and container registry availability | External image hosting; vendor-managed |
| DNS resolution and TLS termination | Network-layer infrastructure outside application scope |
| Host operating system behaviour | Underlying Windows / Linux kernel is outside the application testing boundary |
| npm and PyPI package registries | External package hosting; vendor-managed |
| Expo EAS mobile build service | Third-party build pipeline; build correctness is vendor-managed |
| Cloud provider and CI/CD pipeline uptime | Operational concern outside functional application scope |

## 4.3 Internal Tooling Not Exposed to End Users

| Excluded Feature | Reason for Exclusion |
| --- | --- |
| pgAdmin 4 database administration UI | Internal tool used by developers only; not part of the shipped product |
| RedisInsight queue and cache monitor | Internal tool used by developers only; not part of the shipped product |
| Drizzle Studio schema browser | Internal developer tooling |
| `scripts/` one-off maintenance scripts | Operational utilities; covered by manual run verification rather than automated tests |

## 4.4 Features Not Yet Implemented or Exposed

| Excluded Feature | Reason for Exclusion |
| --- | --- |
| Standalone public `GET /stores/nearby` endpoint | Not implemented; store discovery is currently reachable only through the cart comparison flow |
| Real-time spending guidance dashboard | Not implemented; only budget-constrained product recommendations are available |
| Automatic recommendations keyed to user spending patterns | Not implemented; recommendations operate on a 30-day window only |
| WebSocket or Server-Sent Events streaming | Not implemented; all endpoints return static responses |
| Multi-currency or locale-specific pricing | Single currency (MYR) only; localisation is not in scope |
| Multi-language user interface | English-only UI at present; i18n is not in scope |

## 4.5 Non-functional Concerns Deferred

| Excluded Feature | Reason for Exclusion |
| --- | --- |
| Production-scale load and stress testing | Deferred to a separate performance test cycle; this plan verifies SLAs only at representative sample sizes |
| Penetration testing and red-team exercises | Covered by a separate security review with an external vendor |
| Disaster recovery and backup restoration drills | Operational concern owned by the infrastructure team |
| Long-term data retention and archival correctness | Out of scope until retention policy is finalised |
| Accessibility conformance auditing (WCAG 2.1 AA) | Deferred to a dedicated accessibility review cycle |
