# OpenDOSM Import Pipeline

## Overview

The OpenDOSM import pipeline ingests Malaysia's open government price data from the [Department of Statistics Malaysia (DOSM)](https://open.dosm.gov.my/data-catalogue/pricecatcher) into ValueTrack's price history infrastructure.

The pipeline has **one entry point** (the Admin UI HTTP API) and **three sequential stages**:

| Entry Point                           | Stage Coverage               | Use Case                                               |
| ------------------------------------- | ---------------------------- | ------------------------------------------------------ |
| `POST /imports/opendosm/lookup-item`  | Stage 1A (sync)              | Upload product catalog                                 |
| `POST /imports/opendosm/pricecatcher` | Stage 1B raw staging (async) | Upload monthly prices to staging                       |
| `POST /imports/opendosm/run-pipeline` | Stage 2 + 3 (async)          | Run matching then price import in sequence (UI button) |

> **Advanced endpoints** (not exposed in the UI): `POST /imports/opendosm/match` and `POST /imports/opendosm/price-import` trigger Stage 2 and Stage 3 individually. Useful for re-running a single stage after manual mapping changes.

### Pipeline Stages

| Stage                     | Service                                              | Input                                | Output                            | Trigger                               |
| ------------------------- | ---------------------------------------------------- | ------------------------------------ | --------------------------------- | ------------------------------------- |
| **1A — Item Catalog**     | `ImportsService.uploadLookupItem()`                  | `lookup_item.parquet` (~756 rows)    | `opendosm_items` table            | `POST /imports/opendosm/lookup-item`  |
| **1B — Price Staging**    | `ImportsService.processImportJob()`                  | `pricecatcher_YYYY-MM.parquet`       | `opendosm_prices` staging table   | `POST /imports/opendosm/pricecatcher` |
| **2 — Translate & Match** | `PricecatcherMatchingService.matchAll()`             | `opendosm_items` (Malay names)       | `product_opendosm_mappings` table | `POST /imports/opendosm/run-pipeline` |
| **3 — Price Backfill**    | `PricecatcherPriceImportService.importFromUploads()` | completed `opendosm_imports` uploads | `price_histories` table           | `POST /imports/opendosm/run-pipeline` |

> **Staging vs canonical prices**: The async pricecatcher upload (Stage 1B) writes to the `opendosm_prices` staging table. Stage 3 writes to the canonical `price_histories` table. They serve different purposes: staging holds raw government data; price_histories holds matched, product-linked price observations used by the app.

---

## Sequence Diagrams

### Diagram 1 — HTTP Upload Flows (Admin UI)

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Ctrl as ImportsController
    participant Multer as Multer DiskStorage<br/>uploads/opendosm/
    participant SVC as ImportsService
    participant Parser as ParquetParserService
    participant ItemsRepo as OpendosmItemsRepo
    participant ImportsRepo as OpendosmImportsRepo
    participant Queue as BullMQ import queue<br/>(Redis)
    participant Proc as OpendosmImportProcessor
    participant PricesRepo as OpendosmPricesRepo
    participant DB as PostgreSQL

    rect rgb(230, 248, 230)
        Note over Admin,DB: Flow A — lookup_item (Synchronous, ~756 rows)
        Admin->>+Ctrl: POST /imports/opendosm/lookup-item<br/>multipart/form-data, .parquet ≤50MB
        Ctrl->>Multer: intercept file upload
        Multer->>Multer: save to uploads/opendosm/{ts}-{uuid}.parquet
        Multer-->>Ctrl: file.path
        Ctrl->>+SVC: uploadLookupItem(userId, file)
        SVC->>+Parser: parseLookupItem(file.path)
        Parser->>Parser: loadHyparquet() — ESM dynamic import
        Parser->>Parser: asyncBufferFromFile(path) — byte-range reader
        Parser->>Parser: parquetReadObjects() — BROTLI decompress, full load
        Parser->>Parser: validateColumns(row, LOOKUP_ITEM_COLUMNS)
        Parser-->>-SVC: LookupItemRow[] (~756 rows)
        SVC->>SVC: filter(item_code > 0 && item != null)
        SVC->>+ItemsRepo: upsertBatch(items[])
        ItemsRepo->>DB: INSERT INTO opendosm_items<br/>ON CONFLICT(item_code) DO UPDATE
        DB-->>ItemsRepo: N rows affected
        ItemsRepo-->>-SVC: count (N)
        SVC-->>-Ctrl: { itemsUpserted: N }
        Ctrl-->>-Admin: 201 { itemsUpserted: 756 }
    end

    rect rgb(230, 235, 255)
        Note over Admin,DB: Flow B — pricecatcher upload (Asynchronous, ≤500MB)
        Admin->>+Ctrl: POST /imports/opendosm/pricecatcher<br/>multipart/form-data, .parquet ≤500MB
        Ctrl->>Multer: intercept file upload
        Multer->>Multer: save to uploads/opendosm/{ts}-{uuid}.parquet
        Multer-->>Ctrl: file.path
        Ctrl->>+SVC: uploadPricecatcher(userId, file, datasetVersion?)
        SVC->>+ImportsRepo: create({ userId, status:'processing', filePath })
        ImportsRepo->>DB: INSERT INTO opendosm_imports
        DB-->>ImportsRepo: { opendosmImportId, ... }
        ImportsRepo-->>-SVC: record
        SVC->>+Queue: add('opendosm-pricecatcher', { importId, userId })
        Queue-->>-SVC: job enqueued to Redis
        SVC-->>-Ctrl: OpendosmImportResponseDto
        Ctrl-->>-Admin: 201 { opendosmImportId, status:'processing' }

        Note over Proc,DB: Worker picks up job asynchronously
        Proc->>+SVC: processImportJob(importId)
        SVC->>ImportsRepo: update(id, { status:'processing', startedAt })
        SVC->>+ItemsRepo: findAll() — build FK guard set
        ItemsRepo->>DB: SELECT * FROM opendosm_items
        DB-->>ItemsRepo: items[]
        ItemsRepo-->>-SVC: items[]
        SVC->>SVC: validItemCodes = new Set(items.map(i => i.itemCode))

        loop For each 1000-row batch from parquet
            SVC->>+Parser: parsePricecatcher(filePath) — async generator
            Parser-->>-SVC: PricecatcherRow[1000]
            SVC->>SVC: filter rows where item_code in validItemCodes
            SVC->>+PricesRepo: createBatch(prices[])
            PricesRepo->>DB: INSERT INTO opendosm_prices<br/>ON CONFLICT DO NOTHING
            DB-->>PricesRepo: inserted count
            PricesRepo-->>-SVC: count
            SVC->>ImportsRepo: update(id, { rowsRead, rowsLoaded, ... })
        end

        SVC->>ImportsRepo: update(id, { status:'completed', finishedAt })
        SVC-->>-Proc: void
    end
```

---

### Diagram 2 — Stage 2: Async Matching Flow (POST /imports/opendosm/match)

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Ctrl as ImportsController
    participant Queue as BullMQ import queue<br/>(Redis)
    participant Proc as OpendosmImportProcessor
    participant MatchSVC as PricecatcherMatchingService
    participant TransSVC as TranslationService
    participant Gemini as Google Gemini API<br/>(gemini-2.5-flash-lite)
    participant ItemsRepo as OpendosmItemsRepo
    participant ProdRepo as ProductsRepository
    participant MappingRepo as ProductOpendosmMappingsRepo
    participant DB as PostgreSQL

    Admin->>+Ctrl: POST /imports/opendosm/match
    Ctrl->>+Queue: add('opendosm-match', {})
    Queue-->>-Ctrl: job enqueued
    Ctrl-->>-Admin: { message: 'Matching job enqueued', jobId }

    Note over Proc,DB: Worker picks up job asynchronously
    Proc->>+MatchSVC: matchAll()
    MatchSVC->>+ItemsRepo: findAll()
    DB-->>ItemsRepo: ~756 items
    ItemsRepo-->>-MatchSVC: allItems[]
    MatchSVC->>MatchSVC: untranslated = items.filter(i => !i.translatedName)

    alt untranslated.length > 0 AND TranslationService.isAvailable()
        MatchSVC->>+TransSVC: translateBatch(malay_names[])
        loop For each 50-item chunk (rate limit: 15 RPM)
            TransSVC->>+Gemini: POST generateContent<br/>prompt: "Translate Malay product names, return JSON array"
            Gemini-->>-TransSVC: JSON array of English translations
            Note over TransSVC: 5s pause between chunks to stay under 15 RPM limit
        end
        TransSVC-->>-MatchSVC: translations[]
        MatchSVC->>+ItemsRepo: updateTranslatedNameBatch(updates[])
        ItemsRepo->>DB: UPDATE opendosm_items SET translated_name (txn)
        ItemsRepo-->>-MatchSVC: ok
    end

    MatchSVC->>+ItemsRepo: findAll() — reload with translations
    ItemsRepo-->>-MatchSVC: items[]

    loop For each item (~756 iterations)
        MatchSVC->>+MappingRepo: findByItemCode(itemCode)
        MappingRepo-->>-MatchSVC: existingMapping?
        alt no existing mapping
            MatchSVC->>+ProdRepo: findBySimilarName(searchName, 0.3)
            ProdRepo->>DB: pg_trgm similarity query
            ProdRepo-->>-MatchSVC: candidates[]
            alt candidates found
                MatchSVC->>+ProdRepo: findBySimilarName(searchName, 0.6)
                ProdRepo-->>-MatchSVC: highCandidates[]
                MatchSVC->>+MappingRepo: upsert({ productId, itemCode, confidence, status })
                MappingRepo->>DB: INSERT INTO product_opendosm_mappings<br/>ON CONFLICT DO UPDATE
                MappingRepo-->>-MatchSVC: mapping
            end
        end
    end

    MatchSVC-->>-Proc: MatchingSummary
```

---

### Diagram 3 — Stage 3: Async Price Import Flow (POST /imports/opendosm/price-import)

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Ctrl as ImportsController
    participant ImportsRepo as OpendosmImportsRepo
    participant Queue as BullMQ import queue<br/>(Redis)
    participant Proc as OpendosmImportProcessor
    participant ImportSVC as PricecatcherPriceImportService
    participant MappingRepo as ProductOpendosmMappingsRepo
    participant SuperRepo as SupermarketsRepository
    participant ListingRepo as ProductListingsRepository
    participant Parser as ParquetParserService
    participant PriceHistRepo as PriceHistoriesRepository
    participant DB as PostgreSQL

    Admin->>+Ctrl: POST /imports/opendosm/price-import
    Ctrl->>+ImportsRepo: findAll({ status: 'completed' })
    ImportsRepo->>DB: SELECT FROM opendosm_imports WHERE status='completed'
    DB-->>ImportsRepo: records[]
    ImportsRepo-->>-Ctrl: { data: records[], total }
    Ctrl->>Ctrl: extract { filePath, fileName, datasetVersion } per record
    Ctrl->>+Queue: add('opendosm-price-import', { uploads })
    Queue-->>-Ctrl: job enqueued
    Ctrl-->>-Admin: { message: 'Price import job enqueued', jobId, filesQueued }

    Note over Proc,DB: Worker picks up job asynchronously
    Proc->>+ImportSVC: importFromUploads(uploads)

    ImportSVC->>+SuperRepo: findByName("OpenDOSM (DOSM)")
    alt supermarket not found
        SuperRepo->>DB: INSERT INTO supermarkets (virtual retailer)
    end
    SuperRepo-->>-ImportSVC: supermarketId

    ImportSVC->>+MappingRepo: findAllApproved()
    MappingRepo->>DB: SELECT WHERE status='approved'
    DB-->>MappingRepo: ~96 mappings
    MappingRepo-->>-ImportSVC: approvedMappings[]
    ImportSVC->>ImportSVC: mappingsByItemCode = Map<itemCode, mapping>

    loop For each upload record
        ImportSVC->>ImportSVC: derive batchId (opendosm-YYYY-MM)
        ImportSVC->>+PriceHistRepo: countBySourceBatchId(batchId)
        PriceHistRepo-->>-ImportSVC: count

        alt count > 0 (already imported)
            Note over ImportSVC: skip — resume support
        else not yet imported
            loop For each 1000-row batch (async generator)
                ImportSVC->>+Parser: parsePricecatcher(filePath)
                Parser-->>-ImportSVC: PricecatcherRow[1000]

                loop For each row in batch
                    ImportSVC->>ImportSVC: mapping = mappingsByItemCode.get(itemCode)
                    alt approved mapping found
                        alt productId not in listingCache
                            ImportSVC->>+ListingRepo: findOrCreateForOpendosm(productId, supermarketId)
                            ListingRepo-->>-ImportSVC: productListingId
                        end
                        ImportSVC->>ImportSVC: push NewPriceHistory record
                    end
                end

                ImportSVC->>+PriceHistRepo: createBatch(priceRows[])
                PriceHistRepo->>DB: INSERT INTO price_histories (batch)
                PriceHistRepo-->>-ImportSVC: inserted count
            end
        end
    end

    ImportSVC-->>-Proc: PriceImportSummary
```

---

## Flowchart

```mermaid
flowchart TD
    A([Admin]) --> UI[Admin UI\nOpenDOSM Import Page]
    UI --> BTN_A[Upload Lookup Item button]
    UI --> BTN_B[Upload Pricecatcher button]
    UI --> BTN_RUN[Run Pipeline button]

    BTN_A -->|"POST /imports/opendosm/lookup-item\n(≤50MB, sync)"| C[Multer saves\nuploads/opendosm/]
    BTN_B -->|"POST /imports/opendosm/pricecatcher\n(≤500MB, async)"| D[Multer saves\nuploads/opendosm/]
    BTN_RUN -->|"POST /imports/opendosm/run-pipeline\n(async)"| PI_QUERY[Query completed\nopendosm_imports]

    %% ── Flow A: lookup_item sync ────────────────────────────────────────────
    C --> F[ParquetParserService\nparseLookupItem]
    F --> G[hyparquet BROTLI decode\nFull file load ~756 rows]
    G --> H{Row valid?\nitem_code > 0\nAND item != null}
    H -->|No| I[Discard row]
    H -->|Yes| J[OpendosmItemsRepo\nupsertBatch\nON CONFLICT DO UPDATE]
    J --> K([Return 201\nitemsUpserted: N])

    %% ── Flow B: pricecatcher async ──────────────────────────────────────────
    D --> L[OpendosmImportsRepo.create\nstatus = processing]
    L --> M[importQueue.add\nopendosm-pricecatcher job]
    M --> N([Return 201\nstatus: processing])
    M --> O[Worker: OpendosmImportProcessor\npicks up BullMQ job]
    O --> P[Load validItemCodes\nfrom opendosm_items\nFK guard Set]
    P --> Q[ParquetParserService\nparsePricecatcher\nasync generator]
    Q --> R[Yield 1000-row batch]
    R --> S{item_code in\nvalidItemCodes?}
    S -->|No| T[Skip: FK violation\nrowsRejected++]
    S -->|Yes| U[OpendosmPricesRepo\ncreateBatch\nON CONFLICT DO NOTHING]
    U --> V[Update progress\nopendosm_imports]
    T --> W{More batches?}
    V --> W
    W -->|Yes| Q
    W -->|No| X[Update status=completed\nrowsRead/Loaded/Rejected]

    %% ── Stage 2+3: Pipeline (async) ───────────────────────────────────────
    PI_QUERY --> PIPELINE_ENQUEUE[importQueue.add\nopendosm-pipeline job\nwith uploads array]
    PIPELINE_ENQUEUE --> PIPELINE_RESP([202 Pipeline job enqueued])
    PIPELINE_ENQUEUE --> MATCH_WORKER[Worker: OpendosmImportProcessor\npicks up opendosm-pipeline job]
    MATCH_WORKER --> S2[PricecatcherMatchingService\nmatchAll]
    S2 --> S2A{Untranslated items\nAND Gemini key set?}
    S2A -->|Yes| S2B[TranslationService\ntranslateBatch 50 items/chunk\n5s delay between chunks]
    S2B --> S2C[Gemini gemini-2.5-flash-lite\nMalay → English]
    S2C --> S2D[updateTranslatedNameBatch\nDB transaction]
    S2A -->|No| S2E[Use Malay names\nas fallback]
    S2D --> S2F[Reload all items]
    S2E --> S2F

    S2F --> S2G[For each item: matchItem]
    S2G --> S2H{Already mapped?}
    S2H -->|Yes| S2I[already_mapped\nskip idempotent]
    S2H -->|No| S2J[ProductsRepo\nfindBySimilarName\nthreshold=0.3\npg_trgm similarity]
    S2J --> S2K{Any candidates\nsimilarity ≥ 0.3?}
    S2K -->|No| S2L[skipped\nno product match]
    S2K -->|Yes| S2M[ProductsRepo\nfindBySimilarName\nthreshold=0.6]
    S2M --> S2N{Same product in\nboth result sets?}
    S2N -->|Yes| S2O[auto_approved\nconfidence=0.80]
    S2N -->|No| S2P[pending_review\nconfidence=0.45]
    S2O --> S2Q[MappingRepo upsert\nON CONFLICT DO UPDATE\nproduct_opendosm_mappings]
    S2P --> S2Q
    S2Q --> S2R{More items?}
    S2R -->|Yes| S2G
    S2R -->|No| S2S[MatchingSummary\n~96 approved ~419 pending ~241 skipped]

    %% ── Stage 3 runs immediately after Stage 2 within same job ────────────────
    S2S --> S3[PricecatcherPriceImportService\nimportFromUploads]
    S3 --> S3A[Ensure virtual supermarket\nOpenDOSM DOSM exists]
    S3A --> S3B[Load all approved mappings\nMap<itemCode,mapping>\nO1 lookup]
    S3B --> S3D[For each upload record]
    S3D --> S3E{countBySourceBatchId\nopendosm-YYYY-MM > 0?}
    S3E -->|Yes| S3F[Skip: already imported\nresume support]
    S3E -->|No| S3G[parsePricecatcher\n1000-row batches]
    S3G --> S3H{item_code in\napprovedMappings Map?}
    S3H -->|No| S3I[skip ~87% of rows]
    S3H -->|Yes| S3J{productId in\nlistingCache?}
    S3J -->|No| S3K[ProductListingsRepo\nfindOrCreateForOpendosm\nON CONFLICT DO NOTHING]
    S3K --> S3L[Cache listing]
    S3J -->|Yes| S3M[Use cached listingId]
    S3L --> S3N[Build NewPriceHistory\nsource=OPENDOSM currency=MYR]
    S3M --> S3N
    S3N --> S3O[Accumulate batch]
    S3O --> S3P{Batch complete?}
    S3P -->|No| S3G
    S3I --> S3P
    S3P -->|Yes| S3Q[PriceHistoriesRepo\ncreateBatch\nINSERT price_histories]
    S3Q --> S3R{More uploads?}
    S3F --> S3R
    S3R -->|Yes| S3D
    S3R -->|No| S3S([PriceImportSummary\nfilesProcessed / pricesInserted])
```

---

## Phase-by-Phase Explanation

### Phase 0 — File Upload & Parquet Parsing

**Files involved:** `ImportsController`, `ParquetParserService`

**Challenge:** Apache Parquet with BROTLI compression using ESM-only Node.js libraries in a CommonJS NestJS application.

The `ParquetParserService` resolves this with a `Function('return import(...)')()` ESM-import workaround that bypasses TypeScript's static `import()` → `require()` rewrite. It implements a custom `AsyncBuffer` adapter using Node's `createReadStream` with byte-range parameters to support hyparquet's random-access read model without loading the entire file into memory.

**Two file types handled differently:**

- `lookup_item.parquet` — small (~756 rows), loaded entirely into memory via `parseLookupItem()`
- `pricecatcher_YYYY-MM.parquet` — large (1.5–2.7M rows), yielded as an async generator in 1000-row batches via `parsePricecatcher()`

Both endpoints use Multer `diskStorage` to persist the uploaded file to `uploads/opendosm/{timestamp}-{uuid}.parquet` before parsing begins. The parquet-only file filter rejects non-`.parquet` extensions at the Multer layer.

---

### Phase 1 — Lookup Item Catalog Upsert (Stage 1)

**Files involved:** `ImportsService.uploadLookupItem()`, `OpendosmItemsRepository.upsertBatch()`

**Tables written:** `opendosm_items`

The `lookup_item.parquet` file contains the OpenDOSM product catalog — ~756 rows with columns `item_code`, `item` (Malay name), `unit`, `item_group`, `item_category`. Each row describes one product type tracked by the Department of Statistics (e.g., item_code=1 = "Beras Tempatan", local rice).

The upsert uses `ON CONFLICT(item_code) DO UPDATE` so re-uploading an updated catalog refreshes names and categories rather than failing or duplicating rows. Rows where `item_code ≤ 0` or `item` is null are filtered out before the upsert.

**Idempotent:** Re-uploading the same file or a newer version is safe.

---

### Phase 2 — Malay → English Translation (Stage 2)

**Files involved:** `PricecatcherMatchingService.matchAll()`, `TranslationService`

**Tables written:** `opendosm_items.translated_name`

The `products` table contains English product names scraped from Malaysian retailers (Jaya Grocer, Lotus, etc.). The OpenDOSM catalog is entirely in Bahasa Malaysia. Fuzzy matching Malay against English would yield poor results, so Step 2 first translates all untranslated item names.

**TranslationService** uses **Google Gemini** (`gemini-2.5-flash-lite`) to translate batches of 50 Malay names at a time, respecting the free-tier limits (15 RPM) with a 5-second inter-chunk delay. The prompt asks for a JSON array response and validates the output length before persisting.

**Retry and graceful degradation:** 429 responses trigger exponential backoff (2s → 4s → 8s). Any unrecoverable failure returns the original Malay text — the pipeline continues with lower match quality rather than aborting.

Translations are persisted atomically within a DB transaction via `updateTranslatedNameBatch()`.

---

### Phase 3 — pg_trgm Fuzzy Matching (Stage 2 continued)

**Files involved:** `PricecatcherMatchingService.matchItem()`, `ProductOpendosmMappingsRepository.upsert()`

**Tables written:** `product_opendosm_mappings`

For each OpenDOSM item, the matching service issues two PostgreSQL queries using the `pg_trgm` extension's `similarity()` function:

1. **Low threshold (0.3):** `SELECT * FROM products WHERE similarity(name, $1) >= 0.3 ORDER BY similarity DESC LIMIT 5`
   — finds any plausible candidates
2. **High threshold (0.6):** Same query with 0.6 threshold
   — checks if the best match is high-confidence

The two-query approach is a workaround because `ProductsRepository.findBySimilarName()` doesn't return the actual similarity score — it only uses it for filtering. If the same product appears at the top of both result sets, it is considered high-confidence.

**Three-tier outcome:**

| Similarity | Status           | Confidence | Effect                         |
| ---------- | ---------------- | ---------- | ------------------------------ |
| ≥ 0.6      | `approved`       | `0.80`     | Price data imported in Stage 3 |
| 0.3 – 0.6  | `pending_review` | `0.45`     | Queued for admin review        |
| < 0.3      | `skipped`        | —          | No mapping created             |

**Current statistics:** ~96 auto-approved, ~419 pending review, ~241 skipped (raw ingredients, cooked food, fresh produce that don't exist as packaged products).

The upsert uses `ON CONFLICT(product_id, item_code) DO UPDATE` making the matching step fully idempotent — re-running updates confidence/status without duplicating rows.

---

### Phase 4 — Admin Review Workflow

**Files involved:** `ImportsController.getMappings()`, `ImportsController.updateMapping()`, `ProductOpendosmMappingsRepository`

Admins can review `pending_review` mappings via:

- `GET /imports/opendosm/mappings?status=pending_review` — returns paginated mappings with JOINed `itemName` and `productName` for context
- `PATCH /imports/opendosm/mappings/:id` — update status to `approved` or `rejected` with optional admin notes

Approved mappings become eligible for Stage 3 price import. Rejected mappings are excluded.

---

### Phase 5 — Pricecatcher Raw Staging (Stage 1B async flow)

**Files involved:** `ImportsService.processImportJob()`, `OpendosmImportProcessor`, `OpendosmPricesRepository`

**Tables written:** `opendosm_prices` (staging), `opendosm_imports` (status tracking)

When an admin uploads a pricecatcher file via `POST /imports/opendosm/pricecatcher`, the file is saved and a BullMQ job is enqueued. `OpendosmImportProcessor` picks up the job and delegates to `ImportsService.processImportJob()`.

This method streams the parquet file in 1000-row batches and writes to the `opendosm_prices` staging table — **not** to `price_histories`. This is raw government price data keyed on `item_code`, not yet linked to canonical `products` or `product_listings`.

**FK safety guard:** Before streaming begins, `processImportJob()` pre-loads all valid `item_code` values from `opendosm_items` into a `Set`. Rows with unknown `item_code` values are silently rejected (`rowsRejected++`) rather than causing foreign key constraint violations on insert.

**Progress tracking:** `opendosm_imports.rows_read / rows_loaded / rows_rejected` are updated after every batch, allowing operators to monitor large file imports in the admin UI.

---

### Phase 6 — Price History Backfill (Stage 3)

**Files involved:** `PricecatcherPriceImportService.importFromUploads()`, `PricecatcherPriceImportService.importFile()`

**Tables written:** `price_histories`, `product_listings`, `supermarkets` (once)

**Trigger:** `POST /imports/opendosm/price-import` → enqueues BullMQ `'opendosm-price-import'` job

The final stage bridges OpenDOSM government data into the canonical price history schema used by the app. The controller queries all `opendosm_imports` records with `status='completed'`, extracts `{ filePath, fileName, datasetVersion }` from each, and passes them as the job payload.

**Virtual supermarket:** OpenDOSM is not a real retailer, but the data model requires a `supermarket` record as the FK anchor for `product_listings`. On first run, `ensureOpendosmSupermarket()` creates a virtual supermarket named `"OpenDOSM (DOSM)"` with `websiteUrl = 'https://open.dosm.gov.my'`. Subsequent runs reuse it.

**Approved-only filtering:** Only `approved` mappings generate price history records. With ~96 approved mappings out of ~756 items, approximately 87% of pricecatcher rows are skipped — they belong to items with no high-confidence product match.

**Three memory optimizations:**

1. **Mapping pre-load:** All approved mappings are loaded into `Map<itemCode, mapping>` once before the file loop. O(1) item_code lookup per row.
2. **Listing cache:** `Map<productId, productListingId>` is shared across all files. A product that appears in every monthly file only triggers one `findOrCreateForOpendosm()` call.
3. **Resume support:** Each file generates a `sourceBatchId = "opendosm-YYYY-MM"`. Before processing a file, `countBySourceBatchId()` checks whether records with this ID already exist. Files with existing records are skipped, allowing the multi-hour import to resume from the point of a crash.

**Data shape written to price_histories:**

```
productListingId  → product_listing under "OpenDOSM (DOSM)" supermarket
price             → MYR decimal (from parquet row.price)
currency          → 'MYR'
observedAt        → Date parsed from parquet row.date
source            → PriceSource.OPENDOSM
sourceBatchId     → "opendosm-YYYY-MM" (for dedup/resume)
```

---

## Key Design Decisions

| Decision                             | Rationale                                                                                                                                                                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ESM dynamic import workaround**    | `hyparquet` and `hyparquet-compressors` are ESM-only. TypeScript compiles `import()` to `require()` in CJS output, breaking ESM loading. `Function('return import(...)')()` bypasses static analysis.                                 |
| **Staging table vs price_histories** | Stage 1B writes to `opendosm_prices` (raw, staging). Stage 3 writes to `price_histories` (canonical, app-facing). Staging allows operators to load raw data before mappings are finalized.                                            |
| **Gemini for translation**           | pg_trgm matching works best with same-language input. Malay→English translation before fuzzy match improves match quality from ~40% to ~96% coverage for packaged goods.                                                              |
| **Two-query matching**               | `findBySimilarName()` doesn't return the actual similarity score, only uses it for filtering. Two queries (0.3 threshold, 0.6 threshold) let the matching service determine confidence tier without changing the repository contract. |
| **Approved-only price import**       | Importing `pending_review` items would risk linking incorrect products to government price data. Admin review is the gate for data quality.                                                                                           |
| **Virtual supermarket**              | Reusing the `product_listings → price_histories` schema for government data avoids a parallel data model. OpenDOSM prices appear in the same price chart as retailer scraping data.                                                   |
| **listingCache**                     | With 50+ monthly files, the same ~96 approved products would trigger `findOrCreateForOpendosm()` thousands of times without caching. The cache is shared across the entire import run.                                                |
| **sourceBatchId for resume**         | Importing 50+ parquet files takes hours. Without resume support, a crash near the end would require restarting from scratch. The batch ID pattern `opendosm-YYYY-MM` provides per-file idempotency.                                   |

---

## Data Model

```
opendosm_items
  item_code      PK, string
  item           Malay product name
  translated_name English translation (Gemini, nullable)
  unit, item_group, item_category

product_opendosm_mappings
  mapping_id     PK
  item_code      FK → opendosm_items
  product_id     FK → products
  confidence     "0.80" | "0.45" (bucket, not actual similarity)
  status         "approved" | "pending_review" | "rejected"
  mapped_by      "auto" | admin_user_id
  UNIQUE(product_id, item_code)

opendosm_imports               ← pricecatcher upload tracking
  opendosm_import_id  PK
  status              "processing" | "completed" | "failed"
  file_path, file_name, dataset_version
  rows_read, rows_loaded, rows_rejected, rows_skipped
  started_at, finished_at, error_summary

opendosm_prices                ← raw staging table (API upload flow)
  opendosm_price_id  PK
  item_code          FK → opendosm_items
  date               price observation date
  price              MYR decimal
  source_batch_id    e.g. "pricecatcher-{import_id}"

price_histories                ← canonical app data (CLI Stage 3 flow)
  price_history_id   PK
  product_listing_id FK → product_listings
  price              MYR decimal
  observed_at        timestamp
  source             PriceSource.OPENDOSM
  source_batch_id    "opendosm-YYYY-MM"
```

---

## Draw.io Compatible Diagrams

Import each block separately into draw.io via **Extras → Edit Diagram → Mermaid**.

### A — HTTP Upload Flows

```
%% OpenDOSM HTTP Upload Flows
flowchart TD
    UI([Admin UI\nOpenDOSM Import Page])
    UI --> BTN_A[Upload Lookup Item button]
    UI --> BTN_B[Upload Pricecatcher button]
    BTN_A --> UPLOAD_A["POST /imports/opendosm/lookup-item\nmultipart .parquet ≤50MB"]
    BTN_B --> UPLOAD_B["POST /imports/opendosm/pricecatcher\nmultipart .parquet ≤500MB"]
    UPLOAD_A --> MA[Multer DiskStorage\nuploads/opendosm/]
    UPLOAD_B --> MB[Multer DiskStorage\nuploads/opendosm/]

    MA --> PA[ParquetParserService\nparseLookupItem\nBROTLI decode full load]
    PA --> FA{item_code > 0\nAND item != null?}
    FA -->|No| DISCARD[Discard row]
    FA -->|Yes| UPSERT_ITEM[OpendosmItemsRepo\nupsertBatch\nON CONFLICT DO UPDATE]
    UPSERT_ITEM --> SYNC_RESP([201 itemsUpserted: N\nSynchronous])

    MB --> CREATE_REC[OpendosmImportsRepo.create\nstatus = processing]
    CREATE_REC --> ENQUEUE[importQueue.add\nopendosm-pricecatcher job\nRedis BullMQ]
    ENQUEUE --> ASYNC_RESP([201 status: processing\nAsynchronous])
    ENQUEUE --> WORKER[Worker picks up job\nOpendosmImportProcessor]
    WORKER --> FK_GUARD[Load validItemCodes\nfrom opendosm_items\nbuild Set for FK safety]
    FK_GUARD --> STREAM[parsePricecatcher\nasync generator 1000-row batches]
    STREAM --> FK_CHECK{item_code in\nvalidItemCodes?}
    FK_CHECK -->|No| REJECT[Skip: FK violation\nrowsRejected++]
    FK_CHECK -->|Yes| STAGE[OpendosmPricesRepo\ncreateBatch\nINSERT opendosm_prices\nON CONFLICT DO NOTHING]
    STAGE --> PROGRESS[Update opendosm_imports\nrowsRead rowsLoaded progress]
    REJECT --> MORE_BATCHES{More batches?}
    PROGRESS --> MORE_BATCHES
    MORE_BATCHES -->|Yes| STREAM
    MORE_BATCHES -->|No| COMPLETE[Update status=completed\nfinishedAt + final counts]

    classDef ui fill:#e8e8e8
    classDef sync fill:#c8f0c8
    classDef async fill:#d0d8ff
    classDef worker fill:#fff0c0
    class UI,BTN_A,BTN_B ui
    class UPLOAD_A,MA,PA,FA,UPSERT_ITEM,SYNC_RESP sync
    class UPLOAD_B,MB,CREATE_REC,ENQUEUE,ASYNC_RESP async
    class WORKER,FK_GUARD,STREAM,FK_CHECK,REJECT,STAGE,PROGRESS,MORE_BATCHES,COMPLETE worker
```

### B — Stage 2 + 3: Pipeline (Async)

```
%% OpenDOSM Pipeline — Stage 2 (Matching) then Stage 3 (Price Import) in one job
flowchart TD
    UI([Admin UI\nOpenDOSM Import Page]) --> BTN[Run Pipeline button]
    BTN --> TRIGGER(["POST /imports/opendosm/run-pipeline"])
    TRIGGER --> QUERY[Query opendosm_imports\nstatus=completed]
    QUERY --> ENQUEUE[importQueue.add\nopendosm-pipeline job\nwith uploads array]
    ENQUEUE --> RESP([202 Pipeline job enqueued])
    ENQUEUE --> WORKER[Worker: OpendosmImportProcessor\npicks up opendosm-pipeline job]

    WORKER --> S2[Step 1: matchAll\nPricecatcherMatchingService]
    S2 --> FIND_ALL[findAll from opendosm_items]
    FIND_ALL --> TRANSLATE{Untranslated items\nAND Gemini key?}
    TRANSLATE -->|Yes| GEMINI[TranslationService.translateBatch\n50 items per chunk 5s delay\nGemini gemini-2.5-flash-lite]
    GEMINI --> PERSIST_TRANS[updateTranslatedNameBatch\nDB transaction]
    TRANSLATE -->|No| FALLBACK[Use Malay names\nas fallback]
    PERSIST_TRANS --> RELOAD[Reload items with translations]
    FALLBACK --> RELOAD

    RELOAD --> MATCH_LOOP[For each item: matchItem]
    MATCH_LOOP --> IDEMPOTENT{Already in\nproduct_opendosm_mappings?}
    IDEMPOTENT -->|Yes| ALREADY[already_mapped skip]
    IDEMPOTENT -->|No| LOW_TRGM[ProductsRepo\nfindBySimilarName threshold=0.3\npg_trgm similarity]
    LOW_TRGM --> ANY_CANDIDATES{similarity >= 0.3\nfor any product?}
    ANY_CANDIDATES -->|No| SKIP[skipped no match]
    ANY_CANDIDATES -->|Yes| HIGH_TRGM[ProductsRepo\nfindBySimilarName threshold=0.6]
    HIGH_TRGM --> IS_HIGH{Same product\nin both sets?}
    IS_HIGH -->|Yes| APPROVED[auto_approved\nconfidence=0.80]
    IS_HIGH -->|No| PENDING[pending_review\nconfidence=0.45]
    APPROVED --> UPSERT_MAP[MappingRepo.upsert\nproduct_opendosm_mappings\nON CONFLICT DO UPDATE]
    PENDING --> UPSERT_MAP
    UPSERT_MAP --> NEXT{More items?}
    NEXT -->|Yes| MATCH_LOOP
    NEXT -->|No| SUMMARY[MatchingSummary\n~96 approved ~419 pending ~241 skipped]

    SUMMARY --> S3[Step 2: importFromUploads\nPricecatcherPriceImportService]
    S3 --> ENSURE_SM[ensureOpendosmSupermarket\nOpenDOSM DOSM virtual retailer]
    ENSURE_SM --> LOAD_MAP[findAllApproved mappings\nbuild Map<itemCode,mapping>\nO1 lookup]
    LOAD_MAP --> FILE_LOOP[For each upload record]
    FILE_LOOP --> RESUME{countBySourceBatchId\nopendosm-YYYY-MM > 0?}
    RESUME -->|Yes| SKIP_FILE[Skip file\nresume support after crash]
    RESUME -->|No| PARSE[parsePricecatcher\n1000-row batches\nasync generator]
    PARSE --> ROW_LOOP[For each row in batch]
    ROW_LOOP --> MAP_LOOKUP{item_code in\napprovedMappings Map?}
    MAP_LOOKUP -->|No| SKIP_ROW[Skip ~87% of rows\nno approved mapping]
    MAP_LOOKUP -->|Yes| CACHE_CHECK{productId in\nlistingCache?}
    CACHE_CHECK -->|No| FIND_CREATE[ProductListingsRepo\nfindOrCreateForOpendosm\nON CONFLICT DO NOTHING]
    FIND_CREATE --> CACHE_SET[listingCache.set\nproductId listing]
    CACHE_CHECK -->|Yes| USE_CACHE[Use cached listingId]
    CACHE_SET --> BUILD_ROW[Build NewPriceHistory\nsource=OPENDOSM currency=MYR]
    USE_CACHE --> BUILD_ROW
    BUILD_ROW --> ACCUM[Accumulate priceRows batch]
    SKIP_ROW --> BATCH_DONE{Batch complete?}
    ACCUM --> BATCH_DONE
    BATCH_DONE -->|No| ROW_LOOP
    BATCH_DONE -->|Yes| INSERT[PriceHistoriesRepo\ncreateBatch\nINSERT price_histories]
    INSERT --> MORE_FILES{More uploads?}
    SKIP_FILE --> MORE_FILES
    MORE_FILES -->|Yes| FILE_LOOP
    MORE_FILES -->|No| DONE([PriceImportSummary\nfilesProcessed pricesInserted])

    classDef ui fill:#e8e8e8
    classDef trigger fill:#c8f0c8
    classDef s2 fill:#d0d8ff
    classDef s3 fill:#fff0c0
    class UI,BTN ui
    class TRIGGER,QUERY,ENQUEUE,RESP trigger
    class S2,FIND_ALL,TRANSLATE,GEMINI,PERSIST_TRANS,FALLBACK,RELOAD,MATCH_LOOP,IDEMPOTENT,ALREADY,LOW_TRGM,ANY_CANDIDATES,HIGH_TRGM,IS_HIGH,APPROVED,PENDING,UPSERT_MAP,NEXT,SUMMARY s2
    class S3,ENSURE_SM,LOAD_MAP,FILE_LOOP,RESUME,SKIP_FILE,PARSE,ROW_LOOP,MAP_LOOKUP,SKIP_ROW,CACHE_CHECK,FIND_CREATE,CACHE_SET,USE_CACHE,BUILD_ROW,ACCUM,BATCH_DONE,INSERT,MORE_FILES,DONE s3
```
