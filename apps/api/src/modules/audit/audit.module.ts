import { Module, Global } from '@nestjs/common';
import { AuditController } from './controllers';
import { AuditService } from './services';
import { AuditRepository } from './repositories';
import { AuditInterceptor } from '@common/interceptors/audit.interceptor';

@Global()
@Module({
  controllers: [AuditController],
  providers: [AuditService, AuditRepository, AuditInterceptor],
  exports: [AuditService, AuditInterceptor],
})
export class AuditModule {}
