import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { alertEvents } from '@database/schema';
import { AlertEvent } from '../interfaces';

@Injectable()
export class AlertEventsRepository {
  private readonly logger = new Logger(AlertEventsRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async findByRuleId(
    ruleId: string,
    options?: { page?: number; limit?: number },
  ): Promise<{ data: AlertEvent[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const whereClause = eq(alertEvents.alertRuleId, ruleId);

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(alertEvents)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(alertEvents.triggeredAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(alertEvents)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }
}
