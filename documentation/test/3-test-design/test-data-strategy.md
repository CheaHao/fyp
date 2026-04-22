# Test Data Strategy

**Document ID**: TD-DATA-001
**Version**: 1.0
**Last Updated**: 2026-04-17

---

## Purpose

This document defines the approach for creating, managing, and maintaining test data across all test levels — unit, integration, and E2E — for the ValueTrack application.

---

## Test Data Hierarchy

```
┌─────────────────────────────────────────┐
│  Unit Tests (In-Memory / Mocked)        │
│  · Mock repositories                    │
│  · Factory / builder pattern            │
│  · No DB or external service calls      │
└────────────────────┬────────────────────┘
                     ↓
┌─────────────────────────────────────────┐
│  Integration Tests (Test DB)            │
│  · Testcontainers (Docker)              │
│  · JSON fixture files loaded via seed   │
│  · Real PostgreSQL + Redis instances    │
└────────────────────┬────────────────────┘
                     ↓
┌─────────────────────────────────────────┐
│  E2E Tests (Staging Environment)        │
│  · Test accounts created via API        │
│  · Mocked external APIs (msw / Prism)   │
│  · Stripe test mode                     │
└─────────────────────────────────────────┘
```

---

## Data Categories

### 1. User Accounts

| ID       | Email                | Role     | Status | Password | Purpose                   |
|----------|----------------------|----------|--------|----------|---------------------------|
| USER-001 | consumer@test.local  | Consumer | ACTIVE | Test@123 | General shopping flows    |
| USER-002 | staff@test.local     | Staff    | ACTIVE | Test@123 | Product approvals, review |
| USER-003 | admin@test.local     | Admin    | ACTIVE | Test@123 | Full admin access          |
| USER-004 | mfa_user@test.local  | Consumer | ACTIVE | Test@123 | MFA / 2FA flows           |

**Location**: [fixtures/users.json](fixtures/users.json)

---

### 2. Products

**Categories seeded**:
- Grains & Rice (10 products)
- Oils & Condiments (8 products)
- Dairy & Eggs (12 products)
- Beverages (15 products)

**Schema**:
```json
{
  "productId": "PROD-001",
  "name": "ABC Rice 5kg",
  "category": "Grains & Rice",
  "sku": "ABC-RICE-5KG",
  "barcode": "9784956307024",
  "description": "Long grain white rice",
  "images": ["url1", "url2"],
  "specs": { "weight": "5kg", "origin": "Malaysia", "storageTemp": "room" }
}
```

**Location**: [fixtures/products.json](fixtures/products.json)

---

### 3. Listings (Retailer–Product Mappings)

**Schema**:
```json
{
  "listingId": "LISTING-001",
  "productId": "PROD-001",
  "retailerId": "AEON",
  "retailerSku": "AEON-SKU-123",
  "price": 9.99,
  "currency": "MYR",
  "url": "https://aeon.com.my/product/...",
  "lastUpdated": "2026-04-17T10:00:00Z"
}
```

**Volume targets**: 100 products × 4 retailers = 400 listings (integration baseline)

**Location**: [fixtures/listings.json](fixtures/listings.json)

---

### 4. Price History

**Schema**:
```json
{
  "historyId": "HIST-001",
  "listingId": "LISTING-001",
  "price": 9.99,
  "timestamp": "2026-04-17T10:00:00Z",
  "source": "scraper_aeon"
}
```

**Requirements**:
- Minimum 90 days of daily prices per listing (required for forecasting model training)
- Include seasonal variations (Ramadan, Chinese New Year, Malaysia Day)

**Generator**: `infrastructure/test-data/generate_price_history.py`

---

### 5. Orders

**Status lifecycle**:
```
CREATED → PAYMENT_PENDING → PAYMENT_SUCCESS → FULFILLING → SHIPPED → DELIVERED
```

**Schema**:
```json
{
  "orderId": "ORD-001",
  "userId": "USER-001",
  "items": [{ "listingId": "LISTING-001", "quantity": 2, "pricePerUnit": 9.99, "subtotal": 19.98 }],
  "status": "DELIVERED",
  "total": 21.56,
  "createdAt": "2026-03-01T10:00:00Z"
}
```

**Volume**: ≥20 orders per consumer user, covering ≥6 months (for analytics tests)

---

## Data Volume by Environment

| Environment   | Products    | Listings  | Price History | Orders  | Users |
|---------------|-------------|-----------|---------------|---------|-------|
| Unit tests    | 0 (mocked)  | 0         | 0             | 0       | 0     |
| Integration   | 100         | 400       | 90 days       | 500     | 10    |
| E2E (dev)     | 500         | 2,000     | 30 days       | 2,000   | 50    |
| E2E (staging) | 5,000       | 20,000    | 365 days      | 20,000  | 500   |
| Load tests    | 50,000      | 200,000   | 90 days       | —       | 5,000 |

---

## Data Generation Approaches

### Unit Tests — Factory Pattern

```typescript
const user = new UserBuilder()
  .withEmail("test@example.com")
  .withRole("consumer")
  .build();
```

No database or external dependencies. All data constructed in-memory per test.

---

### Integration Tests — Fixtures + Testcontainers

1. Testcontainers starts PostgreSQL 17 + Redis 7
2. Migrations applied
3. Fixture JSON files loaded via seed script
4. Tests execute
5. Container stopped and discarded

```bash
# Load fixtures
npm run test:fixtures:load

# Generate price history (Python)
python scripts/generate_price_history.py --days=90 --products=100
```

---

### E2E Tests — API-Created Data

1. Create test user: `POST /api/auth/register`
2. Create products via admin API: `POST /api/admin/products`
3. Run test suite
4. Teardown: delete test-created data via API or DB cleanup hook

**Isolation**: Use unique email per run — `test-{timestamp}@test.local` — to prevent cross-run conflicts.

---

## Sensitive Data Handling

| Category        | Approach                                          |
|-----------------|---------------------------------------------------|
| Email addresses | Use `@test.local` or `@example.com` domains       |
| Phone numbers   | Fake but format-valid (e.g., `+60-12-3456789`)    |
| Physical address| Fictional, valid-looking addresses                |
| Payment cards   | Stripe test cards only (`4242 4242 4242 4242`)    |
| API keys        | Dummy keys for mocked external APIs               |
| Real secrets    | CI secrets (GitHub Actions); never committed      |

---

## Mocking External APIs

| External Service     | Mock Approach                            | Tool                  |
|----------------------|------------------------------------------|-----------------------|
| AEON website         | Mock HTTP server (page snapshots)        | Playwright mock network |
| Jaya Grocer (Shopify)| Mock API responses                       | msw / Prism           |
| OpenDOSM REST API    | Mock response JSON                       | msw / Prism           |
| MyKasih              | Mock response JSON                       | msw / Prism           |
| Stripe               | Test mode with test cards                | Stripe test keys      |
| FCM (Firebase)       | Mock notification capture                | jest.mock / stub      |

---

## Data Cleanup Policies

| Test Level  | Cleanup Method                                 | Timing              |
|-------------|------------------------------------------------|---------------------|
| Unit        | No cleanup required (in-memory)                | Per test            |
| Integration | Container destroyed after run                  | Post-test suite     |
| E2E         | API teardown or `afterAll` DB cleanup hook     | Post-test suite     |
| Performance | Dedicated load test DB; reset before each run  | Pre-test            |

**Compliance**:
- PII in test data: purged within 24 hours of test completion
- No production data copied to test environments (ever)
- Audit log entries: retained for 30 days then purged

---

## Best Practices

1. **Immutable fixtures** — never modify fixture files during test execution; copy before mutating
2. **Semantic names** — use `user_consumer_1` not `test_user_123`; intent should be clear
3. **Relative timestamps** — derive dates relative to test run time (e.g., `now - 30 days`) rather than hardcoding
4. **Uniqueness** — generate unique IDs and emails per test run to prevent cross-run conflicts
5. **Comment edge cases** — annotate unusual fixture values (e.g., `// price spike: Ramadan 2026`)
6. **No real money** — all financial tests use Stripe test mode or mocked payment gateway

---

## Fixture File Index

| File                       | Purpose                                   |
|----------------------------|-------------------------------------------|
| `fixtures/users.json`      | Test user personas (4 roles)              |
| `fixtures/products.json`   | Sample products across 4 categories       |
| `fixtures/listings.json`   | Retailer–product price listings           |
| `fixtures/price_history.json` | Historical price data for forecasting  |
| `fixtures/orders.json`     | Sample order records for analytics tests  |
| `fixtures/alerts.json`     | Sample price alert configurations         |
| `fixtures/discovered_products.json` | Low-confidence discovered items  |
