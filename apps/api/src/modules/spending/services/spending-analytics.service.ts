import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql, SQL } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB, REDIS } from '@database/database.providers';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { MonthlySummary, CategoryBreakdown, StoreBreakdown, SpendingTrend } from '../interfaces';

@Injectable()
export class SpendingAnalyticsService {
  private readonly logger = new Logger(SpendingAnalyticsService.name);
  private readonly cacheTtl: number;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.cacheTtl = this.configService.get<number>('SPENDING_ANALYTICS_CACHE_TTL_SECONDS', 300);
  }

  // ─── Monthly Summary ───────────────────────────────────────────────────────

  async getMonthlySummary(
    userId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<MonthlySummary[]> {
    const cacheKey = this.buildCacheKey(userId, 'monthly', { startDate, endDate });
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for monthly summary: user=${userId}`);
      return JSON.parse(cached);
    }

    const dateFilters = this.buildDateFilters(startDate, endDate);

    const query = sql`
      SELECT
        to_char(occurred_at, 'YYYY-MM') AS "month",
        SUM(total_amount::numeric)::float AS "totalAmount",
        COUNT(*)::int AS "transactionCount"
      FROM spending_transactions
      WHERE user_id = ${userId}
      ${dateFilters}
      GROUP BY to_char(occurred_at, 'YYYY-MM')
      ORDER BY "month" DESC
    `;
    const result = await this.db.execute<MonthlySummary>(query);

    const rows = result.rows ?? [];
    await this.redis.set(cacheKey, JSON.stringify(rows), 'EX', this.cacheTtl);
    return rows;
  }

  // ─── Category Breakdown ────────────────────────────────────────────────────

  async getCategoryBreakdown(
    userId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<CategoryBreakdown[]> {
    const cacheKey = this.buildCacheKey(userId, 'category', { startDate, endDate });
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for category breakdown: user=${userId}`);
      return JSON.parse(cached);
    }

    const dateFilters = this.buildDateFilters(startDate, endDate, 'st.occurred_at');

    const query = sql`
      WITH item_totals AS (
        SELECT
          p.category_id AS "categoryId",
          c.category_name AS "categoryName",
          si.line_total::numeric AS amount
        FROM spending_items si
        JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
        LEFT JOIN products p ON si.product_id = p.product_id
        LEFT JOIN categories c ON p.category_id = c.category_id
        WHERE st.user_id = ${userId}
        ${dateFilters}
      ),
      grand_total AS (
        SELECT COALESCE(SUM(amount), 0) AS total FROM item_totals
      )
      SELECT
        it."categoryId",
        it."categoryName",
        SUM(it.amount)::float AS "totalAmount",
        COUNT(*)::int AS "itemCount",
        CASE WHEN gt.total > 0
          THEN ROUND((SUM(it.amount) / gt.total * 100)::numeric, 2)::float
          ELSE 0
        END AS "percentage"
      FROM item_totals it, grand_total gt
      GROUP BY it."categoryId", it."categoryName", gt.total
      ORDER BY "totalAmount" DESC
    `;
    const result = await this.db.execute<CategoryBreakdown>(query);

    const rows = result.rows ?? [];
    await this.redis.set(cacheKey, JSON.stringify(rows), 'EX', this.cacheTtl);
    return rows;
  }

  // ─── Store Breakdown ──────────────────────────────────────────────────────

  async getStoreBreakdown(
    userId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<StoreBreakdown[]> {
    const cacheKey = this.buildCacheKey(userId, 'store', { startDate, endDate });
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for store breakdown: user=${userId}`);
      return JSON.parse(cached);
    }

    const dateFilters = this.buildDateFilters(startDate, endDate, 'st.occurred_at');

    const query = sql`
      WITH store_totals AS (
        SELECT
          st.store_id AS "storeId",
          s.name AS "storeName",
          sm.name AS "supermarketName",
          st.total_amount::numeric AS amount
        FROM spending_transactions st
        LEFT JOIN stores s ON st.store_id = s.store_id
        LEFT JOIN supermarkets sm ON s.supermarket_id = sm.supermarket_id
        WHERE st.user_id = ${userId}
        ${dateFilters}
      ),
      grand_total AS (
        SELECT COALESCE(SUM(amount), 0) AS total FROM store_totals
      )
      SELECT
        stl."storeId",
        stl."storeName",
        stl."supermarketName",
        SUM(stl.amount)::float AS "totalAmount",
        COUNT(*)::int AS "transactionCount",
        CASE WHEN gt.total > 0
          THEN ROUND((SUM(stl.amount) / gt.total * 100)::numeric, 2)::float
          ELSE 0
        END AS "percentage"
      FROM store_totals stl, grand_total gt
      GROUP BY stl."storeId", stl."storeName", stl."supermarketName", gt.total
      ORDER BY "totalAmount" DESC
    `;
    const result = await this.db.execute<StoreBreakdown>(query);

    const rows = result.rows ?? [];
    await this.redis.set(cacheKey, JSON.stringify(rows), 'EX', this.cacheTtl);
    return rows;
  }

  // ─── Spending Trends ──────────────────────────────────────────────────────

  async getTrends(
    userId: string,
    period: 'monthly' | 'weekly' = 'monthly',
    startDate?: string,
    endDate?: string,
  ): Promise<SpendingTrend[]> {
    const cacheKey = this.buildCacheKey(userId, 'trends', { period, startDate, endDate });
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for spending trends: user=${userId}`);
      return JSON.parse(cached);
    }

    const dateFilters = this.buildDateFilters(startDate, endDate);
    const periodExpr =
      period === 'weekly'
        ? sql.raw(`to_char(occurred_at, 'IYYY-IW')`)
        : sql.raw(`to_char(occurred_at, 'YYYY-MM')`);

    const query = sql`
      SELECT
        ${periodExpr} AS "period",
        SUM(total_amount::numeric)::float AS "totalAmount",
        COUNT(*)::int AS "transactionCount",
        ROUND(AVG(total_amount::numeric), 2)::float AS "averagePerTransaction"
      FROM spending_transactions
      WHERE user_id = ${userId}
      ${dateFilters}
      GROUP BY ${periodExpr}
      ORDER BY "period" DESC
    `;
    const result = await this.db.execute<SpendingTrend>(query);

    const rows = result.rows ?? [];
    await this.redis.set(cacheKey, JSON.stringify(rows), 'EX', this.cacheTtl);
    return rows;
  }

  // ─── Cache Invalidation ───────────────────────────────────────────────────

  async invalidateCache(userId: string): Promise<void> {
    const keys = await this.redis.keys(`spending-analytics:${userId}:*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.log(`Invalidated ${keys.length} analytics cache entries for user ${userId}`);
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private buildCacheKey(userId: string, type: string, params: Record<string, unknown>): string {
    const hash = createHash('sha256').update(JSON.stringify(params)).digest('hex').substring(0, 16);
    return `spending-analytics:${userId}:${type}:${hash}`;
  }

  private buildDateFilters(startDate?: string, endDate?: string, column = 'occurred_at'): SQL {
    const col = sql.raw(column);
    const parts: SQL[] = [];
    if (startDate) {
      parts.push(sql`AND ${col} >= ${startDate}::timestamptz`);
    }
    if (endDate) {
      parts.push(sql`AND ${col} <= ${endDate}::timestamptz`);
    }
    return parts.length > 0 ? sql.join(parts, sql` `) : sql``;
  }
}
