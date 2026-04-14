# Functional vs Quality Requirements → How They Map to Tests

---

## Functional Requirements → Functional Testing

Functional requirements describe **what the system does** — features, behaviors, business rules.

### How they map to tests

| Requirement Type | Test Type | Example |
|---|---|---|
| Feature behavior | Unit / Integration test | "User can log in with email+password" |
| Business rules | Unit test | "Discount applies only if cart > $50" |
| API contracts | API / Contract test | "POST /orders returns 201 with order ID" |
| User workflows | E2E / Acceptance test | "User can place an order end-to-end" |
| Data validation | Unit / Integration test | "Email field rejects invalid format" |
| Error handling | Unit / Integration test | "System returns 400 on missing required field" |

### Test design approach
- Each functional requirement should have **at least one test case**
- Use **equivalence partitioning** and **boundary value analysis** to derive test cases from requirements
- Traceability: every requirement should trace to a test (Requirements Traceability Matrix)

---

## Quality Requirements (Non-Functional) → Non-Functional Testing

Quality requirements describe **how well the system performs** — also called NFRs (Non-Functional Requirements).

### How they map to tests

| Quality Attribute | Test Type | What You Measure |
|---|---|---|
| **Performance** | Load / stress test | Response time, throughput under X concurrent users |
| **Reliability** | Soak / endurance test | System stable after running 24h under load |
| **Scalability** | Scalability test | Does performance degrade gracefully as load increases? |
| **Security** | Pen test, SAST, DAST | Vulnerabilities, unauthorized access, injection flaws |
| **Usability** | UX testing, UAT | Can users complete tasks without errors? |
| **Availability** | Chaos / resilience test | System recovers after DB/queue failure |
| **Maintainability** | Code review, static analysis | Code complexity, test coverage, tech debt |
| **Compatibility** | Cross-browser / device test | Works on Chrome, Safari, mobile |
| **Portability** | Environment test | Runs correctly across dev/staging/prod |

---

## How They Work Together in a Test Plan

```
Requirement
    │
    ├── Functional Requirement
    │       └── "System must process payment"
    │               ├── Unit test: payment calculation logic
    │               ├── Integration test: payment service + DB
    │               └── E2E test: user completes checkout
    │
    └── Quality Requirement
            └── "Payment must complete within 2 seconds"
                    └── Performance test: measure p95 latency under load
```

---

## Requirements Traceability Matrix (RTM)

A table that links every requirement to its test case — ensures nothing is missed:

| Req ID | Requirement | Test Type | Test Case ID | Status |
|---|---|---|---|---|
| FR-01 | User can register | Integration | TC-001 | Pass |
| FR-02 | Email must be unique | Unit | TC-002 | Pass |
| NFR-01 | Login < 500ms | Performance | TC-010 | Pending |
| NFR-02 | 99.9% uptime | Chaos | TC-011 | Pending |

---

## Key Takeaway

| | Functional Requirements | Quality Requirements |
|---|---|---|
| Ask | Does it work correctly? | Does it work well? |
| Verified by | Functional tests | Non-functional tests |
| Failure means | Feature broken | Feature works but unacceptably slow/insecure/fragile |
| Often caught by | Dev/QA in normal testing | Specialist testing (perf, security, chaos) |

Both types belong in the test plan — quality requirements are often under-tested because they're harder to automate, but they're just as important for production readiness.
