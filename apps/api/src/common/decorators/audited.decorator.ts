import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit_metadata';

export interface AuditMetadata {
  action: string;
  entityType: string;
  /** Path param name to extract as entityId (e.g. 'id', 'programId') */
  entityIdParam?: string;
}

/**
 * Decorator that marks a route handler for automatic audit logging.
 *
 * Usage:
 *   @Audited({ action: 'create_product', entityType: 'product' })
 *   @Audited({ action: 'delete_user', entityType: 'user', entityIdParam: 'id' })
 */
export const Audited = (metadata: AuditMetadata) => SetMetadata(AUDIT_KEY, metadata);
