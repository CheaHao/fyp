'use client';

import { Calendar, Mail, Shield, User } from 'lucide-react';

import { ConsumerPageHeader, ConsumerSection } from '@/components/consumer/page-header';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

export default function ProfilePage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-52 rounded-[2rem]" />
        <Skeleton className="h-64 rounded-[2rem]" />
      </div>
    );
  }

  if (!user) {
    return (
      <ConsumerSection title="Profile unavailable" description="You need to be logged in to view account details.">
        <div className="rounded-[1.75rem] border border-dashed border-primary/20 bg-primary/6 px-6 py-16 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/80 shadow-sm dark:bg-white/10">
            <User className="size-7 text-muted-foreground/70" />
          </div>
          <p className="mt-5 text-lg font-semibold">Not logged in</p>
        </div>
      </ConsumerSection>
    );
  }

  return (
    <div className="space-y-6">
      <ConsumerPageHeader
        badge="Account"
        title={user.email}
        description="Your profile has been reframed as a cleaner identity panel, with role, account metadata, and a more polished visual treatment."
        stats={[
          {
            label: 'Role',
            value: user.role,
            hint: 'Current access level for this workspace.',
            icon: Shield,
            tone: 'primary',
          },
          {
            label: 'Member since',
            value: new Date(user.createdAt).toLocaleDateString('en-MY'),
            hint: 'The date this user record was created.',
            icon: Calendar,
            tone: 'amber',
          },
        ]}
      >
        <div className="rounded-[1.5rem] border border-white/70 bg-white/72 p-4 dark:border-white/10 dark:bg-white/6">
          <div className="flex items-center gap-4">
            <div className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="size-8" />
            </div>
            <div>
              <p className="text-lg font-semibold">{user.email.split('@')[0]}</p>
              <Badge variant="secondary" className="mt-2 rounded-full capitalize">
                {user.role.toLowerCase()}
              </Badge>
            </div>
          </div>
        </div>
      </ConsumerPageHeader>

      <ConsumerSection
        title="Account details"
        description="Core identity fields and system metadata for your profile."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-[1.5rem] bg-muted/40 p-5">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Email</p>
                <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
              </div>
            </div>
          </div>
          <div className="rounded-[1.5rem] bg-muted/40 p-5">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Role</p>
                <p className="mt-1 text-sm capitalize text-muted-foreground">
                  {user.role.toLowerCase()}
                </p>
              </div>
            </div>
          </div>
          <div className="rounded-[1.5rem] bg-muted/40 p-5 md:col-span-2">
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 size-4 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">User ID</p>
                <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                  {user.userId}
                </p>
              </div>
            </div>
          </div>
        </div>
      </ConsumerSection>
    </div>
  );
}
