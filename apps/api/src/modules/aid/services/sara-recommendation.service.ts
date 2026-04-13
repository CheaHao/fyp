import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB, REDIS } from '@database/database.providers';
import Redis from 'ioredis';
import { createHash } from 'crypto';
import { CookingStyle, RecommendationPriority } from '@valuetrack/shared-types';
import { SaraBasketRecommendationDto } from '../dto';

// ─── Cooking style → category keyword mapping ──────────────────────────────

const COOKING_STYLE_KEYWORDS: Record<CookingStyle, string[]> = {
  [CookingStyle.QUICK_MEALS]: [
    'Instant Noodles',
    'Canned',
    'Ready Meal',
    'Bread',
    'Biscuit',
    'Beverage',
    'Drink',
    'Mee Segera',
    'Sardin',
    'Makanan Segera',
  ],
  [CookingStyle.RAW_INGREDIENTS]: [
    'Rice',
    'Flour',
    'Cooking Oil',
    'Oil',
    'Sugar',
    'Salt',
    'Spice',
    'Rempah',
    'Beras',
    'Minyak',
    'Gula',
    'Garam',
    'Tepung',
  ],
  [CookingStyle.LIGHT_MEALS]: [
    'Bread',
    'Cereal',
    'Milk',
    'Egg',
    'Jam',
    'Spread',
    'Biscuit',
    'Snack',
    'Roti',
    'Susu',
    'Telur',
  ],
  [CookingStyle.MIXED]: [], // empty = all SARA-eligible categories
};

// ─── Scoring weights by priority ────────────────────────────────────────────

const PRIORITY_WEIGHTS: Record<
  RecommendationPriority,
  { price: number; trend: number; affinity: number }
> = {
  [RecommendationPriority.CHEAPEST]: { price: 0.8, trend: 0.1, affinity: 0.1 },
  [RecommendationPriority.BEST_VALUE]: { price: 0.4, trend: 0.3, affinity: 0.3 },
  [RecommendationPriority.MY_HABITS]: { price: 0.2, trend: 0.2, affinity: 0.6 },
};

// ─── Result interfaces ─────────────────────────────────────────────────────

interface BasketProduct {
  productId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: string | null;
  categoryName: string | null;
  price: number;
  supermarketName: string;
  priceTrend: { direction: 'up' | 'down' | 'stable'; pctChange: number } | null;
  score: number;
  reasons: string[];
}

export interface SaraBasketResult {
  products: BasketProduct[];
  totalCost: number;
  remainingBudget: number;
  budget: number;
  supermarkets: { supermarketId: string; name: string }[];
}

// ─── Raw row types from SQL ─────────────────────────────────────────────────

interface CategoryRow extends Record<string, unknown> {
  categoryId: string;
  categoryName: string;
}

interface CategorySpendRow extends Record<string, unknown> {
  categoryId: string;
  totalSpent: number;
}

interface ProductCandidateRow extends Record<string, unknown> {
  productId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  categoryId: string;
  categoryName: string;
  price: number;
  supermarketName: string;
}

interface TrendRow extends Record<string, unknown> {
  productId: string;
  pctChange: number;
}

interface AffinityRow extends Record<string, unknown> {
  productId: string;
  purchaseCount: number;
  totalSpent: number;
}

interface PopularityRow extends Record<string, unknown> {
  productId: string;
  buyerCount: number;
}

interface CheapestInCategoryRow extends Record<string, unknown> {
  productId: string;
  categoryId: string;
  cheapestPrice: number;
  categoryName: string;
}

interface SupermarketRow extends Record<string, unknown> {
  supermarketId: string;
  name: string;
}

// ─── Service ───────────────────────────────────────────────────────────────

@Injectable()
export class SaraRecommendationService {
  private readonly logger = new Logger(SaraRecommendationService.name);
  private readonly cacheTtl: number;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.cacheTtl = this.configService.get<number>('SARA_REC_CACHE_TTL_SECONDS', 300);
  }

  async getEligibleCategories(
    programId: string,
  ): Promise<{ categoryId: string; categoryName: string; productCount: number }[]> {
    const result = await this.db.execute<{
      categoryId: string;
      categoryName: string;
      productCount: number;
    }>(
      sql.raw(`
        SELECT
          c.category_id AS "categoryId",
          c.category_name AS "categoryName",
          COUNT(DISTINCT p.product_id)::int AS "productCount"
        FROM aid_product_eligibility ape
        JOIN products p ON ape.product_id = p.product_id
        JOIN categories c ON p.category_id = c.category_id
        WHERE ape.aid_program_id = '${programId}'
          AND ape.eligible = true
          AND p.is_active = true
          AND (ape.effective_from IS NULL OR ape.effective_from <= CURRENT_DATE)
          AND (ape.effective_to IS NULL OR ape.effective_to >= CURRENT_DATE)
        GROUP BY c.category_id, c.category_name
        HAVING COUNT(DISTINCT p.product_id) > 0
        ORDER BY c.category_name
      `),
    );
    return result.rows ?? [];
  }

  async getRecommendations(
    programId: string,
    userId: string,
    dto: SaraBasketRecommendationDto,
  ): Promise<SaraBasketResult> {
    const cacheKey = this.buildCacheKey(programId, userId, dto);
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit: sara-basket program=${programId} user=${userId}`);
      return JSON.parse(cached);
    }

    // 1. Resolve categories for cooking style (default to 'mixed' = all categories)
    const cookingStyle = dto.cookingStyle ?? CookingStyle.MIXED;
    let categoryIds = await this.resolveCategoriesForCookingStyle(programId, cookingStyle);

    // 1b. Filter by user-selected categories if provided
    if (dto.categoryIds && dto.categoryIds.length > 0) {
      const selectedSet = new Set(dto.categoryIds);
      categoryIds = categoryIds.filter((id) => selectedSet.has(id));
    }

    if (categoryIds.length === 0) {
      const result = this.emptyBasket(dto.budget, programId);
      const supermarkets = await this.fetchEligibleSupermarkets(programId);
      result.supermarkets = supermarkets;
      await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);
      return result;
    }

    // 2. Fetch candidate products per category at the selected supermarket
    const candidates = await this.fetchCandidateProducts(
      programId,
      categoryIds,
      dto.supermarketId,
      dto.dietaryTags,
    );

    if (candidates.length === 0) {
      const result = this.emptyBasket(dto.budget, programId);
      const supermarkets = await this.fetchEligibleSupermarkets(programId);
      result.supermarkets = supermarkets;
      await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);
      return result;
    }

    const productIds = candidates.map((c) => c.productId);

    // 3. Fetch scoring signals in parallel
    const [trends, userAffinity, popularity, cheapestMap] = await Promise.all([
      this.fetchTrends(productIds),
      this.fetchUserAffinity(userId, productIds),
      this.fetchPopularity(productIds),
      this.fetchCheapestInCategory(categoryIds, programId, dto.supermarketId),
    ]);

    // 4. Score all candidates
    const weights = PRIORITY_WEIGHTS[dto.priority];
    const maxAffinity = Math.max(1, ...userAffinity.map((r) => r.purchaseCount));
    const trendMap = new Map(trends.map((t) => [t.productId, t.pctChange]));
    const affinityMap = new Map(userAffinity.map((a) => [a.productId, a]));
    const popularityMap = new Map(popularity.map((p) => [p.productId, p.buyerCount]));
    const cheapestByCat = new Map(cheapestMap.map((c) => [c.categoryId, c]));

    // Group candidates by category
    const candidatesByCat = new Map<string, (ProductCandidateRow & { score: number })[]>();
    for (const c of candidates) {
      const catId = c.categoryId;

      // Price score: normalized within all candidates
      const allPrices = candidates.filter((x) => x.categoryId === catId).map((x) => x.price);
      const minP = Math.min(...allPrices);
      const maxP = Math.max(...allPrices);
      const priceRange = maxP - minP || 1;
      const priceScore = 1 - (c.price - minP) / priceRange;

      // Trend score
      const pctChange = trendMap.get(c.productId) ?? 0;
      const trendScore = Math.max(0, Math.min(1, (-pctChange + 10) / 20));

      // Affinity score
      const aff = affinityMap.get(c.productId);
      const affinityScore = aff ? aff.purchaseCount / maxAffinity : 0.3;

      const score =
        priceScore * weights.price + trendScore * weights.trend + affinityScore * weights.affinity;

      const arr = candidatesByCat.get(catId) ?? [];
      arr.push({ ...c, score });
      candidatesByCat.set(catId, arr);
    }

    // Sort each category by score descending
    for (const arr of candidatesByCat.values()) {
      arr.sort((a, b) => b.score - a.score);
    }

    // 5. Assemble basket: round-robin across categories to maximize budget usage.
    //    Round 1 ensures at least one item per category (if affordable).
    //    Subsequent rounds keep adding items until budget is nearly exhausted.
    let totalCost = 0;
    const selectedProducts: (ProductCandidateRow & { score: number })[] = [];
    const selectedIds = new Set<string>();

    // Track the next candidate index per category
    const categoryKeys = [...candidatesByCat.keys()];
    const nextIndex = new Map<string, number>(categoryKeys.map((k) => [k, 0]));

    let addedInRound = true;
    while (addedInRound) {
      addedInRound = false;
      for (const catId of categoryKeys) {
        const catCandidates = candidatesByCat.get(catId)!;
        let idx = nextIndex.get(catId)!;

        // Skip already-selected products
        while (idx < catCandidates.length && selectedIds.has(catCandidates[idx].productId)) {
          idx++;
        }

        if (idx >= catCandidates.length) {
          nextIndex.set(catId, idx);
          continue; // no more candidates in this category
        }

        const candidate = catCandidates[idx];
        if (totalCost + candidate.price <= dto.budget) {
          selectedProducts.push(candidate);
          selectedIds.add(candidate.productId);
          totalCost += candidate.price;
          nextIndex.set(catId, idx + 1);
          addedInRound = true;
        } else {
          // This candidate is too expensive; try the next cheaper one in this category
          let found = false;
          for (let j = idx + 1; j < catCandidates.length; j++) {
            if (selectedIds.has(catCandidates[j].productId)) continue;
            if (totalCost + catCandidates[j].price <= dto.budget) {
              selectedProducts.push(catCandidates[j]);
              selectedIds.add(catCandidates[j].productId);
              totalCost += catCandidates[j].price;
              nextIndex.set(catId, j + 1);
              addedInRound = true;
              found = true;
              break;
            }
          }
          if (!found) {
            // No affordable candidate left in this category
            nextIndex.set(catId, catCandidates.length);
          }
        }
      }
    }

    // 6. Build reasons for each selected product
    const basketProducts: BasketProduct[] = [];
    for (const prod of selectedProducts) {
      const reasons = await this.buildReasons(
        prod,
        userId,
        affinityMap.get(prod.productId),
        popularityMap.get(prod.productId),
        trendMap.get(prod.productId),
        cheapestByCat.get(prod.categoryId),
      );

      basketProducts.push({
        productId: prod.productId,
        name: prod.name,
        brand: prod.brand,
        imageUrl: prod.imageUrl,
        categoryId: prod.categoryId,
        categoryName: prod.categoryName,
        price: prod.price,
        supermarketName: prod.supermarketName,
        priceTrend: this.buildTrendInfo(trendMap.get(prod.productId)),
        score: Math.round(prod.score * 100) / 100,
        reasons,
      });
    }

    // Sort by score descending
    basketProducts.sort((a, b) => b.score - a.score);

    const supermarkets = await this.fetchEligibleSupermarkets(programId);

    const result: SaraBasketResult = {
      products: basketProducts,
      totalCost: Math.round(totalCost * 100) / 100,
      remainingBudget: Math.round((dto.budget - totalCost) * 100) / 100,
      budget: dto.budget,
      supermarkets,
    };

    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);
    return result;
  }

  // ─── Category resolution ──────────────────────────────────────────────────

  private async resolveCategoriesForCookingStyle(
    programId: string,
    cookingStyle: CookingStyle,
  ): Promise<string[]> {
    const keywords = COOKING_STYLE_KEYWORDS[cookingStyle];

    if (keywords.length === 0) {
      // Mixed: all SARA-eligible categories
      const result = await this.db.execute<CategoryRow>(
        sql.raw(`
          SELECT DISTINCT c.category_id AS "categoryId", c.category_name AS "categoryName"
          FROM aid_product_eligibility ape
          JOIN products p ON ape.product_id = p.product_id
          JOIN categories c ON p.category_id = c.category_id
          WHERE ape.aid_program_id = '${programId}'
            AND ape.eligible = true
            AND p.is_active = true
            AND (ape.effective_from IS NULL OR ape.effective_from <= CURRENT_DATE)
            AND (ape.effective_to IS NULL OR ape.effective_to >= CURRENT_DATE)
        `),
      );
      return (result.rows ?? []).map((r) => r.categoryId);
    }

    // Build ILIKE conditions for keyword matching
    const ilikeConditions = keywords
      .map((kw) => `c.category_name ILIKE '%${kw.replace(/'/g, "''")}%'`)
      .join(' OR ');

    const result = await this.db.execute<CategoryRow>(
      sql.raw(`
        SELECT DISTINCT c.category_id AS "categoryId", c.category_name AS "categoryName"
        FROM aid_product_eligibility ape
        JOIN products p ON ape.product_id = p.product_id
        JOIN categories c ON p.category_id = c.category_id
        WHERE ape.aid_program_id = '${programId}'
          AND ape.eligible = true
          AND p.is_active = true
          AND (ape.effective_from IS NULL OR ape.effective_from <= CURRENT_DATE)
          AND (ape.effective_to IS NULL OR ape.effective_to >= CURRENT_DATE)
          AND (${ilikeConditions})
      `),
    );
    return (result.rows ?? []).map((r) => r.categoryId);
  }

  // ─── Budget allocation ────────────────────────────────────────────────────

  private async calculateBudgetAllocation(
    categoryIds: string[],
    budget: number,
    programId: string,
  ): Promise<Map<string, number>> {
    const ids = categoryIds.map((id) => `'${id}'`).join(',');

    // Get proportional spending across all SARA users in the last 90 days
    const result = await this.db.execute<CategorySpendRow>(
      sql.raw(`
        SELECT
          p.category_id AS "categoryId",
          COALESCE(SUM(si.line_total::float), 0) AS "totalSpent"
        FROM spending_items si
        JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
        JOIN products p ON si.product_id = p.product_id
        JOIN aid_product_eligibility ape ON ape.product_id = p.product_id
          AND ape.aid_program_id = '${programId}'
          AND ape.eligible = true
        WHERE p.category_id IN (${ids})
          AND st.occurred_at >= NOW() - INTERVAL '90 days'
        GROUP BY p.category_id
      `),
    );

    const spendRows = result.rows ?? [];
    const totalSpend = spendRows.reduce((sum, r) => sum + r.totalSpent, 0);

    const budgetMap = new Map<string, number>();

    if (totalSpend > 0) {
      // Proportional allocation based on actual spending patterns
      for (const row of spendRows) {
        budgetMap.set(row.categoryId, (row.totalSpent / totalSpend) * budget);
      }
      // Categories with no spending data get equal share of remaining budget
      const allocatedCats = new Set(spendRows.map((r) => r.categoryId));
      const unallocated = categoryIds.filter((id) => !allocatedCats.has(id));
      if (unallocated.length > 0) {
        const allocated = spendRows.reduce((s, r) => s + (r.totalSpent / totalSpend) * budget, 0);
        const remaining = budget - allocated;
        const perCat = remaining / unallocated.length;
        for (const catId of unallocated) {
          budgetMap.set(catId, perCat);
        }
      }
    } else {
      // No spending data: equal allocation
      const perCat = budget / categoryIds.length;
      for (const catId of categoryIds) {
        budgetMap.set(catId, perCat);
      }
    }

    return budgetMap;
  }

  // ─── Candidate products ───────────────────────────────────────────────────

  private async fetchCandidateProducts(
    programId: string,
    categoryIds: string[],
    supermarketId: string,
    dietaryTags: string[],
  ): Promise<ProductCandidateRow[]> {
    const catIds = categoryIds.map((id) => `'${id}'`).join(',');

    const dietaryFilter =
      dietaryTags.length > 0
        ? `AND p.dietary_tags @> ARRAY[${dietaryTags.map((t) => `'${t}'`).join(',')}]::text[]`
        : '';

    const supermarketFilter =
      supermarketId === 'all' ? '' : `AND pl.supermarket_id = '${supermarketId}'`;

    const result = await this.db.execute<ProductCandidateRow>(
      sql.raw(`
        SELECT DISTINCT ON (p.product_id)
          p.product_id AS "productId",
          p.name,
          p.brand,
          p.image_url AS "imageUrl",
          p.category_id AS "categoryId",
          c.category_name AS "categoryName",
          cp.price::float AS "price",
          sm.name AS "supermarketName"
        FROM aid_product_eligibility ape
        JOIN products p ON ape.product_id = p.product_id
        JOIN categories c ON p.category_id = c.category_id
        JOIN product_listings pl ON p.product_id = pl.product_id
        JOIN current_prices cp ON pl.product_listing_id = cp.product_listing_id
        JOIN supermarkets sm ON pl.supermarket_id = sm.supermarket_id
        WHERE ape.aid_program_id = '${programId}'
          AND ape.eligible = true
          AND p.is_active = true
          AND p.category_id IN (${catIds})
          ${supermarketFilter}
          AND (ape.effective_from IS NULL OR ape.effective_from <= CURRENT_DATE)
          AND (ape.effective_to IS NULL OR ape.effective_to >= CURRENT_DATE)
          ${dietaryFilter}
        ORDER BY p.product_id, cp.price ASC
      `),
    );
    return result.rows ?? [];
  }

  // ─── Scoring signals ─────────────────────────────────────────────────────

  private async fetchTrends(productIds: string[]): Promise<TrendRow[]> {
    if (productIds.length === 0) return [];
    const ids = productIds.map((id) => `'${id}'`).join(',');
    const result = await this.db.execute<TrendRow>(
      sql.raw(`
        SELECT DISTINCT ON (pp.product_id)
          pp.product_id AS "productId",
          pp.pct_change::float AS "pctChange"
        FROM price_predictions pp
        WHERE pp.product_id IN (${ids})
          AND pp.horizon_days = 7
        ORDER BY pp.product_id, pp.predicted_at DESC
      `),
    );
    return result.rows ?? [];
  }

  private async fetchUserAffinity(userId: string, productIds: string[]): Promise<AffinityRow[]> {
    if (productIds.length === 0) return [];
    const ids = productIds.map((id) => `'${id}'`).join(',');
    const result = await this.db.execute<AffinityRow>(
      sql.raw(`
        SELECT
          si.product_id AS "productId",
          COUNT(*)::int AS "purchaseCount",
          COALESCE(SUM(si.line_total::float), 0) AS "totalSpent"
        FROM spending_items si
        JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
        WHERE st.user_id = '${userId}'
          AND si.product_id IN (${ids})
          AND st.occurred_at >= NOW() - INTERVAL '90 days'
        GROUP BY si.product_id
      `),
    );
    return result.rows ?? [];
  }

  private async fetchPopularity(productIds: string[]): Promise<PopularityRow[]> {
    if (productIds.length === 0) return [];
    const ids = productIds.map((id) => `'${id}'`).join(',');
    const result = await this.db.execute<PopularityRow>(
      sql.raw(`
        SELECT
          si.product_id AS "productId",
          COUNT(DISTINCT st.user_id)::int AS "buyerCount"
        FROM spending_items si
        JOIN spending_transactions st ON si.spending_transaction_id = st.spending_transaction_id
        WHERE si.product_id IN (${ids})
          AND st.occurred_at >= NOW() - INTERVAL '30 days'
        GROUP BY si.product_id
      `),
    );
    return result.rows ?? [];
  }

  private async fetchCheapestInCategory(
    categoryIds: string[],
    programId: string,
    supermarketId: string,
  ): Promise<CheapestInCategoryRow[]> {
    if (categoryIds.length === 0) return [];
    const catIds = categoryIds.map((id) => `'${id}'`).join(',');
    const supermarketFilter =
      supermarketId === 'all' ? '' : `AND pl.supermarket_id = '${supermarketId}'`;

    const result = await this.db.execute<CheapestInCategoryRow>(
      sql.raw(`
        SELECT DISTINCT ON (p.category_id)
          p.product_id AS "productId",
          p.category_id AS "categoryId",
          cp.price::float AS "cheapestPrice",
          c.category_name AS "categoryName"
        FROM aid_product_eligibility ape
        JOIN products p ON ape.product_id = p.product_id
        JOIN categories c ON p.category_id = c.category_id
        JOIN product_listings pl ON p.product_id = pl.product_id
        JOIN current_prices cp ON pl.product_listing_id = cp.product_listing_id
        WHERE ape.aid_program_id = '${programId}'
          AND ape.eligible = true
          AND p.is_active = true
          AND p.category_id IN (${catIds})
          ${supermarketFilter}
        ORDER BY p.category_id, cp.price ASC
      `),
    );
    return result.rows ?? [];
  }

  private async fetchEligibleSupermarkets(programId: string): Promise<SupermarketRow[]> {
    const result = await this.db.execute<SupermarketRow>(
      sql.raw(`
        SELECT DISTINCT sm.supermarket_id AS "supermarketId", sm.name
        FROM aid_supermarket_eligibility ase
        JOIN supermarkets sm ON ase.supermarket_id = sm.supermarket_id
        WHERE ase.aid_program_id = '${programId}'
          AND ase.eligible = true
        ORDER BY sm.name ASC
      `),
    );
    return result.rows ?? [];
  }

  // ─── Reasoning engine ─────────────────────────────────────────────────────

  private async buildReasons(
    product: ProductCandidateRow,
    userId: string,
    affinity: AffinityRow | undefined,
    buyerCount: number | undefined,
    pctChange: number | undefined,
    cheapest: CheapestInCategoryRow | undefined,
  ): Promise<string[]> {
    const reasons: string[] = [];

    // 1. Personal history
    if (affinity && affinity.purchaseCount > 0) {
      reasons.push(
        `You purchased this ${affinity.purchaseCount} time${affinity.purchaseCount !== 1 ? 's' : ''} in the last 90 days, spending RM${affinity.totalSpent.toFixed(2)} total`,
      );
    }

    // 2. Popularity (only if no personal history)
    if (!affinity || affinity.purchaseCount === 0) {
      if (buyerCount && buyerCount > 0) {
        reasons.push(
          `Bought by ${buyerCount.toLocaleString()}user${buyerCount !== 1 ? 's' : ''} this month`,
        );
      }
    }

    // 3. Price trend
    if (pctChange != null) {
      if (pctChange < -2) {
        reasons.push(`Price dropped ${Math.abs(pctChange).toFixed(1)}% this week`);
      } else if (pctChange > 2) {
        reasons.push(`Price increased ${pctChange.toFixed(1)}% this week — consider alternatives`);
      } else {
        reasons.push('Price has been stable recently');
      }
    }

    // 4. Best value in category
    if (cheapest && cheapest.productId === product.productId) {
      reasons.push(`Cheapest option in ${product.categoryName} at RM${product.price.toFixed(2)}`);
    }

    // Return top 2 reasons
    return reasons.slice(0, 2);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private buildTrendInfo(
    pctChange: number | undefined,
  ): { direction: 'up' | 'down' | 'stable'; pctChange: number } | null {
    if (pctChange == null) return null;
    const direction = pctChange < -1 ? 'down' : pctChange > 1 ? 'up' : 'stable';
    return { direction, pctChange };
  }

  private emptyBasket(budget: number, _programId: string): SaraBasketResult {
    return {
      products: [],
      totalCost: 0,
      remainingBudget: budget,
      budget,
      supermarkets: [],
    };
  }

  private buildCacheKey(
    programId: string,
    userId: string,
    dto: SaraBasketRecommendationDto,
  ): string {
    const filterHash = createHash('sha256')
      .update(JSON.stringify(dto))
      .digest('hex')
      .substring(0, 16);
    return `sara-basket:${programId}:${userId}:${filterHash}`;
  }

  async invalidateCache(programId: string, userId: string): Promise<void> {
    const pattern = `sara-basket:${programId}:${userId}:*`;
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.log(`Invalidated ${keys.length} SARA basket cache entries`);
    }
  }
}
