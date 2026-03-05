import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { RolesGuard } from '@common/guards/roles.guard';
import { SearchService } from '../services';
import { SearchQueryDto, SearchResultResponseDto } from '../dto';

@Controller('search')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * GET /search/products?q=...&categoryId=...&supermarketId=...&minPrice=...&maxPrice=...&sort=...&page=...&limit=...
   */
  @Get('products')
  async searchProducts(@Query() dto: SearchQueryDto): Promise<SearchResultResponseDto> {
    return this.searchService.search(dto);
  }
}
