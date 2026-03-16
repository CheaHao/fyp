import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { ProductsModule } from '@modules/products/products.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { PricingModule } from '@modules/pricing/pricing.module';
import { ImportsController } from './controllers';
import {
  ImportsService,
  ParquetParserService,
  TranslationService,
  PricecatcherMatchingService,
  PricecatcherPriceImportService,
} from './services';
import {
  OpendosmImportsRepository,
  OpendosmItemsRepository,
  OpendosmPricesRepository,
  ProductOpendosmMappingsRepository,
} from './repositories';

@Module({
  imports: [
    BullModule.registerQueue({ name: QueueName.IMPORT }),
    ProductsModule,
    RetailersModule,
    PricingModule,
  ],
  controllers: [ImportsController],
  providers: [
    ImportsService,
    ParquetParserService,
    TranslationService,
    PricecatcherMatchingService,
    PricecatcherPriceImportService,
    OpendosmImportsRepository,
    OpendosmItemsRepository,
    OpendosmPricesRepository,
    ProductOpendosmMappingsRepository,
  ],
  exports: [
    ImportsService,
    PricecatcherMatchingService,
    PricecatcherPriceImportService,
    TranslationService,
    OpendosmItemsRepository,
    ProductOpendosmMappingsRepository,
  ],
})
export class ImportsModule {}
