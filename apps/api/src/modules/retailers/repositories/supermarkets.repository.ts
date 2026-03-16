// ─── SUPERMARKETS REPOSITORY ─────────────────────────────────────────────────
//
// Data-access layer for the `supermarkets` table. Stores both real retailers
// (Aeon, Mydin, Lotus's) and virtual sources like "OpenDOSM (DOSM)".
//
// In the OpenDOSM pipeline, this repo is used by ensureOpendosmSupermarket()
// to find or create the virtual "OpenDOSM (DOSM)" record, which acts as the
// supermarket FK for product_listings created from government price data.
// ─────────────────────────────────────────────────────────────────────────────

import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { supermarkets } from '@database/schema';
import { NewSupermarket, Supermarket } from '../interfaces';

@Injectable()
export class SupermarketsRepository {
  private readonly logger = new Logger(SupermarketsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /** Create a new supermarket record. Used by seed scripts and ensureOpendosmSupermarket(). */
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

  /** Find by exact name match. Used by ensureOpendosmSupermarket() to check if already exists. */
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
