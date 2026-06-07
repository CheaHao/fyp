// ─── PRICE HISTORIES REPOSITORY ────────────────────────────────────────────
//
// Data-access layer for the `price_histories` table — the append-only time
// series of price observations. Each row records a single price observation
// for a product listing at a specific point in time.
//
// This is the core data store for ValueTrack's price tracking. Data comes from:
//   - Retailer scraping (Aeon, Mydin, etc.) via worker processors
//   - OpenDOSM PriceCatcher import (government data, Step 3 of pipeline)
//
// Key fields:
//   - product_listing_id: FK to product_listings (product + supermarket combo)
//   - price: observed price in the listing's currency
//   - observed_at: when the price was recorded
//   - source: PriceSource enum ("scrape", "opendosm", etc.)
//   - source_batch_id: groups rows by import batch (e.g. "opendosm-2024-01")
//     Used for resume support and data lineage tracking.
//
// The table can grow very large (8.97M+ records from OpenDOSM alone).
// Queries should always filter by product_listing_id and/or date range.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, count, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { priceHistories } from '@database/schema';
import { NewPriceHistory, PriceHistory } from '../interfaces';

@Injectable()
export class PriceHistoriesRepository {
  private readonly logger = new Logger(PriceHistoriesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Insert or update a single price observation. Uses ON CONFLICT to prevent
   * duplicate rows for the same listing+date+source combination.
   * If a row already exists for today, it updates the price and observed_at.
   *
   * NOTE: Uses raw SQL because the unique index
   * `uq_price_histories_listing_date_source` includes an expression column
   * `DATE(observed_at AT TIME ZONE 'UTC')` which Drizzle's `onConflictDoUpdate`
   * target array does not support (it converts non-column SQL to `"undefined"`).
   */
  async create(data: NewPriceHistory): Promise<PriceHistory> {
    const rows = await this.db.execute<PriceHistory>(sql`
      INSERT INTO ${priceHistories} (
        product_listing_id, price, unit_price, unit_price_unit,
        currency, observed_at, source, source_batch_id
      ) VALUES (
        ${data.productListingId}, ${data.price}, ${data.unitPrice ?? null},
        ${data.unitPriceUnit ?? null}, ${data.currency ?? 'MYR'},
        ${data.observedAt}, ${data.source}, ${data.sourceBatchId ?? null}
      )
      ON CONFLICT (product_listing_id, (DATE(observed_at AT TIME ZONE 'UTC')), source)
      DO UPDATE SET
        price = EXCLUDED.price,
        unit_price = EXCLUDED.unit_price,
        unit_price_unit = EXCLUDED.unit_price_unit,
        currency = EXCLUDED.currency,
        observed_at = EXCLUDED.observed_at,
        source_batch_id = EXCLUDED.source_batch_id
      RETURNING
        price_history_id    AS "priceHistoryId",
        product_listing_id  AS "productListingId",
        price,
        unit_price          AS "unitPrice",
        unit_price_unit     AS "unitPriceUnit",
        currency,
        observed_at         AS "observedAt",
        source,
        source_batch_id     AS "sourceBatchId"
    `);
    const history = rows.rows[0];
    this.logger.log(`Price history upserted: ${history.priceHistoryId}`);
    return history;
  }

  /**
   * Bulk-insert price observations. Used by the ingestion fast-path batch
   * write and OpenDOSM pipeline. Uses ON CONFLICT to handle duplicates.
   * Returns the upserted rows (with generated IDs and timestamps).
   *
   * NOTE: Uses raw SQL — see create() comment.
   */
  async createBatch(items: NewPriceHistory[]): Promise<PriceHistory[]> {
    if (items.length === 0) return [];

    // 8 parameters per row; stay well under PostgreSQL's 65535 limit
    const CHUNK_SIZE = 500;
    const allRows: PriceHistory[] = [];

    for (let i = 0; i < items.length; i += CHUNK_SIZE) {
      const chunk = items.slice(i, i + CHUNK_SIZE);
      const valueFragments = chunk.map(
        (item) =>
          sql`(${item.productListingId}, ${item.price}, ${item.unitPrice ?? null}, ${item.unitPriceUnit ?? null}, ${item.currency ?? 'MYR'}, ${item.observedAt}, ${item.source}, ${item.sourceBatchId ?? null})`,
      );

      const rows = await this.db.execute<PriceHistory>(sql`
        INSERT INTO ${priceHistories} (
          product_listing_id, price, unit_price, unit_price_unit,
          currency, observed_at, source, source_batch_id
        ) VALUES ${sql.join(valueFragments, sql`, `)}
        ON CONFLICT (product_listing_id, (DATE(observed_at AT TIME ZONE 'UTC')), source)
        DO UPDATE SET
          price = EXCLUDED.price,
          unit_price = EXCLUDED.unit_price,
          unit_price_unit = EXCLUDED.unit_price_unit,
          currency = EXCLUDED.currency,
          observed_at = EXCLUDED.observed_at,
          source_batch_id = EXCLUDED.source_batch_id
        RETURNING
          price_history_id    AS "priceHistoryId",
          product_listing_id  AS "productListingId",
          price,
          unit_price          AS "unitPrice",
          unit_price_unit     AS "unitPriceUnit",
          currency,
          observed_at         AS "observedAt",
          source,
          source_batch_id     AS "sourceBatchId"
      `);
      allRows.push(...rows.rows);
    }

    return allRows;
  }

  /**
   * Count rows with a specific source_batch_id. Used for resume support:
   * if a batch ID (e.g. "opendosm-2024-01") already has records, that file
   * was already imported and can be skipped. This avoids duplicate inserts
   * when restarting after a crash.
   *
   * Uses Drizzle's count() aggregate for efficiency (single-row result).
   */
  async countBySourceBatchId(sourceBatchId: string): Promise<number> {
    const [row] = await this.db
      .select({ cnt: count() })
      .from(priceHistories)
      .where(eq(priceHistories.sourceBatchId, sourceBatchId));
    return row ? Number(row.cnt) : 0;
  }

  /** Find a single price history record by its UUID primary key */
  async findById(priceHistoryId: string): Promise<PriceHistory | undefined> {
    const [history] = await this.db
      .select()
      .from(priceHistories)
      .where(eq(priceHistories.priceHistoryId, priceHistoryId))
      .limit(1);
    return history;
  }

  /**
   * Get paginated price history for a specific product listing.
   * Ordered chronologically by observed_at. Used by the price chart API.
   */
  async findByListingId(
    productListingId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .where(eq(priceHistories.productListingId, productListingId))
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db
        .select({ count: priceHistories.priceHistoryId })
        .from(priceHistories)
        .where(eq(priceHistories.productListingId, productListingId)),
    ]);

    return { data, total: countResult.length };
  }

  /**
   * Get paginated price history within a date range for a product listing.
   * Used for charting and analytics APIs where the caller specifies
   * a time window (e.g. last 30 days, last 6 months).
   */
  async findByListingIdAndDateRange(
    productListingId: string,
    startDate: Date,
    endDate: Date,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;
    const conditions = and(
      eq(priceHistories.productListingId, productListingId),
      gte(priceHistories.observedAt, startDate),
      lte(priceHistories.observedAt, endDate),
    );

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .where(conditions)
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db
        .select({ count: priceHistories.priceHistoryId })
        .from(priceHistories)
        .where(conditions),
    ]);

    return { data, total: countResult.length };
  }

  /**
   * Check if a price observation already exists for a listing on a given date.
   * Used by scraping workers to avoid inserting duplicate prices for the same
   * product on the same day (deduplication at the application level).
   */
  async existsForListingToday(productListingId: string, date: Date): Promise<boolean> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    const result = await this.db
      .select({ id: priceHistories.priceHistoryId })
      .from(priceHistories)
      .where(
        and(
          eq(priceHistories.productListingId, productListingId),
          gte(priceHistories.observedAt, startOfDay),
          lte(priceHistories.observedAt, endOfDay),
        ),
      )
      .limit(1);
    return result.length > 0;
  }

  /**
   * Batch dedup check: find which listing IDs already have a price_history
   * row on the given date. Returns a Set for O(1) lookup.
   * Used by the ingestion pipeline to eliminate N individual dedup queries.
   */
  async findListingIdsWithHistoryOnDate(listingIds: string[], date: Date): Promise<Set<string>> {
    if (listingIds.length === 0) return new Set();

    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Process in chunks to stay within Postgres parameter limits
    const CHUNK_SIZE = 5000;
    const result = new Set<string>();

    for (let i = 0; i < listingIds.length; i += CHUNK_SIZE) {
      const chunk = listingIds.slice(i, i + CHUNK_SIZE);
      const rows = await this.db
        .selectDistinct({ listingId: priceHistories.productListingId })
        .from(priceHistories)
        .where(
          and(
            inArray(priceHistories.productListingId, chunk),
            gte(priceHistories.observedAt, startOfDay),
            lte(priceHistories.observedAt, endOfDay),
          ),
        );
      for (const row of rows) {
        result.add(row.listingId);
      }
    }

    return result;
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: PriceHistory[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(priceHistories)
        .limit(limit)
        .offset(offset)
        .orderBy(priceHistories.observedAt),
      this.db.select({ count: priceHistories.priceHistoryId }).from(priceHistories),
    ]);

    return { data, total: countResult.length };
  }

  /**
   * Get daily-aggregated price history for a listing within a date range.
   * Returns one row per day with the latest price observed that day.
   * Used by chart APIs — max ~365 rows per year, no pagination needed.
   */
  async findDailyByListingIdAndDateRange(
    productListingId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<{ date: string; price: string; currency: string }[]> {
    const rows = await this.db.execute<{ date: string; price: string; currency: string }>(sql`
      SELECT
        DATE(observed_at AT TIME ZONE 'UTC') AS date,
        (array_agg(price ORDER BY observed_at DESC))[1] AS price,
        (array_agg(currency ORDER BY observed_at DESC))[1] AS currency
      FROM price_histories
      WHERE product_listing_id = ${productListingId}
        AND DATE(observed_at AT TIME ZONE 'UTC') >= DATE(${startDate})
        AND DATE(observed_at AT TIME ZONE 'UTC') <= DATE(${endDate})
      GROUP BY DATE(observed_at AT TIME ZONE 'UTC')
      ORDER BY date ASC
    `);
    return rows.rows;
  }

  /**
   * Get daily-aggregated price history for ALL listings of a product within a date range.
   * Returns one row per day with the lowest price observed across all listings that day.
   * Used by product detail chart APIs to show a complete price trend.
   */
  async findDailyByProductIdAndDateRange(
    productId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<{ date: string; price: string; currency: string }[]> {
    const rows = await this.db.execute<{ date: string; price: string; currency: string }>(sql`
      SELECT
        DATE(ph.observed_at AT TIME ZONE 'UTC') AS date,
        MIN(ph.price)::text AS price,
        (array_agg(ph.currency ORDER BY ph.observed_at DESC))[1] AS currency
      FROM price_histories ph
      INNER JOIN product_listings pl ON pl.product_listing_id = ph.product_listing_id
      WHERE pl.product_id = ${productId}
        AND DATE(ph.observed_at AT TIME ZONE 'UTC') >= DATE(${startDate})
        AND DATE(ph.observed_at AT TIME ZONE 'UTC') <= DATE(${endDate})
      GROUP BY DATE(ph.observed_at AT TIME ZONE 'UTC')
      ORDER BY date ASC
    `);
    return rows.rows;
  }

  async delete(priceHistoryId: string): Promise<boolean> {
    const result = await this.db
      .delete(priceHistories)
      .where(eq(priceHistories.priceHistoryId, priceHistoryId))
      .returning();
    return result.length > 0;
  }
}
