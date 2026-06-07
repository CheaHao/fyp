// ─── PRODUCTS REPOSITORY ─────────────────────────────────────────────────────
//
// Data-access layer for the canonical `products` table. Provides CRUD plus:
//   - createBatch()              — bulk insert for seeding pipelines
//   - findBySimilarName()        — pg_trgm fuzzy name search
//   - findBySimilarNameAndBrand()— brand-weighted fuzzy search (70/30 scoring)
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, gt, desc, isNull } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { products } from '@database/schema';
import { NewProduct, Product } from '../interfaces';

@Injectable()
export class ProductsRepository {
  private readonly logger = new Logger(ProductsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewProduct): Promise<Product> {
    const [product] = await this.db.insert(products).values(data).returning();
    this.logger.log(`Product created: ${product.productId}`);
    return product;
  }

  async findById(productId: string): Promise<Product | undefined> {
    const [product] = await this.db
      .select()
      .from(products)
      .where(eq(products.productId, productId))
      .limit(1);
    return product;
  }

  /**
   * Look up a canonical product by its EAN-13 barcode.
   * Uses the partial index idx_products_barcode for O(1) lookup.
   * Called by IngestionService Step 0 (barcode-first matching).
   */
  /**
   * Find an existing product by exact (name, brand) match.
   * Used by seeding pipeline to avoid creating duplicate canonical products.
   *
   * Uses case-insensitive name matching (LOWER/TRIM) and a forgiving brand
   * strategy: when the scraped brand is NULL the query still matches products
   * that have a brand set (since the brand may have come from another source).
   */
  async findByNameAndBrand(name: string, brand: string | null): Promise<Product | undefined> {
    const normalizedName = name.trim();

    // 1. Try exact (case-insensitive) name + brand match
    if (brand) {
      const [exact] = await this.db
        .select()
        .from(products)
        .where(
          and(
            sql`LOWER(TRIM(${products.name})) = LOWER(${normalizedName})`,
            sql`LOWER(TRIM(${products.brand})) = LOWER(${brand.trim()})`,
          ),
        )
        .limit(1);
      if (exact) return exact;
    }

    // 2. Fallback: match by name only (case-insensitive).
    //    This handles the common case where one scraper provides a brand and
    //    another doesn't (e.g. Jaya Grocer filters out Shopify vendor names).
    const [byName] = await this.db
      .select()
      .from(products)
      .where(sql`LOWER(TRIM(${products.name})) = LOWER(${normalizedName})`)
      .limit(1);
    return byName;
  }

  async findByBarcode(barcode: string): Promise<Product | undefined> {
    const [product] = await this.db
      .select()
      .from(products)
      .where(eq(products.barcode, barcode))
      .limit(1);
    return product;
  }

  async findAll(page: number = 1, limit: number = 20): Promise<{ data: Product[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db.select().from(products).limit(limit).offset(offset).orderBy(products.createdAt),
      this.db.select({ count: products.productId }).from(products),
    ]);

    return { data, total: countResult.length };
  }

  async findByCategoryId(
    categoryId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: Product[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(products)
        .where(eq(products.categoryId, categoryId))
        .limit(limit)
        .offset(offset)
        .orderBy(products.createdAt),
      this.db
        .select({ count: products.productId })
        .from(products)
        .where(eq(products.categoryId, categoryId)),
    ]);

    return { data, total: countResult.length };
  }

  /**
   * Fuzzy name search using PostgreSQL's pg_trgm extension.
   *
   * The similarity() function computes the ratio of shared trigrams between
   * two strings (0.0 = no match, 1.0 = identical). Results are filtered by
   * the threshold and ordered by descending similarity, returning the top 5.
   *
   * This is the core matching engine used by Step 2 of the OpenDOSM pipeline.
   * It's called twice per item: once at threshold 0.3 (minimum match) and
   * once at 0.6 (auto-approve threshold) to determine confidence bucket.
   *
   * NOTE: The actual similarity score is NOT returned in the result set.
   * Callers only get the Product objects, not how similar they are.
   * This is why the matching service uses a two-query approach.
   * TODO: Return similarity score as an additional field.
   *
   * @param name       The search string (usually English-translated product name)
   * @param threshold  Minimum similarity score (0.0–1.0) for a row to be included
   * @returns Top 5 products ordered by descending similarity
   */
  async findBySimilarName(name: string, threshold: number = 0.3): Promise<Product[]> {
    // The `%` operator is index-accelerated by the GIN trgm index
    // (idx_products_name_trgm); a bare `similarity() > threshold` forces a full
    // sequential scan (~0.9s on a large table). `%` uses the index to prefilter
    // to candidate rows whose trigram similarity exceeds pg_trgm's
    // `similarity_threshold` GUC (default 0.3). The explicit
    // `similarity() > threshold` then guarantees the exact cutoff regardless of
    // the GUC, so results are unchanged. (Callers use the default 0.3 threshold,
    // which equals the GUC default — the `%` prefilter and the explicit filter
    // therefore select the same rows, just far faster.)
    const results = await this.db
      .select()
      .from(products)
      .where(
        and(
          sql`${products.name} % ${name}`,
          gt(sql`similarity(${products.name}, ${name})`, threshold),
        ),
      )
      .orderBy(desc(sql`similarity(${products.name}, ${name})`))
      .limit(5);
    return results;
  }
  /**
   * Brand-aware fuzzy match: 70% name similarity + 30% brand similarity.
   * Falls back to name-only matching when brand is not provided.
   */
  async findBySimilarNameAndBrand(
    name: string,
    brand: string | undefined,
    threshold: number = 0.3,
  ): Promise<Product[]> {
    if (!brand) {
      return this.findBySimilarName(name, threshold);
    }

    // Index-accelerated prefilter via the `%` operator (GIN trgm index), then
    // brand-weighted ordering on the small candidate set. See findBySimilarName
    // for why the bare `similarity() > threshold` form is avoided.
    const results = await this.db
      .select()
      .from(products)
      .where(
        and(
          sql`${products.name} % ${name}`,
          gt(sql`similarity(${products.name}, ${name})`, threshold),
        ),
      )
      .orderBy(
        desc(
          sql`0.7 * similarity(${products.name}, ${name}) + 0.3 * COALESCE(similarity(${products.brand}, ${brand}), 0)`,
        ),
      )
      .limit(5);
    return results;
  }
  async createBatch(items: NewProduct[]): Promise<Product[]> {
    if (items.length === 0) return [];
    const results = await this.db.insert(products).values(items).returning();
    this.logger.log(`Batch created ${results.length} products`);
    return results;
  }

  async update(productId: string, data: Partial<NewProduct>): Promise<Product | undefined> {
    const [product] = await this.db
      .update(products)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(products.productId, productId))
      .returning();
    return product;
  }

  async delete(productId: string): Promise<boolean> {
    const result = await this.db
      .delete(products)
      .where(eq(products.productId, productId))
      .returning();
    return result.length > 0;
  }

  /**
   * Returns the most-purchased products across all users, ranked by total
   * purchase count from spending_items.
   *
   * Fast two-phase approach:
   *   Phase 1 – aggregate spending_items to get at most `safeLimit` product
   *              IDs (tiny result set, indexed group-by)
   *   Phase 2 – enrich only those rows with price / store / aid data
   *              (all WHERE clauses filter on the small IN-list from phase 1)
   */
  async findPopular(limit: number = 6): Promise<PopularProductRow[]> {
    const safeLimit = Math.max(1, Math.min(limit, 50));
    const result = await this.db.execute<PopularProductRow>(
      sql.raw(`
        WITH top_purchased AS (
          SELECT product_id, COUNT(*)::int AS purchase_count
          FROM spending_items
          WHERE product_id IS NOT NULL
          GROUP BY product_id
          ORDER BY purchase_count DESC
          LIMIT ${safeLimit}
        ),
        prices AS (
          SELECT pl.product_id, MIN(cp.price::numeric)::float8 AS lowest_price
          FROM product_listings pl
          JOIN current_prices cp ON cp.product_listing_id = pl.product_listing_id
          WHERE pl.is_active = true
            AND pl.product_id IN (SELECT product_id FROM top_purchased)
          GROUP BY pl.product_id
        ),
        stores AS (
          SELECT DISTINCT ON (pl.product_id)
            pl.product_id,
            s.name AS supermarket_name
          FROM product_listings pl
          JOIN current_prices cp ON cp.product_listing_id = pl.product_listing_id
          JOIN supermarkets s ON s.supermarket_id = pl.supermarket_id
          WHERE pl.is_active = true
            AND pl.product_id IN (SELECT product_id FROM top_purchased)
          ORDER BY pl.product_id, cp.price::numeric ASC
        ),
        aid AS (
          SELECT DISTINCT product_id
          FROM aid_product_eligibility
          WHERE eligible = true
            AND product_id IN (SELECT product_id FROM top_purchased)
        )
        SELECT
          p.product_id       AS "productId",
          p.name,
          p.brand,
          p.unit_label       AS "unitLabel",
          p.unit_size        AS "unitSize",
          p.image_url        AS "imageUrl",
          p.category_id      AS "categoryId",
          c.category_name    AS "categoryName",
          pr.lowest_price    AS "lowestPrice",
          st.supermarket_name AS "supermarketName",
          (a.product_id IS NOT NULL) AS "isAidEligible",
          tp.purchase_count  AS "purchaseCount"
        FROM top_purchased tp
        JOIN products p ON p.product_id = tp.product_id AND p.is_active = true
        LEFT JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN prices pr    ON pr.product_id  = p.product_id
        LEFT JOIN stores st    ON st.product_id  = p.product_id
        LEFT JOIN aid a        ON a.product_id   = p.product_id
        ORDER BY tp.purchase_count DESC, pr.lowest_price ASC NULLS LAST
      `),
    );
    return result.rows ?? [];
  }
}

export interface PopularProductRow extends Record<string, unknown> {
  productId: string;
  name: string;
  brand: string | null;
  unitLabel: string | null;
  unitSize: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  lowestPrice: number | null;
  supermarketName: string | null;
  isAidEligible: boolean;
  purchaseCount: number;
}
