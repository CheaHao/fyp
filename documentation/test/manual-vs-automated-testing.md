# Manual vs Automated Testing

---

## Manual Testing
**A human tester executes test cases by hand**, observing and verifying behavior.

### When to use
- Exploratory testing (discovering unknown bugs)
- Usability / UX testing
- One-off or rarely-run tests
- Early development when UI/features change rapidly
- Tests that require human judgement (visual layout, feel)

### Strengths
- Flexible — tester can deviate from script and explore
- Catches UI/UX issues automated tests miss
- Low upfront cost — no automation code to write
- Good for short-lived or unstable features

### Weaknesses
- Slow and repetitive — doesn't scale
- Human error — inconsistent execution
- Expensive over time (repeated manual effort)
- Not suitable for regression at scale

---

## Automated Testing
**Scripts execute test cases automatically**, comparing actual vs expected results.

### When to use
- Regression testing (run on every commit/PR)
- Repetitive tests run frequently
- Performance and load testing
- Data-driven tests with many input combinations
- Stable features with well-defined expected behavior

### Strengths
- Fast — runs in seconds/minutes at scale
- Consistent — same steps every time
- Runs continuously in CI/CD pipelines
- Frees up testers for exploratory/complex work

### Weaknesses
- High upfront cost — automation code to write and maintain
- Brittle — breaks when UI/API changes
- Can't judge visual design or "feel"
- False confidence if tests are poorly written

---

## How They Complement Each Other

```
Manual Testing                    Automated Testing
      │                                  │
Exploratory testing           Regression testing
New/unstable features         Stable, critical paths
UX / visual checks            API, unit, integration
UAT / sign-off                CI/CD gate on every PR
```

Neither replaces the other — they cover different risks.

---

## The Test Automation Pyramid

A widely-used model for balancing test types:

```
        /\
       /  \
      / E2E \         ← Few, slow, expensive (manual or automated)
     /--------\
    /Integration\     ← Moderate number, automated
   /--------------\
  /   Unit Tests   \  ← Many, fast, always automated
 /------------------\
```

| Layer | Count | Speed | Who writes |
|---|---|---|---|
| Unit | Many (hundreds) | Milliseconds | Developer |
| Integration | Moderate (dozens) | Seconds | Developer / SDET |
| E2E | Few (critical paths) | Minutes | QA / SDET |

---

## What Typically Gets Automated vs Manual

| Test Type | Manual | Automated |
|---|---|---|
| Unit tests | Rarely | Always |
| Integration tests | Sometimes | Usually |
| API tests | Sometimes | Usually |
| E2E / regression | Sometimes | Ideally yes |
| Exploratory | Always | Never |
| UAT | Always | Never |
| Visual / UX | Always | Partially (screenshot diff tools) |
| Performance / load | Never | Always |
| Security (SAST) | Never | Always |
| Security (pen test) | Always | Partially |

---

## Automation ROI Consideration

A test is worth automating when:

```
(frequency × manual effort saved) > cost to write + maintain automation
```

- High-frequency, stable tests → **automate**
- Low-frequency, complex human judgement → **keep manual**
- High-frequency but constantly changing UI → **defer automation** until stable

---

## In a Test Plan

A good test plan explicitly states:

- Which test cases will be **manual** and which **automated**
- What **automation framework/tools** will be used
- Who is responsible for writing and maintaining automation
- What the **automation coverage target** is (e.g., 80% of regression suite automated)
