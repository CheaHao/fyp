'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ConsumerMobileDock } from '@/components/consumer/mobile-dock';
import { useAuth } from '@/components/providers/auth-provider';
import { ConsumerNavbar } from '@/components/consumer/navbar';
import { ConsumerSidebar } from '@/components/consumer/sidebar';
import { Skeleton } from '@/components/ui/skeleton';

export default function ConsumerLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md space-y-4 rounded-[2rem] border border-white/65 bg-white/80 p-6 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/6">
          <Skeleton className="h-10 w-2/3 rounded-xl" />
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-3/4 rounded-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-28 rounded-[1.5rem]" />
            <Skeleton className="h-28 rounded-[1.5rem]" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-[-22rem] h-[38rem] bg-[radial-gradient(circle,rgba(251,146,60,0.18),transparent_44%)]" />
      <div className="pointer-events-none absolute inset-y-0 right-[-14rem] w-[32rem] bg-[radial-gradient(circle,rgba(14,165,233,0.14),transparent_42%)]" />
      <div className="relative mx-auto max-w-[1680px] px-4 py-4 sm:px-5 lg:px-6">
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-6">
          <ConsumerSidebar />
          <div className="min-w-0 space-y-4 pb-24 lg:space-y-6 lg:pb-8">
            <ConsumerNavbar />
            <main>{children}</main>
          </div>
        </div>
      </div>
      <ConsumerMobileDock />
    </div>
  );
}
