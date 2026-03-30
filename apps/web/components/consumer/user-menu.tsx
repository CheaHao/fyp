'use client';

import Link from 'next/link';
import { ChevronDown, LogOut, User } from 'lucide-react';

import { useAuth } from '@/components/providers/auth-provider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

interface UserMenuProps {
  variant?: 'default' | 'navbar';
}

export function UserMenu({ variant = 'default' }: UserMenuProps) {
  const { user, logout } = useAuth();

  const initials = user?.email ? user.email.substring(0, 2).toUpperCase() : '??';
  const emailName = user?.email ? user.email.split('@')[0] : 'Guest';

  const triggerClass =
    variant === 'navbar'
      ? 'relative inline-flex h-10 items-center gap-2 rounded-full border border-border bg-background px-2 shadow-sm transition-colors hover:bg-muted cursor-pointer'
      : 'relative inline-flex h-11 items-center gap-2 rounded-full border border-border bg-background px-2.5 shadow-sm transition-colors hover:bg-muted cursor-pointer';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <div className={triggerClass}>
          <Avatar className="size-8 ring-2 ring-primary/20">
            <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden text-left sm:block">
            <p className="max-w-28 truncate text-sm font-medium capitalize">{emailName}</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              {user?.role ?? 'Consumer'}
            </p>
          </div>
          <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-56 rounded-2xl border-border bg-background p-2 shadow-lg"
      >
        <div className="px-2 py-1.5">
          <p className="text-sm font-medium">{user?.email}</p>
          <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/profile" className="flex items-center gap-2">
            <User className="size-4" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={logout} className="flex items-center gap-2 text-destructive">
          <LogOut className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
