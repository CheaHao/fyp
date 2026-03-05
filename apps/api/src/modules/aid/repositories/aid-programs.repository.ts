import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { aidPrograms } from '@database/schema';
import { AidProgram, NewAidProgram } from '../interfaces';

@Injectable()
export class AidProgramsRepository {
  private readonly logger = new Logger(AidProgramsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewAidProgram): Promise<AidProgram> {
    const [program] = await this.db.insert(aidPrograms).values(data).returning();
    this.logger.log(`Aid program created: ${program.aidProgramId}`);
    return program;
  }

  async findById(id: string): Promise<AidProgram | undefined> {
    const [program] = await this.db
      .select()
      .from(aidPrograms)
      .where(eq(aidPrograms.aidProgramId, id))
      .limit(1);
    return program;
  }

  async findAll(options?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: AidProgram[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(aidPrograms)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(aidPrograms.createdAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(aidPrograms),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async update(id: string, data: Partial<NewAidProgram>): Promise<AidProgram | undefined> {
    const [program] = await this.db
      .update(aidPrograms)
      .set(data)
      .where(eq(aidPrograms.aidProgramId, id))
      .returning();
    return program;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(aidPrograms)
      .where(eq(aidPrograms.aidProgramId, id))
      .returning();
    return result.length > 0;
  }
}
