# Plan: Authorization, Approval, Audit, Notifications & Admin Pages (Sections C–G)

## TL;DR

Add a 4-role RBAC system (consumer/staff/manager/admin), an approval workflow for sensitive operations, a universal audit trail, email + Firebase push notifications, and role-filtered admin pages. The system currently has binary consumer/admin roles with basic guard infrastructure — we extend this into a proper multi-user operational workflow.

---

## Phase 1: Role Model & Backend Authorization (C.9–C.14)

### 1.1 Extend UserRole enum

- **File**: `packages/shared-types/src/index.ts`
- Change `UserRole` enum from `{ CONSUMER, ADMIN }` → `{ CONSUMER, STAFF, MANAGER, ADMIN }`

### 1.2 Database migration — alter user_role enum

- **File**: New migration in `apps/api/src/database/migrations/`
- ALTER TYPE `user_role` ADD VALUE 'staff', 'manager'
- Update `apps/api/src/database/schema/users.ts` — `userRoleEnum` to include new values

### 1.3 Define permissions matrix

Enforce the following:

| Resource / Action                                                       | Consumer | Staff | Manager | Admin |
| ----------------------------------------------------------------------- | -------- | ----- | ------- | ----- |
| Mobile app (cart, alerts, spending, preferences)                        | ✅       | ✅    | ✅      | ✅    |
| Read admin data (products, categories, retailers, pricing, jobs queues) | ❌       | ✅    | ✅      | ✅    |
| Manage mappings & discovered products (approve/reject/convert/link)     | ❌       | ✅    | ✅      | ✅    |
| Manage aid product & supermarket eligibility                            | ❌       | ✅    | ✅      | ✅    |
| Request ingestion trigger                                               | ❌       | ✅    | ✅      | ✅    |
| Approve ingestion trigger                                               | ❌       | ❌    | ✅      | ✅    |
| Approve delete / sensitive requests                                     | ❌       | ❌    | ✅      | ✅    |
| Manage aid programs (CRUD)                                              | ❌       | ❌    | ✅      | ✅    |
| View audit trail                                                        | ❌       | ❌    | ✅      | ✅    |
| User management & role assignment                                       | ❌       | ❌    | ❌      | ✅    |
| System config / all actions                                             | ❌       | ❌    | ❌      | ✅    |

### 1.4 Create permissions infrastructure (backend)

- **New file**: `apps/api/src/common/constants/permissions.ts` — Map of `action → required minimum role(s)`
- **Update**: `apps/api/src/common/guards/roles.guard.ts` — Already works with `@Roles()` decorator; no logic changes needed
- Existing guard already checks `requiredRoles.includes(user.role)` — works with new role values

### 1.5 Update all controllers with correct @Roles() decorators

Apply decorators per the permissions matrix above. Key controllers to update:

- `users.controller.ts` — `@Roles('admin')` on all endpoints
- `products.controller.ts` — Read: all authenticated; CUD: `@Roles('staff', 'manager', 'admin')`
- `categories.controller.ts` — Same as products
- `supermarkets.controller.ts` — CUD: `@Roles('admin')`; Read: `@Roles('staff', 'manager', 'admin')`
- `stores.controller.ts` — Same as supermarkets
- `product-listings.controller.ts` — Same as supermarkets
- `ingestion.controller.ts` — Trigger: goes through approval; adapters GET: `@Roles('staff', 'manager', 'admin')`
- `jobs.controller.ts` — Read: `@Roles('staff', 'manager', 'admin')`; Stop: `@Roles('manager', 'admin')`
- `aid-programs.controller.ts` — Read: all authenticated; CUD programs: `@Roles('manager', 'admin')`; CUD eligibility: `@Roles('staff', 'manager', 'admin')`
- `discovered-products.controller.ts` — All: `@Roles('staff', 'manager', 'admin')`
- `imports.controller.ts` — All: `@Roles('staff', 'manager', 'admin')`
- `current-prices.controller.ts` — Read: all authenticated; CUD: `@Roles('admin')`
- `price-histories.controller.ts` / `price-predictions.controller.ts` — Same pattern

### 1.6 Update user management — role assignment

- **File**: `apps/api/src/modules/users/dto/user.dto.ts` — Add `role` to UpdateUserDto
- **File**: `apps/api/src/modules/users/services/users.service.ts` — Allow role change
- **Constraint**: Only admin can change roles; cannot demote self

---

## Phase 2: Approval Workflow (D.15–D.18)

### 2.1 Database — approval_requests table

- **New schema file**: `apps/api/src/database/schema/approval-requests.ts`
- Table `approval_requests`:
  - `requestId` (UUID PK)
  - `requestType` (varchar — 'delete_product', 'delete_user', 'trigger_ingestion', etc.)
  - `status` (enum: 'pending', 'approved', 'rejected')
  - `requestedBy` (UUID FK → users)
  - `reviewedBy` (UUID FK → users, nullable)
  - `entityType` (varchar — 'product', 'user', 'aid_program', etc.)
  - `entityId` (UUID — the target entity)
  - `payload` (JSONB — snapshot of request details)
  - `reviewNote` (text, nullable)
  - `requestedAt` (timestamp)
  - `reviewedAt` (timestamp, nullable)
  - `executedAt` (timestamp, nullable)

### 2.2 Approval service (backend)

- **New file**: `apps/api/src/modules/approvals/services/approvals.service.ts`
  - `createRequest(type, entityType, entityId, payload, requestedByUserId)` → inserts pending request, triggers email to managers
  - `reviewRequest(requestId, decision, reviewedByUserId, reviewNote?)` → updates status, if approved: executes the action, triggers email to requester
  - `findAll(filters)` — list requests with pagination + filtering by status/type
  - `findOne(requestId)` — detail view
  - `executeApprovedAction(request)` — private method that dispatches to correct service

### 2.3 Approval controller

- **New file**: `apps/api/src/modules/approvals/controllers/approvals.controller.ts`
  - `GET /approvals` — `@Roles('manager', 'admin')` — list pending/all requests
  - `GET /approvals/:id` — `@Roles('manager', 'admin')` — detail
  - `POST /approvals/:id/review` — `@Roles('manager', 'admin')` — approve/reject
  - `POST /approvals/request` — `@Roles('staff', 'manager', 'admin')` — create new request

### 2.4 Modify existing delete endpoints

- For entities requiring approval: staff/manager calls `DELETE /products/:id` → creates approval request → returns 202 Accepted
- **Admin bypasses approval** and executes directly (still audit-logged)
- Same pattern for: trigger ingestion, edit aid programs, all other delete endpoints

---

## Phase 3: Audit Trail (E.19–E.23)

### 3.1 Database — audit_logs table

- **New schema file**: `apps/api/src/database/schema/audit-logs.ts`
- Table `audit_logs`:
  - `auditLogId` (UUID PK)
  - `userId` (UUID FK → users)
  - `userEmail` (varchar — denormalized for readability)
  - `action` (varchar — 'create', 'update', 'delete', 'approve', 'reject', 'login', 'trigger', etc.)
  - `entityType` (varchar — 'product', 'user', 'category', 'store', etc.)
  - `entityId` (varchar, nullable)
  - `oldValue` (JSONB, nullable — snapshot before change)
  - `newValue` (JSONB, nullable — snapshot after change)
  - `metadata` (JSONB, nullable — extra context like IP, approval request ID)
  - `createdAt` (timestamp)
- Indexes on `(entityType, entityId)`, `(userId)`, `(createdAt)`, `(action)`

### 3.2 Audit service

- **New file**: `apps/api/src/common/services/audit.service.ts`
  - `log(userId, userEmail, action, entityType, entityId, oldValue?, newValue?, metadata?)` — insert audit record
  - `findAll(filters)` — paginated query with filters (entityType, action, userId, dateRange)
  - `findByEntity(entityType, entityId)` — all logs for a specific record

### 3.3 Audit interceptor (auto-capture for all CRUD)

- **New file**: `apps/api/src/common/interceptors/audit.interceptor.ts`
- NestJS interceptor wraps controller methods decorated with `@Audited()`
- Captures: user from request, HTTP method → action mapping, entity type + ID from route params
- For updates: captures old value (pre-fetch) and new value (response)
- For deletes: captures entity snapshot before deletion
- For creates: captures the created entity

### 3.4 Audit decorator

- **New file**: `apps/api/src/common/decorators/audit.decorator.ts`
- `@Audited(entityType: string)` — marks a controller method for audit logging

### 3.5 Apply @Audited() to all CRUD controllers

- Products, Categories, Supermarkets, Stores, ProductListings, AidPrograms, AidEligibility, Users, Imports, Mappings, DiscoveredProducts, Ingestion triggers, Approval reviews
- Login/logout events logged via AuthService directly

### 3.6 Audit controller + page

- **New controller**: `apps/api/src/modules/audit/controllers/audit.controller.ts`
  - `GET /audit-logs` — `@Roles('manager', 'admin')` — paginated, filterable
  - `GET /audit-logs/entity/:entityType/:entityId` — logs for specific entity
- **New page**: `apps/web/app/admin/audit-logs/page.tsx`
  - Table with filters: entity type, action, user, date range
  - Expandable rows showing old/new value diffs

---

## Phase 4: Notification Flow (F.24–F.27)

### 4.1 Extend email service for workflow notifications

- **File**: `apps/api/src/common/services/email.service.ts`
- Add methods:
  - `sendApprovalRequestEmail(to[], requestType, requesterName, entitySummary)` — notify managers of new request
  - `sendApprovalDecisionEmail(to, decision, requestType, reviewerName, note?)` — notify requester of outcome

### 4.2 Wire emails into approval service

- On `createRequest()` → fetch all managers/admins emails → `sendApprovalRequestEmail()`
- On `reviewRequest()` → fetch requester email → `sendApprovalDecisionEmail()`

### 4.3 Firebase push notifications for price alerts

- **Install**: `firebase-admin` package in `apps/api/package.json`
- **New file**: `apps/api/src/common/services/firebase.service.ts`
  - Initialize Firebase Admin SDK with service account
  - `sendPushNotification(fcmToken, title, body, data?)` — send to single device
  - `sendMulticastNotification(fcmTokens[], title, body, data?)` — batch send

### 4.4 Integrate Firebase into alert events

- When alert condition is met → query `device_tokens` for user → send push notification
- Use existing `QueueName.ALERT` queue
- Log notification sends in audit trail

---

## Phase 5: Frontend Authorization & Admin Pages (C.13, G.28–G.31)

### 5.1 Frontend permissions utility

- **New file**: `apps/web/lib/permissions.ts`
- Export `canAccess(role, page)` and `canPerformAction(role, action)` functions
- Mirrors the backend permissions matrix

### 5.2 Role-filtered sidebar

- **File**: `apps/web/components/admin/app-sidebar.tsx`
- Conditionally render nav items based on `user.role`:
  - Consumer: no admin nav items
  - Staff: Catalog, Retailers, Pricing (read), Data (manage), Operations (request), Programs (eligibility)
  - Manager: everything Staff sees + Approvals, Audit Logs, Aid Programs (full CRUD)
  - Admin: everything

### 5.3 Admin layout role enforcement

- **File**: `apps/web/app/admin/layout.tsx`
- Only staff/manager/admin can access `/admin` routes — redirect consumers to home

### 5.4 Role-aware action buttons

- All admin pages: conditionally show/hide Create, Edit, Delete buttons based on role
- Delete buttons for staff → show "Request Deletion" instead
- Approval-related buttons visible only to manager/admin

### 5.5 New admin pages

- `apps/web/app/admin/approvals/page.tsx` — Approval requests (manager/admin only)
- `apps/web/app/admin/audit-logs/page.tsx` — Audit trail viewer (manager/admin only)

### 5.6 User management page updates

- Add role assignment dropdown (admin only)
- Add "Create User" button (admin only)

---

## Decisions

- **4 roles**: consumer, staff, manager, admin — with clear permission boundaries
- **Admin bypasses approval**: Admin can execute sensitive actions directly (still audit-logged)
- **Approval required for** (when staff/manager): all deletes, trigger ingestion, edit aid programs
- **Audit covers all CRUD**: every create/update/delete across all entities, plus approvals, logins, and notification events
- **Email via Resend**: extend existing email service (no new provider needed)
- **Firebase Admin SDK**: new dependency for push notifications
- **Same admin layout**: sidebar filtered by role, not separate route groups
- **Audit UI**: dedicated filterable page

---

## Verification

1. **Role enforcement**: Log in as each role → verify sidebar filtering, API 403 on unauthorized calls, URL-direct access blocked
2. **Approval flow**: Staff deletes product → request created → manager approves → product deleted + audit logged + both notified by email
3. **Rejection flow**: Staff requests → manager rejects → entity untouched + requester emailed
4. **Admin bypass**: Admin deletes directly → immediate execution + audit logged
5. **Audit completeness**: Perform CRUD on multiple entities → audit log page shows all entries with correct old/new values
6. **Emails**: Verify via Resend dashboard (prod) or console logs (dev mode)
7. **Firebase push**: Create price alert → trigger condition → verify push notification on device
8. **Migration safety**: `drizzle-kit generate` → review SQL → apply to dev DB → verify no data loss

---

## Step-by-Step Validation Guide

Use this guide to manually validate every implemented feature end-to-end. Run the API server (`pnpm dev` in `apps/api`) and web server (`pnpm dev` in `apps/web`) before starting.

---

### UC-1: Test User Setup

Before testing, create one user for each role using the API or directly in the database.

```http
POST /api/v1/auth/register
Content-Type: application/json

{ "email": "consumer@test.com", "password": "Test1234!", "name": "Consumer User" }
```

Repeat for:

- `staff@test.com` — then set role to `staff` in DB: `UPDATE users SET role = 'staff' WHERE email = 'staff@test.com';`
- `manager@test.com` — set role to `manager`
- `admin@test.com` — set role to `admin`

**Expected**: All 4 users exist in the `users` table with the correct `role` value.

---

### UC-2: API Role Enforcement (403 / 401 checks)

Log in as each user to get a JWT token, then call protected endpoints.

#### 2a — Consumer cannot access staff-only actions

```http
GET /api/v1/approvals
Authorization: Bearer <consumer-token>
```

**Expected**: `403 Forbidden`

#### 2b — Staff cannot access admin-only endpoint

```http
GET /api/v1/users
Authorization: Bearer <staff-token>
```

**Expected**: `403 Forbidden`

#### 2c — Manager can read approvals

```http
GET /api/v1/approvals
Authorization: Bearer <manager-token>
```

**Expected**: `200 OK` with paginated approval list (empty initially)

#### 2d — Admin can read users

```http
GET /api/v1/users
Authorization: Bearer <admin-token>
```

**Expected**: `200 OK` with user list

#### 2e — Unauthenticated request is rejected

```http
GET /api/v1/approvals
```

**Expected**: `401 Unauthorized`

---

### UC-3: Admin Panel Access Guard (Frontend)

1. Log in as **consumer@test.com** at `http://localhost:3001/login`.
2. Manually navigate to `http://localhost:3001/admin`.
3. **Expected**: Immediately redirected to `/dashboard`. The admin layout should never render.

4. Log in as **staff@test.com**, navigate to `http://localhost:3001/admin`.
5. **Expected**: Admin panel loads. Sidebar shows only the sections and items that staff can see (no Approvals, no Audit Logs, no Users).

---

### UC-4: Sidebar Role Filtering (Frontend)

| Logged in as | Should see                                            | Should NOT see                           |
| ------------ | ----------------------------------------------------- | ---------------------------------------- |
| **staff**    | Dashboard, basic nav items                            | Operations, Approvals, Audit Logs, Users |
| **manager**  | Dashboard, Operations sections, Approvals, Audit Logs | Users (admin only)                       |
| **admin**    | Everything including Users                            | —                                        |

**Steps**:

1. Log in as `staff@test.com` → open admin panel → inspect sidebar items.
2. Log in as `manager@test.com` → verify Approvals and Audit Logs items appear.
3. Log in as `admin@test.com` → verify Users item appears under the correct section.

---

### UC-5: Approval Flow — Happy Path (Staff Requests, Manager Approves)

This tests the full create → pending → approve → execute lifecycle.

1. Log in as **staff@test.com** and obtain a token.
2. Attempt a sensitive action that requires approval (e.g., delete a product or trigger ingestion):

```http
DELETE /api/v1/products/:id
Authorization: Bearer <staff-token>
```

**Expected**: `202 Accepted` with body `{ "status": "pending", "approvalRequestId": "..." }`. The product is **not** deleted yet.

3. Log in as **manager@test.com** and list pending approvals:

```http
GET /api/v1/approvals?status=pending
Authorization: Bearer <manager-token>
```

**Expected**: The approval request from step 2 appears with `status: "pending"`.

4. Manager approves the request:

```http
PATCH /api/v1/approvals/:approvalRequestId/review
Authorization: Bearer <manager-token>
Content-Type: application/json

{ "decision": "approved", "note": "Looks good, proceeding." }
```

**Expected**:

- `200 OK` with updated approval record (`status: "approved"`, `reviewedBy`, `reviewedAt` set)
- The product is now deleted from the database
- An audit log entry exists for the deletion
- Both the requester (staff) and reviewer (manager) receive an email/console log notification

---

### UC-6: Approval Flow — Rejection

1. Create another pending approval request as **staff@test.com** (same as UC-5 step 2).
2. As **manager@test.com**, reject it:

```http
PATCH /api/v1/approvals/:approvalRequestId/review
Authorization: Bearer <manager-token>
Content-Type: application/json

{ "decision": "rejected", "note": "Not the right time." }
```

**Expected**:

- `200 OK` with `status: "rejected"`
- The target entity is **unchanged** (product still exists)
- An audit log entry records the rejection event
- The requester (staff) receives a rejection notification email/console log

---

### UC-7: Admin Bypass (No Approval Created)

1. Log in as **admin@test.com** and delete the same type of entity directly:

```http
DELETE /api/v1/products/:id
Authorization: Bearer <admin-token>
```

**Expected**:

- `200 OK` — entity deleted immediately
- **No** approval request was created in the `approval_requests` table
- An audit log entry exists for the deletion with `userId` = admin's ID

---

### UC-8: Audit Trail Coverage

Perform these operations and verify each appears in the audit log.

| Operation                | HTTP call                            | Expected audit action                   |
| ------------------------ | ------------------------------------ | --------------------------------------- |
| Create a product         | `POST /api/v1/products`              | `CREATE`                                |
| Update a product         | `PATCH /api/v1/products/:id`         | `UPDATE` with `oldValue` and `newValue` |
| Delete a product (admin) | `DELETE /api/v1/products/:id`        | `DELETE` with `oldValue` set            |
| Approve a request        | `PATCH /api/v1/approvals/:id/review` | `UPDATE` on the approval entity         |
| Login                    | `POST /api/v1/auth/login`            | `LOGIN` event                           |

After each operation, verify via:

```http
GET /api/v1/audit-logs?entityType=Product
Authorization: Bearer <manager-token>
```

**Expected**: Entries appear with correct `action`, `entityId`, `userId`, `oldValue`, `newValue`, and `timestamp` fields.

---

### UC-9: Audit Log Page Filters (Frontend)

1. Log in as **manager@test.com** and navigate to `/admin/audit-logs`.
2. Verify the unfiltered list shows recent entries.
3. Test each filter:

| Filter          | Value to enter   | Expected outcome               |
| --------------- | ---------------- | ------------------------------ |
| **Action**      | `CREATE`         | Only create events visible     |
| **Entity Type** | `Product`        | Only product-related entries   |
| **User Email**  | `admin@test.com` | Only entries by the admin user |
| **Start Date**  | Today's date     | Entries from today onward      |
| **End Date**    | Yesterday's date | Empty list (no future entries) |

4. Click on any row to open the detail dialog.
5. **Expected**: Dialog shows `Old Value`, `New Value`, and `Metadata` as formatted JSON.

---

### UC-10: Approvals Page UI (Frontend)

1. Log in as **manager@test.com** and navigate to `/admin/approvals`.
2. Verify the table shows approval requests with columns: Type, Entity, Status, Requester, Reviewer.
3. Use the **Status** filter dropdown to select `pending` — only pending requests should appear.
4. Click the **quick approve** button (checkmark icon) on a pending row.
   - **Expected**: A review dialog appears. Submit with decision `approved` and an optional note. The row's status updates to `approved`.
5. Click the **quick reject** button (X icon) on another pending row.
   - **Expected**: Review dialog with `rejected` pre-selected. Submit and confirm the row updates.
6. Click any row's **detail** icon.
   - **Expected**: Detail dialog opens showing full request metadata.

---

### UC-11: Email Notifications

Since the dev environment uses console fallback (no `RESEND_API_KEY`), check the API server terminal output.

**After UC-5 (approval created)**:
Look for log output similar to:

```
[EmailService] Sending to staff@test.com: "Your request is pending review"
[EmailService] Sending to manager@test.com: "A new approval request requires your attention"
```

**After UC-5 step 4 (approved)**:

```
[EmailService] Sending to staff@test.com: "Your request has been approved"
[EmailService] Sending to manager@test.com: "You approved request #..."
```

**After UC-6 (rejected)**:

```
[EmailService] Sending to staff@test.com: "Your request has been rejected"
```

---

### UC-12: Firebase Push Notifications

If `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` env vars are **not** set, Firebase is in no-op/log mode.

**Without Firebase credentials** — look for console log in the API terminal:

```
[NotificationService] Firebase not configured, skipping push notification
```

or similar fallback message.

**With Firebase credentials** — after UC-5 step 4 (manager approves):

- The device registered under the manager's FCM token should receive a push notification
- Check Firebase Console → Cloud Messaging → Sends for delivery confirmation

---

### UC-13: End-to-End Regression Check

After completing UC-1 through UC-12, run a final smoke test:

1. **Consumer** can log in, view the consumer dashboard, and cannot access `/admin` routes.
2. **Staff** can access the admin panel, see limited sidebar items, and submit actions that require approval.
3. **Manager** can log in, see Approvals and Audit Logs in sidebar, review pending requests, and filter audit logs.
4. **Admin** can do everything — user management, direct deletions, full sidebar access.
5. Backend TypeScript compilation: `cd apps/api && npx tsc --noEmit` → **0 errors**.
6. Frontend TypeScript compilation: `cd apps/web && npx tsc --noEmit` → **0 new errors** (pre-existing consumer-component errors are not from this feature set).
