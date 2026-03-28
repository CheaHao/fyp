import { Module } from '@nestjs/common';
import { ProductsModule } from '@modules/products/products.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { PricingModule } from '@modules/pricing/pricing.module';
import { PreferencesModule } from '@modules/preferences/preferences.module';
import { CartsController, CartItemsController } from './controllers';
import { CartsService, CartItemsService } from './services';
import { CartsRepository, CartItemsRepository } from './repositories';
import { ProductListingsRepository } from '@modules/retailers/repositories';

@Module({
  imports: [ProductsModule, RetailersModule, PricingModule, PreferencesModule],
  controllers: [CartsController, CartItemsController],
  providers: [
    CartsService,
    CartItemsService,
    CartsRepository,
    CartItemsRepository,
    ProductListingsRepository,
  ],
  exports: [CartsService, CartItemsService],
})
export class CartModule {}
