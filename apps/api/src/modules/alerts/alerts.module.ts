import { Module } from '@nestjs/common';
import { ProductsModule } from '@modules/products/products.module';
import { AlertRulesController, AlertEventsController } from './controllers';
import { AlertRulesService, AlertEventsService } from './services';
import { AlertRulesRepository, AlertEventsRepository } from './repositories';

@Module({
  imports: [ProductsModule],
  controllers: [AlertRulesController, AlertEventsController],
  providers: [AlertRulesService, AlertEventsService, AlertRulesRepository, AlertEventsRepository],
  exports: [AlertRulesService, AlertEventsService],
})
export class AlertsModule {}
