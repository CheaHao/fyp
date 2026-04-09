# ValueTrack — Access Control & Authorization

## Overview

ValueTrack implements a **four-tier Role-Based Access Control (RBAC)** system with JWT authentication, a manager-gated approval workflow for sensitive operations, and an automatic audit trail. The system uses a **per-controller guard pattern** — each controller explicitly opts into authentication and role checking rather than relying on a global guard.

### Core Components

| Component                    | Location                                          | Purpose                                                                        |
| ---------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------ |
| **JwtAuthGuard**             | `common/guards/jwt-auth.guard.ts`                 | Validates Bearer JWT from `Authorization` header via Passport                  |
| **RolesGuard**               | `common/guards/roles.guard.ts`                    | Reads `@Roles()` metadata; allows access if user's role is in the required set |
| **@Roles() decorator**       | `common/decorators/roles.decorator.ts`            | Declares which roles can access an endpoint                                    |
| **@CurrentUser() decorator** | `common/decorators/current-user.decorator.ts`     | Injects `request.user` (or a specific field) into handler parameters           |
| **@Audited() decorator**     | `common/decorators/audited.decorator.ts`          | Marks a route for automatic before/after audit logging                         |
| **AuditInterceptor**         | `common/interceptors/audit.interceptor.ts`        | Captures entity snapshots and writes to `audit_logs` (fire-and-forget)         |
| **ApprovalsService**         | `modules/approvals/services/approvals.service.ts` | Deferred-execution workflow for sensitive staff actions                        |

---

## Role Hierarchy

```mermaid
graph TD
    ADMIN["ADMIN (Level 3)\nFull system control"]
    MANAGER["MANAGER (Level 2)\nApprove requests, manage programs"]
    STAFF["STAFF (Level 1)\nDay-to-day catalog & data operations"]
    CONSUMER["CONSUMER (Level 0)\nMobile app & web app user"]

    ADMIN --> MANAGER
    MANAGER --> STAFF
    STAFF --> CONSUMER

    style ADMIN fill:#d32f2f,color:#fff,stroke:#b71c1c
    style MANAGER fill:#f57c00,color:#fff,stroke:#e65100
    style STAFF fill:#1976d2,color:#fff,stroke:#0d47a1
    style CONSUMER fill:#388e3c,color:#fff,stroke:#1b5e20
```

**Defined in**: `packages/shared-types/src/index.ts`

```
enum UserRole {
  CONSUMER = 'consumer'   // Level 0
  STAFF    = 'staff'      // Level 1
  MANAGER  = 'manager'    // Level 2
  ADMIN    = 'admin'      // Level 3
}
```

**Permission shortcuts** (`common/constants/permissions.ts`):

| Constant            | Roles                 |
| ------------------- | --------------------- |
| `STAFF_AND_ABOVE`   | Staff, Manager, Admin |
| `MANAGER_AND_ABOVE` | Manager, Admin        |
| `ADMIN_ONLY`        | Admin                 |

---

## Authentication Flow

### JWT Token Architecture

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as NestJS API
    participant Redis
    participant DB as PostgreSQL

    rect rgb(230, 248, 230)
        Note over User,DB: Registration Flow
        User->>API: POST /auth/send-verification-code { email }
        API->>Redis: Store hashed 6-digit code (10-min TTL)
        API-->>User: 200 "Verification code sent"
        User->>API: POST /auth/verify-code { email, code }
        API->>Redis: Validate code
        API-->>User: 200 { verified: true }
        User->>API: POST /auth/register { email, password, name }
        API->>DB: INSERT INTO users (role = 'consumer')
        API-->>User: 201 { accessToken, refreshToken, user }
    end

    rect rgb(230, 235, 255)
        Note over User,DB: Login Flow
        User->>API: POST /auth/login { email, password }
        API->>DB: SELECT user WHERE email = ?
        API->>API: bcrypt.compare(password, hash)
        API->>API: Sign JWT access token (15 min)<br/>Sign JWT refresh token (7 days)
        API-->>User: 200 { accessToken, refreshToken, user }
    end

    rect rgb(255, 248, 225)
        Note over User,DB: Token Refresh
        User->>API: POST /auth/refresh { refreshToken }
        API->>API: Verify refresh token (separate secret)<br/>Check type === 'refresh'
        API->>API: Sign new access token (15 min)
        API-->>User: 200 { accessToken }
    end

    rect rgb(255, 230, 230)
        Note over User,DB: Password Reset
        User->>API: POST /auth/forgot-password { email }
        API->>Redis: Store hashed reset token (1-hour TTL)
        API-->>User: 200 "Reset link sent"
        User->>API: POST /auth/reset-password { token, newPassword }
        API->>Redis: Validate token
        API->>DB: UPDATE users SET password = bcrypt(newPassword)
        API-->>User: 200 "Password reset successful"
    end
```

### JWT Payload Structure

```
{
  sub:   string   // userId (UUID)
  email: string   // user email
  role:  string   // 'consumer' | 'staff' | 'manager' | 'admin'
  type:  string   // 'access' | 'refresh'
  iat:   number   // issued at
  exp:   number   // expiry
}
```

| Token   | Secret               | Lifetime   |
| ------- | -------------------- | ---------- |
| Access  | `JWT_SECRET`         | 15 minutes |
| Refresh | `JWT_REFRESH_SECRET` | 7 days     |

The JWT strategy (`jwt.strategy.ts`) rejects tokens where `type !== 'access'`, preventing refresh tokens from being used as bearer tokens.

---

## Request Authorization Pipeline

```mermaid
flowchart TD
    REQ([Incoming HTTP Request]) --> HAS_GUARD{Controller has\n@UseGuards\nJwtAuthGuard, RolesGuard?}
    HAS_GUARD -->|No| PUBLIC[Public endpoint\nNo auth required]
    HAS_GUARD -->|Yes| JWT[JwtAuthGuard\nExtract Bearer token\nfrom Authorization header]
    JWT --> VALID{Token valid\nand not expired?}
    VALID -->|No| REJECT_401([401 Unauthorized])
    VALID -->|Yes| ATTACH[Attach user to request\n{ userId, email, role }]
    ATTACH --> ROLES[RolesGuard\nRead @Roles metadata]
    ROLES --> HAS_ROLES{@Roles\ndecorator present?}
    HAS_ROLES -->|No| ALLOW_AUTH([Allow — any\nauthenticated user])
    HAS_ROLES -->|Yes| CHECK_ROLE{user.role in\nrequiredRoles?}
    CHECK_ROLE -->|No| REJECT_403([403 Forbidden])
    CHECK_ROLE -->|Yes| NEEDS_APPROVAL{Action in\nAPPROVAL_REQUIRED_ACTIONS\nAND user is Staff?}
    NEEDS_APPROVAL -->|No| EXECUTE[Execute handler directly]
    NEEDS_APPROVAL -->|Yes| APPROVAL[Create approval request\nReturn 202 Accepted]
    APPROVAL --> NOTIFY[Notify managers\nvia email + push]

    EXECUTE --> AUDITED{@Audited\ndecorator present?}
    AUDITED -->|Yes| AUDIT_LOG[AuditInterceptor\nCapture before/after\nWrite to audit_logs]
    AUDITED -->|No| RESPONSE([Return response])
    AUDIT_LOG --> RESPONSE

    style REJECT_401 fill:#d32f2f,color:#fff
    style REJECT_403 fill:#d32f2f,color:#fff
    style PUBLIC fill:#388e3c,color:#fff
    style ALLOW_AUTH fill:#388e3c,color:#fff
    style EXECUTE fill:#388e3c,color:#fff
    style APPROVAL fill:#f57c00,color:#fff
```

---

## Endpoint Access Control Matrix

### Legend

| Symbol      | Meaning                                                                  |
| ----------- | ------------------------------------------------------------------------ |
| **Public**  | No authentication required                                               |
| **Auth**    | Any authenticated user (any role)                                        |
| **Self**    | Authenticated user accessing own data only                               |
| **Direct**  | Executes immediately                                                     |
| **Request** | Creates approval request (staff only — managers/admins execute directly) |
| `—`         | No access (403 Forbidden)                                                |

### Authentication Endpoints (`/auth`) — All Public

| Endpoint                            | Auth   | Purpose                                 |
| ----------------------------------- | ------ | --------------------------------------- |
| `POST /auth/send-verification-code` | Public | Start email verification                |
| `POST /auth/verify-code`            | Public | Verify 6-digit code                     |
| `POST /auth/register`               | Public | Create account (default role: consumer) |
| `POST /auth/login`                  | Public | Authenticate, receive tokens            |
| `POST /auth/refresh`                | Public | Renew access token                      |
| `GET /auth/profile`                 | Auth   | Get current user profile                |
| `POST /auth/forgot-password`        | Public | Request password reset email            |
| `POST /auth/reset-password`         | Public | Confirm new password with token         |

### System Endpoints

| Endpoint                  | Consumer | Staff  | Manager | Admin  |
| ------------------------- | -------- | ------ | ------- | ------ |
| `GET /health`             | Public   | Public | Public  | Public |
| `GET /admin/queues`       | —        | —      | Direct  | Direct |
| `GET /admin/queues/stats` | —        | —      | Direct  | Direct |

### Product Catalog

| Endpoint                | Consumer | Staff   | Manager | Admin  |
| ----------------------- | -------- | ------- | ------- | ------ |
| `GET /products`         | Public   | Public  | Public  | Public |
| `GET /products/popular` | Public   | Public  | Public  | Public |
| `GET /products/:id`     | Public   | Public  | Public  | Public |
| `POST /products`        | —        | Direct  | Direct  | Direct |
| `PATCH /products/:id`   | —        | Direct  | Direct  | Direct |
| `DELETE /products/:id`  | —        | Request | Direct  | Direct |

### Categories

| Endpoint                 | Consumer | Staff   | Manager | Admin  |
| ------------------------ | -------- | ------- | ------- | ------ |
| `GET /categories`        | Public   | Public  | Public  | Public |
| `GET /categories/:id`    | Public   | Public  | Public  | Public |
| `POST /categories`       | —        | Direct  | Direct  | Direct |
| `PATCH /categories/:id`  | —        | Direct  | Direct  | Direct |
| `DELETE /categories/:id` | —        | Request | Direct  | Direct |

### Retailers — Supermarkets

| Endpoint                   | Consumer | Staff   | Manager | Admin  |
| -------------------------- | -------- | ------- | ------- | ------ |
| `GET /supermarkets`        | Public   | Public  | Public  | Public |
| `GET /supermarkets/:id`    | Public   | Public  | Public  | Public |
| `POST /supermarkets`       | —        | Direct  | Direct  | Direct |
| `PATCH /supermarkets/:id`  | —        | Direct  | Direct  | Direct |
| `DELETE /supermarkets/:id` | —        | Request | Direct  | Direct |

### Retailers — Stores

| Endpoint             | Consumer | Staff   | Manager | Admin  |
| -------------------- | -------- | ------- | ------- | ------ |
| `GET /stores`        | Public   | Public  | Public  | Public |
| `GET /stores/:id`    | Public   | Public  | Public  | Public |
| `POST /stores`       | —        | Direct  | Direct  | Direct |
| `PATCH /stores/:id`  | —        | Direct  | Direct  | Direct |
| `DELETE /stores/:id` | —        | Request | Direct  | Direct |

### Pricing

| Endpoint                          | Consumer | Staff   | Manager | Admin  |
| --------------------------------- | -------- | ------- | ------- | ------ |
| `GET /current-prices`             | Public   | Public  | Public  | Public |
| `GET /current-prices/:id`         | Public   | Public  | Public  | Public |
| `POST /current-prices`            | —        | Direct  | Direct  | Direct |
| `PATCH /current-prices/:id`       | —        | Direct  | Direct  | Direct |
| `DELETE /current-prices/:id`      | —        | Direct  | Direct  | Direct |
| `GET /price-histories`            | Public   | Public  | Public  | Public |
| `GET /price-histories/:id`        | Public   | Public  | Public  | Public |
| `POST /price-histories`           | —        | Direct  | Direct  | Direct |
| `POST /price-histories/batch`     | —        | Direct  | Direct  | Direct |
| `DELETE /price-histories/:id`     | —        | Direct  | Direct  | Direct |
| `GET /price-predictions`          | Public   | Public  | Public  | Public |
| `POST /price-predictions`         | —        | Direct  | Direct  | Direct |
| `DELETE /price-predictions/:id`   | —        | Direct  | Direct  | Direct |
| `POST /price-predictions/trigger` | —        | Request | Direct  | Direct |
| `POST /price-predictions/stop`    | —        | Request | Direct  | Direct |

### Aid Programs

| Endpoint                   | Consumer | Staff  | Manager | Admin  |
| -------------------------- | -------- | ------ | ------- | ------ |
| `GET /aid/programs`        | Public   | Public | Public  | Public |
| `GET /aid/programs/:id`    | Public   | Public | Public  | Public |
| `POST /aid/programs`       | —        | —      | Direct  | Direct |
| `PATCH /aid/programs/:id`  | —        | —      | Direct  | Direct |
| `DELETE /aid/programs/:id` | —        | —      | Direct  | Direct |

### Aid Eligibility

| Endpoint                              | Consumer | Staff   | Manager | Admin  |
| ------------------------------------- | -------- | ------- | ------- | ------ |
| `GET /aid/programs/:id/products`      | Public   | Public  | Public  | Public |
| `GET /aid/programs/:id/supermarkets`  | Public   | Public  | Public  | Public |
| `POST /aid/programs/:id/products`     | —        | Request | Direct  | Direct |
| `POST /aid/programs/:id/supermarkets` | —        | Request | Direct  | Direct |
| `PATCH /aid/.../products/:id`         | —        | Request | Direct  | Direct |
| `PATCH /aid/.../supermarkets/:id`     | —        | Request | Direct  | Direct |
| `DELETE /aid/.../products/:id`        | —        | Request | Direct  | Direct |
| `DELETE /aid/.../supermarkets/:id`    | —        | Request | Direct  | Direct |
| `POST /aid/.../sync/sara`             | —        | —       | Direct  | Direct |

### Shopping & Spending

| Endpoint                          | Consumer | Staff      | Manager    | Admin      |
| --------------------------------- | -------- | ---------- | ---------- | ---------- |
| `POST /spending`                  | Self     | Self       | Self       | Self       |
| `GET /spending`                   | Self     | Self       | Self       | Self       |
| `GET /spending/:id`               | Self     | Self + any | Self + any | Self + any |
| `PATCH /spending/:id`             | Self     | Self + any | Self + any | Self + any |
| `DELETE /spending/:id`            | Self     | Self + any | Self + any | Self + any |
| `GET /spending/analytics/*`       | Self     | Self + any | Self + any | Self + any |
| `POST /carts`                     | Self     | Self       | Self       | Self       |
| `GET /carts`                      | Self     | Self       | Self       | Self       |
| `PATCH /carts/:id`                | Self     | Self       | Self       | Self       |
| `DELETE /carts/:id`               | Self     | Self       | Self       | Self       |
| `POST /carts/:id/items`           | Self     | Self       | Self       | Self       |
| `PATCH /carts/:id/items/:itemId`  | Self     | Self       | Self       | Self       |
| `DELETE /carts/:id/items/:itemId` | Self     | Self       | Self       | Self       |

### Alerts

| Endpoint                       | Consumer | Staff      | Manager    | Admin      |
| ------------------------------ | -------- | ---------- | ---------- | ---------- |
| `POST /alerts/rules`           | Self     | Self       | Self       | Self       |
| `GET /alerts/rules`            | Self     | Self + all | Self + all | Self + all |
| `GET /alerts/rules/:id`        | Self     | Self + any | Self + any | Self + any |
| `PATCH /alerts/rules/:id`      | Self     | Self + any | Self + any | Self + any |
| `DELETE /alerts/rules/:id`     | Self     | Self + any | Self + any | Self + any |
| `GET /alerts/rules/:id/events` | Self     | Self + any | Self + any | Self + any |

### Search & Preferences

| Endpoint               | Consumer | Staff | Manager | Admin |
| ---------------------- | -------- | ----- | ------- | ----- |
| `GET /search/products` | Auth     | Auth  | Auth    | Auth  |
| `GET /preferences`     | Self     | Self  | Self    | Self  |
| `PATCH /preferences`   | Self     | Self  | Self    | Self  |

### Notifications

| Endpoint                          | Consumer | Staff | Manager | Admin |
| --------------------------------- | -------- | ----- | ------- | ----- |
| `GET /notifications`              | Self     | Self  | Self    | Self  |
| `GET /notifications/unread-count` | Self     | Self  | Self    | Self  |
| `PATCH /notifications/:id/read`   | Self     | Self  | Self    | Self  |
| `PATCH /notifications/read-all`   | Self     | Self  | Self    | Self  |

### Device Tokens (Mobile Push Notifications)

| Endpoint                    | Consumer | Staff | Manager | Admin |
| --------------------------- | -------- | ----- | ------- | ----- |
| `POST /device-tokens`       | Auth     | Auth  | Auth    | Auth  |
| `DELETE /device-tokens/:id` | Auth     | Auth  | Auth    | Auth  |

### Data Import & Processing

| Endpoint                               | Consumer | Staff  | Manager | Admin  |
| -------------------------------------- | -------- | ------ | ------- | ------ |
| `GET /imports`                         | —        | Direct | Direct  | Direct |
| `GET /imports/:id`                     | —        | Direct | Direct  | Direct |
| `POST /imports`                        | —        | Direct | Direct  | Direct |
| `PATCH /imports/:id`                   | —        | Direct | Direct  | Direct |
| `DELETE /imports/:id`                  | —        | Direct | Direct  | Direct |
| `POST /imports/opendosm/lookup-item`   | —        | Direct | Direct  | Direct |
| `POST /imports/opendosm/pricecatcher`  | —        | Direct | Direct  | Direct |
| `POST /imports/opendosm/run-pipeline`  | —        | Direct | Direct  | Direct |
| `GET /imports/opendosm/mappings`       | —        | Direct | Direct  | Direct |
| `PATCH /imports/opendosm/mappings/:id` | —        | Direct | Direct  | Direct |

### Ingestion & Discovered Products

| Endpoint                                 | Consumer | Staff   | Manager | Admin  |
| ---------------------------------------- | -------- | ------- | ------- | ------ |
| `POST /ingestion/trigger`                | —        | Request | Direct  | Direct |
| `POST /ingestion/stop`                   | —        | Request | Direct  | Direct |
| `GET /discovered-products`               | —        | Direct  | Direct  | Direct |
| `GET /discovered-products/:id`           | —        | Direct  | Direct  | Direct |
| `POST /discovered-products/bulk-convert` | —        | Direct  | Direct  | Direct |
| `POST /discovered-products/bulk-link`    | —        | Direct  | Direct  | Direct |
| `PUT /discovered-products/:id`           | —        | Direct  | Direct  | Direct |

### Approvals & Audit

| Endpoint                       | Consumer | Staff  | Manager | Admin  |
| ------------------------------ | -------- | ------ | ------- | ------ |
| `GET /approvals`               | —        | Direct | Direct  | Direct |
| `GET /approvals/pending-check` | —        | Direct | Direct  | Direct |
| `GET /approvals/:id`           | —        | Direct | Direct  | Direct |
| `POST /approvals/:id/review`   | —        | —      | Direct  | Direct |
| `GET /audit-logs`              | —        | —      | Direct  | Direct |
| `GET /audit-logs/:id`          | —        | —      | Direct  | Direct |

### User Management

| Endpoint            | Consumer | Staff  | Manager | Admin  |
| ------------------- | -------- | ------ | ------- | ------ |
| `GET /users`        | —        | Direct | Direct  | Direct |
| `GET /users/:id`    | —        | Auth   | Auth    | Auth   |
| `POST /users`       | —        | —      | —       | Direct |
| `PATCH /users/:id`  | —        | —      | —       | Direct |
| `DELETE /users/:id` | —        | —      | —       | Direct |

---

## Approval Workflow

Certain destructive or high-impact actions require **manager-level approval** when initiated by staff. Managers and admins bypass the approval gate and execute directly (still audit-logged).

### Actions Requiring Approval (Staff Only)

```
delete_product                    delete_aid_product_eligibility
delete_category                   delete_aid_supermarket_eligibility
delete_user                       delete_current_price
delete_supermarket                delete_price_history
delete_store                      delete_price_prediction
delete_product_listing            delete_import
delete_aid_program                delete_discovered_product
trigger_ingestion                 trigger_seed
edit_aid_program
```

### Approval Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Staff
    participant Ctrl as Controller Endpoint
    participant ApprSvc as ApprovalsService
    participant DB as PostgreSQL<br/>approval_requests
    participant Email as EmailService
    participant FCM as FirebaseService
    actor Manager

    rect rgb(255, 248, 225)
        Note over Staff,Manager: Phase 1 — Staff Initiates Sensitive Action
        Staff->>+Ctrl: DELETE /products/:id<br/>Bearer JWT (role=staff)
        Ctrl->>Ctrl: JwtAuthGuard ✓, RolesGuard ✓<br/>Detect: action in APPROVAL_REQUIRED_ACTIONS<br/>AND user.role === 'staff'
        Ctrl->>+ApprSvc: createRequest({ requestType: 'delete_product',<br/>entityType: 'product', entityId, requestedBy })
        ApprSvc->>DB: INSERT INTO approval_requests<br/>status = 'pending_review'
        DB-->>ApprSvc: { requestId }
        ApprSvc->>Email: Send approval request email<br/>to all managers/admins
        ApprSvc->>FCM: Push notification to<br/>manager devices
        ApprSvc-->>-Ctrl: request
        Ctrl-->>-Staff: 202 Accepted<br/>{ message: "Approval request created" }
    end

    rect rgb(230, 248, 230)
        Note over Staff,Manager: Phase 2 — Manager Reviews
        Manager->>+Ctrl: POST /approvals/:id/review<br/>{ status: 'approved', reviewNote? }
        Ctrl->>+ApprSvc: review(requestId, manager, 'approved')
        ApprSvc->>DB: UPDATE approval_requests<br/>status = 'approved', reviewedBy, reviewedAt
        ApprSvc->>ApprSvc: executeApprovedAction(request)<br/>→ ModuleRef.resolve(targetService)<br/>→ call service.delete(entityId)
        ApprSvc->>Email: Notify requester (staff)<br/>"Your request was approved"
        ApprSvc->>FCM: Push to staff device
        ApprSvc-->>-Ctrl: { request, executionResult }
        Ctrl-->>-Manager: 200 OK
    end

    rect rgb(255, 230, 230)
        Note over Staff,Manager: Alternative — Manager Rejects
        Manager->>+Ctrl: POST /approvals/:id/review<br/>{ status: 'rejected', reviewNote: "..." }
        Ctrl->>+ApprSvc: review(requestId, manager, 'rejected')
        ApprSvc->>DB: UPDATE status = 'rejected'
        ApprSvc->>Email: Notify requester<br/>"Your request was rejected"
        ApprSvc-->>-Ctrl: { request }
        Ctrl-->>-Manager: 200 OK
    end
```

### Manager / Admin Bypass

When a **manager** or **admin** performs the same action, they bypass the approval workflow entirely:

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Ctrl as Controller Endpoint
    participant Svc as Target Service
    participant Audit as AuditInterceptor
    participant DB as PostgreSQL

    Admin->>+Ctrl: DELETE /products/:id<br/>Bearer JWT (role=admin)
    Ctrl->>Ctrl: JwtAuthGuard ✓, RolesGuard ✓<br/>role=admin → bypass approval
    Ctrl->>+Svc: delete(entityId)
    Svc->>DB: DELETE FROM products WHERE id = ?
    Svc-->>-Ctrl: result
    Ctrl->>Audit: @Audited({ action: 'delete_product' })<br/>Log before/after snapshot
    Audit->>DB: INSERT INTO audit_logs (async)
    Ctrl-->>-Admin: 200 OK
```

---

## Audit Trail

The `@Audited()` decorator combined with `AuditInterceptor` provides automatic before/after logging for sensitive operations.

### Audit Log Schema

```
audit_logs
  audit_log_id    PK (UUID)
  user_id         FK → users
  user_email      varchar (denormalized)
  action          varchar ('create_product', 'delete_user', 'review_approval', ...)
  entity_type     varchar ('product', 'user', 'aid_program', ...)
  entity_id       varchar (nullable)
  old_value       JSONB (snapshot before change, nullable)
  new_value       JSONB (snapshot after change, nullable)
  metadata        JSONB (extra context — IP, approval request ID, nullable)
  created_at      timestamp
```

### How Auditing Works

```mermaid
flowchart TD
    REQ([Incoming Request]) --> INTERCEPT[AuditInterceptor\ncheck @Audited metadata]
    INTERCEPT --> HAS_META{@Audited\ndecorator found?}
    HAS_META -->|No| PASSTHROUGH[Pass through\nno logging]
    HAS_META -->|Yes| BEFORE[Capture BEFORE snapshot\nvia entityIdParam → service.findById]
    BEFORE --> HANDLER[Execute route handler]
    HANDLER --> AFTER[Capture AFTER snapshot\nfrom response or re-fetch]
    AFTER --> WRITE[Write audit_logs record\nasync fire-and-forget]
    WRITE --> REDACT[Redact sensitive fields\npasswords stripped]
    REDACT --> RESPONSE([Return response\nto client])
    PASSTHROUGH --> RESPONSE

    style WRITE fill:#1976d2,color:#fff
    style REDACT fill:#f57c00,color:#fff
```

**Access to audit logs:**

- `GET /audit-logs` — **Manager and above** only
- `GET /audit-logs/:id` — **Manager and above** only
- Supports filtering by `entityType`, `action`, `userId`, and date range

---

## Mobile vs Web Authentication

Both the **Expo mobile app** and the **Next.js web app** use the same JWT authentication endpoints and token structure. There is no separate auth flow.

### Mobile-Specific: Device Token Registration

```mermaid
sequenceDiagram
    autonumber
    actor Mobile as Mobile App<br/>(Expo / React Native)
    participant API as NestJS API
    participant DB as PostgreSQL<br/>device_tokens
    participant FCM as Firebase Cloud Messaging

    Mobile->>API: POST /device-tokens<br/>{ fcmToken, platform, deviceId, appEnv }<br/>Bearer JWT
    API->>DB: UPSERT device_tokens<br/>(userId, deviceId, fcmToken, platform)
    API-->>Mobile: 201 Created

    Note over API,FCM: Later — when a price alert fires
    API->>DB: SELECT fcmToken FROM device_tokens<br/>WHERE userId = ? AND active = true
    API->>FCM: firebase.messaging().sendEachForMultiResponse(messages)
    FCM-->>Mobile: Push notification delivered
```

| Field      | Description                    |
| ---------- | ------------------------------ |
| `fcmToken` | Firebase Cloud Messaging token |
| `platform` | `ios` or `android`             |
| `deviceId` | Unique device identifier       |
| `appEnv`   | `production` or `staging`      |

Invalid tokens are automatically deactivated when FCM reports delivery failures.

---

## Access Control Summary Diagram

```mermaid
flowchart LR
    subgraph Roles["Role Hierarchy"]
        direction TB
        A["ADMIN"]
        M["MANAGER"]
        S["STAFF"]
        C["CONSUMER"]
        A --> M --> S --> C
    end

    subgraph Public["Public (No Auth)"]
        P1["GET /health"]
        P2["GET /products"]
        P3["GET /categories"]
        P4["GET /supermarkets, /stores"]
        P5["GET /current-prices"]
        P6["GET /price-histories"]
        P7["GET /price-predictions"]
        P8["GET /aid/programs"]
        P9["POST /auth/*"]
    end

    subgraph Consumer["Consumer Access"]
        C1["Carts & Cart Items"]
        C2["Spending & Analytics"]
        C3["Alert Rules & Events"]
        C4["Preferences"]
        C5["Notifications"]
        C6["Device Tokens"]
        C7["Search /products"]
    end

    subgraph Staff["Staff+ Access"]
        S1["Create/Update products,\ncategories, retailers"]
        S2["Imports & OpenDOSM pipeline"]
        S3["Discovered products"]
        S4["View approvals"]
        S5["View users"]
        S6["Aid eligibility CRUD"]
    end

    subgraph Manager_Access["Manager+ Access"]
        M1["Review approvals"]
        M2["View audit logs"]
        M3["Queue admin"]
        M4["Aid programs CRUD"]
        M5["SARA sync"]
        M6["Direct: trigger ingestion,\ndelete entities"]
    end

    subgraph Admin_Access["Admin Only"]
        A1["User CRUD\n(create, update, delete)"]
        A2["Role assignment"]
    end

    C --> Consumer
    S --> Staff
    M --> Manager_Access
    A --> Admin_Access

    style Public fill:#e8f5e9,stroke:#4caf50
    style Consumer fill:#e3f2fd,stroke:#2196f3
    style Staff fill:#fff3e0,stroke:#ff9800
    style Manager_Access fill:#fce4ec,stroke:#e91e63
    style Admin_Access fill:#f3e5f5,stroke:#9c27b0
```

---

## Security Design Decisions

| Decision                                     | Rationale                                                                                                                              |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Per-controller guards** (no global guard)  | Explicit is safer — no accidental public endpoints from forgetting `@Public()`. Each controller clearly declares its security posture. |
| **Separate access & refresh secrets**        | Compromising one secret doesn't compromise the other. Refresh tokens can't be used as bearer tokens (`type` check).                    |
| **15-min access token lifetime**             | Short-lived tokens limit exposure window. Mobile apps silently refresh via `/auth/refresh`.                                            |
| **Approval workflow for staff deletes**      | Prevents accidental or malicious data loss. Staff can request, only managers+ can approve.                                             |
| **Async audit logging**                      | `AuditInterceptor` writes fire-and-forget — audit failures never block the user's request.                                             |
| **Password redaction in audit logs**         | Sensitive fields are stripped before persisting the before/after snapshots.                                                            |
| **Email + push notifications for approvals** | Dual-channel ensures managers are notified even if they're not watching the admin UI.                                                  |
| **bcrypt password hashing**                  | Industry-standard adaptive hashing with configurable work factor.                                                                      |
| **Redis-backed verification codes**          | 10-minute TTL prevents replay. Codes are hashed before storage.                                                                        |
