'use client';

import { cloneElement, ReactElement, ReactNode } from 'react';

import { useConfirmDialog } from '@/components/admin/confirm-dialog-provider';

interface ConfirmDialogProps {
  trigger: ReactNode;
  title?: string;
  description: string;
  confirmLabel?: string;
  variant?: 'destructive' | 'default';
  onConfirm: () => void | Promise<void>;
  /** When provided, checks for a pending approval before showing the confirm dialog. */
  pendingCheck?: {
    entityType: string;
    entityId: string;
  };
}

export function ConfirmDialog({
  trigger,
  title = 'Are you sure?',
  description,
  confirmLabel = 'Delete',
  variant = 'destructive',
  onConfirm,
  pendingCheck,
}: ConfirmDialogProps) {
  const { openConfirm } = useConfirmDialog();

  const triggerElement = trigger as ReactElement<{ onClick?: (e: React.MouseEvent) => void }>;

  const triggerWithHandler = cloneElement(triggerElement, {
    onClick: async (e: React.MouseEvent) => {
      triggerElement.props.onClick?.(e);
      if (e.defaultPrevented) return;
      e.stopPropagation();

      if (pendingCheck) {
        try {
          const { apiClient } = await import('@/lib/api-client');
          const result = await apiClient.get<{ hasPending: boolean; requestId: string | null }>(
            '/approvals/pending-check',
            { params: { entityType: pendingCheck.entityType, entityId: pendingCheck.entityId } },
          );
          if (result.hasPending) {
            openConfirm({
              title: 'Delete Request Already Submitted',
              description:
                'A delete request for this item has already been submitted and is awaiting manager review. You cannot submit another request until the current one is resolved.',
              confirmLabel: 'Close',
              variant: 'default',
              onConfirm: () => {},
              infoOnly: true,
            });
            return;
          }
        } catch {
          // If the check fails, proceed with the normal dialog
        }
      }

      openConfirm({
        title,
        description,
        confirmLabel,
        variant,
        onConfirm,
      });
    },
  });

  return triggerWithHandler;
}
