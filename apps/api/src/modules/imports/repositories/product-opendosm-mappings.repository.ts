// ─── PRODUCT-OPENDOSM MAPPINGS REPOSITORY ──────────────────────────────────
//
// Data-access layer for `product_opendosm_mappings`, which links OpenDOSM
// item codes to canonical products in the `products` table.
//
// Each mapping has:
//   - item_code: references opendosm_items.item_code
//   - product_id: references products.product_id
//   - confidence: hardcoded bucket value ("0.80" or "0.45") from fuzzy matching
//   - status: "approved" | "pending_review" | "rejected" (from MappingStatus enum)
//   - mapped_by: "auto" (pipeline) or admin user ID (manual review)
//
// Unique constraint on (product_id, item_code) prevents duplicate mappings.
//
// Used by:
//   - Step 2 (matching): upsert() to create/update mappings
//   - Step 3 (price import): findAllApproved() to build the item_code → product lookup
//   - Admin UI: findByStatus() with pagination, updateStatus() for review workflow
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { productOpendosmMappings, opendosmItems, products } from '@database/schema';

/** Select type for product_opendosm_mappings rows */
export type ProductOpendosmMapping = typeof productOpendosmMappings.$inferSelect;
/** Insert type for product_opendosm_mappings rows */
export type NewProductOpendosmMapping = typeof productOpendosmMappings.$inferInsert;

@Injectable()
export class ProductOpendosmMappingsRepository {
  private readonly logger = new Logger(ProductOpendosmMappingsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Insert or update a mapping between an OpenDOSM item and a canonical product.
   *
   * Uses ON CONFLICT DO UPDATE on the (product_id, item_code) unique constraint
   * so that re-running the matching pipeline updates confidence/status without
   * creating duplicate rows. This is the primary write method for Step 2.
   *
   * @returns The upserted mapping row
   */
  async upsert(data: {
    productId: string;
    itemCode: string;
    confidence: string | null;
    status: string;
    translatedName: string | null;
    priceDeviationPct: string | null;
    mappedBy: string;
  }): Promise<ProductOpendosmMapping> {
    const [result] = await this.db
      .insert(productOpendosmMappings)
      .values(data)
      .onConflictDoUpdate({
        target: [productOpendosmMappings.productId, productOpendosmMappings.itemCode],
        set: {
          confidence: sql`excluded.confidence`,
          status: sql`excluded.status`,
          translatedName: sql`excluded.translated_name`,
          priceDeviationPct: sql`excluded.price_deviation_pct`,
          mappedBy: sql`excluded.mapped_by`,
        },
      })
      .returning();
    return result;
  }

  /** Find any mapping (regardless of status) for an item_code. Used for idempotency checks. */
  async findByItemCode(itemCode: string): Promise<ProductOpendosmMapping | undefined> {
    const [record] = await this.db
      .select()
      .from(productOpendosmMappings)
      .where(eq(productOpendosmMappings.itemCode, itemCode))
      .limit(1);
    return record;
  }

  /** Find an approved mapping for an item_code. Used during price import to check eligibility. */
  async findApprovedByItemCode(itemCode: string): Promise<ProductOpendosmMapping | undefined> {
    const [record] = await this.db
      .select()
      .from(productOpendosmMappings)
      .where(
        and(
          eq(productOpendosmMappings.itemCode, itemCode),
          eq(productOpendosmMappings.status, 'approved'),
        ),
      )
      .limit(1);
    return record;
  }

  /**
   * Load all approved mappings. Called once at the start of Step 3 (price import)
   * to build an in-memory Map<itemCode, mapping> for O(1) lookups per parquet row.
   * With ~96 approved mappings, the result set is trivially small.
   */
  async findAllApproved(): Promise<ProductOpendosmMapping[]> {
    return this.db
      .select()
      .from(productOpendosmMappings)
      .where(eq(productOpendosmMappings.status, 'approved'));
  }

  /**
   * Find mappings by status with pagination and JOINed context.
   *
   * Used by the admin review UI to display pending_review mappings alongside
   * the original Malay item name (from opendosm_items) and the matched
   * product name (from products). This helps admins evaluate match quality.
   *
   * @param status  MappingStatus value ("approved", "pending_review", "rejected")
   * @param page    1-indexed page number
   * @param limit   Rows per page
   * @returns Paginated result with enriched mapping data
   */
  async findByStatus(
    status: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{
    data: (ProductOpendosmMapping & { itemName: string | null; productName: string | null })[];
    total: number;
  }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select({
          mappingId: productOpendosmMappings.mappingId,
          productId: productOpendosmMappings.productId,
          itemCode: productOpendosmMappings.itemCode,
          confidence: productOpendosmMappings.confidence,
          status: productOpendosmMappings.status,
          translatedName: productOpendosmMappings.translatedName,
          priceDeviationPct: productOpendosmMappings.priceDeviationPct,
          adminNotes: productOpendosmMappings.adminNotes,
          mappedBy: productOpendosmMappings.mappedBy,
          createdAt: productOpendosmMappings.createdAt,
          itemName: opendosmItems.item,
          productName: products.name,
        })
        .from(productOpendosmMappings)
        .leftJoin(opendosmItems, eq(productOpendosmMappings.itemCode, opendosmItems.itemCode))
        .leftJoin(products, eq(productOpendosmMappings.productId, products.productId))
        .where(eq(productOpendosmMappings.status, status))
        .limit(limit)
        .offset(offset)
        .orderBy(productOpendosmMappings.createdAt),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(productOpendosmMappings)
        .where(eq(productOpendosmMappings.status, status)),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  /**
   * Update a mapping's status (e.g. pending_review → approved or rejected).
   * Used by the admin review workflow. Optional adminNotes field allows
   * reviewers to document their reasoning for approval/rejection.
   */
  async updateStatus(
    mappingId: string,
    status: string,
    adminNotes?: string,
  ): Promise<ProductOpendosmMapping | undefined> {
    const updateData: Record<string, unknown> = { status };
    if (adminNotes !== undefined) updateData.adminNotes = adminNotes;

    const [record] = await this.db
      .update(productOpendosmMappings)
      .set(updateData)
      .where(eq(productOpendosmMappings.mappingId, mappingId))
      .returning();
    return record;
  }

  /** Find all mappings for a given product (reverse lookup by product_id) */
  async findByProductId(productId: string): Promise<ProductOpendosmMapping[]> {
    return this.db
      .select()
      .from(productOpendosmMappings)
      .where(eq(productOpendosmMappings.productId, productId));
  }
}
