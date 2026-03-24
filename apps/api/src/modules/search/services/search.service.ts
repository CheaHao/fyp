import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { REDIS } from '@database/database.providers';
import Redis from 'ioredis';
import { SearchSortBy } from '@valuetrack/shared-types';
import {
  SEARCH_ENGINE,
  ISearchEngine,
  SearchOptions,
  SearchProductItem,
  SearchResult,
} from '../interfaces';
import { SearchQueryDto } from '../dto';
import { createHash } from 'crypto';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);
  private readonly cacheTtl: number;

  constructor(
    @Inject(SEARCH_ENGINE) private readonly searchEngine: ISearchEngine,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly configService: ConfigService,
  ) {
    this.cacheTtl = this.configService.get<number>('SEARCH_CACHE_TTL_SECONDS', 60);
  }

  async search(dto: SearchQueryDto): Promise<SearchResult<SearchProductItem>> {
    const options: SearchOptions = {
      query: (dto.q ?? '').trim(),
      categoryId: dto.categoryId,
      supermarketId: dto.supermarketId,
      aidProgramId: dto.aidProgramId,
      minPrice: dto.minPrice,
      maxPrice: dto.maxPrice,
      sortBy: dto.sort ?? SearchSortBy.RELEVANCE,
      page: dto.page ?? 1,
      limit: dto.limit ?? 20,
    };

    // Check cache
    const cacheKey = this.buildCacheKey(options);
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for search: "${options.query}"`);
      return JSON.parse(cached);
    }

    // Execute search
    const result = await this.searchEngine.searchProducts(options);

    // Cache result
    await this.redis.set(cacheKey, JSON.stringify(result), 'EX', this.cacheTtl);

    return result;
  }

  async invalidateCache(): Promise<void> {
    const keys = await this.redis.keys('search:*');
    if (keys.length > 0) {
      await this.redis.del(...keys);
      this.logger.log(`Invalidated ${keys.length} search cache entries`);
    }
  }

  private buildCacheKey(options: SearchOptions): string {
    const hash = createHash('sha256')
      .update(JSON.stringify(options))
      .digest('hex')
      .substring(0, 16);
    return `search:${hash}`;
  }
}
