import { Module, OnModuleInit } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { ProductsModule } from '@modules/products/products.module';
import { PricingModule } from '@modules/pricing/pricing.module';
import { IngestionController, DiscoveredProductsController } from './controllers';
import { IngestionService, ScraperHttpService, ScraperPlaywrightService } from './services';
import { DiscoveredProductsRepository } from './repositories';
import { JayaGrocerAdapter, LotusAdapter, AeonAdapter, MydinAdapter } from './adapters';

@Module({
  imports: [
    BullModule.registerQueue({ name: QueueName.INGESTION }),
    RetailersModule,
    ProductsModule,
    PricingModule,
  ],
  controllers: [IngestionController, DiscoveredProductsController],
  providers: [
    IngestionService,
    ScraperHttpService,
    ScraperPlaywrightService,
    DiscoveredProductsRepository,
    JayaGrocerAdapter,
    LotusAdapter,
    AeonAdapter,
    MydinAdapter,
  ],
  exports: [IngestionService],
})
export class IngestionModule implements OnModuleInit {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly jayaGrocerAdapter: JayaGrocerAdapter,
    private readonly lotusAdapter: LotusAdapter,
    private readonly aeonAdapter: AeonAdapter,
    private readonly mydinAdapter: MydinAdapter,
  ) {}

  onModuleInit(): void {
    // Register all adapters with the ingestion service
    this.ingestionService.registerAdapter(this.jayaGrocerAdapter);
    this.ingestionService.registerAdapter(this.lotusAdapter);
    this.ingestionService.registerAdapter(this.aeonAdapter);
    this.ingestionService.registerAdapter(this.mydinAdapter);
  }
}
