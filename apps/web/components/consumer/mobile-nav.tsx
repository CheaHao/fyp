'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

import { consumerNavItems, isConsumerRouteActive } from './navigation';

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          className="rounded-full border-white/70 bg-white/80 shadow-sm dark:border-white/10 dark:bg-white/8"
        >
          <Menu className="size-5" />
          <span className="sr-only">Toggle menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 border-white/60 bg-background/95 backdrop-blur-xl">
        <SheetHeader>
          <SheetTitle className="text-left">
            <div className="flex items-center gap-2">
              <div className="flex size-10 items-center justify-center rounded-[1rem] bg-primary text-primary-foreground">
                <span className="font-display text-lg font-semibold">V</span>
              </div>
              <div>
                <span className="font-display text-lg tracking-tight">ValueTrack</span>
                <p className="text-xs font-normal uppercase tracking-[0.18em] text-muted-foreground">
                  Consumer view
                </p>
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>
        <nav className="mt-6 flex flex-col gap-2">
          {consumerNavItems.map((item) => {
            const isActive = isConsumerRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex items-start gap-3 rounded-[1.25rem] px-3 py-3 text-sm font-medium transition-all',
                  isActive
                    ? 'bg-foreground text-background shadow-lg shadow-primary/10'
                    : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground',
                )}
              >
                <div
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-2xl',
                    isActive
                      ? 'bg-white/12 text-white'
                      : 'bg-primary/8 text-primary dark:bg-white/8 dark:text-white',
                  )}
                >
                  <item.icon className="size-4" />
                </div>
                <div className="space-y-1">
                  <p className={cn(isActive && 'text-white')}>{item.label}</p>
                  <p className={cn('text-xs leading-5', isActive ? 'text-white/70' : '')}>
                    {item.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
