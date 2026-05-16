'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiClient, ApiError } from '@/lib/api-client';

const forgotPasswordSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Please enter a valid email address'),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordFormValues) {
    setServerError('');
    setIsLoading(true);
    try {
      await apiClient.post('/auth/forgot-password', { email: values.email });
      setIsSuccess(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Network error — please check your connection');
      }
    } finally {
      setIsLoading(false);
    }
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
            {isSuccess ? 'Check your email for a reset link' : 'Enter your email to receive a reset link'}
          </p>
        </div>

        {isSuccess ? (
          <div className="space-y-5 text-center">
            <p className="text-sm text-slate-500">
              If an account exists with that email, we&apos;ve sent a password reset link. Please
              check your inbox and spam folder.
            </p>
            <Link href="/login">
              <Button variant="outline" className="h-11 w-full">
                Back to Sign In
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                className="h-12"
                placeholder="you@example.com"
                {...register('email')}
                autoComplete="email"
              />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>
            {serverError && <p className="text-sm text-destructive">{serverError}</p>}
            <Button type="submit" className="h-12 w-full text-sm font-semibold" disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send Reset Link'}
            </Button>
            <p className="text-center text-[15px] text-slate-600">
              Remember your password?{' '}
              <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
