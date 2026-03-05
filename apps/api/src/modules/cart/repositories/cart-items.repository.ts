import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { cartItems } from '@database/schema';
import { CartItem, NewCartItem } from '../interfaces';

@Injectable()
export class CartItemsRepository {
  private readonly logger = new Logger(CartItemsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Upsert a cart item — inserts or increments quantity on the UNIQUE constraint
   * on (cart_id, product_id).
   */
  async upsert(data: NewCartItem): Promise<CartItem> {
    const quantity = data.quantity ?? 1;
    const [item] = await this.db
      .insert(cartItems)
      .values({ ...data, quantity })
      .onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.productId],
        set: {
          quantity: sql`${cartItems.quantity} + ${quantity}`,
          updatedAt: new Date(),
        },
      })
      .returning();
    this.logger.log(`Cart item upserted: cart=${data.cartId}, product=${data.productId}`);
    return item;
  }

  async findById(cartItemId: string): Promise<CartItem | undefined> {
    const [item] = await this.db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartItemId, cartItemId))
      .limit(1);
    return item;
  }

  async findByCartId(cartId: string): Promise<CartItem[]> {
    return this.db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cartId))
      .orderBy(cartItems.createdAt);
  }

  async findByCartIdAndProductId(cartId: string, productId: string): Promise<CartItem | undefined> {
    const [item] = await this.db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
      .limit(1);
    return item;
  }

  async update(cartItemId: string, data: Partial<NewCartItem>): Promise<CartItem | undefined> {
    const [item] = await this.db
      .update(cartItems)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(cartItems.cartItemId, cartItemId))
      .returning();
    return item;
  }

  async delete(cartItemId: string): Promise<boolean> {
    const result = await this.db
      .delete(cartItems)
      .where(eq(cartItems.cartItemId, cartItemId))
      .returning();
    return result.length > 0;
  }

  async deleteByCartId(cartId: string): Promise<number> {
    const result = await this.db.delete(cartItems).where(eq(cartItems.cartId, cartId)).returning();
    return result.length;
  }
}
