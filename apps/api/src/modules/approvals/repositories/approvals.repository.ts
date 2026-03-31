import { Inject, Injectable } from '@nestjs/common';
import { eq, desc, and, sql, SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { approvalRequests, users } from '@database/schema';

const joinedSelect = {
  requestId: approvalRequests.requestId,
  requestType: approvalRequests.requestType,
  status: approvalRequests.status,
  requestedBy: approvalRequests.requestedBy,
  reviewedBy: approvalRequests.reviewedBy,
  entityType: approvalRequests.entityType,
  entityId: approvalRequests.entityId,
  payload: approvalRequests.payload,
  reviewNote: approvalRequests.reviewNote,
  requestedAt: approvalRequests.requestedAt,
  reviewedAt: approvalRequests.reviewedAt,
  executedAt: approvalRequests.executedAt,
} as const;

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
    const requester = alias(users, 'requester');
    const reviewer = alias(users, 'reviewer');
    const [row] = await this.db
      .select({
        ...joinedSelect,
        requesterEmail: requester.email,
        reviewerEmail: reviewer.email,
      })
      .from(approvalRequests)
      .leftJoin(requester, eq(approvalRequests.requestedBy, requester.userId))
      .leftJoin(reviewer, eq(approvalRequests.reviewedBy, reviewer.userId))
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

    const requester = alias(users, 'requester');
    const reviewer = alias(users, 'reviewer');

    const data = await this.db
      .select({
        ...joinedSelect,
        requesterEmail: requester.email,
        reviewerEmail: reviewer.email,
      })
      .from(approvalRequests)
      .leftJoin(requester, eq(approvalRequests.requestedBy, requester.userId))
      .leftJoin(reviewer, eq(approvalRequests.reviewedBy, reviewer.userId))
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

  async findPendingByEntity(entityType: string, entityId: string) {
    const [row] = await this.db
      .select()
      .from(approvalRequests)
      .where(
        and(
          eq(approvalRequests.entityType, entityType),
          eq(approvalRequests.entityId, entityId),
          eq(approvalRequests.status, 'pending'),
        ),
      )
      .limit(1);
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
