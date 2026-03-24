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
}

export function ConfirmDialog({
  trigger,
  title = 'Are you sure?',
  description,
  confirmLabel = 'Delete',
  variant = 'destructive',
  onConfirm,
}: ConfirmDialogProps) {
  const { openConfirm } = useConfirmDialog();

  const triggerElement = trigger as ReactElement<{ onClick?: (e: React.MouseEvent) => void }>;

  const triggerWithHandler = cloneElement(triggerElement, {
    onClick: (e: React.MouseEvent) => {
      triggerElement.props.onClick?.(e);
      if (e.defaultPrevented) return;
      e.stopPropagation();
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
