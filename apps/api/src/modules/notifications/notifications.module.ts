import { Module } from '@nestjs/common';
import { NotificationsController } from './controllers';
import { NotificationsService } from './services';
import { NotificationsRepository } from './repositories';

@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsRepository],
  exports: [NotificationsService],
})
export class NotificationsModule {}
