import { UserRole } from '@valuetrack/shared-types';

const ROLE_HIERARCHY: Record<string, number> = {
  [UserRole.CONSUMER]: 0,
  [UserRole.STAFF]: 1,
  [UserRole.MANAGER]: 2,
  [UserRole.ADMIN]: 3,
};

export function hasMinRole(userRole: string | undefined, minRole: UserRole): boolean {
  if (!userRole) return false;
  return (ROLE_HIERARCHY[userRole] ?? -1) >= (ROLE_HIERARCHY[minRole] ?? 999);
}

export function canAccessAdmin(role: string | undefined): boolean {
  return hasMinRole(role, UserRole.STAFF);
}

export function canManageApprovals(role: string | undefined): boolean {
  return hasMinRole(role, UserRole.MANAGER);
}

export function canViewAuditLogs(role: string | undefined): boolean {
  return hasMinRole(role, UserRole.MANAGER);
}
