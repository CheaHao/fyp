import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { alertRules } from '@database/schema';
import { AlertRule, NewAlertRule } from '../interfaces';

@Injectable()
export class AlertRulesRepository {
  private readonly logger = new Logger(AlertRulesRepository.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewAlertRule): Promise<AlertRule> {
    const [rule] = await this.db.insert(alertRules).values(data).returning();
    this.logger.log(`Alert rule created: ${rule.alertRuleId}`);
    return rule;
  }

  async findById(id: string): Promise<AlertRule | undefined> {
    const [rule] = await this.db
      .select()
      .from(alertRules)
      .where(eq(alertRules.alertRuleId, id))
      .limit(1);
    return rule;
  }

  async findByUserId(
    userId: string,
    options?: { page?: number; limit?: number },
  ): Promise<{ data: AlertRule[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const whereClause = eq(alertRules.userId, userId);

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(alertRules)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(alertRules.createdAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(alertRules)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async findAll(options?: {
    page?: number;
    limit?: number;
  }): Promise<{ data: AlertRule[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(alertRules)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(alertRules.createdAt)),
      this.db.select({ count: sql<number>`count(*)::int` }).from(alertRules),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async countActiveByUserId(userId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(alertRules)
      .where(and(eq(alertRules.userId, userId), eq(alertRules.isActive, true)));
    return result?.count ?? 0;
  }

  async update(id: string, data: Partial<NewAlertRule>): Promise<AlertRule | undefined> {
    const [rule] = await this.db
      .update(alertRules)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(alertRules.alertRuleId, id))
      .returning();
    return rule;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db
      .delete(alertRules)
      .where(eq(alertRules.alertRuleId, id))
      .returning();
    return result.length > 0;
  }
}
