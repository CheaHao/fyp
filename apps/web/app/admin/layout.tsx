'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { UserRole } from '@valuetrack/shared-types';
import { useAuth } from '@/components/providers/auth-provider';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/admin/app-sidebar';
import { AdminHeader } from '@/components/admin/admin-header';
import { ConfirmDialogProvider } from '@/components/admin/confirm-dialog-provider';
import { Skeleton } from '@/components/ui/skeleton';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, hasMinRole } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    } else if (!isLoading && isAuthenticated && !hasMinRole(UserRole.STAFF)) {
      router.replace('/dashboard');
    }
  }, [isLoading, isAuthenticated, hasMinRole, router]);

  if (!isLoading && isAuthenticated && !hasMinRole(UserRole.STAFF)) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="space-y-4 w-64">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <ConfirmDialogProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset>
          <AdminHeader />
          <main className="flex-1 overflow-auto p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </ConfirmDialogProvider>
  );
}
