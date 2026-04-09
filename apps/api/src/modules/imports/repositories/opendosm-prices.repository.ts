// ─── OPENDOSM PRICES REPOSITORY ──────────────────────────────────────────────
//
// Data-access layer for the `opendosm_prices` STAGING table.
//
// This table stores raw pricecatcher_YYYY-MM.parquet rows uploaded via the API
// async flow. It is NOT the canonical price data used by the app — that lives in
// `price_histories` (populated by PricecatcherPriceImportService via
// POST /imports/opendosm/price-import).
//
// Schema:
//   opendosm_price_id  PK UUID
//   item_code          FK → opendosm_items.item_code
//   date               price observation date (YYYY-MM-DD)
//   price              MYR decimal value
//   source_batch_id    e.g. "pricecatcher-{opendosm_import_id}"
//
// Purpose of the staging table:
//   The API upload flow writes raw government price data here before any product
//   matching has occurred. Operators can inspect the staged data (row counts,
//   price distributions) before triggering Stage 2 (POST /imports/opendosm/match)
//   and Stage 3 (POST /imports/opendosm/price-import) which write to price_histories.
//
// createBatch() uses ON CONFLICT DO NOTHING to handle re-uploads of the same
// monthly file without causing errors. Duplicate rows are silently skipped and
// counted as rowsSkipped in the import record.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { opendosmPrices } from '@database/schema';

export type OpendosmPrice = typeof opendosmPrices.$inferSelect;
export type NewOpendosmPrice = typeof opendosmPrices.$inferInsert;

@Injectable()
export class OpendosmPricesRepository {
  private readonly logger = new Logger(OpendosmPricesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async createBatch(
    prices: {
      itemCode: string;
      date: string;
      price: string;
      sourceBatchId: string | null;
    }[],
  ): Promise<number> {
    if (prices.length === 0) return 0;

    const result = await this.db
      .insert(opendosmPrices)
      .values(prices)
      .onConflictDoNothing()
      .returning({ id: opendosmPrices.opendosmPriceId });

    return result.length;
  }

  async deleteByBatchId(batchId: string): Promise<number> {
    const result = await this.db
      .delete(opendosmPrices)
      .where(eq(opendosmPrices.sourceBatchId, batchId))
      .returning();

    return result.length;
  }
}
