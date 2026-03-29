// ─── Permissions Constants ──────────────────────────────────────────────────
// Centralized definition of which roles can access which resources/actions.
// Used by @Roles() decorators and frontend permissions utility.
// ─────────────────────────────────────────────────────────────────────────────

import { UserRole } from '@valuetrack/shared-types';

/** Shorthand role sets for @Roles() decorator usage */
export const STAFF_AND_ABOVE = [UserRole.STAFF, UserRole.MANAGER, UserRole.ADMIN];
export const MANAGER_AND_ABOVE = [UserRole.MANAGER, UserRole.ADMIN];
export const ADMIN_ONLY = [UserRole.ADMIN];

/** Role hierarchy — higher index = more privileges */
export const ROLE_HIERARCHY: Record<string, number> = {
  [UserRole.CONSUMER]: 0,
  [UserRole.STAFF]: 1,
  [UserRole.MANAGER]: 2,
  [UserRole.ADMIN]: 3,
};

/** Check if a role meets a minimum required level */
export function hasMinRole(userRole: string, minRole: string): boolean {
  return (ROLE_HIERARCHY[userRole] ?? -1) >= (ROLE_HIERARCHY[minRole] ?? 999);
}

/** Actions that require approval when performed by non-admin users */
export const APPROVAL_REQUIRED_ACTIONS = [
  'delete_product',
  'delete_category',
  'delete_user',
  'delete_supermarket',
  'delete_store',
  'delete_product_listing',
  'delete_aid_program',
  'delete_aid_product_eligibility',
  'delete_aid_supermarket_eligibility',
  'delete_current_price',
  'delete_price_history',
  'delete_price_prediction',
  'delete_import',
  'delete_discovered_product',
  'trigger_ingestion',
  'trigger_seed',
  'edit_aid_program',
] as const;

export type ApprovalRequiredAction = (typeof APPROVAL_REQUIRED_ACTIONS)[number];
