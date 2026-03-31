# Plan: Authorization, Approval, Audit, Notifications & Admin Pages (Sections C-G)

## TL;DR

Add a 4-role RBAC system (consumer/staff/manager/admin), an approval workflow for sensitive operations, a universal audit trail, email + Firebase push notifications, and role-filtered admin pages. The system currently has binary consumer/admin roles with basic guard infrastructure -- we extend this into a proper multi-user operational workflow.

---

## Phase 1: Role Model & Backend Authorization (C.9-C.14)

### 1.1 Extend UserRole enum

- **File**: `packages/shared-types/src/index.ts`
- Change `UserRole` enum from `{ CONSUMER, ADMIN }` -> `{ CONSUMER, STAFF, MANAGER, ADMIN }`

### 1.2 Database migration -- alter user_role enum

- **File**: New migration in `apps/api/src/database/migrations/`
- ALTER TYPE `user_role` ADD VALUE 'staff', 'manager'
- Update `apps/api/src/database/schema/users.ts` -- `userRoleEnum` to include new values

### 1.3 Define permissions matrix

Enforce the following:

| Resource / Action                                                       | Consumer | Staff | Manager | Admin |
| ----------------------------------------------------------------------- | -------- | ----- | ------- | ----- |
| Mobile app (cart, alerts, spending, preferences)                        | Yes      | Yes   | Yes     | Yes   |
| Read admin data (products, categories, retailers, pricing, jobs queues) | No       | Yes   | Yes     | Yes   |
| Manage mappings & discovered products (CRUD, convert/link)              | No       | Yes   | Yes     | Yes   |
| Manage aid product & supermarket eligibility                            | No       | Yes   | Yes     | Yes   |
| Request ingestion trigger                                               | No       | Yes   | Yes     | Yes   |
| Approve ingestion trigger                                               | No       | No    | Yes     | Yes   |
| Approve delete / sensitive requests                                     | No       | No    | Yes     | Yes   |
| Manage aid programs (CRUD)                                              | No       | No    | Yes     | Yes   |
| View audit trail                                                        | No       | No    | Yes     | Yes   |
| User management & role assignment                                       | No       | No    | No      | Yes   |
| System config / all actions                                             | No       | No    | No      | Yes   |

#### Detailed permissions by endpoint

**Legend**: `Direct` = executes immediately, `Request` = creates approval request, `-` = no access (403)

`Direct*` for discovered products means immediate execution with audit logging and no approval request.

| Endpoint                                          | Consumer | Staff   | Manager | Admin  |
| ------------------------------------------------- | -------- | ------- | ------- | ------ |
| **Products**                                      |          |         |         |        |
| GET /products, GET /products/:id                  | Yes      | Yes     | Yes     | Yes    |
| POST /products (create)                           | -        | Direct  | Direct  | Direct |
| PATCH /products/:id (update)                      | -        | Direct  | Direct  | Direct |
| DELETE /products/:id                              | -        | Request | Direct  | Direct |
| **Categories**                                    |          |         |         |        |
| GET /categories, GET /categories/:id              | Yes      | Yes     | Yes     | Yes    |
| POST /categories (create)                         | -        | Direct  | Direct  | Direct |
| PATCH /categories/:id (update)                    | -        | Direct  | Direct  | Direct |
| DELETE /categories/:id                            | -        | Request | Direct  | Direct |
| **Supermarkets**                                  |          |         |         |        |
| GET /supermarkets, GET /supermarkets/:id          | Yes      | Yes     | Yes     | Yes    |
| POST /supermarkets (create)                       | -        | Direct  | Direct  | Direct |
| PATCH /supermarkets/:id (update)                  | -        | Direct  | Direct  | Direct |
| DELETE /supermarkets/:id                          | -        | Request | Direct  | Direct |
| **Stores**                                        |          |         |         |        |
| GET /stores, GET /stores/:id                      | Yes      | Yes     | Yes     | Yes    |
| POST /stores (create)                             | -        | Direct  | Direct  | Direct |
| PATCH /stores/:id (update)                        | -        | Direct  | Direct  | Direct |
| DELETE /stores/:id                                | -        | Request | Direct  | Direct |
| **Product Listings**                              |          |         |         |        |
| GET /product-listings                             | Yes      | Yes     | Yes     | Yes    |
| POST / PATCH /product-listings                    | -        | Direct  | Direct  | Direct |
| DELETE /product-listings/:id                      | -        | Request | Direct  | Direct |
| **Pricing (current prices / price histories)**    |          |         |         |        |
| GET /current-prices, GET /price-histories         | Yes      | Yes     | Yes     | Yes    |
| POST / PATCH / DELETE (current prices)            | -        | -       | -       | Direct |
| **Price Predictions**                             |          |         |         |        |
| GET /price-predictions                            | Yes      | Yes     | Yes     | Yes    |
| DELETE /price-predictions/:id                     | -        | -       | -       | Direct |
| **Aid Programs**                                  |          |         |         |        |
| GET /aid-programs                                 | Yes      | Yes     | Yes     | Yes    |
| POST / PATCH / DELETE /aid-programs               | -        | -       | Direct  | Direct |
| POST / DELETE /aid-eligibility (product/market)   | -        | Direct  | Direct  | Direct |
| **Ingestion / Scraping**                          |          |         |         |        |
| GET /ingestion/adapters, GET /jobs                | -        | Yes     | Yes     | Yes    |
| POST /ingestion/trigger (request)                 | -        | Request | Direct  | Direct |
| POST /jobs/:id/stop                               | -        | -       | Direct  | Direct |
| **Discovered Products / Imports**                 |          |         |         |        |
| GET /discovered-products, GET /imports            | -        | Yes     | Yes     | Yes    |
| POST / PATCH / DELETE /discovered-products        | -        | Direct* | Direct* | Direct* |
| POST /imports (trigger import)                    | -        | Direct  | Direct  | Direct |
| **Approvals**                                     |          |         |         |        |
| GET /approvals (list / detail)                    | -        | Yes     | Yes     | Yes    |
| POST /approvals/:id/review (approve or reject)    | -        | -       | Direct  | Direct |
| **Audit Logs**                                    |          |         |         |        |
| GET /audit-logs                                   | -        | -       | Yes     | Yes    |
| **Users**                                         |          |         |         |        |
| GET /users                                        | -        | Yes     | Yes     | Yes    |
| POST /users (create)                              | -        | -       | -       | Direct |
| PATCH /users/:id (update email / password / role) | -        | -       | -       | Direct |
| DELETE /users/:id                                 | -        | -       | -       | Direct |

### 1.4 Create permissions infrastructure (backend)

- **New file**: `apps/api/src/common/constants/permissions.ts` -- Map of `action -> required minimum role(s)`
- **Update**: `apps/api/src/common/guards/roles.guard.ts` -- Already works with `@Roles()` decorator; no logic changes needed
- Existing guard already checks `requiredRoles.includes(user.role)` -- works with new role values

### 1.5 Update all controllers with correct @Roles() decorators

Apply decorators per the permissions matrix above. Key controllers to update:

- `users.controller.ts` -- `@Roles('admin')` on all endpoints
- `products.controller.ts` -- Read: all authenticated; CUD: `@Roles('staff', 'manager', 'admin')`
- `categories.controller.ts` -- Same as products
- `supermarkets.controller.ts` -- CUD: `@Roles('admin')`; Read: `@Roles('staff', 'manager', 'admin')`
- `stores.controller.ts` -- Same as supermarkets
- `product-listings.controller.ts` -- Same as supermarkets
- `ingestion.controller.ts` -- Trigger: goes through approval; adapters GET: `@Roles('staff', 'manager', 'admin')`
- `jobs.controller.ts` -- Read: `@Roles('staff', 'manager', 'admin')`; Stop: `@Roles('manager', 'admin')`
- `aid-programs.controller.ts` -- Read: all authenticated; CUD programs: `@Roles('manager', 'admin')`; CUD eligibility: `@Roles('staff', 'manager', 'admin')`
- `discovered-products.controller.ts` -- All: `@Roles('staff', 'manager', 'admin')`
- `imports.controller.ts` -- All: `@Roles('staff', 'manager', 'admin')`
- `current-prices.controller.ts` -- Read: all authenticated; CUD: `@Roles('admin')`
- `price-histories.controller.ts` / `price-predictions.controller.ts` -- Same pattern

### 1.6 Update user management -- role assignment

- **File**: `apps/api/src/modules/users/dto/user.dto.ts` -- Add `role` to UpdateUserDto
- **File**: `apps/api/src/modules/users/services/users.service.ts` -- Allow role change
- **Constraint**: Only admin can change roles; cannot demote self

---

## Phase 2: Approval Workflow (D.15-D.18)

### 2.1 Database -- approval_requests table

- **New schema file**: `apps/api/src/database/schema/approval-requests.ts`
- Table `approval_requests`:
  - `requestId` (UUID PK)
  - `requestType` (varchar -- 'delete_product', 'delete_user', 'trigger_ingestion', etc.)
  - `status` (enum: 'pending', 'approved', 'rejected')
  - `requestedBy` (UUID FK -> users)
  - `reviewedBy` (UUID FK -> users, nullable)
  - `entityType` (varchar -- 'product', 'user', 'aid_program', etc.)
  - `entityId` (UUID -- the target entity)
  - `payload` (JSONB -- snapshot of request details)
  - `reviewNote` (text, nullable)
  - `requestedAt` (timestamp)
  - `reviewedAt` (timestamp, nullable)
  - `executedAt` (timestamp, nullable)

### 2.2 Approval service (backend)

- **New file**: `apps/api/src/modules/approvals/services/approvals.service.ts`
  - `createRequest(type, entityType, entityId, payload, requestedByUserId)` -> inserts pending request, triggers email to managers
  - `reviewRequest(requestId, decision, reviewedByUserId, reviewNote?)` -> updates status, if approved: executes the action, triggers email to requester
  - `findAll(filters)` -- list requests with pagination + filtering by status/type
  - `findOne(requestId)` -- detail view
  - `executeApprovedAction(request)` -- private method that dispatches to correct service

### 2.3 Approval controller

- **New file**: `apps/api/src/modules/approvals/controllers/approvals.controller.ts`
  - `GET /approvals` -- `@Roles('manager', 'admin')` -- list pending/all requests
  - `GET /approvals/:id` -- `@Roles('manager', 'admin')` -- detail
  - `POST /approvals/:id/review` -- `@Roles('manager', 'admin')` -- approve/reject
  - `POST /approvals/request` -- `@Roles('staff', 'manager', 'admin')` -- create new request

### 2.4 Modify existing delete endpoints

- For entities requiring approval: staff/manager calls `DELETE /products/:id` -> creates approval request -> returns 202 Accepted
- **Admin bypasses approval** and executes directly (still audit-logged)
- Same pattern for: trigger ingestion, edit aid programs, all other delete endpoints

---

## Phase 3: Audit Trail (E.19-E.23)

### 3.1 Database -- audit_logs table

- **New schema file**: `apps/api/src/database/schema/audit-logs.ts`
- Table `audit_logs`:
  - `auditLogId` (UUID PK)
  - `userId` (UUID FK -> users)
  - `userEmail` (varchar -- denormalized for readability)
  - `action` (varchar -- 'create', 'update', 'delete', 'approve', 'reject', 'login', 'trigger', etc.)
  - `entityType` (varchar -- 'product', 'user', 'category', 'store', etc.)
  - `entityId` (varchar, nullable)
  - `oldValue` (JSONB, nullable -- snapshot before change)
  - `newValue` (JSONB, nullable -- snapshot after change)
  - `metadata` (JSONB, nullable -- extra context like IP, approval request ID)
  - `createdAt` (timestamp)
- Indexes on `(entityType, entityId)`, `(userId)`, `(createdAt)`, `(action)`

### 3.2 Audit service

- **New file**: `apps/api/src/common/services/audit.service.ts`
  - `log(userId, userEmail, action, entityType, entityId, oldValue?, newValue?, metadata?)` -- insert audit record
  - `findAll(filters)` -- paginated query with filters (entityType, action, userId, dateRange)
  - `findByEntity(entityType, entityId)` -- all logs for a specific record

### 3.3 Audit interceptor (auto-capture for all CRUD)

- **New file**: `apps/api/src/common/interceptors/audit.interceptor.ts`
- NestJS interceptor wraps controller methods decorated with `@Audited()`
- Captures: user from request, HTTP method -> action mapping, entity type + ID from route params
- For updates: captures old value (pre-fetch) and new value (response)
- For deletes: captures entity snapshot before deletion
- For creates: captures the created entity

### 3.4 Audit decorator

- **New file**: `apps/api/src/common/decorators/audit.decorator.ts`
- `@Audited(entityType: string)` -- marks a controller method for audit logging

### 3.5 Apply @Audited() to all CRUD controllers

- Products, Categories, Supermarkets, Stores, ProductListings, AidPrograms, AidEligibility, Users, Imports, Mappings, DiscoveredProducts, Ingestion triggers, Approval reviews
- Login/logout events logged via AuthService directly

### 3.6 Audit controller + page

- **New controller**: `apps/api/src/modules/audit/controllers/audit.controller.ts`
  - `GET /audit-logs` -- `@Roles('manager', 'admin')` -- paginated, filterable
  - `GET /audit-logs/entity/:entityType/:entityId` -- logs for specific entity
- **New page**: `apps/web/app/admin/audit-logs/page.tsx`
  - Table with filters: entity type, action, user, date range
  - Expandable rows showing old/new value diffs

---

## Phase 4: Notification Flow (F.24-F.27)

### 4.1 Extend email service for workflow notifications

- **File**: `apps/api/src/common/services/email.service.ts`
- Add methods:
  - `sendApprovalRequestEmail(to[], requestType, requesterName, entitySummary)` -- notify managers of new request
  - `sendApprovalDecisionEmail(to, decision, requestType, reviewerName, note?)` -- notify requester of outcome

### 4.2 Wire emails into approval service

- On `createRequest()` -> fetch all managers/admins emails -> `sendApprovalRequestEmail()`
- On `reviewRequest()` -> fetch requester email -> `sendApprovalDecisionEmail()`

### 4.3 Firebase push notifications for price alerts

- **Install**: `firebase-admin` package in `apps/api/package.json`
- **New file**: `apps/api/src/common/services/firebase.service.ts`
  - Initialize Firebase Admin SDK with service account
  - `sendPushNotification(fcmToken, title, body, data?)` -- send to single device
  - `sendMulticastNotification(fcmTokens[], title, body, data?)` -- batch send

### 4.4 Integrate Firebase into alert events

- When alert condition is met -> query `device_tokens` for user -> send push notification
- Use existing `QueueName.ALERT` queue
- Log notification sends in audit trail

---

## Phase 5: Frontend Authorization & Admin Pages (C.13, G.28-G.31)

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
- Only staff/manager/admin can access `/admin` routes -- redirect consumers to home

### 5.4 Role-aware action buttons

- All admin pages: conditionally show/hide Create, Edit, Delete buttons based on role
- Delete buttons for staff -> show "Request Deletion" instead
- Approval-related buttons visible only to manager/admin

### 5.5 New admin pages

- `apps/web/app/admin/approvals/page.tsx` -- Approval requests (manager/admin only)
- `apps/web/app/admin/audit-logs/page.tsx` -- Audit trail viewer (manager/admin only)

### 5.6 User management page updates

- Add role assignment dropdown (admin only)
- Add "Create User" button (admin only)

---

## Decisions

- **4 roles**: consumer, staff, manager, admin -- with clear permission boundaries
- **Admin bypasses approval**: Admin can execute sensitive actions directly (still audit-logged)
- **Approval required for** (when staff/manager): all deletes except discovered-products CRUD, trigger ingestion, edit aid programs
- **Discovered products** are direct staff+ CRUD in the admin dashboard and are audit-logged; they do not create approval requests
- **Audit covers all CRUD**: every create/update/delete across all entities, plus approvals, logins, and notification events
- **Email via Resend**: extend existing email service (no new provider needed)
- **Firebase Admin SDK**: new dependency for push notifications
- **Same admin layout**: sidebar filtered by role, not separate route groups
- **Audit UI**: dedicated filterable page

---

## Verification

1. **Role enforcement**: Log in as each role -> verify sidebar filtering, API 403 on unauthorized calls, URL-direct access blocked
2. **Approval flow**: Staff deletes product -> request created -> manager approves -> product deleted + audit logged + both notified by email
3. **Rejection flow**: Staff requests -> manager rejects -> entity untouched + requester emailed
4. **Admin bypass**: Admin deletes directly -> immediate execution + audit logged
5. **Audit completeness**: Perform CRUD on multiple entities -> audit log page shows all entries with correct old/new values
6. **Emails**: Verify via Resend dashboard (prod) or console logs (dev mode)
7. **Firebase push**: Create price alert -> trigger condition -> verify push notification on device
8. **Migration safety**: `drizzle-kit generate` -> review SQL -> apply to dev DB -> verify no data loss

---

## Step-by-Step Validation Guide

Use this guide to validate every feature through the web UI at `http://localhost:3001`.

**Before starting**: run both servers.

```bash
# terminal 1 - API
cd apps/api && pnpm dev

# terminal 2 - Web
cd apps/web && pnpm dev
```

---

### UC-1: Test User Setup

You need one account per role. All accounts start as `consumer` — promote them via the database after registration.

**Step 1 — Register all four accounts** (open 4 separate incognito tabs or log out between each):

| URL                              | Email               | Password    |
| -------------------------------- | ------------------- | ----------- |
| `http://localhost:3001/register` | `consumer@test.com` | `Test1234!` |
| `http://localhost:3001/register` | `staff@test.com`    | `Test1234!` |
| `http://localhost:3001/register` | `manager@test.com`  | `Test1234!` |
| `http://localhost:3001/register` | `admin@test.com`    | `Test1234!` |

**Step 2 — Promote roles in the database** (run once in psql / any DB client):

```sql
UPDATE users SET role = 'staff'   WHERE email = 'staff@test.com';
UPDATE users SET role = 'manager' WHERE email = 'manager@test.com';
UPDATE users SET role = 'admin'   WHERE email = 'admin@test.com';
```

**Expected**: Four rows in the `users` table each with the correct `role` value.

---

### UC-2: Admin Panel Access Guard

#### 2a — Consumer is blocked from `/admin`

1. Log in as `consumer@test.com` at `http://localhost:3001/login`.
2. In the address bar type `http://localhost:3001/admin` and press Enter.
3. **Expected**: Immediately redirected to `/dashboard`. The admin sidebar never renders.

#### 2b — Staff can enter `/admin`

1. Log out, log in as `staff@test.com`.
2. Navigate to `http://localhost:3001/admin`.
3. **Expected**: Admin panel loads successfully.

---

### UC-3: Sidebar Role Filtering

Log in with each account and compare what the sidebar shows.

| Logged-in account  | Must be visible                                  | Must NOT be visible                              |
| ------------------ | ------------------------------------------------ | ------------------------------------------------ |
| `staff@test.com`   | Dashboard, basic data pages                      | Operations section, Approvals, Audit Logs, Users |
| `manager@test.com` | Everything above + **Approvals**, **Audit Logs** | Users                                            |
| `admin@test.com`   | Everything above + **Users**                     | —                                                |

**Steps**:

1. Log in as `staff@test.com` → go to `/admin` → note every visible sidebar item.
2. Log out → log in as `manager@test.com` → confirm **Approvals** and **Audit Logs** now appear.
3. Log out → log in as `admin@test.com` → confirm **Users** now appears.

---

### UC-4: Approval Flow — Happy Path (Staff requests, Manager approves)

#### Step 1 — Staff triggers a deletion

1. Log in as `staff@test.com`.
2. Navigate to **Admin → Products** (`/admin/products`).
3. Pick any product, open its actions menu (dots icon), click **Delete**, and confirm the dialog.
4. **Expected**: A toast appears. The product row may disappear (optimistic UI), but **refresh the page — the product should still be there** because the backend created an approval request instead of deleting it directly.
5. Note which product you tried to delete.

#### Step 2 — Manager reviews the pending request

1. Log out → log in as `manager@test.com`.
2. Navigate to **Admin → Approvals** (`/admin/approvals`).
3. **Expected**: A new pending row for the deletion requested in step 1 appears.
4. Open the **Status** filter dropdown → select **pending** → confirm only that request is shown.
5. Click the **quick approve** button (checkmark icon) on that row.
6. In the review dialog, leave the decision as **Approved**, optionally type a note, and click **Submit**.
7. **Expected**: The row's status badge changes to **approved**.

#### Step 3 — Verify the entity was actually deleted

1. Navigate to **Admin → Products**.
2. **Expected**: The product from step 1 is now **gone** from the list.

#### Step 4 — Check notifications in the API terminal

Look for lines similar to:

```
[EmailService] Sending to staff@test.com ...   "Your deletion request has been approved"
[EmailService] Sending to manager@test.com ... "You reviewed a deletion request"
```

---

### UC-5: Approval Flow — Rejection

1. Log in as `staff@test.com`, go to **Products**, and delete another product.
2. Log out → log in as `manager@test.com` → open **Approvals**.
3. Click the **quick reject** button (X icon) on the new pending row.
4. In the review dialog choose **Rejected**, add a note such as "Not approved yet", click **Submit**.
5. **Expected**: Row status changes to **rejected**.
6. Navigate to **Products** → **Expected**: The product is **still there** (deletion was not executed).
7. Check the API terminal for a line such as:

```
[EmailService] Sending to staff@test.com ... "Your deletion request has been rejected"
```

---

### UC-6: Admin Bypass (No Approval Required)

1. Log out → log in as `admin@test.com`.
2. Navigate to **Products**, pick any product, click **Delete** and confirm.
3. **Expected**: Product disappears immediately — no approval request is created.
4. Navigate to **Approvals** → **Expected**: No new pending entry for this deletion.
5. Navigate to **Audit Logs** → **Expected**: A `DELETE` entry for that product ID appears with the admin's user ID.

---

### UC-7: Audit Trail Coverage

Use the admin account to perform one of each operation, then verify all appear in the audit log.

| Action     | Where to do it in the UI                                   |
| ---------- | ---------------------------------------------------------- |
| **CREATE** | Products → **+ New Product** → fill form → Save            |
| **UPDATE** | Products → any row → Edit → change the name → Save         |
| **DELETE** | Products → any row → Delete → Confirm (logged in as admin) |
| **LOGIN**  | Already triggered by your earlier logins                   |

After each action:

1. Navigate to **Admin → Audit Logs** (`/admin/audit-logs`).
2. **Expected**: Each operation appears as a distinct row with the correct **Action**, **Entity**, **Entity ID**, **User**, and **Timestamp** columns.
3. Click any row to open the detail dialog.
4. **Expected**: Dialog shows the pre-operation state in **Old Value** and post-operation state in **New Value** as formatted JSON.

---

### UC-8: Audit Log Page Filters

On the `/admin/audit-logs` page (logged in as `manager@test.com` or `admin@test.com`):

| Filter                | What to enter    | What you should see                      |
| --------------------- | ---------------- | ---------------------------------------- |
| **Action** dropdown   | `CREATE`         | Only create events                       |
| **Entity Type** field | `Product`        | Only product rows                        |
| **User Email** field  | `admin@test.com` | Only rows where the acting user is admin |
| **Start Date** picker | Today's date     | Entries from today onwards               |
| **End Date** picker   | One day ago      | Empty list                               |

After each filter change, confirm the table updates immediately. Clear filters to restore the full list.

---

### UC-9: Approvals Page Full UI Walkthrough

Navigate to **Admin → Approvals** as `manager@test.com`.

1. **Status filter** — select `pending` → only pending rows; select `approved` → only approved rows; select `all` → everything.
2. **Detail button** — click the info/eye icon on any row → detail dialog opens showing request type, entity ID, requester name, timestamp, and metadata.
3. **Quick-approve a pending request** — click the checkmark → review dialog opens → submit with note → row status updates without a full page reload.
4. **Quick-reject another pending request** — click X → review dialog shows **Rejected** pre-selected → submit → row status updates.
5. Set filter to `pending` after reviewing all requests → **Expected**: empty list.

---

### UC-10: Email Notifications (Dev Console)

Because no `RESEND_API_KEY` is set in development, emails are logged to the API terminal instead of being delivered. Watch the API server output during:

| Trigger                             | Expected log line                                             |
| ----------------------------------- | ------------------------------------------------------------- |
| Staff deletes product (UC-4 step 1) | `Sending to manager@test.com: "New approval request ..."`     |
| Staff deletes product (UC-4 step 1) | `Sending to staff@test.com: "Your request is pending review"` |
| Manager approves (UC-4 step 2)      | `Sending to staff@test.com: "Your request has been approved"` |
| Manager rejects (UC-5)              | `Sending to staff@test.com: "Your request has been rejected"` |

---

### UC-11: Firebase Push Notifications

Firebase only activates when all three env vars are present. In dev without credentials:

1. Watch the API terminal during any approval review action.
2. **Expected**: A log line such as `[NotificationService] Firebase not configured — skipping push` (or similar).

With credentials configured:

- After a manager approves a request, the requester's registered FCM device should receive a push notification.
- Verify in **Firebase Console → Cloud Messaging → Sends**.

---

### UC-12: End-to-End Regression Smoke Test

Log in as each account in turn and confirm the following:

| Account             | Can reach `/admin` | Sees Approvals & Audit Logs | Sees Users | Can delete directly           |
| ------------------- | ------------------ | --------------------------- | ---------- | ----------------------------- |
| `consumer@test.com` | No (redirected)    | No                          | No         | No                            |
| `staff@test.com`    | Yes                | No                          | No         | No (creates approval request) |
| `manager@test.com`  | Yes                | Yes                         | No         | No (creates approval request) |
| `admin@test.com`    | Yes                | Yes                         | Yes        | Yes (immediate)               |

All rows matching the table = implementation verified.
