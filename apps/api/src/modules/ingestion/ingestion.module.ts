import { Module, OnModuleInit } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { JobsModule } from '@modules/jobs/jobs.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { ProductsModule } from '@modules/products/products.module';
import { PricingModule } from '@modules/pricing/pricing.module';
import { IngestionController, DiscoveredProductsController } from './controllers';
import {
  IngestionService,
  ScraperHttpService,
  ScraperPlaywrightService,
  ProductSeedingService,
  CategoryHintMapService,
  DiscoveredProductConversionService,
} from './services';
import { DiscoveredProductsRepository } from './repositories';
import {
  JayaGrocerAdapter,
  LotusAdapter,
  AeonAdapter,
  MydinAdapter,
  PandanAdapter,
} from './adapters';

// ─── SCRAPING FLOW — MODULE WIRING ───────────────────────────────────────────
//
// This module is imported by BOTH containers:
//   - API container (AppModule)   → provides the IngestionController (REST trigger)
//   - Worker container (WorkerModule) → provides the IngestionService (scrape logic)
//
// On startup (onModuleInit), it registers only the adapters that have a valid
// SUPERMARKET_ID env var configured. Unconfigured adapters are silently skipped
// so the app boots even if only one retailer is set up.
//
// Adapter → Service → Site mapping:
//   JayaGrocerAdapter  → ScraperHttpService       (Shopify REST API)
//   LotusAdapter        → ScraperHttpService       (Lotus BFF REST API)
//   MydinAdapter        → ScraperHttpService       (Magento 2 GraphQL)
//   AeonAdapter         → ScraperPlaywrightService (headless Chromium)
//   PandanAdapter       → ScraperHttpService       (OpenCart HTML scraping)
//
// PandanAdapter is unique: it scrapes HTML (not JSON) and extracts barcodes
// from product detail pages, enabling barcode-first matching (Step 0) and
// SARA eligibility lookups via the MyKasih API.
// ─────────────────────────────────────────────────────────────────────────────
@Module({
  imports: [
    BullModule.registerQueue({ name: QueueName.INGESTION }),
    JobsModule,
    RetailersModule,
    ProductsModule,
    PricingModule,
  ],
  controllers: [IngestionController, DiscoveredProductsController],
  providers: [
    IngestionService,
    ProductSeedingService,
    CategoryHintMapService,
    DiscoveredProductConversionService,
    ScraperHttpService,
    ScraperPlaywrightService,
    DiscoveredProductsRepository,
    JayaGrocerAdapter,
    LotusAdapter,
    AeonAdapter,
    MydinAdapter,
    PandanAdapter,
  ],
  exports: [IngestionService, ProductSeedingService],
})
export class IngestionModule implements OnModuleInit {
  constructor(
    private readonly ingestionService: IngestionService,
    private readonly jayaGrocerAdapter: JayaGrocerAdapter,
    private readonly lotusAdapter: LotusAdapter,
    private readonly aeonAdapter: AeonAdapter,
    private readonly mydinAdapter: MydinAdapter,
    private readonly pandanAdapter: PandanAdapter,
  ) {}

  onModuleInit(): void {
    // Register only adapters whose *_SUPERMARKET_ID env var is set.
    // Each adapter reads its ID from ConfigService in its constructor.
    // If the env var is empty/missing, supermarketId will be '' and we skip it.
    // This allows running with only Jaya Grocer configured while Lotus/Aeon/Mydin
    // env vars are left empty — the app still boots without crashing.
    const adapters = [
      this.jayaGrocerAdapter,
      this.lotusAdapter,
      this.aeonAdapter,
      this.mydinAdapter,
      this.pandanAdapter,
    ];

    for (const adapter of adapters) {
      if (adapter.supermarketId) {
        this.ingestionService.registerAdapter(adapter);
      }
    }
  }
}
