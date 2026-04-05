'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { BadgeDollarSign, Eye, EyeOff, ShieldCheck, Store } from 'lucide-react';
import { UserRole } from '@valuetrack/shared-types';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/api-client';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError('');
    setIsLoading(true);
    try {
      const user = await login(values.email.trim(), values.password);
      if (user?.role && user.role !== UserRole.CONSUMER) {
        router.push('/admin');
      } else {
        router.push('/home');
      }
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

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f8f6] px-4 py-5 sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(11,90,93,0.14),transparent_44%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(132,204,22,0.12),transparent_42%)]" />

      <div className="relative flex w-full max-w-5xl overflow-hidden rounded-[2rem] border border-emerald-100 bg-white shadow-[0_28px_60px_rgba(5,33,35,0.18)]">
        <section className="relative hidden w-[50%] overflow-hidden bg-[linear-gradient(145deg,#0d6668_0%,#0b5a5d_55%,#094f53_100%)] p-10 text-emerald-50 lg:flex lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute -left-16 -top-14 h-48 w-48 rounded-full bg-white/12 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 right-2 h-56 w-56 rounded-full bg-lime-200/20 blur-2xl" />

          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100/90">
              Welcome Back
            </p>
            <h1 className="mt-4 font-display text-[2.55rem] font-bold leading-[1.08] tracking-tight text-white">
              Track prices.
              <br />
              Save money.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-emerald-50/85">
              Compare grocery prices across Malaysian supermarkets before your next trip.
            </p>
          </div>

          <div className="relative z-10 mb-8 pl-5">
            <div className="absolute bottom-2 left-0 top-2 w-px bg-white/25" />
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                  <BadgeDollarSign className="size-4" />
                </span>
                <p className="pt-0.5 text-[15px] leading-6 text-emerald-50/93">
                  Live price comparisons to help you buy cheaper every week.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                  <Store className="size-4" />
                </span>
                <p className="pt-0.5 text-[15px] leading-6 text-emerald-50/93">
                  Track deals from Mydin, Lotus&apos;s, Jaya Grocer, and more.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                  <ShieldCheck className="size-4" />
                </span>
                <p className="pt-0.5 text-[15px] leading-6 text-emerald-50/93">
                  Keep your preferences and shopping plans in one secure place.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full p-7 sm:p-10 md:p-12 lg:flex lg:w-[50%] lg:flex-col lg:p-10">
          <div className="mx-auto w-full max-w-md lg:flex lg:flex-col lg:justify-center">
            <div className="mb-10 flex flex-col items-center">
              <Image
                src="/valuetrack.jpg"
                alt="ValueTrack logo"
                width={220}
                height={66}
                className="h-auto w-[236px]"
                priority
              />
              <p className="mt-4 text-[15px] text-slate-500">Track prices. Save money.</p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              <div className="space-y-2.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  className="h-12"
                  placeholder="your@email.com"
                  autoComplete="email"
                  {...register('email')}
                />
                {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
              </div>

              <div className="space-y-2.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    className="h-12 pr-10"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-sm text-destructive">{errors.password.message}</p>
                )}
              </div>

              <div className="pt-0.5">
                <Link
                  href="/forgot-password"
                  className="text-[15px] font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot your password?
                </Link>
              </div>

              {serverError && <p className="text-sm text-destructive">{serverError}</p>}

              <Button
                type="submit"
                disabled={isLoading}
                className="h-12 w-full text-sm font-semibold"
              >
                {isLoading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <p className="mt-9 text-center text-[15px] text-slate-600">
              Don&apos;t have an account?{' '}
              <Link
                href="/register"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Sign Up
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
