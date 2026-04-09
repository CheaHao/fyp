// ─── OPENDOSM IMPORT INTERFACES ───────────────────────────────────────────────
//
// TypeScript types for the opendosm_imports table, inferred from the Drizzle
// schema so they stay in sync with migrations automatically.
//
// OpendosmImport (SELECT) — full row including computed/default columns:
//   opendosm_import_id  UUID primary key
//   user_id             FK to users — who uploaded the file
//   status              'processing' | 'completed' | 'failed'
//   file_path           absolute path to uploaded .parquet file on disk
//   file_name           original filename from the client (e.g. pricecatcher_2024-12.parquet)
//   dataset_version     optional tag (e.g. "2024-12") for lineage tracking
//   rows_read           total parquet rows yielded by the async generator
//   rows_loaded         rows inserted into opendosm_prices
//   rows_rejected       rows with unknown item_code (FK guard filtered out)
//   rows_skipped        rows that already existed (ON CONFLICT DO NOTHING)
//   uploaded_at         when the file was received
//   started_at          when the worker began processing (null until job starts)
//   finished_at         when processing completed or failed (null until done)
//   error_summary       first error message (null on success)
//   created_at          DB insert timestamp
//   job_run_id          FK to job_runs (optional, set by BaseWorkerProcessor)
//
// NewOpendosmImport (INSERT) — only required fields; defaults handle the rest:
//   Required: user_id, file_path, file_name
//   Optional: status (defaults to 'processing'), dataset_version, job_run_id
// ─────────────────────────────────────────────────────────────────────────────

import { opendosmImports } from '@database/schema';

export type OpendosmImport = typeof opendosmImports.$inferSelect;
export type NewOpendosmImport = typeof opendosmImports.$inferInsert;
