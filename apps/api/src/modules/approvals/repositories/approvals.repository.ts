import { Inject, Injectable } from '@nestjs/common';
import { eq, desc, and, sql, SQL } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { approvalRequests } from '@database/schema';

@Injectable()
export class ApprovalsRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: {
    requestType: string;
    requestedBy: string;
    entityType: string;
    entityId?: string;
    payload?: unknown;
  }) {
    const [row] = await this.db
      .insert(approvalRequests)
      .values({
        requestType: data.requestType,
        requestedBy: data.requestedBy,
        entityType: data.entityType,
        entityId: data.entityId ?? null,
        payload: data.payload ?? null,
      })
      .returning();
    return row;
  }

  async findById(requestId: string) {
    const [row] = await this.db
      .select()
      .from(approvalRequests)
      .where(eq(approvalRequests.requestId, requestId))
      .limit(1);
    return row ?? null;
  }

  async findAll(opts: { status?: string; page: number; limit: number }) {
    const conditions: SQL[] = [];
    if (opts.status) {
      conditions.push(
        eq(approvalRequests.status, opts.status as 'pending' | 'approved' | 'rejected'),
      );
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (opts.page - 1) * opts.limit;

    const data = await this.db
      .select()
      .from(approvalRequests)
      .where(where)
      .orderBy(desc(approvalRequests.requestedAt))
      .limit(opts.limit)
      .offset(offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(approvalRequests)
      .where(where);

    return { data, total: countRow?.count ?? 0, page: opts.page, limit: opts.limit };
  }

  async review(
    requestId: string,
    reviewedBy: string,
    status: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const [row] = await this.db
      .update(approvalRequests)
      .set({
        status,
        reviewedBy,
        reviewNote: reviewNote ?? null,
        reviewedAt: new Date(),
      })
      .where(and(eq(approvalRequests.requestId, requestId), eq(approvalRequests.status, 'pending')))
      .returning();
    return row ?? null;
  }

  async markExecuted(requestId: string) {
    const [row] = await this.db
      .update(approvalRequests)
      .set({ executedAt: new Date() })
      .where(eq(approvalRequests.requestId, requestId))
      .returning();
    return row ?? null;
  }
}
