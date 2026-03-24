import { Inject, Injectable, Logger } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { SearchSortBy } from '@valuetrack/shared-types';
import { ISearchEngine, SearchOptions, SearchProductItem, SearchResult } from '../interfaces';

@Injectable()
export class PostgresFtsEngine implements ISearchEngine {
  private readonly logger = new Logger(PostgresFtsEngine.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async searchProducts(options: SearchOptions): Promise<SearchResult<SearchProductItem>> {
    const {
      query,
      categoryId,
      supermarketId,
      aidProgramId,
      minPrice,
      maxPrice,
      sortBy,
      page,
      limit,
    } = options;
    const offset = (page - 1) * limit;

    const hasQuery = query.length > 0;
    const hasPriceFilter = minPrice !== undefined || maxPrice !== undefined;

    const orderClause = this.buildOrderClause(sortBy, hasQuery);

    // FTS clause: when query is provided, use full-text search; otherwise match all active products
    const ftsWhereClause = hasQuery
      ? `p.search_vector @@ plainto_tsquery('english', '${this.escapeString(query)}')`
      : 'TRUE';
    const rankExpr = hasQuery
      ? `ts_rank(p.search_vector, plainto_tsquery('english', '${this.escapeString(query)}'))`
      : '1';

    // Aid program filter: INNER JOIN to restrict to eligible products
    const aidJoin = aidProgramId
      ? `INNER JOIN aid_product_eligibility ape ON ape.product_id = p.product_id
           AND ape.aid_program_id = '${this.escapeString(aidProgramId)}'
           AND ape.eligible = true`
      : '';

    const dataRows = await this.db.execute<SearchProductItem>(
      sql.raw(`
      WITH matched_products AS (
        SELECT
          p.product_id AS "productId",
          p.name,
          p.brand,
          p.unit_label AS "unitLabel",
          p.unit_size AS "unitSize",
          p.image_url AS "imageUrl",
          p.category_id AS "categoryId",
          c.category_name AS "categoryName",
          p.is_active AS "isActive",
          CASE WHEN EXISTS (
            SELECT 1 FROM aid_product_eligibility ape2
            WHERE ape2.product_id = p.product_id AND ape2.eligible = true
          ) THEN true ELSE false END AS "isAidEligible",
          ${rankExpr} AS rank
        FROM products p
        LEFT JOIN categories c ON c.category_id = p.category_id
        ${aidJoin}
        WHERE ${ftsWhereClause}
          AND p.is_active = true
          ${categoryId ? `AND p.category_id = '${this.escapeString(categoryId)}'` : ''}
      ),
      product_prices AS (
        SELECT
          mp.*,
          MIN(cp.price::numeric) AS "cheapestPrice",
          (
            SELECT s.name FROM supermarkets s
            INNER JOIN product_listings pl2 ON pl2.supermarket_id = s.supermarket_id
            INNER JOIN current_prices cp2 ON cp2.product_listing_id = pl2.product_listing_id
            WHERE pl2.product_id = mp."productId" AND pl2.is_active = true
            ORDER BY cp2.price::numeric ASC
            LIMIT 1
          ) AS "cheapestRetailer",
          COUNT(DISTINCT pl.supermarket_id)::int AS "retailerCount"
        FROM matched_products mp
        LEFT JOIN product_listings pl ON pl.product_id = mp."productId" AND pl.is_active = true
        LEFT JOIN current_prices cp ON cp.product_listing_id = pl.product_listing_id
        ${supermarketId ? `WHERE pl.supermarket_id = '${this.escapeString(supermarketId)}'` : ''}
        GROUP BY mp."productId", mp.name, mp.brand, mp."unitLabel", mp."unitSize",
                 mp."imageUrl", mp."categoryId", mp."categoryName", mp."isActive", mp."isAidEligible", mp.rank
        ${hasPriceFilter ? `HAVING 1=1 ${minPrice !== undefined ? `AND MIN(cp.price::numeric) >= ${Number(minPrice)}` : ''} ${maxPrice !== undefined ? `AND MIN(cp.price::numeric) <= ${Number(maxPrice)}` : ''}` : ''}
      )
      SELECT
        "productId", name, brand, "unitLabel", "unitSize", "imageUrl",
        "categoryId", "categoryName",
        "cheapestPrice", "cheapestRetailer", "retailerCount", "isAidEligible", "isActive"
      FROM product_prices
      ORDER BY ${orderClause}
      LIMIT ${limit} OFFSET ${offset}
    `),
    );

    // Count query
    const aidJoinCount = aidProgramId
      ? `INNER JOIN aid_product_eligibility ape ON ape.product_id = p.product_id
           AND ape.aid_program_id = '${this.escapeString(aidProgramId)}'
           AND ape.eligible = true`
      : '';

    const countRows = await this.db.execute<{ total: string }>(
      sql.raw(`
      WITH matched_products AS (
        SELECT p.product_id
        FROM products p
        ${aidJoinCount}
        LEFT JOIN product_listings pl ON pl.product_id = p.product_id AND pl.is_active = true
        LEFT JOIN current_prices cp ON cp.product_listing_id = pl.product_listing_id
        WHERE ${ftsWhereClause}
          AND p.is_active = true
          ${categoryId ? `AND p.category_id = '${this.escapeString(categoryId)}'` : ''}
          ${supermarketId ? `AND pl.supermarket_id = '${this.escapeString(supermarketId)}'` : ''}
        GROUP BY p.product_id
        ${hasPriceFilter ? `HAVING 1=1 ${minPrice !== undefined ? `AND MIN(cp.price::numeric) >= ${Number(minPrice)}` : ''} ${maxPrice !== undefined ? `AND MIN(cp.price::numeric) <= ${Number(maxPrice)}` : ''}` : ''}
      )
      SELECT COUNT(*)::int AS total FROM matched_products
    `),
    );

    const total = countRows.rows?.[0]?.total ?? 0;

    this.logger.debug(
      `Search "${query}" returned ${dataRows.rows?.length ?? 0} of ${total} results`,
    );

    return {
      data: (dataRows.rows ?? []).map((row) => ({
        productId: String(row.productId),
        name: String(row.name),
        brand: row.brand ? String(row.brand) : null,
        unitLabel: row.unitLabel ? String(row.unitLabel) : null,
        unitSize: row.unitSize ? String(row.unitSize) : null,
        imageUrl: row.imageUrl ? String(row.imageUrl) : null,
        categoryId: row.categoryId ? String(row.categoryId) : null,
        categoryName: row.categoryName ? String(row.categoryName) : null,
        cheapestPrice:
          row.cheapestPrice !== null && row.cheapestPrice !== undefined
            ? Number(row.cheapestPrice)
            : null,
        cheapestRetailer: row.cheapestRetailer ? String(row.cheapestRetailer) : null,
        retailerCount: Number(row.retailerCount ?? 0),
        isAidEligible: Boolean(row.isAidEligible),
        isActive: Boolean(row.isActive),
      })),
      total: Number(total),
      page,
      limit,
    };
  }

  async indexProduct(_productId: string): Promise<void> {
    // No-op for PostgreSQL FTS — the trigger auto-updates search_vector
  }

  async removeProduct(_productId: string): Promise<void> {
    // No-op for PostgreSQL FTS — deletion cascades automatically
  }

  private buildOrderClause(sortBy: SearchSortBy, hasQuery = true): string {
    switch (sortBy) {
      case SearchSortBy.PRICE_ASC:
        return '"cheapestPrice" ASC NULLS LAST';
      case SearchSortBy.PRICE_DESC:
        return '"cheapestPrice" DESC NULLS LAST';
      case SearchSortBy.NAME_ASC:
        return 'name ASC';
      case SearchSortBy.NAME_DESC:
        return 'name DESC';
      case SearchSortBy.RELEVANCE:
      default:
        return hasQuery ? 'rank DESC' : 'name ASC';
    }
  }

  /**
   * Escape single quotes to prevent SQL injection in raw queries.
   */
  private escapeString(value: string): string {
    return value.replace(/'/g, "''");
  }
}
