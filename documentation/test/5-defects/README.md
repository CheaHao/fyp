# Defect Management

**Version**: 2.0
**Date**: April 17, 2026
**Status**: Active

---

## Overview

This folder holds defect reports, root cause analyses, and defect metrics produced during testing. Defects are logged here when they represent a confirmed product bug (not a test configuration issue).

**Folder layout**:

```
5-defects/
├── README.md                     ← this file (policy + templates)
├── open/                         ← active defects being tracked
│   ├── DEF-AUTH-001.md
│   └── ...
├── closed/                       ← fixed and verified defects
│   └── ...
└── weekly-metrics/               ← weekly defect summary reports
    └── YYYY-MM-DD.md
```

---

## Severity Definitions

### CRITICAL

**Definition**: System inoperable, data loss, data corruption, or security breach

**Examples relevant to ValueTrack**:
- Authentication broken (users cannot log in)
- `price_histories` records deleted or corrupted (append-only violation)
- SQL injection or auth bypass confirmed
- Approval action executes without manager approval (RBAC bypass)
- Prophet forecast worker crashes on startup with `stan_backend` error

**Resolution SLA**: Fix and deploy within 2 hours
**Release impact**: Blocks release unconditionally
**Re-test scope**: Targeted test case + full regression of affected module

---

### HIGH

**Definition**: Core feature broken; degraded but functional workaround may exist

**Examples relevant to ValueTrack**:
- FCM notifications not delivered (users miss price alerts)
- Ingestion job fails for a retailer without triggering `Promise.allSettled` recovery
- Fuzzy matching auto-links products below the 0.80 threshold (price data mis-assigned)
- Cooldown not enforced (duplicate alert notifications sent)
- `source_batch_id` dedup not working (OpenDOSM re-import creates duplicate rows)
- Approval action executes on rejected request

**Resolution SLA**: Fix within 24 hours
**Release impact**: Must be fixed or formally accepted before release
**Re-test scope**: Affected test case + related module integration tests

---

### MEDIUM

**Definition**: Feature partially degraded; acceptable workaround exists

**Examples relevant to ValueTrack**:
- Recommendation cache not invalidated on cart update (stale recs for up to 10 min)
- Price comparison response time 600ms instead of <500ms target
- `discovered_products` review UI shows items already actioned
- Alert evaluation job runs 8 min instead of <5 min target
- SARA badge missing for a product that is in `aid_product_eligibility`

**Resolution SLA**: Fix within 48 hours
**Release impact**: Document as known issue if fix not ready; PM sign-off required
**Re-test scope**: Affected test case; no full regression required

---

### LOW

**Definition**: Cosmetic, minor wording, or very rare edge case

**Examples relevant to ValueTrack**:
- Error message wording inconsistent between endpoints
- `job_logs` timestamps display in UTC instead of local time in UI
- Pagination `next` link missing on last page (should return null, not absent)

**Resolution SLA**: Next sprint
**Release impact**: No impact
**Re-test scope**: Targeted test case only

---

## Defect Lifecycle

```
FOUND
  └─ QA or developer discovers issue during testing
       ↓
TRIAGED
  └─ Severity assigned; assigned to developer; target date set
       ↓
IN PROGRESS
  └─ Developer working on fix
       ↓
READY FOR TEST
  └─ Developer marks fixed; code reviewed and merged
       ↓
    ┌──────────────┬──────────────────┐
  VERIFIED        REOPENED
  └─ QA confirms  └─ Fix incomplete; returns to IN PROGRESS
     fix works
       ↓
    CLOSED
```

---

## Defect Report Template

File naming: `DEF-{MODULE}-{###}.md` — e.g., `DEF-INGEST-003.md`

```markdown
# DEF-{MODULE}-{###}: {Brief Title}

**Severity**: CRITICAL | HIGH | MEDIUM | LOW
**Status**: FOUND | TRIAGED | IN PROGRESS | READY FOR TEST | VERIFIED | REOPENED | CLOSED
**Created**: {YYYY-MM-DD}
**Created by**: {QA Engineer}
**Assigned to**: {Developer}
**Target fix date**: {YYYY-MM-DD based on SLA}
**Related test case**: TC-{MODULE}-{###}

---

## Summary

{2–3 sentence description of what is broken and where it manifests.}

---

## Steps to Reproduce

1. {Setup / pre-conditions}
2. {Action taken}
3. {Observed result}

**Expected**: {What should happen}
**Actual**: {What actually happens}

---

## Root Cause

{Explain why the bug exists — once known. Leave as "Under investigation" initially.}

---

## Impact

- **Who is affected**: {e.g., all consumers; staff only; ingestion pipeline}
- **What is broken**: {specific feature or data}
- **Business impact**: {e.g., incorrect prices shown; users not notified}

---

## Fix

{Description of fix applied, or "TBD" if not yet determined.}

---

## Verification

- [ ] `TC-{MODULE}-{###}` passes
- [ ] No regression in related integration tests
- [ ] `audit_logs` entry present where applicable
- [ ] Performance not degraded

---

## Notes

{Any additional context: related PRs, linked requirements, workaround in place.}
```

---

## Root Cause Analysis Template

For CRITICAL and HIGH defects that escape to staging or production.

```markdown
# RCA: {Defect Title}

**Defect**: DEF-{MODULE}-{###}
**Date**: {YYYY-MM-DD}
**Analyst**: {QA Engineer / Developer}

---

## What Happened

{1–2 paragraphs describing the incident.}

---

## Timeline

| Time        | Event                                 |
|-------------|---------------------------------------|
| {HH:MM}     | Defect introduced (commit or PR)       |
| {HH:MM}     | Detected (by whom / which test)        |
| {HH:MM}     | Triaged and assigned                   |
| {HH:MM}     | Root cause identified                  |
| {HH:MM}     | Fix deployed / verified                |

---

## Root Cause

{The fundamental reason the defect existed.}

---

## Why Tests Did Not Catch It

{Which test case was missing or insufficient, and why.}

---

## Corrective Actions

| Action                         | Owner      | Due date   |
|--------------------------------|------------|------------|
| {Immediate fix}                | {Dev}      | {date}     |
| {New test case added}          | {QA}       | {date}     |
| {Process or review improvement}| {QA Lead}  | {date}     |

---

## Lessons Learned

{What the team should do differently to prevent recurrence.}
```

---

## Known Systemic Risks (Pre-populated)

These are areas where defects are most likely based on codebase analysis. Pay extra attention during testing.

| Area                             | Reason                                                                       |
|----------------------------------|------------------------------------------------------------------------------|
| Alert cooldown enforcement       | Time-based logic; easy to mis-implement; tested against `alert_events` table |
| `Promise.allSettled` in ingestion| One adapter silently failing must not be counted as overall success          |
| `source_batch_id` dedup          | Re-import of OpenDOSM parquet must be idempotent; unique constraint critical  |
| Prophet version pinning          | `prophet==1.1.x` + `cmdstanpy>=1.2` causes `stan_backend` crash; must stay pinned at `1.2.1` |
| Approval self-approve prevention | Same actor as requester must not be able to approve their own request         |
| RBAC on approval endpoints       | Consumer and Staff must not be able to call `PATCH /approvals/:id/approve`   |
| Fuzzy match threshold            | Auto-link triggers at ≥0.80; below this items must go to `discovered_products`|
| Recommendation cache invalidation| Cache must be busted on cart update and spending record creation              |

---

## Defect Metrics

Tracked weekly in `weekly-metrics/YYYY-MM-DD.md`.

```markdown
# Defect Metrics — Week of {DATE}

## Summary

| Metric               | This week | Last week |
|----------------------|-----------|-----------|
| Defects found        | {#}       | {#}       |
| Defects fixed        | {#}       | {#}       |
| Open CRITICAL        | {#}       | {#}       |
| Open HIGH            | {#}       | {#}       |
| Open MEDIUM          | {#}       | {#}       |
| Escape rate (to prod)| {%}       | {%}       |

## By Module

| Module       | Found | Fixed | Open |
|--------------|-------|-------|------|
| Auth         | {#}   | {#}   | {#}  |
| Ingestion    | {#}   | {#}   | {#}  |
| Alerts       | {#}   | {#}   | {#}  |
| Pricing      | {#}   | {#}   | {#}  |
| Approvals    | {#}   | {#}   | {#}  |
| Other        | {#}   | {#}   | {#}  |

## Average Fix Time

| Severity | Average time |
|----------|--------------|
| CRITICAL | {h}          |
| HIGH     | {h}          |
| MEDIUM   | {h}          |

## Action Items

- {Any follow-up needed}
```

---

## Defect Closure Checklist

Before moving a defect to CLOSED:

- [ ] Fix implemented and code-reviewed
- [ ] Fix merged to main branch
- [ ] Original failing test case now passes
- [ ] No regression in module's full test suite
- [ ] `audit_logs` entry written where applicable (for data-mutation bugs)
- [ ] Root cause documented (required for CRITICAL and HIGH)
- [ ] Prevention measure identified (new test, constraint, or code guard)

---

## Escalation

| SLA status             | Action                                         |
|------------------------|------------------------------------------------|
| At SLA time            | QA Lead notified automatically                 |
| SLA + 1h              | QA Lead escalates to Tech Lead                 |
| SLA + 2h              | Tech Lead escalates to Engineering Manager     |
| CRITICAL unresolved >4h| Engineering Manager escalates; incident declared |
