# TC-ALERT: Price Alerts

**Document ID**: TD-006
**Version**: 1.0
**Module Code**: ALERT
**Coverage Target**: 85% line coverage
**Last Updated**: 2026-04-17

---

## Overview

| Type        | Count  | Requirement Reference     |
|-------------|--------|---------------------------|
| Unit        | 25     | ALERT-001, ALERT-002      |
| Integration | 20     | ALERT-001, USE-CASE-UC-8  |
| E2E         | 13     | USE-CASE-UC-8             |
| **Total**   | **58** |                           |

Covers: alert creation, trigger evaluation, duplicate suppression, frequency control, quiet hours, FCM/email delivery, alert history, and smart alert recommendations.

---

## Unit Tests

### TC-ALERT-001: Create Alert — Valid Input

| Field       | Value    |
|-------------|----------|
| Priority    | CRITICAL |
| Type        | Unit     |
| Requirement | ALERT-001 |

**Test Steps**
1. Call `alertService.createAlert({ userId, productId, targetPrice: 8.5, notifyWhenBelow: true })`

**Expected Results**
- Alert record created with `status = ACTIVE`
- Alert ID returned in response

---

### TC-ALERT-002: Alert Trigger — Price Falls Below Threshold

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | Unit     |

**Pre-conditions**
- User alert for product X at threshold 8 MYR; current price drops to 7.5 MYR

**Test Steps**
1. Evaluation job runs

**Expected Results**
- Alert condition matches
- Notification queued for delivery

---

### TC-ALERT-003: Suppress Duplicate Notification

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Pre-conditions**
- Alert was triggered 1 hour ago; price is still below threshold

**Test Steps**
1. Another price update occurs (still meets condition)

**Expected Results**
- Notification NOT sent again
- Alert marked `notified_recently`; next eligible window scheduled

---

### TC-ALERT-004: Cancel Alert

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Test Steps**
1. Call `alertService.cancelAlert(alertId)`

**Expected Results**
- `status` set to `CANCELLED`
- No future notifications dispatched for this alert

---

### TC-ALERT-005: Frequency Control — Daily Cap

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | Unit   |

**Pre-conditions**
- Alert configured with `maxPerDay = 1`; one notification already sent today

**Test Steps**
1. Another price change meets the condition

**Expected Results**
- Notification NOT sent (daily cap reached)
- Next window scheduled for the following day

---

### TC-ALERT-006: Price Range Alert — High and Low Bounds

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | Unit  |

**Test Data**
- Alert condition: price between 5–10 MYR

**Expected Results**
- Notification sent when price enters range
- Notification NOT sent when price is outside range (e.g., 3 MYR or 12 MYR)

---

*Additional unit tests cover: alert metadata update, multi-product alert bundles, store-specific alerts, quantity-based thresholds. Target: 25 total.*

---

## Integration Tests

### TC-ALERT-031: Alert CRUD — API Contract

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. `POST /api/alerts` — create
2. `GET /api/alerts/{id}` — retrieve
3. `PUT /api/alerts/{id}` — update threshold
4. `DELETE /api/alerts/{id}` — cancel

**Expected Results**
- All operations return expected HTTP status and body
- DB state consistent after each operation

---

### TC-ALERT-032: Price Event Triggers Alerts — Event-Driven

| Field    | Value       |
|----------|-------------|
| Priority | CRITICAL    |
| Type     | Integration |

**Test Steps**
1. Ingestion worker publishes a new price event
2. Alert evaluation service consumes event from queue
3. Matching active alerts identified; notifications queued

**Expected Results**
- All matching subscribers notified
- Non-matching alerts untouched

---

### TC-ALERT-033: Scheduled Bulk Evaluation Job

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Pre-conditions**
- Scheduled job configured to run every 15 minutes

**Test Steps**
1. Job runs; evaluates all `ACTIVE` alerts against current prices

**Expected Results**
- All alerts evaluated; triggered alerts queued for notification
- Job completes within SLA (<5 minutes)

---

### TC-ALERT-034: Notification Delivery — FCM and Email

| Field    | Value       |
|----------|-------------|
| Priority | HIGH        |
| Type     | Integration |

**Test Steps**
1. Alert evaluation queues a notification
2. Notification service sends via FCM and email

**Expected Results**
- FCM payload delivered (captured by mock)
- Email queued with correct subject and body
- Delivery status tracked in `notification_log`

---

### TC-ALERT-035: Alert History — Full Trigger Log

| Field    | Value       |
|----------|-------------|
| Priority | MEDIUM      |
| Type     | Integration |

**Test Steps**
1. `GET /api/alerts/{id}/history`

**Expected Results**
- Each trigger entry contains: `triggeredAt`, `priceAtTrigger`, `notificationStatus`
- History is append-only (no deletes)

---

*Additional integration tests cover: quiet hours suppression (no notifications 12am–8am), batch notification grouping, duplicate subscription prevention, alert persistence optimization. Target: 20 total.*

---

## E2E Tests

### TC-ALERT-051: Create Alert → Price Drops → Receive Notification

| Field    | Value    |
|----------|----------|
| Priority | CRITICAL |
| Type     | E2E      |

**Test Steps**
1. User opens a product page and clicks "Notify me when price drops below X"
2. Sets threshold (e.g., 8 MYR) and confirms
3. Ingestion worker processes a new price of 7.5 MYR
4. User receives FCM notification and email

**Expected Results**
- Alert created; confirmation shown in UI
- Notification delivered; deep link in notification navigates to product page

---

### TC-ALERT-052: Manage Alerts — List and Cancel

| Field    | Value |
|----------|-------|
| Priority | HIGH  |
| Type     | E2E   |

**Test Steps**
1. User navigates to "My Alerts"
2. Views list segmented by status (active / paused / expired)
3. Cancels one active alert

**Expected Results**
- Alert list rendered correctly
- Cancelled alert removed from active section; UI reflects updated state

---

### TC-ALERT-053: Smart Alert Recommendation

| Field    | Value  |
|----------|--------|
| Priority | MEDIUM |
| Type     | E2E    |

**Pre-conditions**
- User frequently purchases Product A; price history shows high volatility

**Test Steps**
1. User views Product A detail page

**Expected Results**
- "Set a price alert" recommendation card displayed
- User can accept (creates alert) or dismiss (card hidden)

---

*Additional E2E tests cover: frequency adjustment UI, quiet hours configuration, multi-product alert bundle, notification preview panel, alert sharing. Target: 13 total.*

---

## Traceability

| Test Case    | Requirement | Description                      |
|--------------|-------------|----------------------------------|
| TC-ALERT-001 | ALERT-001   | Alert creation acceptance        |
| TC-ALERT-002 | ALERT-002   | Trigger evaluation logic         |
| TC-ALERT-032 | USE-CASE-UC-8 | End-to-end event-driven alerts |
