# Industry Testing Phases — Common Test Types

## Unit Tests
- Test individual functions/classes in isolation
- Mock external dependencies (DB, APIs, queues)
- Fast, run on every commit
- Coverage targets: usually 70–80%+ for critical paths

## Integration Tests
- Test how components work together (e.g., service + DB, service + queue)
- Use real or in-memory versions of dependencies
- Slower than unit tests, run on PR/merge

## End-to-End (E2E) Tests
- Simulate real user flows through the full stack
- Run against a staging environment
- Cover critical happy paths and key edge cases

## Contract Tests
- Verify API contracts between services (common in microservices)
- Tools: Pact, OpenAPI schema validation

## Performance / Load Tests
- Measure throughput, latency under load
- Tools: k6, JMeter, Locust
- Run before major releases or on perf-sensitive changes

## Smoke Tests
- Minimal sanity checks run after deployment ("is the app alive?")
- Usually just hit a `/health` endpoint or run 1–2 critical flows

## Regression Tests
- Re-run existing test suites after changes to catch regressions
- Often the full integration + E2E suite in CI

## Security Tests
- SAST (static analysis): runs in CI on every build — tools: Semgrep, SonarQube
- DAST (dynamic): scan running app — tools: OWASP ZAP, Burp Suite
- Dependency vulnerability scanning: `npm audit`, `pip-audit`, Snyk

---

## Typical CI/CD Gate Order

```
commit → unit tests → lint/SAST
  → PR merge → integration tests → contract tests
    → deploy to staging → smoke tests → E2E tests
      → deploy to prod → smoke tests → monitoring
```

---

## What's Often Skipped (and Shouldn't Be)
- **Mutation testing** — verifies your tests actually catch bugs (Stryker, mutmut)
- **Chaos/resilience testing** — what happens when Redis/DB goes down?
- **Data migration tests** — run DB migrations against a copy of prod data
