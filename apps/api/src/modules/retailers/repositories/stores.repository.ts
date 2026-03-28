import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, isNotNull, and } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { stores } from '@database/schema';
import { NewStore, Store } from '../interfaces';

@Injectable()
export class StoresRepository {
  private readonly logger = new Logger(StoresRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewStore): Promise<Store> {
    const [store] = await this.db.insert(stores).values(data).returning();
    this.logger.log(`Store created: ${store.storeId}`);
    return store;
  }

  async findById(storeId: string): Promise<Store | undefined> {
    const [store] = await this.db.select().from(stores).where(eq(stores.storeId, storeId)).limit(1);
    return store;
  }

  async findBySupermarketId(
    supermarketId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: Store[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(stores)
        .where(eq(stores.supermarketId, supermarketId))
        .limit(limit)
        .offset(offset)
        .orderBy(stores.name),
      this.db
        .select({ count: stores.storeId })
        .from(stores)
        .where(eq(stores.supermarketId, supermarketId)),
    ]);

    return { data, total: countResult.length };
  }

  async findAll(page: number = 1, limit: number = 20): Promise<{ data: Store[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db.select().from(stores).limit(limit).offset(offset).orderBy(stores.name),
      this.db.select({ count: stores.storeId }).from(stores),
    ]);

    return { data, total: countResult.length };
  }

  async update(storeId: string, data: Partial<NewStore>): Promise<Store | undefined> {
    const [store] = await this.db
      .update(stores)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(stores.storeId, storeId))
      .returning();
    return store;
  }

  async delete(storeId: string): Promise<boolean> {
    const result = await this.db.delete(stores).where(eq(stores.storeId, storeId)).returning();
    return result.length > 0;
  }

  async findAllWithCoordinates(): Promise<Store[]> {
    return this.db
      .select()
      .from(stores)
      .where(and(isNotNull(stores.lat), isNotNull(stores.lon), eq(stores.isActive, true)));
  }
}
