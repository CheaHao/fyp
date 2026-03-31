"use client";

import { usePathname } from 'next/navigation';

import { Toaster } from '@/components/ui/sonner';

export function AppToaster() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');

  return <Toaster position={isAdminRoute ? 'top-right' : 'bottom-right'} />;
}
