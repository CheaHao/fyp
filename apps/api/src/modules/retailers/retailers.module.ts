import { Module } from '@nestjs/common';
import { ProductsModule } from '@modules/products/products.module';
import { ApprovalsModule } from '@modules/approvals/approvals.module';
import { SupermarketsController, StoresController, ProductListingsController } from './controllers';
import { SupermarketsService, StoresService, ProductListingsService } from './services';
import {
  SupermarketsRepository,
  StoresRepository,
  ProductListingsRepository,
} from './repositories';

@Module({
  imports: [ProductsModule, ApprovalsModule],
  controllers: [SupermarketsController, StoresController, ProductListingsController],
  providers: [
    SupermarketsService,
    StoresService,
    ProductListingsService,
    SupermarketsRepository,
    StoresRepository,
    ProductListingsRepository,
  ],
  exports: [
    SupermarketsService,
    StoresService,
    ProductListingsService,
    ProductListingsRepository,
    SupermarketsRepository,
  ],
})
export class RetailersModule {}
