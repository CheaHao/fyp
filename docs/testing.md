# ValueTrack — Testing Strategy

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker

## Overview

Every phase includes unit tests and integration tests to validate functionality before moving on.

## Test Types

| Type                  | Tool                  | Scope                                                 | Location                           |
| --------------------- | --------------------- | ----------------------------------------------------- | ---------------------------------- |
| **Unit Tests**        | Jest                  | Individual services, repositories, utilities          | `*.spec.ts` co-located with source |
| **Integration Tests** | Jest + Supertest      | HTTP endpoints, DB operations, full request lifecycle | `apps/api/test/`                   |
| **E2E Tests**         | Playwright            | Browser-based flows (web client)                      | `apps/web/e2e/`                    |
| **Component Tests**   | React Testing Library | UI components (web + mobile)                          | Co-located `*.test.tsx`            |
| **Python Tests**      | pytest                | Forecast Worker data extraction, model logic          | `apps/forecast/tests/`             |

## Running Tests

```bash
# All tests across workspace
pnpm run test

# Unit tests for API only
pnpm --filter @valuetrack/api run test

# Integration/E2E tests for API
pnpm --filter @valuetrack/api run test:e2e

# Watch mode (development)
pnpm --filter @valuetrack/api run test:watch

# Coverage report
pnpm --filter @valuetrack/api run test:cov
```

## Coverage Targets

| Metric            | Target |
| ----------------- | ------ |
| Line coverage     | ≥ 80%  |
| Branch coverage   | ≥ 75%  |
| Function coverage | ≥ 85%  |

## Unit Test Conventions

- **File naming**: `<name>.spec.ts` co-located next to the source file
- **Mocking**: Repositories are mocked in service tests. Services are mocked in controller tests.
- **Pattern**:

  ```typescript
  describe('UsersService', () => {
    let service: UsersService;
    let repository: jest.Mocked<UsersRepository>;

    beforeEach(async () => {
      const module = await Test.createTestingModule({
        providers: [
          UsersService,
          { provide: UsersRepository, useValue: createMock<UsersRepository>() },
        ],
      }).compile();

      service = module.get(UsersService);
      repository = module.get(UsersRepository);
    });

    it('should find user by id', async () => { ... });
  });
  ```

## Integration Test Conventions

- **File naming**: `<module>.e2e-spec.ts` in `apps/api/test/`
- **Database**: Uses a real PostgreSQL instance (Docker Compose test profile or testcontainers)
- **Isolation**: Each test suite runs in a transaction that is rolled back
- **Pattern**:

  ```typescript
  describe('AuthController (e2e)', () => {
    let app: INestApplication;

    beforeAll(async () => {
      const module = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

      app = module.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    it('POST /auth/register', () => {
      return request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email: 'test@example.com', password: 'SecurePass123!' })
        .expect(201);
    });
  });
  ```

## Test Infrastructure

- **Docker Compose test profile** provides isolated PostgreSQL + Redis for CI/CD
- **Seed data**: Reusable test fixtures in `apps/api/test/fixtures/`
- **Environment**: `NODE_ENV=test` uses a separate test database

---

## Current Test Summary (Phase 11e)

### NestJS API (63 spec files)

```
Test Suites: 63 passed, 63 total
Tests:       547 passed, 547 total
```

### Python Forecast Worker (2 test files)

```
apps/forecast/tests/test_data.py
apps/forecast/tests/test_models.py
```

### Test Files by Module

| Module    | Test File                                | Type          |
| --------- | ---------------------------------------- | ------------- |
| Health    | `health.service.spec.ts`                 | Unit          |
| Health    | `health.controller.spec.ts`              | Unit          |
| Users     | `users.service.spec.ts`                  | Unit          |
| Users     | `users.controller.spec.ts`               | Unit          |
| Auth      | `auth.service.spec.ts`                   | Unit          |
| Auth      | `auth.controller.spec.ts`                | Unit          |
| Guards    | `roles.guard.spec.ts`                    | Unit          |
| Products  | `categories.service.spec.ts`             | Unit          |
| Products  | `products.service.spec.ts`               | Unit          |
| Products  | `categories.controller.spec.ts`          | Unit          |
| Products  | `products.controller.spec.ts`            | Unit          |
| Retailers | `supermarkets.service.spec.ts`           | Unit          |
| Retailers | `stores.service.spec.ts`                 | Unit          |
| Retailers | `product-listings.service.spec.ts`       | Unit          |
| Retailers | `supermarkets.controller.spec.ts`        | Unit          |
| Retailers | `stores.controller.spec.ts`              | Unit          |
| Retailers | `product-listings.controller.spec.ts`    | Unit          |
| Pricing   | `current-prices.service.spec.ts`         | Unit          |
| Pricing   | `price-histories.service.spec.ts`        | Unit          |
| Pricing   | `price-predictions.service.spec.ts`      | Unit          |
| Pricing   | `current-prices.controller.spec.ts`      | Unit          |
| Pricing   | `price-histories.controller.spec.ts`     | Unit          |
| Pricing   | `price-predictions.controller.spec.ts`   | Unit          |
| Cart      | `carts.service.spec.ts`                  | Unit          |
| Cart      | `cart-items.service.spec.ts`             | Unit          |
| Cart      | `carts.controller.spec.ts`               | Unit          |
| Cart      | `cart-items.controller.spec.ts`          | Unit          |
| Search    | `search.service.spec.ts`                 | Unit          |
| Search    | `postgres-fts.engine.spec.ts`            | Unit          |
| Search    | `search.controller.spec.ts`              | Unit          |
| Spending  | `spending.service.spec.ts`               | Unit          |
| Spending  | `spending-analytics.service.spec.ts`     | Unit          |
| Spending  | `spending.controller.spec.ts`            | Unit          |
| Spending  | `spending-analytics.controller.spec.ts`  | Unit          |
| Aid       | `aid-programs.service.spec.ts`           | Unit          |
| Aid       | `aid-eligibility.service.spec.ts`        | Unit          |
| Aid       | `aid-programs.controller.spec.ts`        | Unit          |
| Aid       | `aid-eligibility.controller.spec.ts`     | Unit          |
| Alerts    | `alert-rules.service.spec.ts`            | Unit          |
| Alerts    | `alert-events.service.spec.ts`           | Unit          |
| Alerts    | `alert-rules.controller.spec.ts`         | Unit          |
| Alerts    | `alert-events.controller.spec.ts`        | Unit          |
| Jobs      | `jobs.service.spec.ts`                   | Unit          |
| Jobs      | `jobs.controller.spec.ts`                | Unit          |
| Imports   | `imports.service.spec.ts`                | Unit          |
| Imports   | `parquet-parser.service.spec.ts`         | Unit          |
| Imports   | `imports.controller.spec.ts`             | Unit          |
| Imports   | `opendosm-prices.repository.spec.ts`     | Unit          |
| Imports   | `opendosm-items.repository.spec.ts`      | Unit          |
| Ingestion | `ingestion.service.spec.ts`              | Unit          |
| Ingestion | `scraper-http.service.spec.ts`           | Unit          |
| Ingestion | `scraper-playwright.service.spec.ts`     | Unit          |
| Ingestion | `discovered-products.repository.spec.ts` | Unit          |
| Ingestion | `ingestion.controller.spec.ts`           | Unit          |
| Ingestion | `discovered-products.controller.spec.ts` | Unit          |
| Adapters  | `jaya-grocer.adapter.spec.ts`            | Unit          |
| Adapters  | `lotus.adapter.spec.ts`                  | Unit          |
| Adapters  | `aeon.adapter.spec.ts`                   | Unit          |
| Adapters  | `mydin.adapter.spec.ts`                  | Unit          |
| Workers   | `base-worker.processor.spec.ts`          | Unit          |
| Workers   | `opendosm-import.processor.spec.ts`      | Unit          |
| Workers   | `ingestion.processor.spec.ts`            | Unit          |
| Workers   | `queue-admin.controller.spec.ts`         | Unit          |
| Forecast  | `test_data.py`                           | Python/pytest |
| Forecast  | `test_models.py`                         | Python/pytest |
