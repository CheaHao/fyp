import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { opendosmImports } from '@database/schema';
import { OpendosmImport, NewOpendosmImport } from '../interfaces';

@Injectable()
export class OpendosmImportsRepository {
  private readonly logger = new Logger(OpendosmImportsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewOpendosmImport): Promise<OpendosmImport> {
    const [record] = await this.db.insert(opendosmImports).values(data).returning();
    this.logger.log(`OpenDOSM import created: ${record.opendosmImportId}`);
    return record;
  }

  async findById(id: string): Promise<OpendosmImport | undefined> {
    const [record] = await this.db
      .select()
      .from(opendosmImports)
      .where(eq(opendosmImports.opendosmImportId, id))
      .limit(1);
    return record;
  }

  async findAll(options?: {
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{ data: OpendosmImport[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const conditions = [];

    if (options?.status) {
      conditions.push(eq(opendosmImports.status, options.status as any));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(opendosmImports)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(opendosmImports.createdAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(opendosmImports)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async update(id: string, data: Partial<NewOpendosmImport>): Promise<OpendosmImport | undefined> {
    const [record] = await this.db
      .update(opendosmImports)
      .set(data)
      .where(eq(opendosmImports.opendosmImportId, id))
      .returning();
    return record;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(opendosmImports)
      .where(eq(opendosmImports.opendosmImportId, id))
      .returning();
    return result.length > 0;
  }
}
