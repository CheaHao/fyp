import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { categories } from '@database/schema';
import { Category, NewCategory } from '../interfaces';

@Injectable()
export class CategoriesRepository {
  private readonly logger = new Logger(CategoriesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewCategory): Promise<Category> {
    const [category] = await this.db.insert(categories).values(data).returning();
    this.logger.log(`Category created: ${category.categoryId}`);
    return category;
  }

  async findById(categoryId: string): Promise<Category | undefined> {
    const [category] = await this.db
      .select()
      .from(categories)
      .where(eq(categories.categoryId, categoryId))
      .limit(1);
    return category;
  }

  async findByName(name: string): Promise<Category | undefined> {
    const [category] = await this.db
      .select()
      .from(categories)
      .where(eq(categories.categoryName, name))
      .limit(1);
    return category;
  }

  async findAll(
    page: number = 1,
    limit: number = 50,
  ): Promise<{ data: Category[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(categories)
        .limit(limit)
        .offset(offset)
        .orderBy(categories.categoryName),
      this.db.select({ count: categories.categoryId }).from(categories),
    ]);

    return { data, total: countResult.length };
  }

  async update(categoryId: string, data: Partial<NewCategory>): Promise<Category | undefined> {
    const [category] = await this.db
      .update(categories)
      .set(data)
      .where(eq(categories.categoryId, categoryId))
      .returning();
    return category;
  }

  async delete(categoryId: string): Promise<boolean> {
    const result = await this.db
      .delete(categories)
      .where(eq(categories.categoryId, categoryId))
      .returning();
    return result.length > 0;
  }
}
