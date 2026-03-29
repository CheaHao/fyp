import { Injectable, Logger } from '@nestjs/common';
import { AuditRepository } from '../repositories';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly auditRepo: AuditRepository) {}

  async log(data: {
    userId?: string;
    userEmail?: string;
    action: string;
    entityType: string;
    entityId?: string;
    oldValue?: unknown;
    newValue?: unknown;
    metadata?: unknown;
  }) {
    const entry = await this.auditRepo.create(data);
    this.logger.debug(
      `Audit: ${data.action} on ${data.entityType}/${data.entityId ?? 'N/A'} by ${data.userEmail ?? data.userId ?? 'system'}`,
    );
    return entry;
  }

  async findAll(opts: {
    action?: string;
    entityType?: string;
    entityId?: string;
    userId?: string;
    startDate?: string;
    endDate?: string;
    page: number;
    limit: number;
  }) {
    return this.auditRepo.findAll(opts);
  }

  async findById(auditLogId: string) {
    return this.auditRepo.findById(auditLogId);
  }
}
