import { Module } from '@nestjs/common';
import { ImportsController } from './controllers';
import { ImportsService } from './services';
import { OpendosmImportsRepository } from './repositories';

@Module({
  controllers: [ImportsController],
  providers: [ImportsService, OpendosmImportsRepository],
  exports: [ImportsService],
})
export class ImportsModule {}
