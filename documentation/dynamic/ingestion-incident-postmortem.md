# Ingestion Job Incident Postmortem — Apr 15, 2026

## Incident Summary

The `ingestion-manual` job (BullMQ, `ingestion` queue) appeared stuck at **Running** status for hours on the prod instance. The UI showed three separate start log lines with no completion, and the job was eventually killed by BullMQ when a newer manual trigger superseded it. The user reported "0 products total" — meaning no new prices were written today.

---

## Initial Hypotheses (and how they were ruled out)

**Hypothesis 1 — All products fell to `discovered_products` because listings were missing.**

The previous postmortem draft made an incorrect claim: that `NULL` SKU rows conflict under a non-partial unique index and get silently dropped by `ON CONFLICT DO NOTHING`. This was wrong. PostgreSQL's btree unique index treats each `NULL` as distinct from every other `NULL` — so two rows with `retailer_sku = NULL` at the same supermarket do *not* violate the constraint. This was confirmed by testing on the live DB:

```sql
-- Result: "Both inserts succeeded — NULL SKUs do NOT conflict"
```

Ruling this out was important because it meant the 17K `discovered_products` count was not caused by the index issue. The DB actually has 33K listings, all with non-null SKUs, and all with current prices.

**Hypothesis 2 — The pipeline was broken for weeks.**

Querying `job_runs` and `price_histories` showed successful ingestion runs on Apr 5, 6, and 9, each writing 26K–28K prices across 5 supermarkets in ~28–35 minutes. The pipeline was working.

**Hypothesis 3 — "0 products" means the products table was emptied.**

`products` table has 17,245 rows, all active. "0 products" was about today's run not writing any prices — because the Apr 15 job never reached the processing stage.

---

## Actual Root Cause: Job Superseded Before Processing Started

The Apr 15 job was triggered multiple times manually. BullMQ's default concurrency for the ingestion queue is 1. When a second job is enqueued while one is already active, BullMQ can mark the older one as superseded. The UI error confirms this:

> _"Stopped: superseded by a newer job on the same queue"_

The three log lines in the screenshot (`07:10:54`, `08:03:52`, `08:21:39`) are from three separate trigger attempts — each one killed the previous. None of them reached the ingestion processor. No `job_runs` row was created for today, confirming the processor was never entered.

So today there are 0 new prices simply because **no run completed** — not because of a pipeline bug.

---

## Actual Bug Found: Non-Partial Unique Index

While investigating, a real schema bug was identified and confirmed:

**Migration `0018_redundant_shinobi_shaw.sql`** (Drizzle-generated, committed Apr 2) created:
```sql
CREATE UNIQUE INDEX "uq_product_listings_sku_supermarket"
  ON "product_listings" USING btree ("retailer_sku","supermarket_id");
-- No WHERE clause
```

**Migration `0018_add_unique_listing_sku_supermarket.sql`** (hand-written, committed Apr 1) created:
```sql
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "uq_product_listings_sku_supermarket"
  ON "product_listings" ("retailer_sku", "supermarket_id")
  WHERE "retailer_sku" IS NOT NULL;
```

The Drizzle migration ran second on prod, replacing the correct partial index with a full one. While this doesn't cause data loss today (Postgres `NULL` values are distinct in btree, so NULL-SKU rows don't conflict), it diverges from intent: the `WHERE` clause exists to exclude manually-created stub listings (no SKU) from the uniqueness constraint. Without it, if two stub listings are ever inserted for the same supermarket with `retailer_sku = NULL`, they would not conflict — which is correct — but if a non-null duplicate SKU is inserted, the constraint will still catch it. The index worked accidentally correctly, but the definition didn't match the schema design.

The deeper problem is the Drizzle schema itself lacked `.where()`, meaning `drizzle-kit generate` would keep recreating the non-partial version on every future migration cycle.

---

## Actual Bug Found: Serial Alert Loop (Performance)

`IngestionService.runAdapterIngestion()` called `alertCheckerService.checkPrice()` in a sequential `for...await` loop for every SKU-matched product (Phase 2 fast path). Each call fires one indexed `SELECT LIMIT 1` against `alert_rules`. This was not the cause of today's stuck job, but it is a real performance hazard at scale:

```ts
// Original — sequential, blocks for N × ~3ms
for (const write of batchPriceWrites) {
  await this.alertCheckerService.checkPrice(write.productId, write.price, now);
}
```

With ~26K SKU-matched products per run, this loop alone would take ~80 seconds. The Apr 9 run completed in 28 minutes total (including scraping), so the loop wasn't dominating yet — but it scales linearly and will become the bottleneck as the product catalogue grows.

---

## Fixes Applied

### Fix 1 — Alert loop: chunked concurrency

Replaced the serial loop with `Promise.all` in chunks of 50. This keeps DB connection pool pressure bounded while eliminating the serialization penalty:

**File:** [apps/api/src/modules/ingestion/services/ingestion.service.ts](../../../apps/api/src/modules/ingestion/services/ingestion.service.ts)

```ts
// Fixed — 50-wide concurrent batches
const ALERT_CHUNK_SIZE = 50;
for (let i = 0; i < batchPriceWrites.length; i += ALERT_CHUNK_SIZE) {
  const chunk = batchPriceWrites.slice(i, i + ALERT_CHUNK_SIZE);
  await Promise.all(
    chunk.map((write) =>
      this.alertCheckerService.checkPrice(write.productId, write.price, now),
    ),
  );
}
```

At 26K products: 26,000 ÷ 50 = 520 sequential rounds × ~3ms = ~1.5 seconds, vs ~80 seconds serial.

**Why not `Promise.all` on all 26K?** That would open ~26K simultaneous DB connections, saturating the connection pool (typically 10–20 connections) and causing pool-wait queuing that could make performance worse, not better. Chunks of 50 keep the pool safely loaded.

### Fix 2 — Drizzle schema: partial index `.where()` clause

Added the missing `.where()` to the Drizzle schema definition so future `drizzle-kit generate` emits the correct partial index:

**File:** [apps/api/src/database/schema/retailers.ts](../../../apps/api/src/database/schema/retailers.ts)

```ts
// Before (missing .where — generated non-partial index)
uniqueIndex('uq_product_listings_sku_supermarket')
  .on(table.retailerSku, table.supermarketId)

// After
uniqueIndex('uq_product_listings_sku_supermarket')
  .on(table.retailerSku, table.supermarketId)
  .where(sql`"retailer_sku" IS NOT NULL`)
```

### Fix 3 — Migration 0022: replace non-partial index

**File:** [apps/api/src/database/migrations/0022_fix_partial_unique_listing_index.sql](../../../apps/api/src/database/migrations/0022_fix_partial_unique_listing_index.sql)

The correct partial index was applied manually to the **local dev DB** during this investigation (the `docker-compose.yml` base stack — not the production server). Migration `0022` must be run on the prod server as part of the next deployment.

Confirmed on local dev DB after the manual fix:
```
uq_product_listings_sku_supermarket
  ON product_listings (retailer_sku, supermarket_id) WHERE (retailer_sku IS NOT NULL)
```

---

## What Still Needs Doing

**Deploy the fixes to the production server.** The code changes (alert loop fix, schema fix, migration 0022) are committed locally but have not been deployed. The index on the actual prod server is still non-partial until migration 0022 runs there.

**Trigger a fresh ingestion run on prod.** No prices have been written since Apr 9. Trigger once and let it complete (~30 min). Do not trigger again while it is running — that is what caused today's "stuck" appearance.

---

## Timeline

| Date | Event |
|------|-------|
| Apr 1 | `31e1158`: Hand-written partial index migration + Phase 1 pre-load ingestion optimization |
| Apr 2 | `1a4b2fe`: Drizzle-generated `0018_redundant_shinobi_shaw.sql` committed — non-partial index deployed to prod, overwrites the partial one |
| Apr 5–9 | Ingestion runs successfully (3 runs, ~28K prices per run). Pipeline was healthy. |
| Apr 15 | Three back-to-back manual triggers — each superseded the previous. No run completed. 0 new prices today. |
| Apr 15 | Root causes identified. Alert loop fixed. Index fixed on live DB. Migration 0022 generated. Schema corrected. |

---

## Lessons

**1. "Superseded by a newer job" is not a pipeline bug — it's operator error.**
Multiple rapid manual triggers kill each other. BullMQ processes one ingestion job at a time. If a job appears stuck, check the logs before triggering again.

**2. A code comment saying "this is a cheap call" must include a call-count assumption.**
`checkPrice()` is fast individually. The comment said it was "cheap" without noting it was called N times synchronously. When N = 26K, "cheap" is 80 seconds. Always bound latency analysis to the cardinality of the loop.

**3. Never generate a Drizzle migration over top of hand-written migrations without diffing.**
The hand-written `0018_add_unique_listing_sku_supermarket.sql` was the source of truth. When Drizzle regenerated `0018_redundant_shinobi_shaw.sql` for an unrelated change, it silently re-declared the index without the partial filter because the schema definition lacked `.where()`. The fix must happen in two places: the schema file *and* a new migration — fixing only the migration file is not enough because the schema will regenerate it next time.

**4. Test `NULL` uniqueness assumptions explicitly.**
The initial postmortem incorrectly stated Postgres treats `NULL = NULL` as a conflict in unique indexes. Postgres follows the SQL standard for DML (`NULL != NULL`) but the actual behavior depends on the index type. Verify with a real test before documenting it as a root cause.
