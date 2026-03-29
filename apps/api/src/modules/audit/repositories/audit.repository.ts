import { Inject, Injectable } from '@nestjs/common';
import { eq, desc, and, sql, SQL, gte, lte } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { auditLogs } from '@database/schema';

@Injectable()
export class AuditRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: {
    userId?: string;
    userEmail?: string;
    action: string;
    entityType: string;
    entityId?: string;
    oldValue?: unknown;
    newValue?: unknown;
    metadata?: unknown;
  }) {
    const [row] = await this.db
      .insert(auditLogs)
      .values({
        userId: data.userId ?? null,
        userEmail: data.userEmail ?? null,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId ?? null,
        oldValue: data.oldValue ?? null,
        newValue: data.newValue ?? null,
        metadata: data.metadata ?? null,
      })
      .returning();
    return row;
  }

  async findAll(opts: {
    action?: string;
    entityType?: string;
    entityId?: string;
    userId?: string;
    startDate?: string;
    endDate?: string;
    page: number;
    limit: number;
  }) {
    const conditions: SQL[] = [];
    if (opts.action) conditions.push(eq(auditLogs.action, opts.action));
    if (opts.entityType) conditions.push(eq(auditLogs.entityType, opts.entityType));
    if (opts.entityId) conditions.push(eq(auditLogs.entityId, opts.entityId));
    if (opts.userId) conditions.push(eq(auditLogs.userId, opts.userId));
    if (opts.startDate) conditions.push(gte(auditLogs.createdAt, new Date(opts.startDate)));
    if (opts.endDate) conditions.push(lte(auditLogs.createdAt, new Date(opts.endDate)));

    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (opts.page - 1) * opts.limit;

    const data = await this.db
      .select()
      .from(auditLogs)
      .where(where)
      .orderBy(desc(auditLogs.createdAt))
      .limit(opts.limit)
      .offset(offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogs)
      .where(where);

    return { data, total: countRow?.count ?? 0, page: opts.page, limit: opts.limit };
  }

  async findById(auditLogId: string) {
    const [row] = await this.db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.auditLogId, auditLogId))
      .limit(1);
    return row ?? null;
  }
}
