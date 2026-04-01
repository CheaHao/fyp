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
   */
  async findByNameAndBrand(name: string, brand: string | null): Promise<Product | undefined> {
    const [product] = await this.db
      .select()
      .from(products)
      .where(
        and(
          eq(products.name, name),
          brand ? eq(products.brand, brand) : isNull(products.brand),
        ),
      )
      .limit(1);
    return product;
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
    const results = await this.db
      .select()
      .from(products)
      .where(gt(sql`similarity(${products.name}, ${name})`, threshold))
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

    const results = await this.db
      .select()
      .from(products)
      .where(gt(sql`similarity(${products.name}, ${name})`, threshold))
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
}
