import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { ProductsModule } from '@modules/products/products.module';
import { AlertRulesController, AlertEventsController } from './controllers';
import { AlertRulesService, AlertEventsService, AlertCheckerService } from './services';
import { AlertRulesRepository, AlertEventsRepository } from './repositories';

@Module({
  imports: [
    ProductsModule,
    BullModule.registerQueue({ name: QueueName.ALERT }),
  ],
  controllers: [AlertRulesController, AlertEventsController],
  providers: [AlertRulesService, AlertEventsService, AlertCheckerService, AlertRulesRepository, AlertEventsRepository],
  exports: [AlertRulesService, AlertEventsService, AlertCheckerService],
})
export class AlertsModule {}
