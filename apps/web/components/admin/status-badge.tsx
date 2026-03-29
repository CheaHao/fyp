'use client';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline';

interface StatusConfig {
  label: string;
  variant: BadgeVariant;
  className?: string;
}

const statusMap: Record<string, StatusConfig> = {
  // Job / Import statuses
  // 'stopped' = job was superseded by a newer run on the same queue (stale-run cleanup)
  completed: {
    label: 'Completed',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },
  running: { label: 'Running', variant: 'default' },
  processing: { label: 'Processing', variant: 'default' },
  pending: {
    label: 'Pending',
    variant: 'secondary',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-transparent',
  },
  pending_review: {
    label: 'Pending Review',
    variant: 'secondary',
    className:
      'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-transparent',
  },
  failed: { label: 'Failed', variant: 'destructive' },
  stopped: {
    label: 'Stopped',
    variant: 'secondary',
    className:
      'bg-gray-100 text-gray-800 dark:bg-gray-800/50 dark:text-gray-400 border-transparent',
  },

  // Mapping / Discovered statuses
  approved: {
    label: 'Approved',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },
  rejected: { label: 'Rejected', variant: 'destructive' },
  dismissed: { label: 'Dismissed', variant: 'secondary' },

  // Alert events
  sent: {
    label: 'Sent',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },
  suppressed: { label: 'Suppressed', variant: 'secondary' },

  // Active/Inactive
  active: {
    label: 'Active',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },
  inactive: { label: 'Inactive', variant: 'secondary' },
  true: {
    label: 'Active',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },
  false: { label: 'Inactive', variant: 'secondary' },

  // Roles
  admin: { label: 'Admin', variant: 'default' },
  manager: {
    label: 'Manager',
    variant: 'default',
    className: 'bg-violet-600 hover:bg-violet-700 text-white border-transparent',
  },
  staff: {
    label: 'Staff',
    variant: 'default',
    className: 'bg-blue-600 hover:bg-blue-700 text-white border-transparent',
  },
  consumer: { label: 'Consumer', variant: 'outline' },

  // Approval statuses
  executed: {
    label: 'Executed',
    variant: 'default',
    className: 'bg-green-600 hover:bg-green-700 text-white border-transparent',
  },

  // Sources
  scrape: {
    label: 'Scrape',
    variant: 'outline',
    className: 'border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-400',
  },
  opendosm: {
    label: 'OpenDOSM',
    variant: 'outline',
    className: 'border-purple-300 text-purple-700 dark:border-purple-700 dark:text-purple-400',
  },
  manual: { label: 'Manual', variant: 'outline' },

  // Job types
  import: {
    label: 'Import',
    variant: 'outline',
    className: 'border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-400',
  },
  ingestion: {
    label: 'Ingestion',
    variant: 'outline',
    className: 'border-emerald-300 text-emerald-700 dark:border-emerald-700 dark:text-emerald-400',
  },
  forecast: {
    label: 'Forecast',
    variant: 'outline',
    className: 'border-violet-300 text-violet-700 dark:border-violet-700 dark:text-violet-400',
  },
  alert: {
    label: 'Alert',
    variant: 'outline',
    className: 'border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400',
  },

  // Trigger types
  scheduled: { label: 'Scheduled', variant: 'outline' },
  api: { label: 'API', variant: 'outline' },
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalized = String(status).toLowerCase().trim();
  const config = statusMap[normalized] ?? {
    label: status,
    variant: 'outline' as BadgeVariant,
  };

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {config.label}
    </Badge>
  );
}
