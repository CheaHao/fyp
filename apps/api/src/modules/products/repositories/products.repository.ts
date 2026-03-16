// ─── PRODUCTS REPOSITORY ─────────────────────────────────────────────────────
//
// Data-access layer for the canonical `products` table. Provides CRUD plus:
//   - createBatch()              — bulk insert for seeding pipelines
//   - findBySimilarName()        — pg_trgm fuzzy name search
//   - findBySimilarNameAndBrand()— brand-weighted fuzzy search (70/30 scoring)
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql, gt, desc } from 'drizzle-orm';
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
