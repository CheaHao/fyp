// ─── OPENDOSM ITEMS REPOSITORY ─────────────────────────────────────────────
//
// Data-access layer for the `opendosm_items` table, which stores the product
// catalog parsed from OpenDOSM's lookup_item.parquet file.
//
// Each row represents one product tracked by the Department of Statistics:
//   - item_code: unique ID (e.g. "1" for "Beras Tempatan")
//   - item: Malay product name
//   - translated_name: English translation (populated by Gemini in Step 2)
//   - unit, item_group, item_category: classification metadata
//
// Key operations for the import pipeline:
//   - upsertBatch(): Step 1 — bulk insert/update from parquet parsing
//   - findAllWithoutTranslation(): Step 2 — find items needing Gemini translation
//   - updateTranslatedNameBatch(): Step 2 — persist translations
//   - findAll(): Step 2 — reload all items for fuzzy matching
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { opendosmItems } from '@database/schema';

/** Select type inferred from opendosm_items schema */
export type OpendosmItem = typeof opendosmItems.$inferSelect;
/** Insert type inferred from opendosm_items schema */
export type NewOpendosmItem = typeof opendosmItems.$inferInsert;

@Injectable()
export class OpendosmItemsRepository {
  private readonly logger = new Logger(OpendosmItemsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Bulk insert or update OpenDOSM items from parquet parsing.
   *
   * Uses ON CONFLICT DO UPDATE on item_code to handle re-imports:
   * if the product catalog changes between OpenDOSM releases, existing
   * items get their names/categories updated rather than duplicated.
   *
   * @param items  Array of items parsed from lookup_item.parquet
   * @returns Number of rows affected (inserted + updated)
   */
  async upsertBatch(
    items: {
      itemCode: string;
      item: string;
      unit: string | null;
      itemGroup: string | null;
      itemCategory: string | null;
    }[],
  ): Promise<number> {
    if (items.length === 0) return 0;

    const result = await this.db
      .insert(opendosmItems)
      .values(items)
      .onConflictDoUpdate({
        target: opendosmItems.itemCode,
        set: {
          item: sql`excluded.item`,
          unit: sql`excluded.unit`,
          itemGroup: sql`excluded.item_group`,
          itemCategory: sql`excluded.item_category`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ itemCode: opendosmItems.itemCode });

    return result.length;
  }

  /** Find a single item by its OpenDOSM item_code (primary key lookup) */
  async findByItemCode(itemCode: string): Promise<OpendosmItem | undefined> {
    const [record] = await this.db
      .select()
      .from(opendosmItems)
      .where(eq(opendosmItems.itemCode, itemCode))
      .limit(1);
    return record;
  }

  /** Load all OpenDOSM items. Used by matchAll() to iterate for fuzzy matching. */
  async findAll(): Promise<OpendosmItem[]> {
    return this.db.select().from(opendosmItems);
  }

  /** Find items that haven't been translated yet (translated_name IS NULL) */
  async findAllWithoutTranslation(): Promise<OpendosmItem[]> {
    return this.db
      .select()
      .from(opendosmItems)
      .where(sql`${opendosmItems.translatedName} IS NULL`);
  }

  /** Update a single item's translated name (used for one-off corrections) */
  async updateTranslatedName(itemCode: string, translatedName: string): Promise<void> {
    await this.db
      .update(opendosmItems)
      .set({ translatedName, updatedAt: new Date() })
      .where(eq(opendosmItems.itemCode, itemCode));
  }

  /**
   * Batch-update translated names within a single database transaction.
   * Called after Gemini translation to persist all results atomically.
   * Uses a transaction so that a partial failure doesn't leave the DB
   * in an inconsistent state (some translated, some not).
   */
  async updateTranslatedNameBatch(
    updates: { itemCode: string; translatedName: string }[],
  ): Promise<void> {
    if (updates.length === 0) return;
    // Use a transaction for batch updates
    await this.db.transaction(async (tx) => {
      for (const { itemCode, translatedName } of updates) {
        await tx
          .update(opendosmItems)
          .set({ translatedName, updatedAt: new Date() })
          .where(eq(opendosmItems.itemCode, itemCode));
      }
    });
  }
}
