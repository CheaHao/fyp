# ValueTrack — Testing Strategy

> **Last updated**: 2026-04-03 | **Phase**: 3 — Catalog Module

## Overview

Every phase includes unit tests and integration tests to validate functionality before moving on.

## Test Types

| Type                  | Tool                  | Scope                                                 | Location                           |
| --------------------- | --------------------- | ----------------------------------------------------- | ---------------------------------- |
| **Unit Tests**        | Jest                  | Individual services, repositories, utilities          | `*.spec.ts` co-located with source |
| **Integration Tests** | Jest + Supertest      | HTTP endpoints, DB operations, full request lifecycle | `apps/api/test/`                   |
| **E2E Tests**         | Playwright            | Browser-based flows (web client)                      | `apps/web/e2e/`                    |
| **Component Tests**   | React Testing Library | UI components (web + mobile)                          | Co-located `*.test.tsx`            |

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

_Test coverage details will be updated as modules are implemented._

## Current Test Summary (Phase 3)

```
Test Suites: 17 passed, 17 total
Tests:       135 passed, 135 total
Time:        101.24 s
```

### Test Files by Module

| Module    | Test File                             | Tests |
| --------- | ------------------------------------- | ----- |
| Health    | `health.service.spec.ts`              | 6     |
| Health    | `health.controller.spec.ts`           | 4     |
| Users     | `users.service.spec.ts`               | 10    |
| Users     | `users.controller.spec.ts`            | 5     |
| Auth      | `auth.service.spec.ts`                | 7     |
| Auth      | `auth.controller.spec.ts`             | 4     |
| Guards    | `roles.guard.spec.ts`                 | 4     |
| Products  | `categories.service.spec.ts`          | 11    |
| Products  | `products.service.spec.ts`            | 13    |
| Products  | `categories.controller.spec.ts`       | 6     |
| Products  | `products.controller.spec.ts`         | 7     |
| Retailers | `supermarkets.service.spec.ts`        | 11    |
| Retailers | `stores.service.spec.ts`              | 12    |
| Retailers | `product-listings.service.spec.ts`    | 15    |
| Retailers | `supermarkets.controller.spec.ts`     | 5     |
| Retailers | `stores.controller.spec.ts`           | 7     |
| Retailers | `product-listings.controller.spec.ts` | 8     |
