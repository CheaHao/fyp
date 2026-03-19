# ValueTrack Web — Style & Implementation Guide

> **Last updated**: 2026-03-18 | **Phase**: 12 — Web Client (Next.js)

This document defines the visual style, tone, coding conventions, and implementation rules for the ValueTrack web frontend. Every page, component, and hook **must** adhere to these standards.

---

## 1. Visual Identity

### 1.1 Color Palette

| Token             | Light              | Dark               | Usage                               |
| ----------------- | ------------------ | ------------------ | ----------------------------------- |
| **Primary**       | `hsl(0 72% 38%)`   | `hsl(0 72% 50%)`   | Buttons, active nav, links          |
| **Primary hover** | `hsl(0 72% 32%)`   | `hsl(0 72% 44%)`   | Hover states on primary elements    |
| **Background**    | `hsl(0 0% 100%)`   | `hsl(240 10% 4%)`  | Page background                     |
| **Card**          | `hsl(0 0% 100%)`   | `hsl(240 6% 10%)`  | Card surfaces, dialogs              |
| **Muted**         | `hsl(240 5% 96%)`  | `hsl(240 4% 16%)`  | Subtle backgrounds, disabled states |
| **Border**        | `hsl(240 6% 90%)`  | `hsl(240 4% 20%)`  | All borders, dividers               |
| **Foreground**    | `hsl(240 10% 4%)`  | `hsl(0 0% 95%)`    | Primary text                        |
| **Muted fg**      | `hsl(240 4% 46%)`  | `hsl(240 5% 65%)`  | Secondary text, placeholders        |
| **Destructive**   | `hsl(0 84% 60%)`   | `hsl(0 63% 55%)`   | Delete buttons, error badges        |
| **Success**       | `hsl(142 71% 45%)` | `hsl(142 71% 45%)` | Completed badges, health OK         |
| **Warning**       | `hsl(38 92% 50%)`  | `hsl(38 92% 50%)`  | Pending badges, queue warnings      |

> The primary color is **dark red** (ValueTrack brand). It appears on the login button, the active sidebar item, and major CTA buttons. Most of the UI is **neutral** — the admin dashboard should feel clean, data-dense, and professional.

### 1.2 Typography

| Element     | Font                                     | Size    | Weight  |
| ----------- | ---------------------------------------- | ------- | ------- |
| Headings    | `Inter` (variable, sans)                 | 18–30px | 600–700 |
| Body        | `Inter`                                  | 14px    | 400     |
| Table cells | `Inter`                                  | 13px    | 400     |
| Badges      | `Inter`                                  | 12px    | 500     |
| Monospace   | `JetBrains Mono` (fallback: `monospace`) | 13px    | 400     |

- Use `next/font/google` to load Inter with `subsets: ['latin']`.
- All text uses Tailwind's `antialiased` rendering.

### 1.3 Spacing System

Follow Tailwind's default spacing scale. Key rules:

- **Page padding**: `p-6` (24px) on all admin pages
- **Card padding**: `p-4` to `p-6`
- **Section gap**: `space-y-6` between major sections
- **Form field gap**: `space-y-4` between fields
- **Table row height**: Minimum 40px (`h-10`)
- **Button height**: `h-9` (default), `h-10` (large)

### 1.4 Border Radius

- **Cards, dialogs, inputs**: `rounded-lg` (8px)
- **Buttons**: `rounded-md` (6px)
- **Badges**: `rounded-full` (pill)
- **Avatars**: `rounded-full`
- **Tables**: `rounded-lg` on wrapper, square cells

### 1.5 Shadows

- **Cards**: `shadow-sm` in light, none in dark (use border instead)
- **Dropdowns/popovers**: `shadow-md`
- **Dialogs**: `shadow-lg`
- Never use `shadow-2xl` or heavier — keep everything flat and professional.

---

## 2. Component Conventions

### 2.1 Status Badges

Use consistent badge variants across the entire admin:

| Status               | Variant       | Color                    | Used in                 |
| -------------------- | ------------- | ------------------------ | ----------------------- |
| `completed`          | `success`     | Green bg, dark green txt | Jobs, Imports           |
| `running`            | `default`     | Primary bg, white txt    | Jobs                    |
| `processing`         | `default`     | Primary bg, white txt    | Imports                 |
| `pending`            | `warning`     | Amber bg, dark amber txt | Jobs, Imports, Mappings |
| `pending_review`     | `warning`     | Amber bg, dark amber txt | Mappings, Discovered    |
| `failed`             | `destructive` | Red bg, white txt        | Jobs, Imports, Alerts   |
| `approved`           | `success`     | Green bg, dark green txt | Mappings, Discovered    |
| `rejected`           | `destructive` | Red bg                   | Mappings                |
| `dismissed`          | `secondary`   | Muted bg, muted txt      | Discovered Products     |
| `sent`               | `success`     | Green                    | Alert Events            |
| `suppressed`         | `secondary`   | Muted                    | Alert Events            |
| `active` / `true`    | `success`     | Green                    | isActive flags          |
| `inactive` / `false` | `secondary`   | Muted                    | isActive flags          |
| `admin`              | `default`     | Primary                  | User role               |
| `consumer`           | `outline`     | Border only              | User role               |
| `scrape`             | `outline`     | Blue accent              | Price source            |
| `opendosm`           | `outline`     | Purple accent            | Price source            |
| `manual`             | `outline`     | Gray                     | Price/Aid source        |

### 2.2 Data Tables

All admin tables follow these rules:

1. **Use TanStack Table** (`@tanstack/react-table`) with the shadcn `<DataTable>` pattern.
2. **Server-side pagination** — use `page` and `limit` query params matching the API.
3. **Pagination controls** at bottom: "Page X of Y", Previous/Next buttons, rows-per-page selector (10, 20, 50).
4. **Sort indicators** — chevron up/down on sortable column headers.
5. **Loading state** — show `<Skeleton>` rows matching the table structure.
6. **Empty state** — centered message: "No [items] found" with a muted icon.
7. **Row actions** — rightmost column with a `<DropdownMenu>` (three-dot icon) containing Edit, Delete, and any entity-specific actions.
8. **Select rows** — checkbox column on the left when bulk actions are available (Discovered Products page).
9. **Sticky header** — table header sticks on scroll for long lists.

### 2.3 Forms

1. **React Hook Form + Zod** for all forms. Schema defined inline or in a `schemas/` file per domain.
2. **Labels** always above inputs, never floating.
3. **Error messages** below the field in red (`text-destructive text-sm`).
4. **Submit button** on the right, with loading spinner when submitting.
5. **Cancel** button on the left (outline variant), closes dialog without saving.
6. **Create forms** open in a `<Dialog>` (shadcn). Detail/edit can be dialog or dedicated page depending on complexity.
7. **Select fields** use shadcn `<Select>` for static options, `<Combobox>` (Command-based) for searchable entity pickers (e.g., pick a product).

### 2.4 Dialogs

- **Confirm destructive actions** (delete, dismiss) with a dialog: "Are you sure?" + entity name + red "Delete" button.
- **Create/Edit dialogs**: Title = "Create [Entity]" / "Edit [Entity]". Max width `sm:max-w-lg`.
- Always close on successful submit (with a toast notification).

### 2.5 Toast Notifications

Use shadcn `<Toaster>` + `useToast()`:

- **Success**: "Category created" — green check icon, auto-dismiss 3s.
- **Error**: "Failed to delete product" — red icon, auto-dismiss 5s, shows error message.
- **Info**: "Forecast job triggered" — neutral icon, auto-dismiss 3s.
- Position: bottom-right.

### 2.6 Charts (Recharts)

- Use `ResponsiveContainer` wrapping all charts for fluid sizing.
- **Line charts**: 2px stroke, dot size 4, activeDot size 6. Use primary color for main series.
- **Area charts** (confidence bands): 0.15 fill opacity for prediction bands.
- **Axis labels**: 12px, muted foreground color.
- **Grid**: Dashed horizontal lines only (`strokeDasharray="3 3"`).
- **Tooltip**: Use shadcn card-style custom tooltip (white bg, shadow-md, rounded-lg).
- **Consistent colors**: Use primary red for actual prices, blue for predictions, green for lower bound, amber for upper bound.

---

## 3. Layout Rules

### 3.1 Admin Shell

```
┌─────────────────────────────────────────────────────────────┐
│ Top Bar: [Hamburger toggle] [Breadcrumb] ···· [Theme] [Avatar ▼] │
├──────┬──────────────────────────────────────────────────────┤
│      │                                                      │
│ Side │                   Page Content                       │
│ bar  │                                                      │
│      │                                                      │
│ (col-│                                                      │
│ laps-│                                                      │
│ ible)│                                                      │
│      │                                                      │
└──────┴──────────────────────────────────────────────────────┘
```

- **Sidebar width**: 256px expanded, 56px collapsed (icons-only).
- **Collapse trigger**: Hamburger icon in the top bar toggles expansion. State persisted in `localStorage`.
- **Active item**: Primary background color with white text.
- **Section headers**: Uppercase, 11px, muted color, `tracking-wider`.
- **Icons**: Lucide React icons, 20px size, consistent stroke width.

### 3.2 Page Structure

Every admin page follows this structure:

```tsx
<div className="space-y-6">
  {/* Page header */}
  <div className="flex items-center justify-between">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
    <div className="flex gap-2">{/* Primary action button(s) */}</div>
  </div>

  {/* Optional: filter bar */}

  {/* Main content: table / cards / form */}
</div>
```

### 3.3 Breadcrumbs

Show breadcrumbs in the top bar for nested pages: `Admin / Products / Nescafe Classic 200g`. Use shadcn `<Breadcrumb>` component.

### 3.4 Responsive Behavior

The admin dashboard targets **desktop** (≥1024px) primarily:

- **≥1280px**: Sidebar expanded by default.
- **1024–1279px**: Sidebar collapsed by default, expandable.
- **<1024px**: Sidebar hidden, accessible via hamburger overlay (Sheet).
- Tables scroll horizontally on narrow viewports.

---

## 4. Code Conventions

### 4.1 File & Directory Structure

```
apps/web/
├── app/
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   ├── admin/
│   │   ├── layout.tsx            # Admin shell (sidebar + topbar)
│   │   ├── page.tsx              # Dashboard overview
│   │   ├── products/
│   │   │   ├── page.tsx          # Product list
│   │   │   └── [id]/
│   │   │       └── page.tsx      # Product detail
│   │   └── ... (other sections)
│   ├── layout.tsx                # Root layout (providers, fonts)
│   └── page.tsx                  # Redirect to /admin or /login
├── components/
│   ├── ui/                       # shadcn components (auto-generated)
│   ├── admin/                    # Reusable admin components
│   │   ├── data-table.tsx        # Generic TanStack Table wrapper
│   │   ├── page-header.tsx       # Page title + actions bar
│   │   ├── status-badge.tsx      # Uniform status badge mapper
│   │   ├── confirm-dialog.tsx    # Reusable delete confirmation
│   │   ├── entity-combobox.tsx   # Searchable entity picker
│   │   └── stat-card.tsx         # KPI card for dashboard
│   └── providers/
│       ├── query-provider.tsx    # TanStack Query provider
│       ├── theme-provider.tsx    # next-themes provider
│       └── auth-provider.tsx     # Auth context provider
├── hooks/
│   ├── use-auth.ts               # Auth operations
│   ├── use-products.ts           # Product TanStack Query hooks
│   ├── use-categories.ts         # Category hooks
│   ├── use-retailers.ts          # Supermarket/store/listing hooks
│   ├── use-pricing.ts            # Price hooks
│   ├── use-imports.ts            # Import hooks
│   ├── use-jobs.ts               # Job/queue hooks
│   ├── use-aid.ts                # Aid program hooks
│   ├── use-ingestion.ts          # Ingestion trigger hooks
│   └── use-users.ts              # User management hooks
├── lib/
│   ├── api-client.ts             # Fetch wrapper with JWT + refresh
│   ├── utils.ts                  # cn() helper, formatters
│   └── constants.ts              # API base URL, defaults
├── schemas/
│   ├── auth.ts                   # Login form Zod schema
│   ├── product.ts                # Product form schemas
│   ├── category.ts               # Category form schemas
│   └── ... (per domain)
├── types/
│   └── index.ts                  # Frontend-only types, re-exports from shared-types
├── middleware.ts                  # Next.js auth middleware
├── next.config.ts                # Next.js config (API proxy rewrite)
├── tailwind.config.ts            # Tailwind CSS 4 config
├── components.json               # shadcn config
├── package.json
└── tsconfig.json
```

### 4.2 Naming Conventions

| Item          | Convention                        | Example                             |
| ------------- | --------------------------------- | ----------------------------------- |
| Files         | `kebab-case.tsx`                  | `data-table.tsx`, `use-products.ts` |
| Components    | `PascalCase`                      | `DataTable`, `StatusBadge`          |
| Hooks         | `camelCase`, prefixed `use`       | `useProducts`, `useAuth`            |
| Zod schemas   | `camelCase`, suffixed `Schema`    | `createProductSchema`               |
| API hook keys | Array: `[domain, action, params]` | `['products', 'list', { page: 1 }]` |
| CSS classes   | Tailwind utilities only           | No custom CSS files                 |
| Constants     | `UPPER_SNAKE_CASE`                | `API_BASE_URL`, `DEFAULT_PAGE_SIZE` |

### 4.3 Component Rules

1. **All admin pages** are `"use client"` — they require auth context and TanStack Query.
2. **No `any` types** — use proper generics from `@valuetrack/shared-types` and local types.
3. **One component per file** unless tightly coupled (e.g., table columns defined in the same file as the table page).
4. **Props spread**: Prefer explicit props over `...rest` spread unless building a primitive wrapper.
5. **Imports**: Group in order — React → Next.js → third-party → `@/components` → `@/hooks` → `@/lib` → `@/types`. Separate groups with blank lines.
6. **Export**: Named exports for components (`export function DataTable`). Default exports only for Next.js pages (`export default function ProductsPage`).

### 4.4 API Hook Pattern

Every domain has a hooks file following this pattern:

```typescript
// hooks/use-products.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';

// Query keys
const productKeys = {
  all: ['products'] as const,
  lists: () => [...productKeys.all, 'list'] as const,
  list: (params: ListParams) => [...productKeys.lists(), params] as const,
  details: () => [...productKeys.all, 'detail'] as const,
  detail: (id: string) => [...productKeys.details(), id] as const,
};

// Queries
export function useProducts(params: ListParams) {
  return useQuery({
    queryKey: productKeys.list(params),
    queryFn: () => apiClient.get('/products', { params }),
  });
}

// Mutations (invalidate related queries on success)
export function useCreateProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProduct) => apiClient.post('/products', data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.lists() }),
  });
}
```

### 4.5 Error Handling

1. **API errors**: The `apiClient` throws typed errors matching `ApiErrorResponse` from shared-types.
2. **Query errors**: TanStack Query `onError` callbacks show a toast with the error message.
3. **Mutation errors**: Show toast from the `onError` callback. Never silently swallow.
4. **Form validation errors**: Handled by React Hook Form + Zod — shown inline under each field.
5. **401 errors**: Intercepted by `apiClient` — auto-refresh, retry. If refresh fails → redirect to `/login`.
6. **Network errors**: Show "Network error — please check your connection" toast.

### 4.6 Performance Rules

1. **React Query staleTime**: 30 seconds for list queries, 60 seconds for detail queries.
2. **Prefetch on hover**: For detail pages linked from tables, prefetch the detail query on row hover.
3. **Pagination**: Always server-side. Never load all rows client-side.
4. **Lazy load**: Use `next/dynamic` for heavy components (Recharts charts) to avoid loading them on every page.
5. **Image optimization**: Not applicable (admin has no product images in scope).

---

## 5. Tone & Copy

### 5.1 Writing Style

- **Professional and concise**. This is an admin tool, not a marketing site.
- **Sentence case** for headings: "Discovered products", not "Discovered Products".
- **No exclamation marks** in UI copy.
- **Action verbs** on buttons: "Create product", "Trigger scrape", "Upload file", "Approve mapping".
- **Confirmation copy**: "Delete product '{name}'? This action cannot be undone."
- **Empty states**: "No products found. Create one to get started." — always offer a next action.
- **Error messages**: Be specific. "Failed to create product: name already exists" not "Something went wrong".

### 5.2 Date & Number Formatting

- **Dates**: Relative for recent (`2 hours ago`), absolute for older (`15 Mar 2026, 10:30 AM`). Use `date-fns` `formatDistanceToNow` and `format`.
- **Prices**: Always show 2 decimal places with currency: `RM 12.50`.
- **Large numbers**: Use locale formatting: `1,234` not `1234`.
- **Durations**: `1.2s` for short, `2m 15s` for longer, `1h 3m` for very long.
- **Percentages**: One decimal: `45.2%`.

### 5.3 Loading & Feedback

- **Table loading**: Skeleton rows matching column count (5 rows).
- **Button loading**: Replace label with spinner + "Creating..." / "Saving..." / "Deleting...".
- **Page loading**: Full skeleton matching the page layout (header + table skeleton).
- **Optimistic updates**: Not required for admin — wait for server confirmation, then invalidate.

---

## 6. Accessibility

1. All interactive elements must be keyboard-navigable (shadcn handles this via Radix).
2. Focus rings: `ring-2 ring-ring ring-offset-2` on focus-visible.
3. Color contrast: Minimum 4.5:1 for body text, 3:1 for large text (WCAG AA).
4. Status badges must not rely on color alone — always include text labels.
5. Form fields must have associated `<Label>` elements.
6. Dialogs trap focus and are dismissible with Escape.
7. Tables have `aria-label` describing their content.

---

## 7. Dark Mode

- Supported from day one via `next-themes` with class strategy.
- Toggle in the top bar (sun/moon icon button).
- Default: system preference.
- All colors defined as CSS custom properties in `globals.css` with `:root` (light) and `.dark` (dark) variants.
- Never hard-code colors — always use semantic tokens (`bg-background`, `text-foreground`, `bg-card`, etc.).

---

## 8. Summary

| Concern       | Rule                                                  |
| ------------- | ----------------------------------------------------- |
| Framework     | Next.js 15 App Router, `"use client"` for all admin   |
| Styling       | Tailwind CSS 4, no custom CSS files, shadcn tokens    |
| Components    | shadcn/ui, Radix primitives                           |
| State         | TanStack Query 5 (server), React Context (auth/theme) |
| Tables        | TanStack Table, server-side pagination                |
| Forms         | React Hook Form + Zod                                 |
| Charts        | Recharts, lazy-loaded                                 |
| Icons         | Lucide React                                          |
| Auth          | JWT in auth context, middleware guards                |
| Dark mode     | `next-themes`, system default                         |
| Tone          | Professional, concise, sentence case, action verbs    |
| Dates         | `date-fns`, relative for recent, absolute for old     |
| Prices        | `RM X.XX`, 2 decimal places                           |
| Notifications | shadcn toast, bottom-right, auto-dismiss              |
| Accessibility | WCAG AA, keyboard nav, focus rings, labeled inputs    |
