# OpenDOSM PriceCatcher Import Data Flow & Pipeline

> **Scope:** End-to-end data flow from Malaysia's Department of Statistics (DOSM) Parquet files — `lookup_item.parquet` and `pricecatcher_YYYY-MM.parquet` — through translation, fuzzy matching, admin review, and into the canonical `products` + `price_histories` tables.

---

## Table of Contents

1. [High-Level Pipeline Overview](#1-high-level-pipeline-overview)
2. [Data Source: OpenDOSM PriceCatcher](#2-data-source-opendosm-pricecatcher)
3. [Database Tables & Schema](#3-database-tables--schema)
   - [Core Table Usage](#core-table-usage) — `opendosm_items`, `product_opendosm_mappings`, `opendosm_imports`, `product_listings`, `price_histories`
4. [Pipeline Stages (Detailed)](#4-pipeline-stages-detailed)
5. [Parquet File Structures & Relationship](#5-parquet-file-structures--relationship)
6. [Fuzzy Matching & Translation](#6-fuzzy-matching--translation)
7. [Admin Review Workflow](#7-admin-review-workflow)
8. [Price Import & Persistence](#8-price-import--persistence)
9. [State Transitions & Lifecycle](#9-state-transitions--lifecycle)
10. [Data Flow Diagrams](#10-data-flow-diagrams)

---

## 1. High-Level Pipeline Overview

The OpenDOSM import pipeline transforms Malaysian government price survey data into the same canonical price history used by the web scraping pipeline. It is a **3-step process** with an admin review gate:

```
┌──────────────────┐    ┌──────────────────┐    ┌─────────────────┐    ┌──────────────────┐
│  Step 1: Upload  │    │  Step 2: Translate│    │  Step 3: Import │    │  Canonical       │
│  lookup_item     │───▶│  & Fuzzy Match   │───▶│  pricecatcher   │───▶│  price_histories  │
│  .parquet        │    │  (Gemini + trgm) │    │  .parquet       │    │  (unified)        │
└──────────────────┘    └──────────────────┘    └─────────────────┘    └──────────────────┘
         │                      │                        │
         ▼                      ▼                        ▼
  ┌──────────────┐     ┌────────────────────┐    ┌──────────────────┐
  │ opendosm_    │     │ product_opendosm_  │    │  product_        │
  │ items        │     │ mappings           │    │  listings        │
  │ (756 items)  │     │ (approved/pending) │    │  (opendosm-NNN)  │
  └──────────────┘     └────────────────────┘    └──────────────────┘
                               │
                               ▼
                       ┌────────────────┐
                       │  Admin Review  │
                       │  (approve/     │
                       │   reject)      │
                       └────────────────┘
```

### Role & Importance

OpenDOSM PriceCatcher is Malaysia's official consumer price survey covering **756 essential goods** tracked across thousands of retail premises nationwide. It provides:

| Aspect                | Web Scraping Pipeline               | OpenDOSM Pipeline                     |
| --------------------- | ----------------------------------- | ------------------------------------- |
| **Data source**       | 4 supermarket websites              | Government price survey               |
| **Coverage**          | ~17,100 SKUs at 4 chains            | 756 items at 2,000+ premises          |
| **Frequency**         | On-demand (manual trigger)          | Monthly Parquet file releases         |
| **History depth**     | Since scraping began                | Jan 2022 – present (~50 files)        |
| **Volume per file**   | N/A                                 | ~150K–200K rows per month             |
| **Language**          | English product names               | Malay product names → translated      |
| **Matching**          | Barcode → SKU → fuzzy name          | Translate → fuzzy name only           |
| **Price destination** | `price_histories` (source='scrape') | `price_histories` (source='opendosm') |

Both pipelines write to the **same `price_histories` table**, enabling unified price charts, analytics, and ML forecasting across government and retailer data.

---

## 2. Data Source: OpenDOSM PriceCatcher

### What is PriceCatcher?

PriceCatcher is a public dataset published by Malaysia's Department of Statistics (DOSM) at [open.dosm.gov.my](https://open.dosm.gov.my). It contains daily retail prices of essential goods collected by government surveyors at physical retail premises across Malaysia.

### Files Published

| File                           | Format                  | Size      | Contents                     | Update Frequency        |
| ------------------------------ | ----------------------- | --------- | ---------------------------- | ----------------------- |
| `lookup_item.parquet`          | Apache Parquet (Brotli) | ~50 KB    | Product catalog (~756 items) | Static (rarely updated) |
| `pricecatcher_YYYY-MM.parquet` | Apache Parquet (Brotli) | 30–100 MB | Monthly price observations   | Monthly                 |

### Parquet Reading Library

**Library:** `hyparquet` v1.25.1 + `hyparquet-compressors` v1.1.1

| Aspect             | Detail                                                                                   |
| ------------------ | ---------------------------------------------------------------------------------------- |
| **Why hyparquet?** | Pure JS, supports Brotli compression (required by OpenDOSM files)                        |
| **ESM workaround** | Both are ESM-only; NestJS compiles to CJS; solved via `Function('return import(...)')()` |
| **Streaming**      | Uses `AsyncBuffer` with byte-range reads for large files                                 |
| **Batch size**     | pricecatcher parsed in 1,000-row batches (streaming generator)                           |
| **lookup_item**    | Loaded entirely into memory (~756 rows)                                                  |

---

## 3. Database Tables & Schema

### Entity-Relationship Diagram

```mermaid
erDiagram
    opendosm_items ||--o{ product_opendosm_mappings : "mapped to"
    opendosm_items ||--o{ opendosm_prices : "raw prices"
    products ||--o{ product_opendosm_mappings : "matched from"
    products ||--o{ product_listings : "sold as"
    supermarkets ||--o{ product_listings : "listed at"
    product_listings ||--o{ price_histories : "price over time"
    opendosm_imports ||--|| job_runs : "tracked by"

    opendosm_items {
        uuid opendosm_item_id PK
        varchar item_code UK "Unique, e.g. '1'...'756'"
        varchar item "Malay product name"
        varchar unit "e.g. '1 kg', '1 biji'"
        varchar item_group "Broad category (Malay)"
        varchar item_category "Sub-category (Malay)"
        varchar translated_name "English (Gemini LLM)"
        timestamp created_at
        timestamp updated_at
    }

    product_opendosm_mappings {
        uuid mapping_id PK
        uuid product_id FK
        varchar item_code FK
        numeric confidence "0.80 or 0.45 (bucket)"
        varchar status "approved|pending_review|rejected"
        varchar translated_name "Denormalized"
        numeric price_deviation_pct "Future feature"
        text admin_notes
        varchar mapped_by "auto or admin UUID"
        timestamp created_at
    }

    opendosm_prices {
        uuid opendosm_price_id PK
        varchar item_code FK
        date date
        numeric price
        varchar source_batch_id "e.g. opendosm-2024-01"
        timestamp loaded_at
    }

    opendosm_imports {
        uuid opendosm_import_id PK
        uuid job_run_id FK
        uuid user_id FK
        text file_path
        varchar file_name
        varchar dataset_version
        enum status "pending|processing|completed|failed"
        integer rows_read
        integer rows_loaded
        integer rows_rejected
        timestamp uploaded_at
        timestamp started_at
        timestamp finished_at
        text error_summary
    }

    products {
        uuid product_id PK
        varchar name
        varchar brand
        varchar barcode
        tsvector search_vector
    }

    supermarkets {
        uuid supermarket_id PK
        varchar name "OpenDOSM (DOSM)"
    }

    product_listings {
        uuid product_listing_id PK
        uuid product_id FK
        uuid supermarket_id FK
        varchar retailer_sku "opendosm-NNN"
        boolean is_active
    }

    price_histories {
        uuid price_history_id PK
        uuid product_listing_id FK
        numeric price
        varchar currency "MYR"
        timestamp observed_at
        varchar source "opendosm"
        varchar source_batch_id "opendosm-YYYY-MM"
    }

    job_runs {
        uuid job_run_id PK
        varchar job_type "import"
        enum status "pending|running|completed|failed"
        timestamp started_at
        timestamp finished_at
    }
```

### Table Purposes Summary

| Table                       | Role                                                                            | Write Frequency                           |
| --------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------- |
| `opendosm_items`            | Product catalog from `lookup_item.parquet` (~756 items, Malay names)            | Once (upsert on re-upload)                |
| `product_opendosm_mappings` | Links `opendosm_items.item_code` → `products.product_id` via fuzzy match        | Once per matching run + admin review      |
| `opendosm_prices`           | Raw price archive (NOT currently used by pipeline)                              | Reserved for future use                   |
| `opendosm_imports`          | Tracks each pricecatcher file upload + processing status                        | Per file upload                           |
| `product_listings`          | Junction: creates `opendosm-{itemCode}` SKU under "OpenDOSM (DOSM)" supermarket | Lazily on first price import              |
| `price_histories`           | Destination for all prices (source=`'opendosm'`, batch=`'opendosm-YYYY-MM'`)    | Per pricecatcher import (~150K–200K rows) |
| `job_runs`                  | BullMQ job lifecycle audit                                                      | Per import job                            |

### Core Table Usage

#### `opendosm_items` — Government Product Catalog (Malay)

The `opendosm_items` table is a **local mirror of OpenDOSM's `lookup_item.parquet`** file. It stores the ~756 essential goods tracked by Malaysia's Department of Statistics, with their original Malay names and an English translation column populated by Gemini.

**When is it written to?**

Only during **Step 1 (Upload lookup_item.parquet)** via a batch UPSERT:

```
UPSERT opendosm_items
ON CONFLICT (item_code) DO UPDATE
SET item, unit, item_group, item_category, updated_at
```

- **Idempotent:** Re-uploading the same file safely updates existing rows
- **`translated_name`** is written later during Step 2 by the translation service (Gemini 2.5 Flash Lite)
- `item_code` is the **join key** that links to every `pricecatcher_YYYY-MM.parquet` file

**How is it read?**

| Consumer                        | Purpose                                                                                                         |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **PricecatcherMatchingService** | Reads items WHERE `translated_name IS NULL` to batch-translate via Gemini                                       |
| **PricecatcherMatchingService** | Reads all items (with translated names) to run pg_trgm fuzzy matching against `products.name`                   |
| **Admin mappings API**          | JOINed with `product_opendosm_mappings` to display Malay name, unit, and category alongside the matched product |
| **Price import worker**         | JOINed via `item_code` to resolve which canonical product a pricecatcher row maps to                            |

**Row lifecycle:** Once inserted, rows are rarely deleted. The catalog is essentially static (~756 items since 2022), with the only ongoing mutation being translation updates.

---

#### `product_opendosm_mappings` — Fuzzy Match Bridge Table

The `product_opendosm_mappings` table is the **heart of the OpenDOSM import pipeline**. It records the fuzzy match between a government item (by `item_code`) and a canonical product (by `product_id`), along with the confidence level and approval status.

**When are rows created?**

Only during **Step 2 (Translate & Fuzzy Match)**, via UPSERT on the unique constraint `(product_id, item_code)`:

| Scenario                   | `confidence` | `status`         | `mapped_by` | Count                           |
| -------------------------- | ------------ | ---------------- | ----------- | ------------------------------- |
| pg_trgm similarity ≥ 0.6   | `0.80`       | `approved`       | `auto`      | ~96 items                       |
| pg_trgm similarity 0.3–0.6 | `0.45`       | `pending_review` | `auto`      | ~419 items                      |
| pg_trgm similarity < 0.3   | —            | —                | —           | ~241 items (no mapping created) |

> **Note:** The `confidence` column stores a **hardcoded bucket value** (0.80 or 0.45), not the actual similarity score. This is a design choice for simplified querying.

**How does it gate the price import?**

```mermaid
flowchart LR
    PC["pricecatcher row<br/>item_code=42, price=4.20"] --> LOOKUP["Lookup item_code=42<br/>in approved mappings"]
    LOOKUP --> CHECK{Mapping<br/>status?}
    CHECK -->|"approved"| IMPORT["Import price →<br/>price_histories"]
    CHECK -->|"pending_review"| SKIP1["❌ Skip row"]
    CHECK -->|"rejected"| SKIP2["❌ Skip row"]
    CHECK -->|"no mapping"| SKIP3["❌ Skip row"]

    style IMPORT fill:#51cf66,color:#fff
    style SKIP1 fill:#ffd43b,color:#000
    style SKIP2 fill:#ff6b6b,color:#fff
    style SKIP3 fill:#ff6b6b,color:#fff
```

Only **approved** mappings are loaded into an in-memory `Map<itemCode, productId>` at the start of each pricecatcher import. Rows with `pending_review` or `rejected` mappings are silently skipped — they contribute to the `rowsRejected` counter in `opendosm_imports`.

**Admin mutation:**

- `PATCH /imports/opendosm/mappings/:id` updates `status` and `mapped_by` (set to admin's user ID)
- Approving a pending mapping **unlocks** that item's prices for future pricecatcher imports

---

#### `opendosm_imports` — Import Job Tracker

The `opendosm_imports` table tracks each pricecatcher file upload and its processing lifecycle. Every `POST /imports/opendosm/pricecatcher` request creates one row.

**Key columns and their purpose:**

| Column                    | Purpose                                                         |
| ------------------------- | --------------------------------------------------------------- |
| `file_name` / `file_path` | Original filename + disk path for debugging                     |
| `dataset_version`         | Optional version tag (e.g., `"2024-01"`) for organizing imports |
| `status`                  | `pending` → `processing` → `completed` / `failed`               |
| `rows_read`               | Total rows parsed from Parquet file                             |
| `rows_loaded`             | Rows successfully inserted into `price_histories`               |
| `rows_rejected`           | Rows skipped (no approved mapping, invalid data)                |
| `error_summary`           | Error message if `status='failed'`                              |

**Progress tracking:** `rows_read`, `rows_loaded`, and `rows_rejected` are updated **per 1,000-row batch** during streaming import, giving real-time progress visibility.

---

#### `product_listings` — Shared Junction Table (OpenDOSM Usage)

The OpenDOSM pipeline reuses the **same `product_listings` table** as the scraping pipeline. This enables unified price comparison across both data sources.

**How are OpenDOSM listings created?**

Via `findOrCreateForOpendosm()` — lazily created on the first price import for each approved mapping:

```
retailer_sku = "opendosm-{itemCode}"    e.g. "opendosm-42"
supermarket  = "OpenDOSM (DOSM)"        (virtual supermarket)
product_id   = from approved mapping
```

- **ON CONFLICT DO NOTHING** ensures concurrent imports don't create duplicates
- Once created, the listing is reused for all subsequent monthly imports
- The virtual supermarket **"OpenDOSM (DOSM)"** sits alongside real retailers (Jaya Grocer, Lotus, Mydin) in the `supermarkets` table

**Cross-pipeline comparison:** Because both scraped and OpenDOSM prices flow through `product_listings`, a query like "show me all prices for Product X" returns data from both sources:

```sql
SELECT s.name AS retailer, ph.price, ph.observed_at, ph.source
FROM price_histories ph
JOIN product_listings pl ON ph.product_listing_id = pl.product_listing_id
JOIN supermarkets s ON pl.supermarket_id = s.supermarket_id
WHERE pl.product_id = 'abc-123'
ORDER BY ph.observed_at;
```

Result:
| retailer | price | observed_at | source |
| --- | --- | --- | --- |
| Jaya Grocer | 4.50 | 2024-01-15 | scrape |
| Lotus | 4.20 | 2024-01-15 | scrape |
| OpenDOSM (DOSM) | 4.35 | 2024-01-15 | opendosm |

---

#### `price_histories` — Unified Price Time-Series

The `price_histories` table is the **final destination** for all imported prices. OpenDOSM prices are distinguished from scraped prices by the `source` and `source_batch_id` columns.

**OpenDOSM-specific columns:**

| Column            | Value for OpenDOSM                                | Value for Scraping               |
| ----------------- | ------------------------------------------------- | -------------------------------- |
| `source`          | `'opendosm'`                                      | `'scrape'`                       |
| `source_batch_id` | `'opendosm-YYYY-MM'` (e.g., `'opendosm-2024-01'`) | `'{adapter}-{date}-{timestamp}'` |
| `currency`        | `'MYR'`                                           | `'MYR'`                          |
| `observed_at`     | Date from pricecatcher row (`row.date`)           | `NOW()` at scrape time           |

**Dedup & resume via `source_batch_id`:**

- Before importing a pricecatcher file, the worker checks `COUNT(*) FROM price_histories WHERE source_batch_id = 'opendosm-2024-01'`
- If count > 0 → skip (already imported)
- If count = 0 → proceed with import
- This enables **crash recovery** (re-upload safely) and **duplicate prevention**

**Volume:** Each monthly pricecatcher file adds ~150K–200K rows. With ~50 monthly files (Jan 2022 – present), the OpenDOSM contribution alone is ~8.97M+ rows.

---

## 4. Pipeline Stages (Detailed)

### Overview: 3-Step Pipeline

```mermaid
flowchart TD
    subgraph "Step 1: Upload & Parse lookup_item"
        S1A["Admin uploads<br/>lookup_item.parquet"] --> S1B["Parse via hyparquet"]
        S1B --> S1C["Upsert ~756 items<br/>into opendosm_items"]
    end

    subgraph "Step 2: Translate & Match"
        S2A["Gemini 2.5 Flash Lite<br/>translates Malay → English"] --> S2B["pg_trgm fuzzy match<br/>against products.name"]
        S2B --> S2C{"Confidence?"}
        S2C -->|"≥ 0.6"| S2D["Auto-approved mapping"]
        S2C -->|"0.3 – 0.6"| S2E["Pending admin review"]
        S2C -->|"< 0.3"| S2F["Skipped (no mapping)"]
    end

    subgraph "Admin Review Gate"
        S2E --> ADMIN["Admin approves/rejects<br/>pending mappings"]
    end

    subgraph "Step 3: Import Prices"
        S3A["Admin uploads<br/>pricecatcher_YYYY-MM.parquet"] --> S3B["BullMQ queue<br/>(async processing)"]
        S3B --> S3C["Stream 1000-row batches"]
        S3C --> S3D["Join item_code → approved mappings"]
        S3D --> S3E["Find/create product_listing<br/>(opendosm-NNN)"]
        S3E --> S3F["INSERT price_histories<br/>(source='opendosm')"]
    end

    S1C --> S2A
    S2D --> S3D
    ADMIN -->|Approved| S3D

    style S2D fill:#51cf66,color:#fff
    style S2E fill:#ffd43b,color:#000
    style S2F fill:#ff6b6b,color:#fff
```

### Stage 1: Upload lookup_item.parquet (Synchronous)

```mermaid
sequenceDiagram
    actor Admin
    participant Controller as ImportsController
    participant Service as ImportsService
    participant Parser as ParquetParserService
    participant DB as opendosm_items table

    Admin->>Controller: POST /imports/opendosm/lookup-item<br/>multipart/form-data (file, ≤50MB)
    Controller->>Controller: Multer saves to<br/>uploads/opendosm/{uuid}.parquet
    Controller->>Service: uploadLookupItem(userId, file)
    Service->>Parser: parseLookupItem(filePath)
    Parser->>Parser: Load hyparquet (ESM import)<br/>Create AsyncBuffer<br/>Read all rows into memory
    Parser-->>Service: LookupItemRow[] (~756 rows)
    Service->>Service: Filter null item_code/item rows
    Service->>DB: UPSERT batch<br/>ON CONFLICT (item_code) DO UPDATE<br/>SET item, unit, item_group,<br/>item_category, updated_at
    DB-->>Service: {itemsUpserted: 756}
    Service-->>Admin: 200 OK {itemsUpserted: 756}
```

**File:** `apps/api/src/modules/imports/controllers/imports.controller.ts`

- **Endpoint:** `POST /api/v1/imports/opendosm/lookup-item`
- **Auth:** JWT + admin role
- **Upload limit:** 50 MB
- **Processing:** Synchronous (small file, completes in seconds)
- **Idempotent:** UPSERT on `item_code` — re-uploading safely updates existing rows

### Stage 2: Translate & Fuzzy Match

```mermaid
sequenceDiagram
    participant Service as PricecatcherMatchingService
    participant DB_Items as opendosm_items
    participant Gemini as Google Gemini 2.5<br/>Flash Lite API
    participant DB_Products as products (pg_trgm)
    participant DB_Mappings as product_opendosm_mappings

    Service->>DB_Items: SELECT all opendosm_items<br/>WHERE translated_name IS NULL
    DB_Items-->>Service: ~419 untranslated items

    loop Batches of 50 items
        Service->>Gemini: Translate Malay → English<br/>(15 RPM, 250K TPM limit)
        Gemini-->>Service: English translations
        Service->>DB_Items: UPDATE translated_name<br/>for each item
    end

    Service->>DB_Items: SELECT all opendosm_items<br/>(now with translated_name)
    DB_Items-->>Service: ~756 items

    loop Each translated item
        Service->>DB_Products: Query 1: similarity(name, ?) > 0.3<br/>ORDER BY similarity DESC LIMIT 5
        DB_Products-->>Service: Candidates (if any)

        alt No candidates (similarity < 0.3)
            Service->>Service: Skip — no mapping created
        else Has candidates
            Service->>DB_Products: Query 2: similarity(name, ?) > 0.6
            DB_Products-->>Service: High-confidence matches

            alt Best candidate in high-confidence set
                Service->>DB_Mappings: UPSERT mapping<br/>status='approved', confidence='0.80'
            else Best candidate NOT in high-confidence set
                Service->>DB_Mappings: UPSERT mapping<br/>status='pending_review', confidence='0.45'
            end
        end
    end
```

**File:** `apps/api/src/modules/imports/services/pricecatcher-matching.service.ts`

**Translation layer:**

- **Model:** Google Gemini 2.5 Flash Lite (free tier)
- **Rate limits:** 15 requests/minute, 250K tokens/minute
- **Batch size:** 50 items per API call
- **Retry:** Exponential backoff (2s → 4s → 8s) for 429/network errors
- **Fallback:** Original Malay text if translation fails unrecoverably

**Matching layer:**

- **Engine:** PostgreSQL `pg_trgm` extension (`similarity()` function)
- **No barcode or SKU matching** — purely name-based fuzzy matching using translated English names
- **Two-query pattern:** Repository doesn't return similarity scores directly, so two queries determine confidence

### Stage 3: Import pricecatcher_YYYY-MM.parquet (Asynchronous)

```mermaid
sequenceDiagram
    actor Admin
    participant Controller as ImportsController
    participant Service as ImportsService
    participant Queue as BullMQ (Redis)
    participant DB_Import as opendosm_imports
    participant DB_JobRun as job_runs

    Admin->>Controller: POST /imports/opendosm/pricecatcher<br/>multipart/form-data (file, ≤500MB)
    Controller->>Controller: Multer saves to<br/>uploads/opendosm/{uuid}.parquet
    Controller->>Service: uploadPricecatcher(userId, file, version?)
    Service->>DB_Import: INSERT opendosm_imports<br/>(status='pending', fileName, filePath)
    Service->>DB_JobRun: INSERT job_runs<br/>(jobType='import', status='pending')
    Service->>Queue: queue.add('opendosm-pricecatcher',<br/>{importId, userId, triggerType})
    Service-->>Admin: 202 Accepted<br/>{opendosmImportId, status:'pending'}

    Note over Queue: Worker picks up job asynchronously
```

**File:** `apps/api/src/modules/imports/controllers/imports.controller.ts`

- **Endpoint:** `POST /api/v1/imports/opendosm/pricecatcher`
- **Auth:** JWT + admin role
- **Upload limit:** 500 MB
- **Processing:** Asynchronous via BullMQ `import` queue
- **Returns immediately** with import ID for status polling

---

## 5. Parquet File Structures & Relationship

### lookup_item.parquet

The product catalog — a static reference file that defines all tracked items.

| Column          | Type   | Example                               | Description                          |
| --------------- | ------ | ------------------------------------- | ------------------------------------ |
| `item_code`     | Number | `1`, `2`, ..., `756`                  | Unique product identifier (join key) |
| `item`          | String | `"Beras Tempatan Biasa (Super Gred)"` | Product name in Malay                |
| `unit`          | String | `"1 kg"`, `"1 biji"`, `"100 g"`       | Unit of measure                      |
| `item_group`    | String | `"Bijirin, Roti dan Produk Bijirin"`  | Broad category (Malay)               |
| `item_category` | String | Subcategory text                      | Finer classification (Malay)         |

**~756 rows** after null filtering. Names are in Bahasa Malaysia.

### pricecatcher_YYYY-MM.parquet

Monthly price observations collected by government surveyors at retail premises.

| Column         | Type   | Example              | Description                   |
| -------------- | ------ | -------------------- | ----------------------------- |
| `date`         | String | `"2024-01-15"`       | Observation date (YYYY-MM-DD) |
| `premise_code` | Number | `1001`, `1002`       | Store/location identifier     |
| `item_code`    | Number | `1`, `2`, ..., `756` | FK to `lookup_item.item_code` |
| `price`        | Number | `3.50`, `12.99`      | Price in MYR                  |

**~150K–200K rows** per monthly file. Files available from January 2022 onward.

### How They Link Together

```mermaid
flowchart LR
    subgraph "lookup_item.parquet"
        LI["item_code: 42<br/>item: 'Susu pekat manis'<br/>unit: '500 g'<br/>item_group: 'Tenusu'<br/>item_category: '...'"]
    end

    subgraph "pricecatcher_2024-01.parquet"
        PC1["date: 2024-01-15<br/>premise_code: 1001<br/>item_code: 42<br/>price: 4.20"]
        PC2["date: 2024-01-15<br/>premise_code: 1002<br/>item_code: 42<br/>price: 4.50"]
        PC3["date: 2024-01-16<br/>premise_code: 1001<br/>item_code: 42<br/>price: 4.20"]
    end

    LI -->|"item_code = 42<br/>(join key)"| PC1
    LI -->|"item_code = 42"| PC2
    LI -->|"item_code = 42"| PC3
```

**Relationship:** `item_code` is the **join key** between the two files. Each `lookup_item` row defines a product, and each `pricecatcher` row is a price observation for that product at a specific premise on a specific date.

**Cardinality:** 1 lookup_item → many pricecatcher rows (1:N per month, per premise)

### Data Volume Example

```
lookup_item.parquet:     756 items
pricecatcher_2024-01:    ~180,000 rows  (756 items × ~238 premises × ~1 obs/day)
pricecatcher_2024-02:    ~165,000 rows
...
Total (2022–2026):       ~8.97M+ price observations
```

---

## 6. Fuzzy Matching & Translation

### Why Translation is Needed

OpenDOSM product names are in **Bahasa Malaysia** (Malay), while the canonical `products` table stores names in **English** (populated from English-language retailer websites). Direct fuzzy matching would fail because the languages are different:

```
OpenDOSM:  "Susu pekat manis"        ← Malay
Products:  "Sweetened Condensed Milk" ← English
pg_trgm:   similarity = 0.05         ← No match!

After translation:
Gemini:    "Sweetened Condensed Milk" ← Translated English
Products:  "Sweetened Condensed Milk"
pg_trgm:   similarity = 1.0          ← Perfect match!
```

### Translation Pipeline

```mermaid
flowchart TD
    A["opendosm_items<br/>(~756 items, Malay names)"] --> B{"translated_name<br/>IS NULL?"}
    B -->|"Yes (~419 items)"| C["Batch into groups of 50"]
    B -->|"No (~337 items)"| SKIP["Already translated"]

    C --> D["Google Gemini 2.5 Flash Lite<br/>API call: 'Translate to English'"]
    D --> E{"Response OK?"}
    E -->|"200"| F["Parse translations"]
    E -->|"429 Rate limit"| G["Exponential backoff<br/>2s → 4s → 8s"]
    G --> D
    E -->|"Network error"| H["Retry up to 3 times"]
    H --> D
    E -->|"Unrecoverable"| I["Fallback: use original Malay text"]

    F --> J["UPDATE opendosm_items<br/>SET translated_name = ?"]
    I --> J
```

### Three-Tier Confidence Matching

```mermaid
flowchart TD
    A["Translated English name<br/>e.g. 'Sweetened Condensed Milk'"] --> B["Query 1: pg_trgm<br/>similarity > 0.3<br/>LIMIT 5"]

    B --> C{Candidates<br/>found?}
    C -->|No| D["❌ SKIPPED<br/>No mapping created<br/>(~241 items)"]

    C -->|Yes| E["Best candidate identified"]
    E --> F["Query 2: pg_trgm<br/>similarity > 0.6"]
    F --> G{Best candidate<br/>in high-conf set?}

    G -->|Yes| H["✅ AUTO-APPROVED<br/>confidence = 0.80<br/>status = 'approved'<br/>(~96 items)"]
    G -->|No| I["⏳ PENDING REVIEW<br/>confidence = 0.45<br/>status = 'pending_review'<br/>(~419 items)"]

    style D fill:#ff6b6b,color:#fff
    style H fill:#51cf66,color:#fff
    style I fill:#ffd43b,color:#000
```

### Matching Thresholds

| Threshold          | Similarity Score | Result                                         | Count | Examples                     |
| ------------------ | ---------------- | ---------------------------------------------- | ----- | ---------------------------- |
| **Auto-approve**   | ≥ 0.6            | `status='approved'`, `confidence='0.80'`       | ~96   | Direct name matches          |
| **Pending review** | 0.3 – 0.6        | `status='pending_review'`, `confidence='0.45'` | ~419  | Partial/ambiguous matches    |
| **Skipped**        | < 0.3            | No mapping created                             | ~241  | Raw ingredients, cooked food |

**Examples of skipped items** (no match in canonical products):

- Chicken (`Ayam`), mutton (`Daging kambing`), eggs (`Telur ayam`)
- Cooked food: `Nasi goreng`, `Bihun goreng`, `Roti canai`
- Fresh produce: specific tropical fruits, vegetables

### Mapping Table Structure

Each mapping links one `item_code` to one `product_id`:

```mermaid
flowchart LR
    subgraph "opendosm_items"
        OI["item_code: '42'<br/>item: 'Susu pekat manis'<br/>translated_name: 'Sweetened Condensed Milk'"]
    end

    subgraph "product_opendosm_mappings"
        MAP["mapping_id: uuid<br/>product_id: abc-123<br/>item_code: '42'<br/>confidence: 0.80<br/>status: 'approved'<br/>mapped_by: 'auto'"]
    end

    subgraph "products"
        PROD["product_id: abc-123<br/>name: 'Sweetened Condensed Milk 500g'<br/>brand: 'F&N'"]
    end

    OI -->|"item_code"| MAP
    MAP -->|"product_id"| PROD
```

---

## 7. Admin Review Workflow

### API Endpoints

| Method | Endpoint                                                  | Action                               |
| ------ | --------------------------------------------------------- | ------------------------------------ |
| GET    | `/api/v1/imports/opendosm/mappings`                       | List mappings with status/pagination |
| GET    | `/api/v1/imports/opendosm/mappings?status=pending_review` | Filter to pending review queue       |
| PATCH  | `/api/v1/imports/opendosm/mappings/:id`                   | Approve/reject with optional notes   |
| GET    | `/api/v1/imports`                                         | List all import records              |
| GET    | `/api/v1/imports/:id`                                     | Get single import status             |
| PATCH  | `/api/v1/imports/:id`                                     | Update import metadata               |

All endpoints require **JWT authentication** + **admin role**.

### Review Flow

```mermaid
sequenceDiagram
    actor Admin
    participant API as ImportsController
    participant DB as product_opendosm_mappings

    Admin->>API: GET /imports/opendosm/mappings<br/>?status=pending_review&page=1&limit=20
    API->>DB: SELECT mappings<br/>JOIN opendosm_items (Malay name, unit)<br/>JOIN products (English name, brand)
    DB-->>API: Enriched mapping list
    API-->>Admin: Paginated list with:<br/>- Malay name, English translated name<br/>- Matched product name + brand<br/>- Confidence score, status

    Admin->>Admin: Reviews each mapping:<br/>"Susu pekat manis" ↔ "Sweetened Condensed Milk 500g"

    alt Approve
        Admin->>API: PATCH /mappings/:id<br/>{status: 'approved', adminNotes: '...'}
        API->>DB: UPDATE SET status='approved',<br/>mapped_by=adminUserId
    else Reject
        Admin->>API: PATCH /mappings/:id<br/>{status: 'rejected', adminNotes: 'Wrong product'}
        API->>DB: UPDATE SET status='rejected',<br/>mapped_by=adminUserId
    end
```

### What the Admin Sees

For each pending mapping:

| Field               | Value                               | Source                                 |
| ------------------- | ----------------------------------- | -------------------------------------- |
| Malay name          | "Susu pekat manis"                  | `opendosm_items.item`                  |
| English translation | "Sweetened Condensed Milk"          | `opendosm_items.translated_name`       |
| Unit                | "500 g"                             | `opendosm_items.unit`                  |
| Category            | "Tenusu"                            | `opendosm_items.item_group`            |
| Matched product     | "F&N Sweetened Condensed Milk 500g" | `products.name` + `products.brand`     |
| Confidence          | 0.45                                | `product_opendosm_mappings.confidence` |
| Status              | `pending_review`                    | `product_opendosm_mappings.status`     |

---

## 8. Price Import & Persistence

### Worker Processing Flow

```mermaid
sequenceDiagram
    participant Queue as BullMQ (Redis)
    participant Processor as OpendosmImportProcessor
    participant Service as ImportsService
    participant Parser as ParquetParserService
    participant DB_Import as opendosm_imports
    participant DB_Map as product_opendosm_mappings
    participant DB_List as product_listings
    participant DB_Price as price_histories

    Queue->>Processor: Job dequeued<br/>{importId}
    Processor->>Service: processImportJob(importId)

    Service->>DB_Import: Fetch import record
    Service->>DB_Import: UPDATE status='processing',<br/>started_at=NOW()

    Service->>Service: Extract batch ID from filename<br/>"pricecatcher_2024-01.parquet"<br/>→ "opendosm-2024-01"

    Service->>DB_Price: COUNT WHERE source_batch_id<br/>= 'opendosm-2024-01'

    alt Already imported
        Service->>DB_Import: UPDATE status='completed'<br/>(skip — resume protection)
    else New batch
        Service->>DB_Map: Load all approved mappings<br/>into in-memory Map<br/>{itemCode → productId}

        Service->>Parser: parsePricecatcher(filePath)

        loop 1000-row batches (streaming)
            Parser-->>Service: PricecatcherRow[1000]

            loop Each row in batch
                Service->>Service: Lookup itemCode in<br/>approved mappings Map

                alt No approved mapping
                    Service->>Service: rowsRejected++<br/>(skip row)
                else Has approved mapping
                    Service->>DB_List: findOrCreateForOpendosm(<br/>productId, supermarketId,<br/>itemCode)
                    Note over DB_List: Creates product_listing<br/>retailer_sku = "opendosm-42"<br/>under "OpenDOSM (DOSM)" supermarket<br/>ON CONFLICT DO NOTHING

                    Service->>Service: Build price row:<br/>{productListingId, price,<br/>currency:'MYR',<br/>observedAt: row.date,<br/>source: 'opendosm',<br/>sourceBatchId: 'opendosm-2024-01'}
                end
            end

            Service->>DB_Price: Batch INSERT<br/>price_histories rows
            Service->>DB_Import: UPDATE rowsRead,<br/>rowsLoaded, rowsRejected
        end

        Service->>DB_Import: UPDATE status='completed',<br/>finished_at=NOW()
    end
```

### Source Batch ID (Resume & Dedup)

The `source_batch_id` column enables **crash recovery** and **duplicate prevention**:

```mermaid
flowchart TD
    A["Admin uploads<br/>pricecatcher_2024-01.parquet"] --> B["Extract: '2024-01'<br/>Batch ID: 'opendosm-2024-01'"]
    B --> C["COUNT(*) FROM price_histories<br/>WHERE source_batch_id = 'opendosm-2024-01'"]
    C --> D{Count > 0?}
    D -->|Yes| E["SKIP import<br/>(already imported)"]
    D -->|No| F["IMPORT all rows<br/>with source_batch_id = 'opendosm-2024-01'"]

    style E fill:#ffd43b,color:#000
    style F fill:#51cf66,color:#fff
```

| Purpose                | Mechanism                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------- |
| **Prevent duplicates** | Check count before import; skip if already present                                        |
| **Crash recovery**     | If import fails mid-batch, re-upload re-imports cleanly                                   |
| **Data lineage**       | Every `price_histories` row traces back to its source file                                |
| **Batch deletion**     | `DELETE FROM price_histories WHERE source_batch_id = 'opendosm-2024-01'` cleans one month |

### Virtual Supermarket: "OpenDOSM (DOSM)"

All OpenDOSM prices are stored under a **virtual supermarket** to coexist with real retailer data:

```mermaid
flowchart TD
    subgraph "Supermarkets table"
        JG["Jaya Grocer"]
        LT["Lotus"]
        MD["Mydin"]
        AE["AEON"]
        OD["OpenDOSM (DOSM)<br/>website: open.dosm.gov.my"]
    end

    subgraph "Product Listings"
        JG --> JG_L["retailer_sku: 'jg-SKU123'"]
        LT --> LT_L["retailer_sku: 'lotus-SKU456'"]
        OD --> OD_L["retailer_sku: 'opendosm-42'"]
    end

    subgraph "Same price_histories table"
        JG_L --> PH1["source: 'scrape'"]
        LT_L --> PH2["source: 'scrape'"]
        OD_L --> PH3["source: 'opendosm'<br/>source_batch_id: 'opendosm-2024-01'"]
    end

    style OD fill:#4a9eff,color:#fff
    style OD_L fill:#4a9eff,color:#fff
    style PH3 fill:#4a9eff,color:#fff
```

- **Created lazily** on first price import via `findOrCreateForOpendosm()`
- **retailer_sku format:** `"opendosm-{itemCode}"` (e.g., `"opendosm-42"`)
- **Unique constraint** prevents duplicate listings per product + supermarket

---

## 9. State Transitions & Lifecycle

### Mapping Status

```mermaid
stateDiagram-v2
    [*] --> approved: Fuzzy match ≥ 0.6<br/>(auto-approved)
    [*] --> pending_review: Fuzzy match 0.3–0.6<br/>(needs admin)

    pending_review --> approved: Admin approves
    pending_review --> rejected: Admin rejects

    rejected --> pending_review: Admin reconsiders

    approved --> [*]: Mapping used<br/>in price imports
    rejected --> [*]: Prices never<br/>imported for this item

    note right of approved
        Prices flow into price_histories
        via approved mappings only.
    end note

    note right of pending_review
        ~419 items await review.
        Admin sees Malay name,
        English translation, and
        matched product name.
    end note
```

### Import Job Status

```mermaid
stateDiagram-v2
    [*] --> pending: File uploaded,<br/>BullMQ job enqueued

    pending --> processing: Worker starts<br/>processing
    processing --> completed: All batches<br/>imported
    processing --> failed: Error during<br/>import

    completed --> [*]
    failed --> [*]

    note right of processing
        Progress tracked:
        rowsRead, rowsLoaded,
        rowsRejected updated
        per 1000-row batch.
    end note
```

### Job Run Status (BullMQ lifecycle)

```mermaid
stateDiagram-v2
    [*] --> pending: Controller creates<br/>job_runs record

    pending --> running: Worker onActive hook
    running --> completed: Worker onCompleted
    running --> failed: Worker onFailed
    running --> stopped: Stale-job recovery<br/>(worker crash)

    completed --> [*]
    failed --> [*]
    stopped --> [*]
```

---

## 10. Data Flow Diagrams

### Complete End-to-End Pipeline

```mermaid
flowchart TB
    subgraph "External Source"
        DOSM["🏛️ OpenDOSM<br/>open.dosm.gov.my"]
        DOSM --> LI_FILE["📄 lookup_item.parquet<br/>(~756 items, Malay)"]
        DOSM --> PC_FILE["📄 pricecatcher_YYYY-MM.parquet<br/>(~150K–200K rows/month)"]
    end

    subgraph "Step 1: Catalog Upload (Sync)"
        LI_FILE -->|"POST /imports/opendosm/lookup-item"| UPLOAD1["Multer<br/>uploads/opendosm/"]
        UPLOAD1 --> PARSE1["hyparquet parser<br/>(Brotli decompression)"]
        PARSE1 --> UPSERT["UPSERT opendosm_items<br/>(~756 rows)"]
    end

    subgraph "Step 2: Translate & Match"
        UPSERT --> TRANSLATE["Google Gemini 2.5 Flash Lite<br/>Malay → English<br/>(batches of 50, 15 RPM)"]
        TRANSLATE --> FUZZY["pg_trgm fuzzy match<br/>against products.name"]

        FUZZY --> AUTO["✅ Auto-approved<br/>~96 mappings<br/>(similarity ≥ 0.6)"]
        FUZZY --> PENDING["⏳ Pending review<br/>~419 mappings<br/>(similarity 0.3–0.6)"]
        FUZZY --> SKIP["❌ Skipped<br/>~241 items<br/>(similarity < 0.3)"]

        PENDING -->|"Admin review"| APPROVED["Mapping approved"]
        PENDING -->|"Admin review"| REJECTED["Mapping rejected"]
    end

    subgraph "Step 3: Price Import (Async)"
        PC_FILE -->|"POST /imports/opendosm/pricecatcher"| UPLOAD2["Multer<br/>uploads/opendosm/"]
        UPLOAD2 --> ENQUEUE["BullMQ import queue<br/>(Redis)"]
        ENQUEUE --> WORKER["OpendosmImportProcessor"]
        WORKER --> RESUME{"Batch ID check:<br/>already imported?"}
        RESUME -->|"Yes"| SKIP_IMPORT["Skip (dedup)"]
        RESUME -->|"No"| STREAM["Stream parse<br/>1000-row batches"]
        STREAM --> LOOKUP["Lookup item_code<br/>in approved mappings"]
        LOOKUP --> FIND_LIST["Find/create<br/>product_listing<br/>(opendosm-NNN)"]
        FIND_LIST --> INSERT_PH["INSERT price_histories<br/>source='opendosm'"]
    end

    AUTO --> LOOKUP
    APPROVED --> LOOKUP

    subgraph "Unified Data Store"
        INSERT_PH --> PH["📈 price_histories<br/>(~8.97M+ records)<br/>source: 'opendosm' | 'scrape'"]
    end

    subgraph "Consumer APIs"
        PH --> CHARTS["📊 Price Charts"]
        PH --> ANALYTICS["📈 Analytics"]
        PH --> FORECAST["🤖 ML Forecasting"]
        PH --> COMPARE["💰 Price Comparison"]
    end

    style AUTO fill:#51cf66,color:#fff
    style PENDING fill:#ffd43b,color:#000
    style SKIP fill:#ff6b6b,color:#fff
    style REJECTED fill:#ff6b6b,color:#fff
    style PH fill:#4a9eff,color:#fff
```

### Table Write Operations by Pipeline Stage

| Pipeline Stage              | Tables Read                                               | Tables Written                                                     |
| --------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| **1. Upload lookup_item**   | —                                                         | `opendosm_items` (UPSERT ~756 rows)                                |
| **2a. Translation**         | `opendosm_items` (untranslated)                           | `opendosm_items` (UPDATE translated_name)                          |
| **2b. Fuzzy matching**      | `opendosm_items`, `products` (pg_trgm)                    | `product_opendosm_mappings` (UPSERT)                               |
| **2c. Admin review**        | `product_opendosm_mappings`, `opendosm_items`, `products` | `product_opendosm_mappings` (UPDATE status)                        |
| **3a. Upload pricecatcher** | —                                                         | `opendosm_imports` (INSERT), `job_runs` (INSERT)                   |
| **3b. Resume check**        | `price_histories` (COUNT by batch ID)                     | —                                                                  |
| **3c. Stream import**       | `product_opendosm_mappings` (approved only)               | `product_listings` (find/create), `price_histories` (batch INSERT) |
| **3d. Job complete**        | —                                                         | `opendosm_imports` (UPDATE status), `job_runs` (UPDATE status)     |

### Data Cardinality

```mermaid
graph TD
    LI["lookup_item.parquet<br/>~756 items"] -->|"parsed into"| OI["opendosm_items<br/>~756 rows"]
    OI -->|"~515 matched"| MAP["product_opendosm_mappings<br/>~96 approved + ~419 pending"]
    OI -->|"~241 skipped"| NONE["No mapping<br/>(below threshold)"]
    MAP -->|"approved only"| PL["product_listings<br/>~96+ rows<br/>(opendosm-NNN)"]
    PL -->|"per monthly file"| PH["price_histories<br/>~150K–200K rows/month"]

    PC["pricecatcher files<br/>~50 monthly files"] -->|"~8.97M total"| PH

    style NONE fill:#ff6b6b,color:#fff
    style PH fill:#4a9eff,color:#fff
    style MAP fill:#ffd43b,color:#000
```

---

## Appendix: Key Source Files

| File                                                                     | Purpose                                                                   |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `apps/api/src/modules/imports/controllers/imports.controller.ts`         | Upload endpoints & mappings API                                           |
| `apps/api/src/modules/imports/services/imports.service.ts`               | Upload + processImportJob orchestration                                   |
| `apps/api/src/modules/imports/services/pricecatcher-matching.service.ts` | Translation + fuzzy matching pipeline                                     |
| `apps/api/src/modules/imports/services/parquet-parser.service.ts`        | hyparquet Parquet file reader                                             |
| `apps/api/src/workers/processors/opendosm-import.processor.ts`           | BullMQ processor for import queue                                         |
| `apps/api/src/workers/base-worker.processor.ts`                          | Job lifecycle tracking (BaseWorkerProcessor)                              |
| `apps/api/src/database/schema/opendosm.ts`                               | `opendosm_items`, `opendosm_prices`, `product_opendosm_mappings` schema   |
| `apps/api/src/database/schema/pricing.ts`                                | `current_prices`, `price_histories`, `price_predictions` schema           |
| `apps/api/src/database/schema/retailers.ts`                              | `supermarkets`, `product_listings` schema                                 |
| `apps/api/src/database/schema/jobs.ts`                                   | `job_runs`, `job_logs`, `opendosm_imports` schema                         |
| `packages/shared-types/src/index.ts`                                     | Enums: `MappingStatus`, `ImportStatus`, `OpenDosmFileType`, `PriceSource` |

## Appendix: Shared Enums

```typescript
enum MappingStatus {
  APPROVED = 'approved',
  PENDING_REVIEW = 'pending_review',
  REJECTED = 'rejected',
}

enum ImportStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

enum OpenDosmFileType {
  PRICECATCHER = 'pricecatcher',
  LOOKUP_ITEM = 'lookup_item',
}

enum PriceSource {
  SCRAPE = 'scrape',
  OPENDOSM = 'opendosm',
  MANUAL = 'manual',
}
```

---

## Appendix: Pipeline Overview Diagram

A single mid-level diagram showing the OpenDOSM import pipeline end-to-end — from Parquet file uploads through translation, fuzzy matching, admin review, and into unified price history, with every database table annotated at the step where it is read or written.

### Mermaid (rendered in Markdown)

```mermaid
flowchart TD
    %% ── Step 1: Upload lookup_item ──
    ADMIN1["👤 Admin"] -->|"POST /imports/opendosm/lookup-item\n(≤50 MB, sync)"| PARSE1["hyparquet Parser\n(Brotli decompression)"]
    PARSE1 -->|"~756 rows"| UPSERT1["UPSERT ON CONFLICT\n(item_code)"]
    UPSERT1 --> OI[("🗄️ opendosm_items\n~756 items, Malay names")]

    %% ── Step 2a: Translate ──
    OI -->|"WHERE translated_name\nIS NULL"| GEMINI["🤖 Gemini 2.5 Flash Lite\nMalay → English\n(batches of 50, 15 RPM)"]
    GEMINI -->|"UPDATE\ntranslated_name"| OI

    %% ── Step 2b: Fuzzy match ──
    OI -->|"All items\n(with translations)"| FUZZY["pg_trgm Fuzzy Match\nvs products.name"]
    PROD[("🗄️ products\n(canonical catalog)")] -->|"similarity()"| FUZZY

    FUZZY --> CONF{Confidence?}
    CONF -->|"≥ 0.6"| AUTO["UPSERT mapping\nconfidence=0.80\nstatus=approved"]
    CONF -->|"0.3 – 0.6"| PENDING["UPSERT mapping\nconfidence=0.45\nstatus=pending_review"]
    CONF -->|"< 0.3"| SKIP["Skipped\n(~241 items, no mapping)"]

    AUTO --> MAP[("🗄️ product_opendosm_mappings")]
    PENDING --> MAP

    %% ── Admin review ──
    MAP -->|"GET /mappings\n?status=pending_review"| REVIEW["👤 Admin Review"]
    REVIEW -->|"PATCH: approve"| MAP
    REVIEW -->|"PATCH: reject"| MAP

    %% ── Step 3: Upload pricecatcher ──
    ADMIN2["👤 Admin"] -->|"POST /imports/opendosm/pricecatcher\n(≤500 MB, async)"| UPLOAD["Multer Upload"]
    UPLOAD -->|"INSERT"| IMP[("🗄️ opendosm_imports\n(status=pending)")]
    UPLOAD -->|"INSERT"| JR[("🗄️ job_runs\n(status=pending)")]
    UPLOAD -->|"queue.add()"| REDIS["📮 BullMQ / Redis\n(import queue)"]

    %% ── Worker processing ──
    REDIS -->|"Job dequeued"| WORKER["OpendosmImportProcessor"]
    WORKER -->|"UPDATE status=processing"| IMP

    WORKER --> DEDUP{"source_batch_id\nalready in\nprice_histories?"}
    DEDUP -->|"Yes"| SKIP_IMP["Skip import\n(already imported)"]
    DEDUP -->|"No"| STREAM["Stream parse\n1000-row batches"]

    STREAM --> LOOKUP["Lookup item_code\nin approved mappings"]
    MAP -->|"approved only\n→ Map‹itemCode, productId›"| LOOKUP

    LOOKUP --> HAS_MAP{Approved\nmapping?}
    HAS_MAP -->|"No"| REJECTED["rowsRejected++"]
    HAS_MAP -->|"Yes"| FIND_LIST["findOrCreateForOpendosm()\nretailer_sku = opendosm-NNN"]

    FIND_LIST --> PL[("🗄️ product_listings\n(under 'OpenDOSM' supermarket)")]
    PL --> INSERT_PH["Batch INSERT\nsource='opendosm'\nsource_batch_id='opendosm-YYYY-MM'"]
    INSERT_PH --> PH[("🗄️ price_histories\n(~150K–200K rows/month)")]

    %% ── Completion ──
    WORKER -->|"UPDATE status=completed"| IMP
    WORKER -->|"UPDATE status=completed"| JR

    %% ── Consumer layer ──
    PH --> CONSUMERS["📊 Search · Compare · Charts · ML Forecasts"]

    %% ── Styles ──
    style OI fill:#4a9eff,color:#fff
    style MAP fill:#ffd43b,color:#000
    style PROD fill:#4a9eff,color:#fff
    style PL fill:#4a9eff,color:#fff
    style PH fill:#51cf66,color:#fff
    style SKIP fill:#ff6b6b,color:#fff
    style REJECTED fill:#ff6b6b,color:#fff
    style REDIS fill:#dc382d,color:#fff
    style IMP fill:#868e96,color:#fff
    style JR fill:#868e96,color:#fff
    style AUTO fill:#51cf66,color:#fff
    style PENDING fill:#ffd43b,color:#000
```

### draw.io Compatible Version

Copy the XML below and import into draw.io via **Extras → Edit Diagram** (or save as `.drawio` file). This uses draw.io's Mermaid plugin — paste the Mermaid code inside the `mxGraphModel` wrapper, or use **Arrange → Insert → Advanced → Mermaid** in draw.io.

```xml
<mxfile>
  <diagram name="OpenDOSM Import Pipeline" id="opendosm-pipeline-overview">
    <mxGraphModel>
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <UserObject label="Mermaid Diagram — paste the code below into draw.io's Mermaid import" id="note">
          <mxCell vertex="1" parent="1">
            <mxGeometry x="20" y="20" width="600" height="40" as="geometry"/>
          </mxCell>
        </UserObject>
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
```

**draw.io Mermaid code** (paste into Arrange → Insert → Advanced → Mermaid):

```text
flowchart TD
    ADMIN1["Admin"] -->|"POST /imports/opendosm/lookup-item (sync)"| PARSE1["hyparquet Parser"]
    PARSE1 -->|"~756 rows"| UPSERT1["UPSERT ON CONFLICT (item_code)"]
    UPSERT1 --> OI[("opendosm_items")]

    OI -->|"untranslated items"| GEMINI["Gemini 2.5 Flash Lite\nMalay to English"]
    GEMINI -->|"UPDATE translated_name"| OI

    OI -->|"all items with translations"| FUZZY["pg_trgm Fuzzy Match"]
    PROD[("products")] -->|"similarity()"| FUZZY

    FUZZY --> CONF{"Confidence?"}
    CONF -->|">=0.6"| AUTO["UPSERT mapping\nconfidence=0.80, approved"]
    CONF -->|"0.3-0.6"| PENDING["UPSERT mapping\nconfidence=0.45, pending_review"]
    CONF -->|"<0.3"| SKIP["Skipped (~241 items)"]

    AUTO --> MAP[("product_opendosm_mappings")]
    PENDING --> MAP

    MAP -->|"pending_review"| REVIEW["Admin Review"]
    REVIEW -->|"approve/reject"| MAP

    ADMIN2["Admin"] -->|"POST /imports/opendosm/pricecatcher (async)"| UPLOAD["Multer Upload"]
    UPLOAD -->|"INSERT"| IMP[("opendosm_imports")]
    UPLOAD -->|"INSERT"| JR[("job_runs")]
    UPLOAD -->|"queue.add()"| REDIS["BullMQ / Redis"]

    REDIS -->|"Job dequeued"| WORKER["OpendosmImportProcessor"]
    WORKER -->|"UPDATE processing"| IMP

    WORKER --> DEDUP{"batch_id already imported?"}
    DEDUP -->|"Yes"| SKIP_IMP["Skip (dedup)"]
    DEDUP -->|"No"| STREAM["Stream 1000-row batches"]

    STREAM --> LOOKUP["Lookup item_code in approved mappings"]
    MAP -->|"approved Map"| LOOKUP

    LOOKUP --> HAS{"Approved mapping?"}
    HAS -->|"No"| REJ["rowsRejected++"]
    HAS -->|"Yes"| FIND["findOrCreateForOpendosm()\nsku=opendosm-NNN"]

    FIND --> PL[("product_listings")]
    PL --> INSERT["Batch INSERT source=opendosm"]
    INSERT --> PH[("price_histories")]

    WORKER -->|"UPDATE completed"| IMP
    WORKER -->|"UPDATE completed"| JR

    PH --> OUT["Search / Compare / Charts / ML"]
```

---

## Appendix: High-Level Pipeline Overview (Mermaid)

A bird's-eye view of the OpenDOSM import pipeline — equivalent to the ASCII diagram in Section 1, but rendered as Mermaid with explanatory annotations at each stage.

```mermaid
flowchart LR
    subgraph SRC["1. OpenDOSM Data Source"]
        direction TB
        LI["lookup_item.parquet\n(~756 items, Malay)"]
        PC["pricecatcher_YYYY-MM.parquet\n(~150K–200K rows/month)"]
    end

    subgraph STEP1["2. Catalog Upload"]
        direction TB
        UP1["Sync: POST /lookup-item"]
        UP1_NOTE["Parse Parquet → UPSERT\ninto opendosm_items.\nTriggers Gemini translation\n+ fuzzy matching."]
    end

    subgraph STEP2["3. Translate & Match"]
        direction TB
        TRANS["Gemini 2.5 Flash Lite\n(Malay → English)"]
        FUZZY["pg_trgm fuzzy match\nvs products table"]
        CONF["Confidence bucketing:\nauto_matched ≥ 0.65\npending_review < 0.65"]
    end

    subgraph REVIEW["4. Admin Review"]
        direction TB
        REV["Approve / Reject / Re-match"]
        REV_NOTE["Review pending mappings.\nApproved mappings become\nthe bridge for price import."]
    end

    subgraph STEP3["5. PriceCatcher Import"]
        direction TB
        UP2["Async: POST /pricecatcher"]
        UP2_NOTE["BullMQ queued job.\nStream 1000-row batches.\nLookup approved mappings\nper item_code."]
    end

    subgraph DEST["6. Unified Price Data"]
        direction TB
        PL["product_listings\n(sku=opendosm-NNN)"]
        PH["price_histories\n(source='opendosm')"]
    end

    SRC -->|"Admin uploads\nParquet files"| STEP1
    STEP1 -->|"opendosm_items\npopulated"| STEP2
    STEP2 -->|"product_opendosm_mappings\ncreated per item"| REVIEW
    REVIEW -->|"Approved mappings\ngate price import"| STEP3
    STEP3 -->|"Matched rows\nget price records"| DEST

    style SRC fill:#e7f5ff,stroke:#4a9eff
    style STEP1 fill:#f8f9fa,stroke:#868e96
    style STEP2 fill:#fff9db,stroke:#ffd43b
    style REVIEW fill:#f3f0ff,stroke:#845ef7
    style STEP3 fill:#fff4e6,stroke:#ff922b
    style DEST fill:#ebfbee,stroke:#51cf66
```

**Stage-by-stage explanation:**

| Stage | Name                     | What Happens                                                                                                                                                                                                                                                                                              | Key Tables                                                                                            |
| ----- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **1** | **OpenDOSM Data Source** | Two Parquet files published by Malaysia's Department of Statistics: `lookup_item.parquet` (product catalog in Malay) and `pricecatcher_YYYY-MM.parquet` (monthly price observations at ~2,000 premises).                                                                                                  | — (external files)                                                                                    |
| **2** | **Catalog Upload**       | Admin uploads `lookup_item.parquet` via sync POST. Parquet is parsed by hyparquet and each row is UPSERTed into `opendosm_items`. This triggers automatic translation and fuzzy matching.                                                                                                                 | `opendosm_items` (UPSERT)                                                                             |
| **3** | **Translate & Match**    | Each Malay item name is batch-translated to English via Google Gemini 2.5 Flash Lite (50 items/batch, 15 RPM). The English name is fuzzy-matched against `products` using pg_trgm. High-confidence matches (≥ 0.65) are auto-approved; lower scores go to pending review.                                 | `opendosm_items` (UPDATE translated name), `product_opendosm_mappings` (INSERT)                       |
| **4** | **Admin Review**         | Admins review `pending_review` mappings — approve (link to correct product), reject, or re-match. Only **approved** mappings are used during price import.                                                                                                                                                | `product_opendosm_mappings` (UPDATE status)                                                           |
| **5** | **PriceCatcher Import**  | Admin uploads `pricecatcher_YYYY-MM.parquet` via async POST. BullMQ job streams 1,000-row batches. Each row's `item_code` is looked up in approved mappings. Matched rows get a `product_listing` (auto-created with `sku=opendosm-NNN`) and price records. Unmatched rows are counted as `rowsRejected`. | `opendosm_imports` (job tracker), `product_listings` (findOrCreate), `price_histories` (batch INSERT) |
| **6** | **Unified Price Data**   | Price records land in the same `price_histories` table used by the scraping pipeline, with `source='opendosm'`. This enables unified charts, analytics, and ML forecasting across government and retailer data.                                                                                           | `price_histories`, `product_listings`                                                                 |

---

## Appendix: Core Tables & Their Roles

A visual overview of every database table involved in the OpenDOSM import pipeline, with a description of each table's purpose and how it relates to the pipeline.

```mermaid
flowchart TB
    subgraph GOV["Government Data Layer"]
        OI[("opendosm_items\n─────────────────\nMirror of DOSM's product\ncatalog. 1 row per item_code.\nStores original Malay name +\ntranslated English name.\n~756 rows")]
    end

    subgraph MAPPING["Mapping Layer"]
        POM[("product_opendosm_mappings\n─────────────────\nBridge: opendosm item_code →\ncanonical product_id.\nStatus: auto_matched /\npending_review / approved /\nrejected. Gatekeeper for\nprice import.\n~756 rows")]
        OI -->|"1:1\n(each item gets\na mapping attempt)"| POM
    end

    subgraph CATALOG["Product Catalog (shared with scraping)"]
        PROD[("products\n─────────────────\nCanonical product catalog.\nFuzzy-matched against during\nStep 3. Never written by\nOpenDOSM — only read.\n~5,000+ rows")]
        POM -->|"N:1\n(maps to\nexisting product)"| PROD
    end

    subgraph RETAIL["Retailer Layer (shared with scraping)"]
        SM[("supermarkets\n─────────────────\nIncludes 'OpenDOSM' as a\nvirtual supermarket entry\nfor product_listings.\n4+ rows")]
        PL[("product_listings\n─────────────────\nAuto-created with\nsku=opendosm-{item_code}.\nLinks DOSM items to the\ncanonical product.\n~17,100 rows total")]
        SM -->|"1:N"| PL
        PROD -->|"1:N"| PL
    end

    subgraph PRICING["Price Data (shared with scraping)"]
        PH[("price_histories\n─────────────────\nUnified time-series.\nOpenDOSM rows have\nsource='opendosm' and\nbatch_id = import job ID.\nDedup on (listing, date, source).\n~8.97M+ rows")]
        PL -->|"1:N"| PH
    end

    subgraph JOBS["Job Tracking"]
        IMP[("opendosm_imports\n─────────────────\nPer-file import tracker.\nrowsRead, rowsLoaded,\nrowsRejected, status.\n1 row per pricecatcher upload.")]
        JR[("job_runs\n─────────────────\nBullMQ lifecycle audit.\npending → running →\ncompleted / failed.\n1 row per import job.")]
        JL[("job_logs\n─────────────────\nStreaming progress logs.\nBatch counts, errors,\nmapping misses.\nN rows per job.")]
        JR -->|"1:N"| JL
    end

    style OI fill:#4a9eff,color:#fff
    style POM fill:#845ef7,color:#fff
    style PROD fill:#4a9eff,color:#fff
    style PL fill:#4a9eff,color:#fff
    style PH fill:#51cf66,color:#fff
    style SM fill:#868e96,color:#fff
    style IMP fill:#ff922b,color:#fff
    style JR fill:#868e96,color:#fff
    style JL fill:#868e96,color:#fff
```

| Table                           | Role in Pipeline                                                                                                                                                                                        | Read By                                                | Written By                                              |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------- |
| **`opendosm_items`**            | Mirror of DOSM's `lookup_item.parquet` catalog. Stores the original Malay name and Gemini-translated English name. One row per `item_code`.                                                             | Translation service, Fuzzy matching service            | Catalog upload (UPSERT), Translation (UPDATE `item_en`) |
| **`product_opendosm_mappings`** | The bridge table that links a DOSM `item_code` to a canonical `product_id`. Acts as the **gatekeeper** for price import — only rows with `status=approved` are used. Confidence score stored for audit. | PriceCatcher import (approved lookup), Admin review UI | Fuzzy matching (INSERT), Admin review (UPDATE status)   |
| **`products`**                  | Canonical product catalog (shared with scraping). Read-only during OpenDOSM — fuzzy matched against to find the best product for each translated item. Never written by this pipeline.                  | Fuzzy matching (pg_trgm similarity search)             | — (read-only in this pipeline)                          |
| **`supermarkets`**              | Includes an "OpenDOSM" virtual entry so that `product_listings` can reference DOSM as a source.                                                                                                         | FK lookup during listing creation                      | Seeded once                                             |
| **`product_listings`**          | Auto-created during pricecatcher import with `retailer_sku = 'opendosm-{item_code}'`. Links DOSM items to canonical products. Shared with scraping pipeline.                                            | Price persistence (FK for price_histories)             | PriceCatcher import (`findOrCreateForOpendosm()`)       |
| **`price_histories`**           | Unified destination for all price data. OpenDOSM rows have `source='opendosm'` and `source_batch_id` set to the import job ID. Dedup prevents re-importing the same month.                              | Charts API, ML forecasting, Analytics                  | PriceCatcher import (batch INSERT)                      |
| **`opendosm_imports`**          | Per-file import tracker specific to pricecatcher uploads. Tracks `rowsRead`, `rowsLoaded`, `rowsRejected`, and status. Enables progress monitoring and resume-on-failure.                               | Admin dashboard, Worker (progress updates)             | Upload endpoint (INSERT), Worker (UPDATE counts/status) |
| **`job_runs`**                  | BullMQ job lifecycle audit (shared with scraping). One row per pricecatcher import job.                                                                                                                 | Admin dashboard (job history)                          | Upload endpoint (INSERT pending), Worker hooks (UPDATE) |
| **`job_logs`**                  | Detailed progress messages per batch — number of rows processed, mapping misses, errors.                                                                                                                | Admin dashboard (job detail)                           | Worker (INSERT during batch processing)                 |
