'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Check,
  CircleCheckBig,
  Crosshair,
  Eye,
  EyeOff,
  MailCheck,
  MapPin,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, apiClient } from '@/lib/api-client';
import {
  fetchAutocomplete,
  fetchPlaceDetails,
  isGooglePlacesEnabled,
  reverseGeocode,
  type PlaceSuggestion,
} from '@/lib/google-places';
import { useUpdatePreferences } from '@/hooks/use-preferences';
import type { DietaryTag } from '@/types';

const DynamicLocationPickerMap = dynamic(
  () =>
    import('@/components/auth/location-picker-map').then((module) => module.LocationPickerMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-xl" />,
  },
);

const credentialsSchema = z
  .object({
    email: z.string().min(1, 'Email is required').email('Please enter a valid email'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        'Must contain a lowercase letter, an uppercase letter and a number',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type CredentialsFormValues = z.infer<typeof credentialsSchema>;

const DIETARY_OPTIONS: { value: DietaryTag; label: string }[] = [
  { value: 'halal', label: 'Halal' },
  { value: 'no_pork', label: 'No Pork' },
  { value: 'no_beef', label: 'No Beef' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'pescatarian', label: 'Pescatarian' },
];

const RADIUS_OPTIONS = [5, 10, 20];

const EMAIL_VERIFICATION_ENABLED =
  (process.env.NEXT_PUBLIC_EMAIL_VERIFICATION_ENABLED ?? 'true').toLowerCase() !== 'false';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const updatePreferences = useUpdatePreferences();
  const router = useRouter();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [codeDigits, setCodeDigits] = useState(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [selectedDietary, setSelectedDietary] = useState<DietaryTag[]>([]);
  const [selectedRadius, setSelectedRadius] = useState(10);
  const [customRadius, setCustomRadius] = useState('');
  const [locationConsent, setLocationConsent] = useState(false);
  const [address, setAddress] = useState('');
  const [pinPosition, setPinPosition] = useState<[number, number] | null>(null);
  const [geoLocating, setGeoLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const suppressNextAutocompleteRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const codeInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function detectCurrentLocation() {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setGeoError('Geolocation is not supported by this browser');
      return;
    }
    setGeoError('');
    setGeoLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPinPosition([lat, lng]);
        setGeoLocating(false);
        const formatted = await reverseGeocode(lat, lng);
        if (formatted) {
          suppressNextAutocompleteRef.current = true;
          setAddress(formatted);
          setSuggestionsOpen(false);
        } else {
          setGeoError(
            'Could not look up address for this location. Check that the Geocoding API is enabled and the key allows your domain.',
          );
        }
      },
      (err) => {
        setGeoError(err.message || 'Failed to get current location');
        setGeoLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function handlePinChange(next: [number, number]) {
    setPinPosition(next);
    const formatted = await reverseGeocode(next[0], next[1]);
    if (formatted) {
      suppressNextAutocompleteRef.current = true;
      setAddress(formatted);
      setSuggestionsOpen(false);
      setGeoError('');
    } else {
      setGeoError(
        'Could not look up address for this location. Check that the Geocoding API is enabled and the key allows your domain.',
      );
    }
  }

  async function handleSuggestionSelect(suggestion: PlaceSuggestion) {
    suppressNextAutocompleteRef.current = true;
    const composed = suggestion.secondaryText
      ? `${suggestion.mainText}, ${suggestion.secondaryText}`
      : suggestion.mainText;
    setAddress(composed);
    setSuggestionsOpen(false);
    setSuggestions([]);
    const place = await fetchPlaceDetails(suggestion.placeId);
    if (place) {
      setPinPosition([place.lat, place.lng]);
      // Prefer the API's formatted address if available — usually richer.
      if (place.formattedAddress) {
        setAddress(place.formattedAddress);
      }
    }
  }

  useEffect(() => {
    if (!isGooglePlacesEnabled()) return;
    if (suppressNextAutocompleteRef.current) {
      suppressNextAutocompleteRef.current = false;
      return;
    }
    if (address.trim().length < 2) {
      setSuggestions([]);
      setSuggestionsOpen(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await fetchAutocomplete(address, controller.signal);
        setSuggestions(results);
        setSuggestionsOpen(results.length > 0);
      } catch {
        // ignore — likely aborted
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [address]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CredentialsFormValues>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }
    const timer = setInterval(() => {
      setResendCooldown((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  async function onCredentialsSubmit(values: CredentialsFormValues) {
    setServerError('');
    setIsLoading(true);
    try {
      const trimmedEmail = values.email.trim();
      setCredentials({ email: trimmedEmail, password: values.password });

      if (!EMAIL_VERIFICATION_ENABLED) {
        // Verification disabled — jump straight to preferences.
        setStep(3);
        return;
      }

      await apiClient.post('/auth/send-verification-code', { email: trimmedEmail });
      setResendCooldown(30);
      setStep(2);
    } catch (err) {
      // Backend can disable verification independently of the frontend flag.
      // If it reports verification disabled, skip step 2 and continue to preferences.
      if (err instanceof ApiError && /verification is currently disabled/i.test(err.message)) {
        setStep(3);
        return;
      }
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Network error - please check your connection');
      }
    } finally {
      setIsLoading(false);
    }
  }

  function handleCodeChange(value: string, index: number) {
    const digitsOnly = value.replace(/\D/g, '');
    const nextDigits = [...codeDigits];

    if (digitsOnly.length > 1) {
      const pasted = digitsOnly.slice(0, 6).split('');
      for (let i = 0; i < 6; i += 1) {
        nextDigits[i] = pasted[i] ?? '';
      }
      setCodeDigits(nextDigits);
      const focusIndex = Math.min(pasted.length, 5);
      codeInputRefs.current[focusIndex]?.focus();
      return;
    }

    nextDigits[index] = digitsOnly.slice(-1);
    setCodeDigits(nextDigits);

    if (digitsOnly && index < 5) {
      codeInputRefs.current[index + 1]?.focus();
    }
  }

  function handleCodeKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace' && !codeDigits[index] && index > 0) {
      codeInputRefs.current[index - 1]?.focus();
    }
  }

  async function verifyCodeAndContinue() {
    setServerError('');
    const code = codeDigits.join('');
    if (code.length !== 6) {
      setServerError('Please enter the full 6-digit code');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post('/auth/verify-code', {
        email: credentials.email,
        code,
      });
      setStep(3);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Failed to verify code');
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function resendCode() {
    setServerError('');
    setIsLoading(true);
    try {
      await apiClient.post('/auth/send-verification-code', { email: credentials.email });
      setResendCooldown(30);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else {
        setServerError('Failed to resend code');
      }
    } finally {
      setIsLoading(false);
    }
  }

  function toggleDietary(tag: DietaryTag) {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((value) => value !== tag) : [...prev, tag],
    );
  }

  async function createAccount() {
    setServerError('');
    setIsLoading(true);
    try {
      const code = codeDigits.join('');
      await registerUser(credentials.email, credentials.password, code);
      const trimmedAddress = address.trim();
      await updatePreferences.mutateAsync({
        dietaryPreferences: selectedDietary,
        searchRadiusKm: selectedRadius,
        address: trimmedAddress.length > 0 ? trimmedAddress : null,
        lat: pinPosition ? pinPosition[0] : null,
        lng: pinPosition ? pinPosition[1] : null,
      });
      router.push('/home');
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
      } else if (err instanceof Error) {
        setServerError(err.message);
      } else {
        setServerError('Registration failed');
      }
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f5f8f6] px-4 py-5 sm:px-6 sm:py-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(11,90,93,0.14),transparent_44%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(132,204,22,0.12),transparent_42%)]" />

      <div className="relative flex w-full max-w-5xl overflow-hidden rounded-4xl border border-emerald-100 bg-white shadow-[0_28px_60px_rgba(5,33,35,0.18)]">
        <section className="relative hidden w-[48%] overflow-hidden bg-[linear-gradient(145deg,#0d6668_0%,#0b5a5d_55%,#094f53_100%)] p-10 text-emerald-50 lg:flex lg:flex-col lg:justify-between">
          <div className="pointer-events-none absolute -left-20 -top-16 h-52 w-52 rounded-full bg-white/12 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 right-4 h-60 w-60 rounded-full bg-lime-200/20 blur-3xl" />

          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100/90">
              Create Account
            </p>
            <h1 className="mt-4 font-display text-[2.5rem] font-bold leading-[1.08] tracking-tight text-white">
              Start tracking
              <br />
              prices today
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-relaxed text-emerald-50/85">
              Set up your account, verify your email, and choose your shopping preferences in one
              flow.
            </p>
          </div>

          <div className="relative z-10 mb-8 pl-5">
            <div className="absolute bottom-2 left-0 top-2 w-px bg-white/25" />
            <ol className="space-y-5">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                  <CircleCheckBig className="size-4" />
                </span>
                <p className="pt-0.5 text-[16px] leading-6 text-emerald-50/93">
                  Add your credentials
                </p>
              </li>
              {EMAIL_VERIFICATION_ENABLED && (
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                    <MailCheck className="size-4" />
                  </span>
                  <p className="pt-0.5 text-[16px] leading-6 text-emerald-50/93">
                    Verify your email with a 6-digit code
                  </p>
                </li>
              )}
              <li className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/12 text-lime-300">
                  <SlidersHorizontal className="size-4" />
                </span>
                <p className="pt-0.5 text-[16px] leading-6 text-emerald-50/93">
                  Save dietary and search radius preferences
                </p>
              </li>
            </ol>
          </div>
        </section>

        <section className="w-full p-6 sm:p-8 lg:flex lg:w-[52%] lg:flex-col lg:p-8 xl:p-9">
          <div className="mx-auto w-full max-w-140 lg:flex lg:flex-col">
            <h2 className="font-display text-3xl font-bold tracking-tight text-emerald-950">
              Create Account
            </h2>
            <p className="mt-3 text-[15px] text-slate-600">
              {step === 1 && 'Start tracking prices today'}
              {step === 2 && 'Check your email for a verification code'}
              {step === 3 && 'Set your preferences'}
            </p>

            <div className="mt-5 flex items-center gap-2.5">
              {(EMAIL_VERIFICATION_ENABLED ? [1, 2, 3] : [1, 3]).map((item) => (
                <div
                  key={item}
                  className={`h-1.5 flex-1 rounded-full ${item <= step ? 'bg-primary' : 'bg-slate-200'}`}
                />
              ))}
            </div>

            <div className="mt-7">
              {step === 1 && (
                <form className="space-y-6" onSubmit={handleSubmit(onCredentialsSubmit)}>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      className="h-11"
                      placeholder="your@email.com"
                      autoComplete="email"
                      {...register('email')}
                    />
                    {errors.email && (
                      <p className="text-sm text-destructive">{errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        className="h-11 pr-10"
                        placeholder="Min. 8 characters"
                        autoComplete="new-password"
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
                    <p className="text-xs text-slate-500">
                      At least 8 characters, one lowercase letter, one uppercase letter, and one
                      number
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="h-11 pr-10"
                        placeholder="Re-enter your password"
                        autoComplete="new-password"
                        {...register('confirmPassword')}
                      />
                      <button
                        type="button"
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-slate-700"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="size-4" />
                        ) : (
                          <Eye className="size-4" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                    )}
                  </div>

                  {serverError && <p className="text-sm text-destructive">{serverError}</p>}

                  <Button
                    type="submit"
                    disabled={isLoading}
                    className="h-11 w-full text-sm font-semibold"
                  >
                    {isLoading ? 'Sending code...' : 'Continue'}
                  </Button>
                </form>
              )}

              {step === 2 && (
                <div className="space-y-6">
                  <p className="text-center text-sm text-slate-600">
                    We sent a 6-digit code to
                    <br />
                    <span className="font-semibold text-slate-900">{credentials.email}</span>
                  </p>

                  <div className="flex items-center justify-center gap-2.5">
                    {codeDigits.map((digit, index) => (
                      <Input
                        key={`${index}-digit`}
                        ref={(element) => {
                          codeInputRefs.current[index] = element;
                        }}
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={6}
                        value={digit}
                        onChange={(event) => handleCodeChange(event.target.value, index)}
                        onKeyDown={(event) => handleCodeKeyDown(event, index)}
                        className="h-12 w-11 px-0 text-center text-lg font-bold"
                      />
                    ))}
                  </div>

                  {serverError && (
                    <p className="text-center text-sm text-destructive">{serverError}</p>
                  )}

                  <Button
                    type="button"
                    onClick={verifyCodeAndContinue}
                    disabled={isLoading}
                    className="h-12 w-full text-sm font-semibold"
                  >
                    {isLoading ? 'Verifying...' : 'Verify & Continue'}
                  </Button>

                  <button
                    type="button"
                    onClick={resendCode}
                    disabled={isLoading || resendCooldown > 0}
                    className="w-full text-center text-sm font-medium text-primary disabled:text-slate-400"
                  >
                    {resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : "Didn't receive the code? Resend"}
                  </button>
                </div>
              )}

              {step === 3 && (
                <div className="space-y-6">
                  <div className="grid gap-7">
                    <section>
                      <h3 className="text-lg font-semibold text-emerald-950">
                        Dietary Preferences
                      </h3>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {DIETARY_OPTIONS.map((option) => {
                          const isSelected = selectedDietary.includes(option.value);
                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() => toggleDietary(option.value)}
                              className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                                isSelected
                                  ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                                  : 'border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <span
                                  className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                                    isSelected
                                      ? 'border-primary bg-primary text-white'
                                      : 'border-slate-300 text-transparent'
                                  }`}
                                >
                                  <Check className="size-3" />
                                </span>
                                <span className="text-sm font-semibold text-slate-900">
                                  {option.label}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold text-emerald-950">Search Radius</h3>
                      <p className="mt-2 text-sm text-slate-500">
                        How far should we search for stores near you?
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2.5">
                        {RADIUS_OPTIONS.map((radius) => {
                          const isSelected = selectedRadius === radius && !customRadius;
                          return (
                            <button
                              key={`${radius}-km`}
                              type="button"
                              onClick={() => {
                                setSelectedRadius(radius);
                                setCustomRadius('');
                              }}
                              className={`rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${
                                isSelected
                                  ? 'border-primary bg-primary text-white'
                                  : 'border-slate-300 text-slate-700 hover:border-slate-400'
                              }`}
                            >
                              {radius} km
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 flex items-center gap-3">
                        <Label htmlFor="custom-radius" className="text-sm">
                          Custom:
                        </Label>
                        <Input
                          id="custom-radius"
                          value={customRadius}
                          onChange={(event) => {
                            const value = event.target.value.replace(/[^0-9]/g, '').slice(0, 4);
                            setCustomRadius(value);
                            if (value) {
                              setSelectedRadius(Number.parseInt(value, 10));
                            }
                          }}
                          placeholder="30"
                          inputMode="numeric"
                          className="h-10 w-24 text-center text-sm"
                        />
                        <span className="text-sm text-slate-600">km</span>
                      </div>
                    </section>

                    <section>
                      <h3 className="text-lg font-semibold text-emerald-950">Location Access</h3>
                      <p className="mt-2 text-sm text-slate-500">
                        We use your live location to find nearby stores and provide accurate price
                        comparisons in your area.
                      </p>
                      <button
                        type="button"
                        onClick={() => setLocationConsent((prev) => !prev)}
                        className={`mt-3 flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                          locationConsent
                            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs font-bold ${
                            locationConsent
                              ? 'border-primary bg-primary text-white'
                              : 'border-slate-300 text-transparent'
                          }`}
                        >
                          <Check className="size-3" />
                        </span>
                        <span className="flex-1">
                          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                            <MapPin className="size-3.5" />I agree to share my location
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
                            Your location data is only used to show nearby stores and will not be
                            shared with third parties.
                          </span>
                        </span>
                      </button>

                      {locationConsent && (
                        <div className="mt-4 space-y-3">
                          <div className="space-y-2">
                            <Label htmlFor="address" className="text-sm">
                              Address
                            </Label>
                            <div className="relative">
                              <Input
                                id="address"
                                value={address}
                                onChange={(event) => setAddress(event.target.value)}
                                onFocus={() => {
                                  if (suggestions.length > 0) setSuggestionsOpen(true);
                                }}
                                onBlur={() => {
                                  // Delay so click on a suggestion fires before dropdown closes.
                                  window.setTimeout(() => setSuggestionsOpen(false), 150);
                                }}
                                placeholder="Street, neighbourhood, city"
                                autoComplete="off"
                                className="h-10"
                              />
                              {suggestionsOpen && suggestions.length > 0 && (
                                <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                                  {suggestions.map((s) => (
                                    <li key={s.placeId}>
                                      <button
                                        type="button"
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => handleSuggestionSelect(s)}
                                        className="flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                                      >
                                        <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" />
                                        <span className="flex-1">
                                          <span className="block text-sm font-medium text-slate-900">
                                            {s.mainText}
                                          </span>
                                          {s.secondaryText && (
                                            <span className="block text-xs text-slate-500">
                                              {s.secondaryText}
                                            </span>
                                          )}
                                        </span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs text-slate-500">
                              Click on the map to drop a pin, or drag the pin to adjust.
                            </p>
                            <button
                              type="button"
                              onClick={detectCurrentLocation}
                              disabled={geoLocating}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 disabled:opacity-50"
                            >
                              <Crosshair className="size-3.5" />
                              {geoLocating ? 'Locating...' : 'Use current location'}
                            </button>
                          </div>

                          <DynamicLocationPickerMap
                            position={pinPosition}
                            onPositionChange={handlePinChange}
                          />

                          {pinPosition ? (
                            <p className="text-xs text-slate-500">
                              Pin: {pinPosition[0].toFixed(5)}, {pinPosition[1].toFixed(5)}
                            </p>
                          ) : null}
                          {geoError ? (
                            <p className="text-xs text-destructive">{geoError}</p>
                          ) : null}
                        </div>
                      )}
                    </section>
                  </div>

                  {serverError && <p className="text-sm text-destructive">{serverError}</p>}

                  <Button
                    type="button"
                    onClick={createAccount}
                    disabled={isLoading || updatePreferences.isPending || !locationConsent}
                    className="h-12 w-full text-sm font-semibold"
                  >
                    {isLoading || updatePreferences.isPending
                      ? 'Creating account...'
                      : 'Create Account'}
                  </Button>
                </div>
              )}
            </div>

            <p className="mt-7 text-center text-sm text-slate-600">
              Already have an account?{' '}
              <Link
                href="/login"
                className="font-semibold text-primary underline-offset-4 hover:underline"
              >
                Sign In
              </Link>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
