# ValueTrack — Database Schema

> **Last updated**: 2026-03-18 | **Phase**: 11e — Forecast Worker (Python)

## ERD Reference

See [docs/ERD/ERD.png](ERD/ERD.png) for the visual entity-relationship diagram.

## Overview

The database contains **29 tables** organized into the following domains:

| Domain    | Tables                                                                   | Description                                |
| --------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| Users     | `users`, `device_tokens`                                                 | User accounts and push notification tokens |
| Catalog   | `products`, `categories`, `supermarkets`, `stores`, `product_listings`   | Product catalog and retailer data          |
| Pricing   | `current_prices`, `price_histories`, `price_predictions`                 | Price tracking and forecasting             |
| Cart      | `carts`, `cart_items`                                                    | User shopping carts                        |
| Alerts    | `alert_rules`, `alert_events`                                            | Price alert rules and triggered events     |
| Spending  | `spending_transactions`, `spending_items`                                | User spending tracking                     |
| Aid       | `aid_programs`, `aid_product_eligibility`, `aid_supermarket_eligibility` | Government aid programs                    |
| Jobs      | `job_runs`, `opendosm_imports`                                           | Background job tracking and data imports   |
| OpenDOSM  | `opendosm_items`, `opendosm_prices`, `product_opendosm_mappings`         | Malaysian government price data            |
| Ingestion | `discovered_products`                                                    | Staging table for unmatched scraped items  |

## Schema Definitions

All Drizzle schema files live in `apps/api/src/database/schema/`:

| File                     | Tables Defined                                                           |
| ------------------------ | ------------------------------------------------------------------------ |
| `users.ts`               | `users`, `device_tokens`                                                 |
| `products.ts`            | `products`, `categories`                                                 |
| `retailers.ts`           | `supermarkets`, `stores`, `product_listings`                             |
| `pricing.ts`             | `current_prices`, `price_histories`, `price_predictions`                 |
| `carts.ts`               | `carts`, `cart_items`                                                    |
| `alerts.ts`              | `alert_rules`, `alert_events`                                            |
| `spending.ts`            | `spending_transactions`, `spending_items`                                |
| `aid.ts`                 | `aid_programs`, `aid_product_eligibility`, `aid_supermarket_eligibility` |
| `jobs.ts`                | `job_runs`, `opendosm_imports`                                           |
| `opendosm.ts`            | `opendosm_items`, `opendosm_prices`, `product_opendosm_mappings`         |
| `discovered-products.ts` | `discovered_products`                                                    |
| `custom-types.ts`        | tsvector Drizzle custom type                                             |
| `relations.ts`           | All inter-table relations                                                |
| `index.ts`               | Barrel export of all schemas                                             |

## Table Specifications

### users

| Column          | Type                                   | Constraints                     |
| --------------- | -------------------------------------- | ------------------------------- |
| `user_id`       | `uuid`                                 | PK, default `gen_random_uuid()` |
| `email`         | `varchar(255)`                         | NOT NULL, UNIQUE                |
| `password_hash` | `text`                                 | NOT NULL                        |
| `role`          | `user_role` enum (`consumer`, `admin`) | NOT NULL, default `consumer`    |
| `created_at`    | `timestamp with time zone`             | NOT NULL, default `now()`       |
| `updated_at`    | `timestamp with time zone`             | NOT NULL, default `now()`       |

### device_tokens

| Column            | Type                       | Constraints                     |
| ----------------- | -------------------------- | ------------------------------- |
| `device_token_id` | `uuid`                     | PK, default `gen_random_uuid()` |
| `user_id`         | `uuid`                     | FK → `users.user_id`, NOT NULL  |
| `platform`        | `varchar(20)`              | NOT NULL                        |
| `fcm_token`       | `text`                     | NOT NULL                        |
| `app_env`         | `varchar(20)`              | NOT NULL                        |
| `device_id`       | `varchar(255)`             | NOT NULL                        |
| `is_active`       | `boolean`                  | NOT NULL, default `true`        |
| `last_seen_at`    | `timestamp with time zone` |                                 |
| `created_at`      | `timestamp with time zone` | NOT NULL, default `now()`       |

### categories

| Column          | Type           | Constraints                     |
| --------------- | -------------- | ------------------------------- |
| `category_id`   | `uuid`         | PK, default `gen_random_uuid()` |
| `category_name` | `varchar(255)` | NOT NULL                        |
| `parent_name`   | `varchar(255)` |                                 |

### products

| Column        | Type                       | Constraints                     |
| ------------- | -------------------------- | ------------------------------- |
| `product_id`  | `uuid`                     | PK, default `gen_random_uuid()` |
| `category_id` | `uuid`                     | FK → `categories.category_id`   |
| `brand`       | `varchar(255)`             |                                 |
| `unit_label`  | `varchar(100)`             |                                 |
| `unit_size`   | `varchar(50)`              |                                 |
| `barcode`     | `varchar(50)`              | Partial index (WHERE NOT NULL)  |
| `is_active`   | `boolean`                  | NOT NULL, default `true`        |
| `created_at`  | `timestamp with time zone` | NOT NULL, default `now()`       |
| `updated_at`  | `timestamp with time zone` | NOT NULL, default `now()`       |

### supermarkets

| Column           | Type                       | Constraints                     |
| ---------------- | -------------------------- | ------------------------------- |
| `supermarket_id` | `uuid`                     | PK, default `gen_random_uuid()` |
| `name`           | `varchar(255)`             | NOT NULL                        |
| `website_url`    | `text`                     |                                 |
| `is_active`      | `boolean`                  | NOT NULL, default `true`        |
| `created_at`     | `timestamp with time zone` | NOT NULL, default `now()`       |
| `updated_at`     | `timestamp with time zone` | NOT NULL, default `now()`       |

### stores

| Column           | Type                       | Constraints                                  |
| ---------------- | -------------------------- | -------------------------------------------- |
| `store_id`       | `uuid`                     | PK, default `gen_random_uuid()`              |
| `supermarket_id` | `uuid`                     | FK → `supermarkets.supermarket_id`, NOT NULL |
| `name`           | `varchar(255)`             | NOT NULL                                     |
| `address`        | `text`                     |                                              |
| `lat`            | `double precision`         |                                              |
| `lon`            | `double precision`         |                                              |
| `is_active`      | `boolean`                  | NOT NULL, default `true`                     |
| `created_at`     | `timestamp with time zone` | NOT NULL, default `now()`                    |
| `updated_at`     | `timestamp with time zone` | NOT NULL, default `now()`                    |

### product_listings

| Column               | Type                       | Constraints                                  |
| -------------------- | -------------------------- | -------------------------------------------- |
| `product_listing_id` | `uuid`                     | PK, default `gen_random_uuid()`              |
| `product_id`         | `uuid`                     | FK → `products.product_id`, NOT NULL         |
| `supermarket_id`     | `uuid`                     | FK → `supermarkets.supermarket_id`, NOT NULL |
| `retailer_sku`       | `varchar(255)`             |                                              |
| `source_url`         | `text`                     |                                              |
| `barcode`            | `varchar(50)`              | Partial index (WHERE NOT NULL)               |
| `pack_size`          | `varchar(50)`              |                                              |
| `pack_unit`          | `varchar(50)`              |                                              |
| `is_active`          | `boolean`                  | NOT NULL, default `true`                     |
| `created_at`         | `timestamp with time zone` | NOT NULL, default `now()`                    |
| `updated_at`         | `timestamp with time zone` | NOT NULL, default `now()`                    |

### current_prices

| Column               | Type                       | Constraints                                                  |
| -------------------- | -------------------------- | ------------------------------------------------------------ |
| `current_price_id`   | `uuid`                     | PK, default `gen_random_uuid()`                              |
| `product_listing_id` | `uuid`                     | FK → `product_listings.product_listing_id`, NOT NULL, UNIQUE |
| `price`              | `numeric(10,2)`            | NOT NULL                                                     |
| `unit_price`         | `numeric(10,4)`            |                                                              |
| `unit_price_unit`    | `varchar(20)`              |                                                              |
| `currency`           | `varchar(3)`               | NOT NULL, default `MYR`                                      |
| `observed_at`        | `timestamp with time zone` | NOT NULL                                                     |
| `updated_at`         | `timestamp with time zone` | NOT NULL, default `now()`                                    |

### price_histories

| Column               | Type                       | Constraints                                          |
| -------------------- | -------------------------- | ---------------------------------------------------- |
| `price_history_id`   | `uuid`                     | PK, default `gen_random_uuid()`                      |
| `product_listing_id` | `uuid`                     | FK → `product_listings.product_listing_id`, NOT NULL |
| `price`              | `numeric(10,2)`            | NOT NULL                                             |
| `unit_price`         | `numeric(10,4)`            |                                                      |
| `unit_price_unit`    | `varchar(20)`              |                                                      |
| `currency`           | `varchar(3)`               | NOT NULL, default `MYR`                              |
| `observed_at`        | `timestamp with time zone` | NOT NULL                                             |
| `source`             | `varchar(50)`              | NOT NULL                                             |
| `source_batch_id`    | `varchar(255)`             |                                                      |

**Index**: `(product_listing_id, observed_at)` for time-series queries.

### price_predictions

| Column                | Type                       | Constraints                          |
| --------------------- | -------------------------- | ------------------------------------ |
| `price_prediction_id` | `uuid`                     | PK, default `gen_random_uuid()`      |
| `product_id`          | `uuid`                     | FK → `products.product_id`, NOT NULL |
| `horizon_days`        | `integer`                  | NOT NULL                             |
| `predicted_at`        | `timestamp with time zone` | NOT NULL                             |
| `target_date`         | `date`                     | NOT NULL                             |
| `yhat`                | `numeric(10,4)`            | NOT NULL                             |
| `yhat_lower`          | `numeric(10,4)`            |                                      |
| `yhat_upper`          | `numeric(10,4)`            |                                      |
| `base_price`          | `numeric(10,4)`            | NOT NULL                             |
| `pct_change`          | `numeric(7,4)`             | NOT NULL                             |
| `pct_change_lower`    | `numeric(7,4)`             |                                      |
| `pct_change_upper`    | `numeric(7,4)`             |                                      |
| `model_name`          | `varchar(100)`             | NOT NULL                             |
| `model_version`       | `varchar(50)`              | NOT NULL                             |
| `dataset_version`     | `varchar(100)`             |                                      |

### carts

| Column       | Type                       | Constraints                     |
| ------------ | -------------------------- | ------------------------------- |
| `cart_id`    | `uuid`                     | PK, default `gen_random_uuid()` |
| `user_id`    | `uuid`                     | FK → `users.user_id`, NOT NULL  |
| `name`       | `varchar(255)`             | NOT NULL                        |
| `status`     | `varchar(20)`              | NOT NULL, default `active`      |
| `created_at` | `timestamp with time zone` | NOT NULL, default `now()`       |
| `updated_at` | `timestamp with time zone` | NOT NULL, default `now()`       |

### cart_items

| Column         | Type                       | Constraints                          |
| -------------- | -------------------------- | ------------------------------------ |
| `cart_item_id` | `uuid`                     | PK, default `gen_random_uuid()`      |
| `cart_id`      | `uuid`                     | FK → `carts.cart_id`, NOT NULL       |
| `product_id`   | `uuid`                     | FK → `products.product_id`, NOT NULL |
| `quantity`     | `integer`                  | NOT NULL, default `1`                |
| `created_at`   | `timestamp with time zone` | NOT NULL, default `now()`            |
| `updated_at`   | `timestamp with time zone` | NOT NULL, default `now()`            |

### alert_rules

| Column             | Type                                      | Constraints                          |
| ------------------ | ----------------------------------------- | ------------------------------------ |
| `alert_rule_id`    | `uuid`                                    | PK, default `gen_random_uuid()`      |
| `user_id`          | `uuid`                                    | FK → `users.user_id`, NOT NULL       |
| `product_id`       | `uuid`                                    | FK → `products.product_id`, NOT NULL |
| `target_price`     | `numeric(10,2)`                           | NOT NULL                             |
| `direction`        | `alert_direction` enum (`above`, `below`) | NOT NULL                             |
| `cooldown_minutes` | `integer`                                 | NOT NULL, default `1440`             |
| `is_active`        | `boolean`                                 | NOT NULL, default `true`             |
| `created_at`       | `timestamp with time zone`                | NOT NULL, default `now()`            |
| `updated_at`       | `timestamp with time zone`                | NOT NULL, default `now()`            |

### alert_events

| Column           | Type                       | Constraints                                |
| ---------------- | -------------------------- | ------------------------------------------ |
| `alert_event_id` | `uuid`                     | PK, default `gen_random_uuid()`            |
| `alert_rule_id`  | `uuid`                     | FK → `alert_rules.alert_rule_id`, NOT NULL |
| `observed_price` | `numeric(10,2)`            | NOT NULL                                   |
| `triggered_at`   | `timestamp with time zone` | NOT NULL                                   |
| `status`         | `varchar(20)`              | NOT NULL                                   |
| `error_code`     | `varchar(50)`              |                                            |
| `payload_ref`    | `text`                     |                                            |

### spending_transactions

| Column                    | Type                       | Constraints                     |
| ------------------------- | -------------------------- | ------------------------------- |
| `spending_transaction_id` | `uuid`                     | PK, default `gen_random_uuid()` |
| `user_id`                 | `uuid`                     | FK → `users.user_id`, NOT NULL  |
| `store_id`                | `uuid`                     | FK → `stores.store_id`          |
| `occurred_at`             | `timestamp with time zone` | NOT NULL                        |
| `total_amount`            | `numeric(10,2)`            | NOT NULL                        |
| `currency`                | `varchar(3)`               | NOT NULL, default `MYR`         |
| `source`                  | `varchar(50)`              | NOT NULL                        |
| `created_at`              | `timestamp with time zone` | NOT NULL, default `now()`       |

### spending_items

| Column                    | Type            | Constraints                                                    |
| ------------------------- | --------------- | -------------------------------------------------------------- |
| `spending_item_id`        | `uuid`          | PK, default `gen_random_uuid()`                                |
| `spending_transaction_id` | `uuid`          | FK → `spending_transactions.spending_transaction_id`, NOT NULL |
| `product_id`              | `uuid`          | FK → `products.product_id`                                     |
| `quantity`                | `numeric(10,3)` | NOT NULL                                                       |
| `unit_price`              | `numeric(10,2)` | NOT NULL                                                       |
| `line_total`              | `numeric(10,2)` | NOT NULL                                                       |

### aid_programs

| Column           | Type                       | Constraints                     |
| ---------------- | -------------------------- | ------------------------------- |
| `aid_program_id` | `uuid`                     | PK, default `gen_random_uuid()` |
| `name`           | `varchar(255)`             | NOT NULL                        |
| `description`    | `text`                     |                                 |
| `created_at`     | `timestamp with time zone` | NOT NULL, default `now()`       |

### aid_product_eligibility

| Column                       | Type                       | Constraints                                  |
| ---------------------------- | -------------------------- | -------------------------------------------- |
| `aid_product_eligibility_id` | `uuid`                     | PK, default `gen_random_uuid()`              |
| `aid_program_id`             | `uuid`                     | FK → `aid_programs.aid_program_id`, NOT NULL |
| `product_id`                 | `uuid`                     | FK → `products.product_id`, NOT NULL         |
| `eligible`                   | `boolean`                  | NOT NULL, default `true`                     |
| `effective_from`             | `date`                     |                                              |
| `effective_to`               | `date`                     |                                              |
| `source`                     | `varchar(100)`             |                                              |
| `updated_at`                 | `timestamp with time zone` | NOT NULL, default `now()`                    |

### aid_supermarket_eligibility

| Column                           | Type                       | Constraints                                  |
| -------------------------------- | -------------------------- | -------------------------------------------- |
| `aid_supermarket_eligibility_id` | `uuid`                     | PK, default `gen_random_uuid()`              |
| `aid_program_id`                 | `uuid`                     | FK → `aid_programs.aid_program_id`, NOT NULL |
| `supermarket_id`                 | `uuid`                     | FK → `supermarkets.supermarket_id`, NOT NULL |
| `eligible`                       | `boolean`                  | NOT NULL, default `true`                     |
| `effective_from`                 | `date`                     |                                              |
| `effective_to`                   | `date`                     |                                              |
| `source`                         | `varchar(100)`             |                                              |
| `updated_at`                     | `timestamp with time zone` | NOT NULL, default `now()`                    |

### job_runs

| Column           | Type                                                            | Constraints                     |
| ---------------- | --------------------------------------------------------------- | ------------------------------- |
| `job_run_id`     | `uuid`                                                          | PK, default `gen_random_uuid()` |
| `user_id`        | `uuid`                                                          | FK → `users.user_id`            |
| `job_name`       | `varchar(255)`                                                  | NOT NULL                        |
| `job_type`       | `varchar(50)`                                                   | NOT NULL                        |
| `trigger_type`   | `varchar(50)`                                                   | NOT NULL                        |
| `queue_name`     | `varchar(100)`                                                  | NOT NULL                        |
| `attempt_number` | `integer`                                                       | NOT NULL, default `1`           |
| `status`         | `job_status` enum (`pending`, `running`, `completed`, `failed`) | NOT NULL, default `pending`     |
| `started_at`     | `timestamp with time zone`                                      |                                 |
| `finished_at`    | `timestamp with time zone`                                      |                                 |
| `duration_ms`    | `integer`                                                       |                                 |
| `error_summary`  | `text`                                                          |                                 |
| `error_stack`    | `text`                                                          |                                 |
| `created_at`     | `timestamp with time zone`                                      | NOT NULL, default `now()`       |

### opendosm_imports

| Column               | Type                                                                  | Constraints                     |
| -------------------- | --------------------------------------------------------------------- | ------------------------------- |
| `opendosm_import_id` | `uuid`                                                                | PK, default `gen_random_uuid()` |
| `job_run_id`         | `uuid`                                                                | FK → `job_runs.job_run_id`      |
| `user_id`            | `uuid`                                                                | FK → `users.user_id`, NOT NULL  |
| `file_path`          | `text`                                                                | NOT NULL                        |
| `file_name`          | `varchar(255)`                                                        | NOT NULL                        |
| `dataset_version`    | `varchar(100)`                                                        |                                 |
| `status`             | `import_status` enum (`pending`, `processing`, `completed`, `failed`) | NOT NULL, default `pending`     |
| `rows_read`          | `integer`                                                             |                                 |
| `rows_loaded`        | `integer`                                                             |                                 |
| `rows_rejected`      | `integer`                                                             |                                 |
| `uploaded_at`        | `timestamp with time zone`                                            | NOT NULL, default `now()`       |
| `started_at`         | `timestamp with time zone`                                            |                                 |
| `finished_at`        | `timestamp with time zone`                                            |                                 |
| `error_summary`      | `text`                                                                |                                 |
| `created_at`         | `timestamp with time zone`                                            | NOT NULL, default `now()`       |

### opendosm_items

| Column          | Type                       | Constraints                     |
| --------------- | -------------------------- | ------------------------------- |
| `item_id`       | `uuid`                     | PK, default `gen_random_uuid()` |
| `item_code`     | `varchar(20)`              | NOT NULL, UNIQUE                |
| `item`          | `text`                     | NOT NULL (Malay name)           |
| `unit`          | `varchar(50)`              |                                 |
| `item_group`    | `varchar(100)`             |                                 |
| `item_category` | `varchar(100)`             |                                 |
| `created_at`    | `timestamp with time zone` | NOT NULL, default `now()`       |
| `updated_at`    | `timestamp with time zone` | NOT NULL, default `now()`       |

**Indexes**: `item_code` (unique)

### opendosm_prices

| Column            | Type                       | Constraints                                |
| ----------------- | -------------------------- | ------------------------------------------ |
| `price_id`        | `uuid`                     | PK, default `gen_random_uuid()`            |
| `item_code`       | `varchar(20)`              | FK → `opendosm_items.item_code`, NOT NULL  |
| `date`            | `date`                     | NOT NULL                                   |
| `price`           | `numeric(10,2)`            | NOT NULL                                   |
| `source_batch_id` | `uuid`                     | FK → `opendosm_imports.opendosm_import_id` |
| `created_at`      | `timestamp with time zone` | NOT NULL, default `now()`                  |

**Indexes**: `(item_code, date)`, `source_batch_id`

### product_opendosm_mappings

| Column       | Type                       | Constraints                               |
| ------------ | -------------------------- | ----------------------------------------- |
| `mapping_id` | `uuid`                     | PK, default `gen_random_uuid()`           |
| `product_id` | `uuid`                     | FK → `products.product_id`, NOT NULL      |
| `item_code`  | `varchar(20)`              | FK → `opendosm_items.item_code`, NOT NULL |
| `confidence` | `numeric(3,2)`             |                                           |
| `mapped_by`  | `varchar(50)`              |                                           |
| `created_at` | `timestamp with time zone` | NOT NULL, default `now()`                 |

**Unique constraint**: `(product_id, item_code)`

### discovered_products

| Column                  | Type                       | Constraints                                  |
| ----------------------- | -------------------------- | -------------------------------------------- |
| `discovered_product_id` | `uuid`                     | PK, default `gen_random_uuid()`              |
| `supermarket_id`        | `uuid`                     | FK → `supermarkets.supermarket_id`, NOT NULL |
| `retailer_sku`          | `varchar(255)`             | NOT NULL                                     |
| `raw_name`              | `text`                     | NOT NULL                                     |
| `raw_price`             | `numeric(10,2)`            |                                              |
| `raw_unit`              | `varchar(100)`             |                                              |
| `raw_image_url`         | `text`                     |                                              |
| `raw_category`          | `varchar(255)`             |                                              |
| `barcode`               | `varchar(50)`              | Partial index (WHERE NOT NULL)               |
| `source_url`            | `text`                     |                                              |
| `status`                | `varchar(20)`              | NOT NULL, default `pending`                  |
| `match_candidate`       | `text`                     |                                              |
| `created_at`            | `timestamp with time zone` | NOT NULL, default `now()`                    |
| `updated_at`            | `timestamp with time zone` | NOT NULL, default `now()`                    |

**Unique constraint**: `(supermarket_id, retailer_sku)`
**Index**: `idx_discovered_products_barcode` (partial, WHERE barcode IS NOT NULL)

## Migration Workflow

1. **Modify schema** — edit the relevant file in `apps/api/src/database/schema/`
2. **Generate migration** — `pnpm --filter @valuetrack/api run db:generate`
3. **Review SQL** — check the generated file in `apps/api/src/database/migrations/`
4. **Apply migration** — `pnpm --filter @valuetrack/api run db:migrate`
5. **Commit** both schema changes and migration files

For rapid development iteration: `pnpm --filter @valuetrack/api run db:push` (pushes schema directly, no migration file).
