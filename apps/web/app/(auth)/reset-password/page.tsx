'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient, ApiError } from '@/lib/api-client';

const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Must contain a lowercase letter, an uppercase letter and a number',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values: ResetPasswordFormValues) {
    if (!token) {
      return;
    }

    setServerError('');
    setIsLoading(true);
    try {
      await apiClient.post('/auth/reset-password', {
        token,
        newPassword: values.newPassword,
      });
      setIsSuccess(true);
      setTimeout(() => router.push('/login'), 3000);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Network error - please check your connection');
      }
    } finally {
      setIsLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f8f6] px-4 py-5 sm:px-6 sm:py-6">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(11,90,93,0.14),transparent_44%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(132,204,22,0.12),transparent_42%)]" />

        <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-emerald-100 bg-white p-8 shadow-[0_28px_60px_rgba(5,33,35,0.18)] sm:p-10">
          <div className="mb-8 flex flex-col items-center">
            <Image
              src="/valuetrack.jpg"
              alt="ValueTrack logo"
              width={220}
              height={66}
              className="h-auto w-[200px]"
              priority
            />
          </div>
          <div className="space-y-5 text-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Invalid Link</h2>
              <p className="mt-2 text-[15px] text-slate-500">
                This password reset link is invalid or has expired.
              </p>
            </div>
            <Link href="/forgot-password">
              <Button variant="outline" className="h-11 w-full">
                Request a New Link
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f8f6] px-4 py-5 sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(11,90,93,0.14),transparent_44%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(132,204,22,0.12),transparent_42%)]" />

      <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-emerald-100 bg-white p-8 shadow-[0_28px_60px_rgba(5,33,35,0.18)] sm:p-10">
        <div className="mb-8 flex flex-col items-center">
          <Image
            src="/valuetrack.jpg"
            alt="ValueTrack logo"
            width={220}
            height={66}
            className="h-auto w-[200px]"
            priority
          />
          <p className="mt-3 text-[15px] text-slate-500">
            {isSuccess ? 'Your password has been reset' : 'Enter your new password below'}
          </p>
        </div>

        {isSuccess ? (
          <div className="space-y-5 text-center">
            <p className="text-sm text-slate-500">
              Your password has been reset successfully. Redirecting to sign in...
            </p>
            <Link href="/login">
              <Button variant="outline" className="h-11 w-full">
                Go to Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="newPassword">New Password</Label>
              <Input
                id="newPassword"
                type="password"
                className="h-12"
                {...register('newPassword')}
                autoComplete="new-password"
              />
              {errors.newPassword && (
                <p className="text-sm text-destructive">{errors.newPassword.message}</p>
              )}
              <p className="text-xs text-slate-400">
                At least 8 characters, one lowercase, one uppercase, and one number
              </p>
            </div>
            <div className="space-y-2.5">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                className="h-12"
                {...register('confirmPassword')}
                autoComplete="new-password"
              />
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
              )}
            </div>
            {serverError && <p className="text-sm text-destructive">{serverError}</p>}
            <Button type="submit" className="h-12 w-full text-sm font-semibold" disabled={isLoading}>
              {isLoading ? 'Resetting...' : 'Reset Password'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}
