import { Module } from '@nestjs/common';
import { ApprovalsController } from './controllers';
import { ApprovalsService } from './services';
import { ApprovalsRepository } from './repositories';
import { UsersModule } from '@modules/users/users.module';
import { EmailService } from '@common/services/email.service';
import { FirebaseService } from '@common/services/firebase.service';

@Module({
  imports: [UsersModule],
  controllers: [ApprovalsController],
  providers: [ApprovalsService, ApprovalsRepository, EmailService, FirebaseService],
  exports: [ApprovalsService],
})
export class ApprovalsModule {}
