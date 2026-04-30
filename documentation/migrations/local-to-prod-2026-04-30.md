# Local → Production Database Migration — 2026-04-30

One-time data migration: wipe production Postgres and replace with a full copy
of the local container's data.

- **Source**: `valuetrack-postgres` Docker container on dev workstation (Windows, Docker Desktop)
- **Target**: `valuetrack-postgres` Docker container on `valuetrack-prod` droplet (DigitalOcean SGP1, `178.128.100.139`)
- **Scope**: data only — schema was already in place on prod (with one drift fix below)
- **Backup**: skipped per user request (`No need backup production`)

## Pre-flight checks

Verified SSH access and that both containers are healthy:

```bash
ssh -i /c/Users/cch/.ssh/valuetrack_deploy -o StrictHostKeyChecking=accept-new \
    root@178.128.100.139 "docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}'"
# valuetrack-worker    valuetrack-worker:latest    Up 13 days
# valuetrack-api       valuetrack-api:latest       Up 13 days
# valuetrack-forecast  valuetrack-forecast:latest  Up 13 days
# valuetrack-postgres  postgres:17-alpine          Up 2 weeks (healthy)
# valuetrack-redis     redis:7.4-alpine            Up 2 weeks (healthy)

docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}' | grep -i postgres
# valuetrack-postgres  postgres:17-alpine  Up 11 minutes (healthy)
```

Both containers named `valuetrack-postgres`. Prod has no external port mapping
(per `docker-compose.prod.yml`: `ports: !reset []`), so all access is via
`docker exec` over SSH.

### Schema comparison

Verified table list on both sides:

```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
  "SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;"

ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
  "docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
   \"SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;\""
```

Tables matched, except prod also had `__drizzle_migrations` (Drizzle migration
history — must be left alone).

### Schema drift discovered during restore

Column-level diff:

```bash
docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
  "SELECT table_name||'.'||column_name||' '||data_type FROM information_schema.columns \
   WHERE table_schema='public' ORDER BY table_name, ordinal_position;" > /tmp/local-schema.txt

ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
  "docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
   \"SELECT table_name||'.'||column_name||' '||data_type FROM information_schema.columns \
    WHERE table_schema='public' ORDER BY table_name, ordinal_position;\"" > /tmp/prod-schema.txt

diff /tmp/local-schema.txt /tmp/prod-schema.txt
```

Diffs:
- `__drizzle_migrations` — only on prod (expected, harmless).
- `opendosm_imports.rows_skipped` — present locally, missing on prod. **Blocker.**
- `products.name` / `products.search_vector` — same columns, different ordinal position. Harmless (COPY uses column names).

### Pre-migration row counts

Local (source of truth — see Verification section for the matching post-migration counts):

| table | rows |
|---|---|
| aid_product_eligibility | 1612 |
| aid_programs | 1 |
| aid_supermarket_eligibility | 4 |
| alert_events | 5 |
| alert_rules | 2 |
| approval_requests | 13 |
| audit_logs | 171 |
| cart_items | 24 |
| carts | 5 |
| categories | 21 |
| current_prices | 32853 |
| device_tokens | 3 |
| discovered_products | 26544 |
| household_quantity_map | 0 |
| job_logs | 286755 |
| job_runs | 117 |
| notifications | 7 |
| opendosm_imports | 6 |
| opendosm_items | 756 |
| opendosm_prices | 162095 |
| price_histories | 280700 |
| price_predictions | 71292 |
| product_listings | 33008 |
| product_opendosm_mappings | 529 |
| products | 17245 |
| spending_items | 33 |
| spending_transactions | 8 |
| stores | 175 |
| supermarkets | 6 |
| user_preferences | 5 |
| users | 7 |

Prod row counts before wipe (most tables non-empty — 12,790 rows in
`current_prices`, `price_histories`, `product_listings`; 23,952
`discovered_products`; 9,979 `products`; etc.). All replaced.

## Migration steps

### 1. Resolve schema drift (option A — bring prod up to local)

```bash
ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
  "docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack -v ON_ERROR_STOP=1 \
   -c 'ALTER TABLE public.opendosm_imports ADD COLUMN IF NOT EXISTS rows_skipped integer;'"
# ALTER TABLE
```

> **Caveat**: this bypasses Drizzle migrations. When the migration that adds
> `rows_skipped` is eventually applied to prod, it must be re-checked (the
> column already exists, so the migration may need to be marked applied or
> made idempotent).

### 2. Dump local data

```bash
TS=20260430-113034
docker exec valuetrack-postgres pg_dump \
  -U valuetrack -d valuetrack \
  --data-only --disable-triggers --no-owner --no-privileges \
  --quote-all-identifiers \
  --exclude-table='drizzle.__drizzle_migrations' \
  --exclude-schema=drizzle \
  > "/d/dev/valuetrack/backup/local-data-$TS.sql"
# 171 MB output
```

Flags:
- `--data-only` — schema already in place on prod
- `--disable-triggers` — avoid FK ordering pain during COPY
- `--exclude-schema=drizzle` — drizzle migration history must not be touched

### 3. Truncate all production data tables

```bash
ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
  "docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack -v ON_ERROR_STOP=1" <<'SQL'
DO $$
DECLARE
    stmt text;
BEGIN
    SELECT 'TRUNCATE TABLE ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' RESTART IDENTITY CASCADE'
    INTO stmt
    FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '__drizzle_migrations';
    RAISE NOTICE 'Executing: %', stmt;
    EXECUTE stmt;
END $$;
SQL
# NOTICE: Executing: TRUNCATE TABLE public.categories, public.users, ... RESTART IDENTITY CASCADE
# DO
```

`__drizzle_migrations` excluded from the truncate list — its history stays
intact.

### 4. Restore dump into production

```bash
cat /d/dev/valuetrack/backup/local-data-20260430-113034.sql \
  | ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
    "docker exec -i valuetrack-postgres psql -U valuetrack -d valuetrack \
     --single-transaction -v ON_ERROR_STOP=1 -q"
# (clean exit, no errors)
```

`--single-transaction` ensures any failure rolls everything back, leaving prod
in a known state.

## Verification

```bash
ssh -i /c/Users/cch/.ssh/valuetrack_deploy root@178.128.100.139 \
  "docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
   \"SELECT tablename, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', tablename), false, true, '')))[1]::text::int AS rows \
    FROM pg_tables WHERE schemaname='public' AND tablename <> '__drizzle_migrations' \
    ORDER BY tablename;\"" > /tmp/prod-after.txt

docker exec valuetrack-postgres psql -U valuetrack -d valuetrack -tAc \
  "SELECT tablename, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', tablename), false, true, '')))[1]::text::int AS rows \
   FROM pg_tables WHERE schemaname='public' ORDER BY tablename;" > /tmp/local-after.txt

diff /tmp/local-after.txt /tmp/prod-after.txt && echo "=== MATCH ==="
# === MATCH ===
```

All 31 public tables on prod have the exact same row count as local.

## Issues encountered

1. **First restore attempt failed** — `duplicate key value violates unique constraint "__drizzle_migrations_pkey"`. The dump included `drizzle.__drizzle_migrations` despite the initial `--exclude-table` because that table lives in the `drizzle` schema, not `public`. Fixed by adding `--exclude-schema=drizzle` to the `pg_dump` command. The failed restore rolled back cleanly thanks to `--single-transaction`.

2. **Second restore attempt failed** — `column "rows_skipped" of relation "opendosm_imports" does not exist`. Schema drift between local and prod. Fixed by `ALTER TABLE … ADD COLUMN` on prod (option A — bring prod schema in line with local). See "Schema drift discovered during restore" above.

3. **Third restore attempt** — succeeded.

## Artifacts

- Dump file: `backup/local-data-20260430-113034.sql` (171 MB) — kept in repo for reference.
