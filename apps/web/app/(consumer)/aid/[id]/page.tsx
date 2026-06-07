'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Info,
  MapPinned,
  Search,
  Store,
  Wallet,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/providers/auth-provider';
import { SaraRecommendationsPanel } from '@/components/aid/sara-recommendations-panel';
import { useAidEligibleSupermarkets, useAidProgram } from '@/hooks/use-aid';
import { useSupermarkets } from '@/hooks/use-retailers';
import { getSupermarketLogoUrl } from '@/lib/supermarket-branding';
import { FEATURED_SUPERMARKETS, MYKASIH_MERCHANTS } from '@/lib/mykasih-merchants';
import { formatPrice } from '@/lib/utils';

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

function parseBalance(value: string | number | null | undefined): number {
  if (value == null) return Number.NaN;
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  const normalized = value.trim().replace(/[^0-9.-]/g, '');
  if (!normalized || normalized === '-' || normalized === '.' || normalized === '-.') {
    return Number.NaN;
  }
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function BalancePanel({
  storageKey,
  initialValue,
}: {
  storageKey: string;
  initialValue: string | number | null | undefined;
}) {
  const normalizedInitialValue = useMemo(() => {
    const stored =
      typeof window === 'undefined' ? null : window.localStorage.getItem(storageKey);
    const value = stored ?? (initialValue != null ? String(initialValue) : '0.00');
    const parsed = parseBalance(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [initialValue, storageKey]);

  const [balanceInput, setBalanceInput] = useState(() => normalizedInitialValue.toFixed(2));
  const [currentBalance, setCurrentBalance] = useState(() => normalizedInitialValue);
  const [isSavingBalance, setIsSavingBalance] = useState(false);

  function handleSaveBalance() {
    const parsed = parseBalance(balanceInput);
    if (!Number.isFinite(parsed)) {
      setBalanceInput(currentBalance.toFixed(2));
      return;
    }

    const normalized = parsed.toFixed(2);
    setCurrentBalance(parsed);
    setBalanceInput(normalized);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey, normalized);
    }

    setIsSavingBalance(true);
    window.setTimeout(() => {
      setIsSavingBalance(false);
    }, 180);
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_20px_rgba(15,23,42,0.05)]">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Wallet className="size-4.5" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">Current balance</p>
          <p className="text-xs text-slate-500">Stored locally on this browser</p>
        </div>
      </div>
      <p className="mt-4 text-[2rem] font-bold leading-none text-slate-950">{formatPrice(currentBalance)}</p>
      <p className="mt-2 text-sm text-slate-600">Update your current SARA amount before your next grocery run.</p>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <input
          value={balanceInput}
          onChange={(event) => setBalanceInput(event.target.value)}
          placeholder="0.00"
          inputMode="decimal"
          className="h-10 min-w-[180px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm outline-none ring-emerald-300 transition focus:ring-2"
        />
        <button
          type="button"
          onClick={handleSaveBalance}
          disabled={isSavingBalance}
          className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-emerald-700/60"
        >
          {isSavingBalance ? 'Saving...' : 'Save'}
        </button>
      </div>
    </section>
  );
}

export default function AidProgramDetailPage() {
  const params = useParams<{ id: string | string[] }>();
  const programId = Array.isArray(params?.id) ? params.id[0] : params?.id;
  const id = programId ?? '';

  const { user } = useAuth();
  const { data: program, isLoading: programLoading } = useAidProgram(id);
  const { data: eligibleData, isLoading: eligibilityLoading } = useAidEligibleSupermarkets(id);
  const { data: supermarketsData, isLoading: supermarketsLoading } = useSupermarkets({
    page: 1,
    limit: 200,
  });

  const [isSupermarketsExpanded, setIsSupermarketsExpanded] = useState(false);
  const [supermarketSearch, setSupermarketSearch] = useState('');

  const supermarketNameById = useMemo(() => {
    return new Map((supermarketsData?.data ?? []).map((item) => [item.supermarketId, item.name]));
  }, [supermarketsData?.data]);

  const eligibleSupermarkets = useMemo(
    () => (eligibleData ?? []).filter((item) => item.eligible === true),
    [eligibleData],
  );
  const eligibleCount = eligibleSupermarkets.length;

  // The supermarket list is split into two sections: a fixed set of "featured"
  // supermarkets that ValueTrack fully supports (logos, price tracking), and the
  // rest of the MyKasih merchant partners (name only). Featured names are short
  // brands (e.g. "AEON"); the MyKasih list holds their longer legal names
  // (e.g. "AEON BiG"), so we exclude those from the long list by keyword match
  // to avoid duplicates.
  const otherMerchants = useMemo(() => {
    const keywords = FEATURED_SUPERMARKETS.map((name) => name.trim().toLowerCase());
    return MYKASIH_MERCHANTS.filter((name) => {
      const lower = name.toLowerCase();
      return !keywords.some((keyword) => lower.includes(keyword));
    });
  }, []);

  const totalMerchantCount = FEATURED_SUPERMARKETS.length + otherMerchants.length;

  const query = supermarketSearch.trim().toLowerCase();
  const matchesQuery = (name: string) => !query || name.toLowerCase().includes(query);

  const filteredFeatured = useMemo(
    () => FEATURED_SUPERMARKETS.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query],
  );
  const filteredOthers = useMemo(
    () => otherMerchants.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [otherMerchants, query],
  );
  const filteredTotal = filteredFeatured.length + filteredOthers.length;

  const balanceStorageKey = useMemo(
    () => `aid-balance:${user?.userId ?? 'guest'}:${id || 'sara'}`,
    [id, user?.userId],
  );

  const isSaraProgram = matchesSara(program?.name) || matchesSara(program?.description);

  const supermarketsPreview = useMemo(() => {
    if (totalMerchantCount === 0) return 'No participating supermarkets linked yet.';
    const names = FEATURED_SUPERMARKETS.slice(0, 3);
    return `${names.join(', ')} +${totalMerchantCount - names.length} more`;
  }, [totalMerchantCount]);

  if (programLoading || eligibilityLoading || supermarketsLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="h-7 w-32 rounded" />
        <Skeleton className="mt-3 h-28 rounded-3xl" />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-48 rounded-2xl" />
          <Skeleton className="h-48 rounded-2xl" />
        </div>
        <Skeleton className="mt-4 h-96 rounded-2xl" />
      </div>
    );
  }

  if (!program) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-lg font-semibold text-slate-900">Aid program not found</p>
        <p className="mt-2 text-sm text-slate-600">This program may have been removed or is unavailable.</p>
        <Link
          href="/aid"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <ArrowLeft className="size-4" />
          Back to aid programs
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        <Link
          href="/aid"
          className="inline-flex items-center gap-1 text-[13px] font-semibold text-emerald-800 hover:text-emerald-900"
        >
          <ArrowLeft className="size-4" />
          Back to aid programs
        </Link>

        <section className="mt-3 overflow-hidden rounded-[28px] border border-slate-200 bg-white p-5 shadow-[0_14px_38px_rgba(15,23,42,0.08)] sm:p-6">
          <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-800">
            {isSaraProgram ? 'SARA aid' : 'Aid details'}
          </span>
          <h1 className="mt-3 font-display text-[1.9rem] font-semibold leading-tight tracking-tight text-slate-950">
            {program.name}
          </h1>
          {program.description ? (
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{program.description}</p>
          ) : null}
        </section>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <BalancePanel
            key={balanceStorageKey}
            storageKey={balanceStorageKey}
            initialValue={program.balance}
          />

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_8px_20px_rgba(15,23,42,0.05)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Store className="size-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Eligible supermarkets</p>
                  <p className="text-xs text-slate-500">
                    {eligibleCount} participating store{eligibleCount === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <Link
                href={`/aid/${id}/supermarkets`}
                className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <MapPinned className="size-3.5" />
                Map
              </Link>
            </div>

            {totalMerchantCount === 0 ? (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">
                No participating supermarkets are currently linked to this program.
              </div>
            ) : (
              <div className="mt-4">
                {isSaraProgram ? (
                  <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                    <Info className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
                    <p className="text-[11px] leading-relaxed text-amber-700">
                      <span className="font-semibold">Disclaimer:</span> Merchant list sourced from
                      MyKasih. For the latest official list, please visit the MyKasih website.
                    </p>
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => setIsSupermarketsExpanded((value) => !value)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-left transition-colors hover:bg-slate-100"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {isSupermarketsExpanded
                        ? 'Hide participating supermarkets'
                        : 'Show participating supermarkets'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {isSupermarketsExpanded
                        ? `${totalMerchantCount} participating merchants — tap to collapse.`
                        : supermarketsPreview}
                    </p>
                  </div>
                  {isSupermarketsExpanded ? (
                    <ChevronUp className="size-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="size-4 text-slate-500" />
                  )}
                </button>

                {isSupermarketsExpanded ? (
                  <div className="mt-3">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                      <input
                        value={supermarketSearch}
                        onChange={(event) => setSupermarketSearch(event.target.value)}
                        placeholder="Search merchant name..."
                        className="h-10 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none ring-emerald-300 transition focus:ring-2"
                      />
                    </div>

                    <p className="mt-2 px-1 text-[11px] text-slate-500">
                      {filteredTotal} of {totalMerchantCount} merchants
                    </p>

                    {filteredTotal === 0 ? (
                      <div className="mt-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">
                        No merchants match &ldquo;{supermarketSearch}&rdquo;.
                      </div>
                    ) : (
                      <div className="mt-3 max-h-96 space-y-4 overflow-y-auto pr-1">
                        {filteredFeatured.length > 0 ? (
                          <div>
                            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-emerald-700">
                              Featured supermarkets in this app
                            </p>
                            <div className="space-y-2">
                              {filteredFeatured.map((name) => {
                                const logoUrl = getSupermarketLogoUrl(name);
                                return (
                                  <div
                                    key={`featured:${name}`}
                                    className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 px-3 py-2.5"
                                  >
                                    <span className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
                                      {logoUrl ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                          src={logoUrl}
                                          alt={name}
                                          className="size-full object-contain p-1"
                                        />
                                      ) : (
                                        <Store className="size-4 text-emerald-700" />
                                      )}
                                    </span>
                                    <p className="text-sm font-semibold text-slate-900">{name}</p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : null}

                        {filteredOthers.length > 0 ? (
                          <div>
                            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                              Other MyKasih merchants
                            </p>
                            <div className="space-y-2">
                              {filteredOthers.map((name) => (
                                <div
                                  key={`other:${name}`}
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                                >
                                  <p className="text-sm font-medium text-slate-900">{name}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {FEATURED_SUPERMARKETS.map((name) => (
                      <span
                        key={`chip:${name}`}
                        className="inline-flex rounded-full border border-slate-300 bg-white px-3 py-1 text-xs text-slate-700"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <div className="mt-4">
          <SaraRecommendationsPanel programId={id} />
        </div>
      </div>
    </div>
  );
}
