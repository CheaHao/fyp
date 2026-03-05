import { Module } from '@nestjs/common';
import { ProductsModule } from '@modules/products/products.module';
import { RetailersModule } from '@modules/retailers/retailers.module';
import { AidProgramsController, AidEligibilityController } from './controllers';
import { AidProgramsService, AidEligibilityService } from './services';
import {
  AidProgramsRepository,
  AidProductEligibilityRepository,
  AidSupermarketEligibilityRepository,
} from './repositories';

@Module({
  imports: [ProductsModule, RetailersModule],
  controllers: [AidProgramsController, AidEligibilityController],
  providers: [
    AidProgramsService,
    AidEligibilityService,
    AidProgramsRepository,
    AidProductEligibilityRepository,
    AidSupermarketEligibilityRepository,
  ],
  exports: [AidProgramsService, AidEligibilityService],
})
export class AidModule {}
