'use client';

import Link from 'next/link';
import { ArrowRight, Heart, Wallet } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAidPrograms } from '@/hooks/use-aid';
import type { AidProgram } from '@/types';

function matchesSara(text?: string | null) {
  const value = text?.toLowerCase() ?? '';
  return value.includes('sara') || value.includes('sumbangan asas') || value.includes('rahmah');
}

function AidProgramRow({ program }: { program: AidProgram }) {
  return (
    <Link
      href={`/aid/${program.aidProgramId}`}
      className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 transition-colors hover:border-emerald-300"
    >
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
        <Heart className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-slate-900">{program.name}</p>
        {program.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{program.description}</p>
        ) : (
          <p className="mt-1 text-sm text-slate-500">No additional description.</p>
        )}
      </div>
      <ArrowRight className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-700" />
    </Link>
  );
}

export default function AidPage() {
  const { data, isLoading } = useAidPrograms({ limit: 100 });
  const programs = data?.data ?? [];

  const saraProgram =
    programs.find((program) => matchesSara(program.name) || matchesSara(program.description)) ?? null;
  const otherPrograms = programs.filter((program) => program.aidProgramId !== saraProgram?.aidProgramId);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <Skeleton className="h-56 rounded-[28px]" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (programs.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6">
        <div className="inline-flex size-16 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Heart className="size-7" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-semibold text-slate-900">No aid programs yet</h1>
        <p className="mt-2 text-sm text-slate-600">
          Government aid programs will appear here when they are available.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,rgba(132,204,22,0.16),transparent_45%),radial-gradient(circle_at_top_left,rgba(13,102,104,0.12),transparent_40%),linear-gradient(180deg,#f2fbf8_0%,#f7f8f4_46%,#f4f6f5_100%)]">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-4 sm:px-6 lg:px-8">
        {saraProgram ? (
          <Link
            href={`/aid/${saraProgram.aidProgramId}`}
            className="group block overflow-hidden rounded-[28px] border border-emerald-900/10 bg-[linear-gradient(140deg,#0d6668_0%,#0b5a5d_56%,#094f53_100%)] p-6 text-white shadow-[0_18px_44px_rgba(5,33,35,0.24)] sm:p-8"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-emerald-100/90">
              SARA Aid
            </p>
            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <h1 className="font-display text-[2rem] font-bold leading-[1.08] tracking-tight sm:text-[2.3rem]">
                  Sumbangan Asas Rahmah
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-emerald-50/90 sm:text-[15px]">
                  {saraProgram.description || saraProgram.name}
                </p>
              </div>
              <span className="inline-flex h-12 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold ring-1 ring-white/35 transition-colors group-hover:bg-white/20">
                <Wallet className="size-4" />
                Open planner
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        ) : null}

        {otherPrograms.length > 0 ? (
          <section className="mt-6">
            <div className="mb-3">
              <h2 className="font-display text-[1.55rem] font-semibold tracking-tight text-slate-950">
                Other aid programs
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Browse additional programs and check their details.
              </p>
            </div>
            <div className="space-y-3">
              {otherPrograms.map((program) => (
                <AidProgramRow key={program.aidProgramId} program={program} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
