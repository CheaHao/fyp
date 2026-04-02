import Link from 'next/link';

export default function PreferencesPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Preferences</h1>
        <p className="mt-2 text-sm text-slate-600">
          Preference settings will be available here soon. You can still explore products and deals in
          the meantime.
        </p>
        <Link
          href="/browse"
          className="mt-4 inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Browse Products
        </Link>
      </div>
    </div>
  );
}
