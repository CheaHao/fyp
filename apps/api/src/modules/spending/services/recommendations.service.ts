import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB, REDIS } from '@database/database.providers';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { Recommendation, RecommendationType, RecommendationsResult } from '../interfaces';
import { SpendingAnalyticsService } from './spending-analytics.service';
import { CartsService } from '@modules/cart/services';
import { CartItemsService } from '@modules/cart/services';
import { PreferencesService } from '@modules/preferences/services';

const TYPE_WEIGHTS: Record<RecommendationType, number> = {
  [RecommendationType.CHEAPER_STORE]: 1.2,
  [RecommendationType.CHEAPER_ALTERNATIVE]: 1.1,
  [RecommendationType.OPTIMAL_CART_STORE]: 1.15,
  [RecommendationType.PRICE_DROP_TIMING]: 1.0,
  [RecommendationType.BUDGET_INSIGHT]: 0.8,
  [RecommendationType.AID_NUDGE]: 0.9,
};

const MAX_RECOMMENDATIONS = 8;

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);
  private readonly cacheTtl: number;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
    private readonly analyticsService: SpendingAnalyticsService,
    private readonly cartsService: CartsService,
    private readonly cartItemsService: CartItemsService,
    private readonly preferencesService: PreferencesService,
  ) {
    this.cacheTtl = this.configService.get<number>('RECOMMENDATIONS_CACHE_TTL_SECONDS', 600);
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  async getRecommendations(userId: string): Promise<RecommendationsResult> {
    const cacheKey = `spending-recs:${userId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for recommendations: user=${userId}`);
      return JSON.parse(cached);
    }

    const generators = [
      this.generateCheaperStoreRecs(userId),
      this.generatePriceDropRecs(userId),
      this.generateBudgetInsightRecs(userId),
      this.generateCheaperAlternativeRecs(userId),
      this.generateAidNudgeRecs(userId),
      this.generateOptimalCartStoreRec(userId),
    ];

    const results = await Promise.allSettled(generators);

    const allRecs: Recommendation[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') {
        allRecs.push(...result.value);
      } else {
        this.logger.warn(
          `Recommendation generator failed: ${result.reason?.message ?? result.reason}`,
        );
      }
    }

    // Rank by priority descending, take top N
    allRecs.sort((a, b) => b.priority - a.priority);
    const topRecs = allRecs.slice(0, MAX_RECOMMENDATIONS);

    const response: RecommendationsResult = {
      recommendations: topRecs,
      generatedAt: new Date().toISOString(),
    };

    await this.redis.set(cacheKey, JSON.stringify(response), 'EX', this.cacheTtl);
    return response;
  }

  async invalidateCache(userId: string): Promise<void> {
    const deleted = await this.redis.del(`spending-recs:${userId}`);
    if (deleted > 0) {
      this.logger.log(`Invalidated recommendations cache for user ${userId}`);
    }
  }

  // ─── Generator 1: Cheaper Store Suggestions ──────────────────────────────

  private async generateCheaperStoreRecs(userId: string): Promise<Recommendation[]> {
    const result = await this.db.execute<{
      productId: string;
      productName: string;
      productBrand: string | null;
      productUnitSize: string | null;
      paidUnitPrice: number;
      cheaperPrice: number;
      cheaperSupermarketId: string;
      cheaperSupermarketName: string;
      savings: number;
    }>(
      sql.raw(`
        WITH recent_items AS (
          SELECT DISTINCT ON (si.product_id)
            si.product_id,
            p.name AS product_name,
            p.brand AS product_brand,
            p.unit_size AS product_unit_size,
            si.unit_price::float AS paid_unit_price
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          JOIN products p ON si.product_id = p.product_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= NOW() - INTERVAL '30 days'
            AND si.product_id IS NOT NULL
          ORDER BY si.product_id, st.occurred_at DESC
        ),
        cheaper_options AS (
          SELECT
            ri.product_id AS "productId",
            ri.product_name AS "productName",
            ri.product_brand AS "productBrand",
            ri.product_unit_size AS "productUnitSize",
            ri.paid_unit_price AS "paidUnitPrice",
            cp.price::float AS "cheaperPrice",
            sm.supermarket_id AS "cheaperSupermarketId",
            sm.name AS "cheaperSupermarketName",
            ROUND((ri.paid_unit_price - cp.price::float)::numeric, 2)::float AS "savings"
          FROM recent_items ri
          JOIN product_listings pl ON ri.product_id = pl.product_id
          JOIN current_prices cp ON pl.product_listing_id = cp.product_listing_id
          JOIN supermarkets sm ON pl.supermarket_id = sm.supermarket_id
          WHERE cp.price::float < ri.paid_unit_price - 0.50
            AND (
              ri.product_unit_size IS NULL
              OR pl.pack_size IS NULL
              OR LOWER(pl.pack_size) = LOWER(ri.product_unit_size)
            )
          ORDER BY (ri.paid_unit_price - cp.price::float) DESC
          LIMIT 3
        )
        SELECT * FROM cheaper_options
      `),
    );

    return (result.rows ?? []).map((row) => {
      const sizeLabel = row.productUnitSize ? ` (${row.productUnitSize})` : '';
      return {
        type: RecommendationType.CHEAPER_STORE,
        title: `${row.productName}${sizeLabel} is RM${row.savings.toFixed(2)} cheaper at ${row.cheaperSupermarketName}`,
        description: `You paid RM${row.paidUnitPrice.toFixed(2)} — it's RM${row.cheaperPrice.toFixed(2)} at ${row.cheaperSupermarketName}.`,
        impactAmount: row.savings,
        priority: this.calculatePriority(row.savings, RecommendationType.CHEAPER_STORE),
        metadata: {
          productId: row.productId,
          productName: row.productName,
          supermarketId: row.cheaperSupermarketId,
          supermarketName: row.cheaperSupermarketName,
          currentPrice: row.paidUnitPrice,
          suggestedPrice: row.cheaperPrice,
          unitSize: row.productUnitSize ?? undefined,
        },
      };
    });
  }

  // ─── Generator 2: Price Drop Timing ──────────────────────────────────────

  private async generatePriceDropRecs(userId: string): Promise<Recommendation[]> {
    const result = await this.db.execute<{
      productId: string;
      productName: string;
      pctChange: number;
      targetDate: string;
      basePrice: number;
      yhat: number;
    }>(
      sql.raw(`
        WITH frequent_products AS (
          SELECT si.product_id
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= NOW() - INTERVAL '90 days'
            AND si.product_id IS NOT NULL
          GROUP BY si.product_id
          HAVING COUNT(*) >= 2
        ),
        drop_predictions AS (
          SELECT DISTINCT ON (pp.product_id)
            pp.product_id AS "productId",
            p.name AS "productName",
            pp.pct_change::float AS "pctChange",
            pp.target_date::text AS "targetDate",
            pp.base_price::float AS "basePrice",
            pp.yhat::float AS "yhat"
          FROM price_predictions pp
          JOIN frequent_products fp ON pp.product_id = fp.product_id
          JOIN products p ON pp.product_id = p.product_id
          WHERE pp.horizon_days = 7
            AND pp.pct_change < -5
          ORDER BY pp.product_id, pp.predicted_at DESC
        )
        SELECT * FROM drop_predictions
        ORDER BY "pctChange" ASC
        LIMIT 2
      `),
    );

    return (result.rows ?? []).map((row) => ({
      type: RecommendationType.PRICE_DROP_TIMING,
      title: `${row.productName} may drop ${Math.abs(row.pctChange).toFixed(0)}%`,
      description: `Predicted to go from RM${row.basePrice.toFixed(2)} to ~RM${row.yhat.toFixed(2)} by ${row.targetDate}. Consider waiting.`,
      impactAmount: Math.abs(row.basePrice - row.yhat),
      priority: this.calculatePriority(
        Math.abs(row.pctChange) / 10,
        RecommendationType.PRICE_DROP_TIMING,
      ),
      metadata: {
        productId: row.productId,
        productName: row.productName,
        currentPrice: row.basePrice,
        suggestedPrice: row.yhat,
        pctChange: row.pctChange,
        targetDate: row.targetDate,
      },
    }));
  }

  // ─── Generator 3: Budget Insights ────────────────────────────────────────

  private async generateBudgetInsightRecs(userId: string): Promise<Recommendation[]> {
    const result = await this.db.execute<{
      categoryName: string;
      categoryId: string;
      currentTotal: number;
      previousTotal: number;
      pctIncrease: number;
      absoluteIncrease: number;
    }>(
      sql.raw(`
        WITH current_month AS (
          SELECT
            p.category_id AS category_id,
            c.name AS category_name,
            SUM(si.line_total::numeric)::float AS total
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          LEFT JOIN products p ON si.product_id = p.product_id
          LEFT JOIN categories c ON p.category_id = c.category_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= date_trunc('month', NOW())
            AND si.product_id IS NOT NULL
          GROUP BY p.category_id, c.name
        ),
        previous_month AS (
          SELECT
            p.category_id AS category_id,
            SUM(si.line_total::numeric)::float AS total
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          LEFT JOIN products p ON si.product_id = p.product_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= date_trunc('month', NOW()) - INTERVAL '1 month'
            AND st.occurred_at < date_trunc('month', NOW())
            AND si.product_id IS NOT NULL
          GROUP BY p.category_id
        )
        SELECT
          cm.category_name AS "categoryName",
          cm.category_id::text AS "categoryId",
          cm.total AS "currentTotal",
          pm.total AS "previousTotal",
          ROUND(((cm.total - pm.total) / NULLIF(pm.total, 0) * 100)::numeric, 1)::float AS "pctIncrease",
          ROUND((cm.total - pm.total)::numeric, 2)::float AS "absoluteIncrease"
        FROM current_month cm
        JOIN previous_month pm ON cm.category_id = pm.category_id
        WHERE pm.total > 0
          AND (cm.total - pm.total) / pm.total > 0.20
          AND (cm.total - pm.total) > 5
        ORDER BY (cm.total - pm.total) DESC
        LIMIT 2
      `),
    );

    return (result.rows ?? []).map((row) => ({
      type: RecommendationType.BUDGET_INSIGHT,
      title: `${row.categoryName} spending up ${row.pctIncrease.toFixed(0)}%`,
      description: `You spent RM${row.absoluteIncrease.toFixed(2)} more on ${row.categoryName} this month vs last month.`,
      impactAmount: row.absoluteIncrease,
      priority: this.calculatePriority(row.absoluteIncrease / 5, RecommendationType.BUDGET_INSIGHT),
      metadata: {
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        pctChange: row.pctIncrease,
      },
    }));
  }

  // ─── Generator 4: Cheaper Alternatives ───────────────────────────────────

  private async generateCheaperAlternativeRecs(userId: string): Promise<Recommendation[]> {
    // Layer 1: Same brand, different variant (e.g., Maggi Kari → Maggi Original)
    const brandResult = await this.db.execute<{
      originalProductId: string;
      originalProductName: string;
      originalAvgPrice: number;
      altProductId: string;
      altProductName: string;
      altPrice: number;
      savings: number;
      supermarketName: string;
      popularityCount: number;
    }>(
      sql.raw(`
        WITH top_purchased AS (
          SELECT
            si.product_id,
            p.name AS product_name,
            p.category_id,
            p.brand,
            AVG(si.unit_price::numeric)::float AS avg_price,
            SUM(si.line_total::numeric)::float AS total_spend
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          JOIN products p ON si.product_id = p.product_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= NOW() - INTERVAL '90 days'
            AND si.product_id IS NOT NULL
            AND p.category_id IS NOT NULL
          GROUP BY si.product_id, p.name, p.category_id, p.brand
          ORDER BY total_spend DESC
          LIMIT 5
        ),
        product_popularity AS (
          SELECT si.product_id, COUNT(DISTINCT st.user_id)::int AS buyer_count
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          WHERE st.occurred_at >= NOW() - INTERVAL '90 days'
            AND si.product_id IS NOT NULL
          GROUP BY si.product_id
        ),
        brand_alternatives AS (
          SELECT DISTINCT ON (tp.product_id)
            tp.product_id AS "originalProductId",
            tp.product_name AS "originalProductName",
            tp.avg_price AS "originalAvgPrice",
            alt_p.product_id AS "altProductId",
            alt_p.name AS "altProductName",
            cp.price::float AS "altPrice",
            ROUND((tp.avg_price - cp.price::float)::numeric, 2)::float AS "savings",
            sm.name AS "supermarketName",
            COALESCE(pp.buyer_count, 0) AS "popularityCount"
          FROM top_purchased tp
          JOIN products alt_p ON alt_p.category_id = tp.category_id
            AND alt_p.product_id != tp.product_id
            AND alt_p.is_active = true
            AND tp.brand IS NOT NULL
            AND alt_p.brand IS NOT NULL
            AND LOWER(alt_p.brand) = LOWER(tp.brand)
            AND similarity(alt_p.name, tp.product_name) > 0.15
          JOIN product_listings pl ON alt_p.product_id = pl.product_id
          JOIN current_prices cp ON pl.product_listing_id = cp.product_listing_id
          JOIN supermarkets sm ON pl.supermarket_id = sm.supermarket_id
          LEFT JOIN product_popularity pp ON alt_p.product_id = pp.product_id
          WHERE cp.price::float < tp.avg_price
          ORDER BY tp.product_id,
            COALESCE(pp.buyer_count, 0)::float * 0.4
              + CASE WHEN tp.avg_price > 0
                  THEN ((tp.avg_price - cp.price::float) / tp.avg_price)
                  ELSE 0 END * 0.6
            DESC
        )
        SELECT * FROM brand_alternatives
        ORDER BY "savings" DESC
        LIMIT 2
      `),
    );

    const brandRecs: Recommendation[] = (brandResult.rows ?? []).map((row) => {
      const popLabel = row.popularityCount > 0 ? ` · ${row.popularityCount} buyers` : '';
      return {
        type: RecommendationType.CHEAPER_ALTERNATIVE,
        title: `Same brand: Try ${row.altProductName} instead`,
        description: `RM${row.altPrice.toFixed(2)} vs RM${row.originalAvgPrice.toFixed(2)} you usually pay for ${row.originalProductName}${popLabel}.`,
        impactAmount: row.savings,
        priority: this.calculatePriority(row.savings, RecommendationType.CHEAPER_ALTERNATIVE),
        metadata: {
          productId: row.altProductId,
          productName: row.altProductName,
          supermarketName: row.supermarketName,
          currentPrice: row.originalAvgPrice,
          suggestedPrice: row.altPrice,
          reason: 'same_brand_variant',
          popularityCount: row.popularityCount > 0 ? row.popularityCount : undefined,
        },
      };
    });

    // Layer 2: Cross-brand text similarity fallback (only if Layer 1 < 2 results)
    if (brandRecs.length >= 2) return brandRecs;

    const remaining = 2 - brandRecs.length;
    // Exclude products already suggested in Layer 1
    const excludeIds = brandRecs
      .map((r) => r.metadata.productId)
      .filter(Boolean)
      .map((id) => `'${id}'`);
    const excludeClause =
      excludeIds.length > 0 ? `AND alt_p.product_id NOT IN (${excludeIds.join(',')})` : '';

    const similarResult = await this.db.execute<{
      originalProductId: string;
      originalProductName: string;
      originalAvgPrice: number;
      altProductId: string;
      altProductName: string;
      altPrice: number;
      savings: number;
      supermarketName: string;
      popularityCount: number;
      nameSimilarity: number;
    }>(
      sql.raw(`
        WITH top_purchased AS (
          SELECT
            si.product_id,
            p.name AS product_name,
            p.category_id,
            p.brand,
            AVG(si.unit_price::numeric)::float AS avg_price,
            SUM(si.line_total::numeric)::float AS total_spend
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          JOIN products p ON si.product_id = p.product_id
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= NOW() - INTERVAL '90 days'
            AND si.product_id IS NOT NULL
            AND p.category_id IS NOT NULL
          GROUP BY si.product_id, p.name, p.category_id, p.brand
          ORDER BY total_spend DESC
          LIMIT 5
        ),
        product_popularity AS (
          SELECT si.product_id, COUNT(DISTINCT st.user_id)::int AS buyer_count
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          WHERE st.occurred_at >= NOW() - INTERVAL '90 days'
            AND si.product_id IS NOT NULL
          GROUP BY si.product_id
        ),
        similar_alternatives AS (
          SELECT DISTINCT ON (tp.product_id)
            tp.product_id AS "originalProductId",
            tp.product_name AS "originalProductName",
            tp.avg_price AS "originalAvgPrice",
            alt_p.product_id AS "altProductId",
            alt_p.name AS "altProductName",
            cp.price::float AS "altPrice",
            ROUND((tp.avg_price - cp.price::float)::numeric, 2)::float AS "savings",
            sm.name AS "supermarketName",
            COALESCE(pp.buyer_count, 0) AS "popularityCount",
            similarity(alt_p.name, tp.product_name)::float AS "nameSimilarity"
          FROM top_purchased tp
          JOIN products alt_p ON alt_p.category_id = tp.category_id
            AND alt_p.product_id != tp.product_id
            AND alt_p.is_active = true
            AND similarity(alt_p.name, tp.product_name) > 0.4
            AND EXISTS (
              -- Must share at least one meaningful word (4+ chars)
              SELECT 1
              FROM unnest(string_to_array(LOWER(alt_p.name), ' ')) AS alt_word
              WHERE length(alt_word) >= 4
                AND alt_word = ANY(string_to_array(LOWER(tp.product_name), ' '))
            )
            ${excludeClause}
          JOIN product_listings pl ON alt_p.product_id = pl.product_id
          JOIN current_prices cp ON pl.product_listing_id = cp.product_listing_id
          JOIN supermarkets sm ON pl.supermarket_id = sm.supermarket_id
          LEFT JOIN product_popularity pp ON alt_p.product_id = pp.product_id
          WHERE cp.price::float < tp.avg_price
          ORDER BY tp.product_id,
            similarity(alt_p.name, tp.product_name) * 0.5
              + COALESCE(pp.buyer_count, 0)::float / GREATEST(
                  (SELECT MAX(buyer_count) FROM product_popularity), 1
                ) * 0.2
              + CASE WHEN tp.avg_price > 0
                  THEN ((tp.avg_price - cp.price::float) / tp.avg_price)
                  ELSE 0 END * 0.3
            DESC
        )
        SELECT * FROM similar_alternatives
        ORDER BY "savings" DESC
        LIMIT ${remaining}
      `),
    );

    const similarRecs: Recommendation[] = (similarResult.rows ?? []).map((row) => {
      const popLabel = row.popularityCount > 0 ? ` · ${row.popularityCount} buyers` : '';
      return {
        type: RecommendationType.CHEAPER_ALTERNATIVE,
        title: `Similar: Try ${row.altProductName} instead`,
        description: `RM${row.altPrice.toFixed(2)} vs RM${row.originalAvgPrice.toFixed(2)} you usually pay for ${row.originalProductName}${popLabel}.`,
        impactAmount: row.savings,
        priority: this.calculatePriority(row.savings, RecommendationType.CHEAPER_ALTERNATIVE),
        metadata: {
          productId: row.altProductId,
          productName: row.altProductName,
          supermarketName: row.supermarketName,
          currentPrice: row.originalAvgPrice,
          suggestedPrice: row.altPrice,
          reason: 'similar_product',
          popularityCount: row.popularityCount > 0 ? row.popularityCount : undefined,
        },
      };
    });

    return [...brandRecs, ...similarRecs];
  }

  // ─── Generator 5: Aid / SARA Nudges ──────────────────────────────────────

  private async generateAidNudgeRecs(userId: string): Promise<Recommendation[]> {
    // Fetch user dietary preferences for filtering
    const prefs = await this.preferencesService.getOrCreate(userId);
    const dietaryPrefs = (prefs.dietaryPreferences as string[]) ?? [];

    // Build optional dietary filter clause
    const VALID_TAGS = new Set(['vegetarian', 'pescatarian', 'no_pork', 'no_beef', 'halal']);
    const safeTags = dietaryPrefs.filter((t) => VALID_TAGS.has(t));
    const dietaryClause =
      safeTags.length > 0
        ? `AND p.dietary_tags @> ARRAY[${safeTags.map((t) => `'${t}'`).join(',')}]::text[]`
        : '';

    const result = await this.db.execute<{
      productId: string;
      productName: string;
      purchaseCount: number;
      eligibleSupermarketNames: string;
    }>(
      sql.raw(`
        WITH aid_items AS (
          SELECT
            si.product_id,
            p.name AS product_name,
            COUNT(*)::int AS purchase_count
          FROM spending_items si
          JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
          JOIN products p ON si.product_id = p.product_id
          JOIN aid_product_eligibility ape ON si.product_id = ape.product_id AND ape.eligible = true
          LEFT JOIN stores s ON st.store_id = s.store_id
          LEFT JOIN aid_supermarket_eligibility ase
            ON s.supermarket_id = ase.supermarket_id
            AND ase.aid_program_id = ape.aid_program_id
            AND ase.eligible = true
          WHERE st.user_id = '${userId}'
            AND st.occurred_at >= NOW() - INTERVAL '60 days'
            AND si.product_id IS NOT NULL
            AND ase.aid_supermarket_eligibility_id IS NULL
            ${dietaryClause}
          GROUP BY si.product_id, p.name
          ORDER BY purchase_count DESC
          LIMIT 2
        ),
        eligible_stores AS (
          SELECT
            ai.product_id,
            ai.product_name,
            ai.purchase_count,
            string_agg(DISTINCT sm.name, ', ') AS eligible_supermarket_names
          FROM aid_items ai
          JOIN aid_product_eligibility ape ON ai.product_id = ape.product_id AND ape.eligible = true
          JOIN aid_supermarket_eligibility ase
            ON ape.aid_program_id = ase.aid_program_id AND ase.eligible = true
          JOIN supermarkets sm ON ase.supermarket_id = sm.supermarket_id
          GROUP BY ai.product_id, ai.product_name, ai.purchase_count
        )
        SELECT
          product_id AS "productId",
          product_name AS "productName",
          purchase_count AS "purchaseCount",
          eligible_supermarket_names AS "eligibleSupermarketNames"
        FROM eligible_stores
      `),
    );

    return (result.rows ?? []).map((row) => ({
      type: RecommendationType.AID_NUDGE,
      title: `${row.productName} is SARA-eligible`,
      description: `You bought this ${row.purchaseCount} times at non-eligible stores. Available at: ${row.eligibleSupermarketNames}.`,
      impactAmount: 0,
      priority: this.calculatePriority(row.purchaseCount, RecommendationType.AID_NUDGE),
      metadata: {
        productId: row.productId,
        productName: row.productName,
      },
    }));
  }

  // ─── Generator 6: Optimal Cart Store ─────────────────────────────────────

  private async generateOptimalCartStoreRec(userId: string): Promise<Recommendation[]> {
    try {
      const { data: carts } = await this.cartsService.findByUserId(userId, 1, 10);
      const activeCarts = carts.filter((c) => c.status === 'active');

      if (activeCarts.length === 0) return [];

      const cart = activeCarts[0];
      const comparison = await this.cartItemsService.compare(
        cart.cartId,
        cart.name,
        3.1569,
        101.7124,
        15,
      );

      const cheapest = comparison.cheapest;
      if (!cheapest || cheapest.storeCount === 0) return [];

      const cheapestCost = cheapest.totalCost;
      const nearestCost = comparison.nearest?.totalCost ?? cheapestCost;
      const savings = Math.round((nearestCost - cheapestCost) * 100) / 100;

      if (savings <= 0) return [];

      const supermarketName = cheapest.stores[0]?.supermarketName ?? 'cheapest store';

      return [
        {
          type: RecommendationType.OPTIMAL_CART_STORE,
          title: `Shop at ${supermarketName} for your cart`,
          description: `Your "${cart.name}" cart is RM${savings.toFixed(2)} cheaper at ${supermarketName} (RM${cheapestCost.toFixed(2)}).`,
          impactAmount: savings,
          priority: this.calculatePriority(savings, RecommendationType.OPTIMAL_CART_STORE),
          metadata: {
            cartId: cart.cartId,
            supermarketId: cheapest.stores[0]?.supermarketId ?? '',
            supermarketName,
            currentPrice: nearestCost,
            suggestedPrice: cheapestCost,
          },
        },
      ];
    } catch (error: any) {
      this.logger.warn(`Optimal cart store generator failed: ${error.message}`);
      return [];
    }
  }

  // ─── Priority Calculation ────────────────────────────────────────────────

  private calculatePriority(impactValue: number, type: RecommendationType): number {
    const weight = TYPE_WEIGHTS[type];
    // Normalize impact to 0-100 scale, cap at 100
    const normalized = Math.min(impactValue * 10, 80);
    return Math.round(normalized * weight);
  }
}
