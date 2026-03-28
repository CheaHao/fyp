import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { carts } from '@database/schema';
import { Cart, NewCart } from '../interfaces';

@Injectable()
export class CartsRepository {
  private readonly logger = new Logger(CartsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewCart): Promise<Cart> {
    const [cart] = await this.db.insert(carts).values(data).returning();
    this.logger.log(`Cart created: ${cart.cartId}`);
    return cart;
  }

  async findById(cartId: string): Promise<Cart | undefined> {
    const [cart] = await this.db.select().from(carts).where(eq(carts.cartId, cartId)).limit(1);
    return cart;
  }

  async findByUserId(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ data: Cart[]; total: number }> {
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(carts)
        .where(eq(carts.userId, userId))
        .limit(limit)
        .offset(offset)
        .orderBy(carts.updatedAt),
      this.db.select({ count: carts.cartId }).from(carts).where(eq(carts.userId, userId)),
    ]);

    return { data, total: countResult.length };
  }

  async findByUserIdSingle(userId: string): Promise<Cart | undefined> {
    const [cart] = await this.db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
    return cart;
  }

  async update(cartId: string, data: Partial<NewCart>): Promise<Cart | undefined> {
    const [cart] = await this.db
      .update(carts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(carts.cartId, cartId))
      .returning();
    return cart;
  }

  async delete(cartId: string): Promise<boolean> {
    const result = await this.db.delete(carts).where(eq(carts.cartId, cartId)).returning();
    return result.length > 0;
  }
}
