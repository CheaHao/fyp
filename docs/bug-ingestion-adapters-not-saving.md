# Bug: Ingestion Job Completes But No Products Saved to Database

**Date:** 2026-04-14  
**Symptom:** Manual ingestion job shows "Completed" in the UI but products table stays empty

---

## Symptom

A manual ingestion job (`ingestion-manual`) was triggered from the admin UI. The job showed:

```
Status: Completed
Duration: 1m 0s
Logs: Job completed successfully in 60462ms
```

But checking the database:

```sql
SELECT COUNT(*) FROM products;    -- 0
SELECT COUNT(*) FROM supermarkets; -- 0
```

No data was written despite the job completing successfully.

---

## Initial Thinking

The job completed without error from the queue's perspective. Possible causes:

1. The adapters ran but scraped zero products
2. The adapters ran and scraped products but failed to write to the database
3. The adapters were skipped entirely due to missing configuration
4. The scraped products were saved to a different table or in a pending/discovered state

---

## Investigation Step 1 — Check Worker Logs

```bash
docker logs valuetrack-worker --tail 50
```

Findings:
- **Mydin adapter ran** and scraped 2500 products across 50 pages
- **Job completed** at `IngestionProcessor` level
- **Error at the end:** `Adapter failed: error: invalid input syntax for type uuid: "CHANGE_ME"`

This narrowed the problem immediately — `"CHANGE_ME"` was being passed as a UUID into the database.

---

## Investigation Step 2 — Check All Adapter Registrations

```bash
docker logs valuetrack-worker 2>&1 | grep -E 'Registered adapter|Adapter failed'
```

Output:
```
Registered adapter: jaya-grocer (CHANGE_ME)
Registered adapter: lotus (CHANGE_ME)
Registered adapter: aeon (CHANGE_ME)
Registered adapter: mydin (CHANGE_ME)
Adapter failed: error: invalid input syntax for type uuid: "CHANGE_ME"
```

All four adapters registered with `CHANGE_ME` as their supermarket ID. The code in `ingestion.module.ts` says:

```typescript
// If the env var is empty/missing, supermarketId will be '' and we skip it.
if (adapter.supermarketId) {
  this.ingestionService.registerAdapter(adapter);
}
```

The guard checks for **empty string** — but `CHANGE_ME` is not empty. It is a non-empty string that passes the truthiness check, so all four adapters registered and ran.

---

## Investigation Step 3 — Check Env Vars Inside the Container

```bash
docker exec valuetrack-worker env | grep SUPERMARKET
```

Output:
```
MYDIN_SUPERMARKET_ID=CHANGE_ME
LOTUS_SUPERMARKET_ID=CHANGE_ME
JAYA_GROCER_SUPERMARKET_ID=CHANGE_ME
AEON_SUPERMARKET_ID=CHANGE_ME
```

All four supermarket IDs are `CHANGE_ME` — the placeholder value from `.env.production.example` was never replaced with real values in `/root/valuetrack/.env` on the prod Droplet.

---

## Root Cause

The supermarket IDs (`JAYA_GROCER_SUPERMARKET_ID`, `LOTUS_SUPERMARKET_ID`, `AEON_SUPERMARKET_ID`, `MYDIN_SUPERMARKET_ID`) in `/root/valuetrack/.env` on the production Droplet were never filled in — they still hold the placeholder value `CHANGE_ME` from the template.

When the ingestion job ran:

1. All adapters registered because `CHANGE_ME` is truthy (not empty string)
2. Mydin scraped 2500 products successfully (its scraper uses the GraphQL API and doesn't need the supermarket ID for scraping — only for saving)
3. When saving, the ingestion service tried to insert `CHANGE_ME` into a `supermarket_id UUID` column in PostgreSQL
4. PostgreSQL rejected it: `invalid input syntax for type uuid: "CHANGE_ME"`
5. The job caught the error per-adapter and continued — so the job log showed "Completed" but nothing was written

---

## Why Mydin Scraped But Didn't Save

Mydin's adapter scrapes via GraphQL HTTP calls — it does not need the supermarket ID to fetch data from the external API. The ID is only used when writing the scraped results to `product_listings`, `products`, and `current_prices` tables. So scraping succeeded (2500 products fetched) but saving failed (UUID error).

---

## Fix Required

The real supermarket UUIDs need to be set in `/root/valuetrack/.env` on the prod Droplet. These are UUIDs that must first be inserted into the `supermarkets` table, then referenced by the adapters.

### Step 1 — Insert supermarket rows into the database

The supermarkets table must have rows for each retailer before the adapters can save products. Insert them:

```bash
ssh -i C:\Users\cch\.ssh\valuetrack_deploy root@178.128.100.139
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack
```

```sql
INSERT INTO supermarkets (supermarket_id, name, website_url, is_active)
VALUES
  (gen_random_uuid(), 'Jaya Grocer', 'https://jayagrocer.com', true),
  (gen_random_uuid(), 'Lotus''s', 'https://www.lotuss.com.my', true),
  (gen_random_uuid(), 'AEON', 'https://myaeon2go.com', true),
  (gen_random_uuid(), 'Mydin', 'https://www.mydin.my', true)
RETURNING supermarket_id, name;
```

Copy the generated UUIDs from the output.

### Step 2 — Set the UUIDs in `.env`

```bash
nano /root/valuetrack/.env
```

Replace the `CHANGE_ME` values:

```
JAYA_GROCER_SUPERMARKET_ID=<uuid from step 1>
LOTUS_SUPERMARKET_ID=<uuid from step 1>
AEON_SUPERMARKET_ID=<uuid from step 1>
MYDIN_SUPERMARKET_ID=<uuid from step 1>
```

### Step 3 — Recreate the worker container to pick up new env vars

```bash
cd /root/valuetrack/repo
docker compose \
  -f infrastructure/docker/docker-compose.yml \
  -f infrastructure/docker/docker-compose.prod.yml \
  --env-file /root/valuetrack/.env \
  up -d --no-build --force-recreate worker
```

### Step 4 — Verify the adapters registered with real UUIDs

```bash
docker logs valuetrack-worker --tail 10
```

Should show:
```
Registered adapter: jaya-grocer (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
Registered adapter: lotus (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
Registered adapter: aeon (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
Registered adapter: mydin (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
```

### Step 5 — Run ingestion again and verify products saved

Trigger a manual ingestion job, then:

```sql
SELECT COUNT(*) FROM products;
SELECT COUNT(*) FROM product_listings;
SELECT COUNT(*) FROM current_prices;
```

---

## What Was Actually Found and Fixed

### Multiple stale `.env` files

Three `.env` files existed on the Droplet:

| File | State |
|---|---|
| `/root/valuetrack/.env` | Correct — had real UUIDs already filled in |
| `/root/valuetrack/.env.save` | Stale backup from `nano` — old values, `CHANGE_ME` secrets |
| `/root/valuetrack/repo/.env` | Stale copy — wrong `DATABASE_URL`, `CHANGE_ME` supermarket IDs |

The containers were using `/root/valuetrack/.env` (via `--env-file`) but the stale `/root/valuetrack/repo/.env` was also being loaded by Docker Compose's default `.env` file resolution (it looks for `.env` in the working directory). The stale file was overriding the correct one for some variables.

Deleted both stale files. Created a symlink so Docker Compose's default `.env` resolution always points to the real one:

```bash
ln -s /root/valuetrack/.env /root/valuetrack/repo/.env
```

### DATABASE_URL had the wrong password

`/root/valuetrack/.env` had `DATABASE_URL` using the long random `POSTGRES_PASSWORD` hash, but the actual postgres user password is `valuetrack`. Fixed with:

```bash
sed -i 's|DATABASE_URL=postgresql://valuetrack:8edcc2cc...@postgres|DATABASE_URL=postgresql://valuetrack:valuetrack@postgres|' /root/valuetrack/.env
```

### Supermarkets table was empty

The supermarket UUIDs were already in `.env` but the `supermarkets` table had no rows. The adapters need a matching row to exist before they can save products. Inserted all five supermarkets:

```sql
INSERT INTO supermarkets (supermarket_id, name, website_url, is_active) VALUES
  ('3bf3cdaf-ec18-4b8f-95b6-95568f581ee9', 'Jaya Grocer', 'https://jayagrocer.com', true),
  ('84adff98-2239-494d-9691-ac94f8041b48', 'Lotus''s', 'https://www.lotuss.com.my', true),
  ('a0363cab-65b1-4d5a-a2f7-bc85db0de296', 'Mydin', 'https://www.mydin.my', true),
  ('872ac28c-035b-4e62-91b6-1be41cecb2c9', 'AEON', 'https://myaeon2go.com', true),
  ('d4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f', 'Pandan', 'https://pandan-jb.estore.midas.com.my', true);
```

### Verification

After force-recreating worker and api containers, all adapters now register with real UUIDs:

```
Registered adapter: jaya-grocer (3bf3cdaf-ec18-4b8f-95b6-95568f581ee9)
Registered adapter: lotus (84adff98-2239-494d-9691-ac94f8041b48)
Registered adapter: aeon (872ac28c-035b-4e62-91b6-1be41cecb2c9)
Registered adapter: mydin (a0363cab-65b1-4d5a-a2f7-bc85db0de296)
Registered adapter: pandan (d4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f)
```

---

## Key Lessons

> **`CHANGE_ME` is truthy in JavaScript.** The adapter registration guard (`if (adapter.supermarketId)`) was designed to skip adapters with empty/missing IDs. But `CHANGE_ME` passes the check. A better guard would be `if (adapter.supermarketId && isUUID(adapter.supermarketId))` — but that would require a code change. The operational fix is to always replace all `CHANGE_ME` placeholders before running ingestion.

> **A job completing successfully at the queue level does not mean data was written.** BullMQ marks a job complete when the processor function returns without throwing. The processor catches per-adapter errors and continues — so one adapter failing silently results in a "Completed" job with no data. Always verify by checking the database after ingestion, not just the job status.

> **Scraping and saving are separate phases.** An adapter can successfully fetch data from the external API but fail to write it to the database. "Job completed" only means the scraping phase finished — it does not guarantee the save phase succeeded.
