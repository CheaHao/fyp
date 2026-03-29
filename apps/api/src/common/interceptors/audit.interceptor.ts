import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AuditService } from '@modules/audit/services';
import { AUDIT_KEY, AuditMetadata } from '@common/decorators/audited.decorator';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.get<AuditMetadata | undefined>(AUDIT_KEY, context.getHandler());

    // If no @Audited() decorator, pass through
    if (!metadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as { userId: string; email?: string; role?: string } | undefined;
    const entityId = metadata.entityIdParam ? request.params?.[metadata.entityIdParam] : undefined;

    // Capture the request body as newValue for create/update
    const requestBody = request.body ? { ...request.body } : undefined;
    // Strip password from audit logs
    if (requestBody?.password) {
      requestBody.password = '[REDACTED]';
    }

    return next.handle().pipe(
      tap({
        next: (responseData: Record<string, unknown> | undefined) => {
          // Fire-and-forget audit log
          this.auditService
            .log({
              userId: user?.userId,
              userEmail: user?.email,
              action: metadata.action,
              entityType: metadata.entityType,
              entityId:
                entityId ??
                (responseData?.requestId as string) ??
                (responseData?.userId as string) ??
                undefined,
              newValue: requestBody,
              metadata: {
                method: request.method,
                path: request.url,
                ip: request.ip,
                userAgent: request.headers?.['user-agent'],
              },
            })
            .catch((err) => {
              this.logger.error(`Failed to write audit log: ${err.message}`, err.stack);
            });
        },
      }),
    );
  }
}
