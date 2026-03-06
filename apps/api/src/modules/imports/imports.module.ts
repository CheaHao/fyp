import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { QueueName } from '@valuetrack/shared-types';
import { ImportsController } from './controllers';
import { ImportsService, ParquetParserService } from './services';
import {
  OpendosmImportsRepository,
  OpendosmItemsRepository,
  OpendosmPricesRepository,
} from './repositories';

@Module({
  imports: [BullModule.registerQueue({ name: QueueName.IMPORT })],
  controllers: [ImportsController],
  providers: [
    ImportsService,
    ParquetParserService,
    OpendosmImportsRepository,
    OpendosmItemsRepository,
    OpendosmPricesRepository,
  ],
  exports: [ImportsService],
})
export class ImportsModule {}
