import { Module } from '@nestjs/common';
import { SpendingController, SpendingAnalyticsController } from './controllers';
import { SpendingService, SpendingAnalyticsService } from './services';
import { SpendingTransactionsRepository, SpendingItemsRepository } from './repositories';

@Module({
  controllers: [SpendingController, SpendingAnalyticsController],
  providers: [
    SpendingService,
    SpendingAnalyticsService,
    SpendingTransactionsRepository,
    SpendingItemsRepository,
  ],
  exports: [SpendingService, SpendingAnalyticsService],
})
export class SpendingModule {}
