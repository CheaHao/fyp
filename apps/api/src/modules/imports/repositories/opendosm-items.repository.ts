import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { opendosmItems } from '@database/schema';

export type OpendosmItem = typeof opendosmItems.$inferSelect;
export type NewOpendosmItem = typeof opendosmItems.$inferInsert;

@Injectable()
export class OpendosmItemsRepository {
  private readonly logger = new Logger(OpendosmItemsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async upsertBatch(
    items: {
      itemCode: string;
      item: string;
      unit: string | null;
      itemGroup: string | null;
      itemCategory: string | null;
    }[],
  ): Promise<number> {
    if (items.length === 0) return 0;

    const result = await this.db
      .insert(opendosmItems)
      .values(items)
      .onConflictDoUpdate({
        target: opendosmItems.itemCode,
        set: {
          item: sql`excluded.item`,
          unit: sql`excluded.unit`,
          itemGroup: sql`excluded.item_group`,
          itemCategory: sql`excluded.item_category`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ itemCode: opendosmItems.itemCode });

    return result.length;
  }

  async findByItemCode(itemCode: string): Promise<OpendosmItem | undefined> {
    const [record] = await this.db
      .select()
      .from(opendosmItems)
      .where(eq(opendosmItems.itemCode, itemCode))
      .limit(1);
    return record;
  }

  async findAll(): Promise<OpendosmItem[]> {
    return this.db.select().from(opendosmItems);
  }
}
