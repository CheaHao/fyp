import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { supermarkets } from '@database/schema';
import { NewSupermarket, Supermarket } from '../interfaces';

@Injectable()
export class SupermarketsRepository {
  private readonly logger = new Logger(SupermarketsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewSupermarket): Promise<Supermarket> {
    const [supermarket] = await this.db.insert(supermarkets).values(data).returning();
    this.logger.log(`Supermarket created: ${supermarket.supermarketId}`);
    return supermarket;
  }

  async findById(supermarketId: string): Promise<Supermarket | undefined> {
    const [supermarket] = await this.db
      .select()
      .from(supermarkets)
      .where(eq(supermarkets.supermarketId, supermarketId))
      .limit(1);
    return supermarket;
  }

  async findByName(name: string): Promise<Supermarket | undefined> {
    const [supermarket] = await this.db
      .select()
      .from(supermarkets)
      .where(eq(supermarkets.name, name))
      .limit(1);
    return supermarket;
  }

  async findAll(
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: Supermarket[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db.select().from(supermarkets).limit(limit).offset(offset).orderBy(supermarkets.name),
      this.db.select({ count: supermarkets.supermarketId }).from(supermarkets),
    ]);

    return { data, total: countResult.length };
  }

  async update(
    supermarketId: string,
    data: Partial<NewSupermarket>,
  ): Promise<Supermarket | undefined> {
    const [supermarket] = await this.db
      .update(supermarkets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(supermarkets.supermarketId, supermarketId))
      .returning();
    return supermarket;
  }

  async delete(supermarketId: string): Promise<boolean> {
    const result = await this.db
      .delete(supermarkets)
      .where(eq(supermarkets.supermarketId, supermarketId))
      .returning();
    return result.length > 0;
  }
}
