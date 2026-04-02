import Link from 'next/link';

export default function StoreLocatorPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Store Locator</h1>
        <p className="mt-2 text-sm text-slate-600">
          A dedicated map experience is coming soon. For now, you can browse products and compare
          prices across supermarkets.
        </p>
        <Link
          href="/browse"
          className="mt-4 inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Compare Prices
        </Link>
      </div>
    </div>
  );
}
