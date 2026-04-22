# 1.2.3 Out-of-scope Technical Components

| Component | Reason for Exclusion |
| --- | --- |
| Prophet / CmdStan (forecasting libraries) | Third-party libraries; internal algorithm correctness is vendor responsibility |
| Firebase Cloud Messaging (FCM) | Third-party push notification delivery; delivery guarantees are vendor-managed |
| Apple Push Notification Service (APNs) | Third-party iOS push delivery; outside team control |
| SMTP Mail Server | Third-party email delivery infrastructure; deliverability is vendor-managed |
| Docker Engine & Container Registry | Host infrastructure and image hosting; outside application scope |
| Expo EAS Build Service | Third-party mobile build pipeline; correctness is vendor-managed |
| pgAdmin & RedisInsight | Internal admin tooling; not part of the end-user product |
| CI/CD Pipeline | Build and deployment automation; not a functional application component |
| DNS, TLS & Host OS | Network and OS-layer infrastructure; outside application testing boundary |
