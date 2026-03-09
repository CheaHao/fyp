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
