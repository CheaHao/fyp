# Black Box vs White Box Testing

## Black Box Testing
**Tester has NO knowledge of internal code/implementation**

The tester only knows:
- Inputs
- Expected outputs
- System behavior/specs

### Techniques

| Technique | Description |
|---|---|
| **Equivalence Partitioning** | Group inputs into valid/invalid classes, test one from each |
| **Boundary Value Analysis** | Test at the edges (min, max, min-1, max+1) |
| **Decision Table Testing** | Map all input combinations to expected outputs |
| **State Transition Testing** | Test how system behaves moving between states |
| **Use Case / Scenario Testing** | Test real user workflows end-to-end |

### Who does it
- QA testers, business analysts, end users
- Acceptance testing, UAT, E2E testing

### Strengths / Weaknesses
- Finds gaps between spec and implementation
- Simulates real user behavior
- But: can miss internal edge cases, hard to achieve full coverage

---

## White Box Testing
**Tester has FULL knowledge of internal code**

The tester can see:
- Source code
- Architecture
- Data flows, control flows

### Techniques

| Technique | Description |
|---|---|
| **Statement Coverage** | Every line of code is executed at least once |
| **Branch Coverage** | Every `if/else` branch is taken |
| **Path Coverage** | Every possible execution path is tested |
| **Condition Coverage** | Every boolean sub-expression tested true and false |
| **Loop Testing** | Test loops at 0, 1, and many iterations |

### Who does it
- Developers, SDET engineers
- Unit tests, integration tests, code review

### Strengths / Weaknesses
- Finds dead code, unreachable branches, hidden logic bugs
- Enables precise coverage measurement
- But: can miss what the system was *supposed* to do (only tests what *is* there)

---

## Grey Box Testing
**Tester has PARTIAL knowledge** — knows the architecture/DB schema but not the source code

Common in:
- API testing (know the schema, not the implementation)
- Security penetration testing
- Integration testing between teams

---

## Quick Comparison

| | Black Box | White Box | Grey Box |
|---|---|---|---|
| Code visibility | None | Full | Partial |
| Perspective | User/spec | Developer | Hybrid |
| Finds | Behavioral bugs | Logic/coverage gaps | Both |
| Tools | Postman, Selenium | Jest, pytest, JaCoCo | Burp Suite, API tools |
| Test level | E2E, UAT | Unit, integration | Integration, security |

---

## In Practice

Most teams use **both**:
- Developers write **white box** unit/integration tests
- QA writes **black box** E2E/acceptance tests
- Security teams do **grey box** pen testing

Neither alone is sufficient — white box can miss missing features, black box can miss internal edge cases.
