import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsModule } from '@modules/jobs/jobs.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { ProductsModule } from '@modules/products/products.module';
import { ApprovalsModule } from '@modules/approvals/approvals.module';
import {
  CurrentPricesController,
  PriceHistoriesController,
  PricePredictionsController,
} from './controllers';
import { CurrentPricesService, PriceHistoriesService, PricePredictionsService } from './services';
import {
  CurrentPricesRepository,
  PriceHistoriesRepository,
  PricePredictionsRepository,
} from './repositories';

@Module({
  imports: [
    JobsModule,
    RetailersModule,
    ProductsModule,
    ApprovalsModule,
    BullModule.registerQueue({ name: QueueName.FORECAST }),
  ],
  controllers: [CurrentPricesController, PriceHistoriesController, PricePredictionsController],
  providers: [
    CurrentPricesService,
    PriceHistoriesService,
    PricePredictionsService,
    CurrentPricesRepository,
    PriceHistoriesRepository,
    PricePredictionsRepository,
  ],
  exports: [
    CurrentPricesService,
    PriceHistoriesService,
    PricePredictionsService,
    CurrentPricesRepository,
    PriceHistoriesRepository,
  ],
})
export class PricingModule {}
