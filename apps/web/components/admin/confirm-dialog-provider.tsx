'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

type ConfirmVariant = 'destructive' | 'default';

type ConfirmDialogRequest = {
  title: string;
  description: string;
  confirmLabel: string;
  variant: ConfirmVariant;
  onConfirm: () => void | Promise<void>;
  /** When true, only show a Close button (no confirm action). */
  infoOnly?: boolean;
};

type ConfirmDialogContextValue = {
  openConfirm: (request: ConfirmDialogRequest) => void;
};

const ConfirmDialogContext = createContext<ConfirmDialogContextValue | null>(null);

export function ConfirmDialogProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<ConfirmDialogRequest | null>(null);

  const value = useMemo<ConfirmDialogContextValue>(
    () => ({
      openConfirm: (nextRequest) => setRequest(nextRequest),
    }),
    [],
  );

  function closeDialog() {
    setRequest(null);
  }

  async function handleConfirm() {
    const currentRequest = request;
    if (!currentRequest) return;

    closeDialog();
    await currentRequest.onConfirm();
  }

  return (
    <ConfirmDialogContext.Provider value={value}>
      {children}
      <AlertDialog open={request !== null} onOpenChange={(open) => !open && closeDialog()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{request?.title ?? 'Are you sure?'}</AlertDialogTitle>
            <AlertDialogDescription>{request?.description ?? ''}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {request?.infoOnly ? (
              <AlertDialogCancel>Close</AlertDialogCancel>
            ) : (
              <>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleConfirm}
                  className={request?.variant === 'destructive' ? 'bg-destructive text-white hover:bg-destructive/90' : undefined}
                >
                  {request?.confirmLabel ?? 'Confirm'}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmDialogContext.Provider>
  );
}

export function useConfirmDialog() {
  const context = useContext(ConfirmDialogContext);

  if (!context) {
    throw new Error('useConfirmDialog must be used within a ConfirmDialogProvider');
  }

  return context;
}
