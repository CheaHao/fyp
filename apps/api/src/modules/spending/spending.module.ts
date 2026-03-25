import { Module } from '@nestjs/common';
import {
  SpendingController,
  SpendingAnalyticsController,
  RecommendationsController,
} from './controllers';
import { SpendingService, SpendingAnalyticsService, RecommendationsService } from './services';
import { SpendingTransactionsRepository, SpendingItemsRepository } from './repositories';
import { CartModule } from '@modules/cart/cart.module';

@Module({
  imports: [CartModule],
  controllers: [RecommendationsController, SpendingAnalyticsController, SpendingController],
  providers: [
    SpendingService,
    SpendingAnalyticsService,
    RecommendationsService,
    SpendingTransactionsRepository,
    SpendingItemsRepository,
  ],
  exports: [SpendingService, SpendingAnalyticsService, RecommendationsService],
})
export class SpendingModule {}
