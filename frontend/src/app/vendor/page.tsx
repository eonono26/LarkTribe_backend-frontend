import Link from "next/link";

export default function VendorPage() {
  return (
    <main className="spatial-atelier page-shell py-14 lg:py-20">
      <section className="relative overflow-hidden rounded-3xl bg-[var(--atelier-primary)] text-white px-6 py-12 sm:px-12 sm:py-16 lg:px-16">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[.2em] text-white/70 mb-5">LarkTribe · Partner with us</p>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-semibold leading-tight text-white">Bring your collection to life.</h1>
          <p className="text-sm sm:text-base text-white/80 mt-5 max-w-lg leading-relaxed">
            Manage your products, stock, and orders from your vendor dashboard.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link href="/vendor/apply" className="inline-flex items-center justify-center rounded-full bg-white text-[var(--atelier-primary)] px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-white/90">
              Apply to sell
            </Link>
            <Link href="/vendor/login" className="inline-flex items-center justify-center rounded-full border border-white/50 text-white px-6 py-3 text-xs font-semibold uppercase tracking-wider hover:bg-white/10">
              Vendor dashboard
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -bottom-40 h-96 w-96 rounded-full border border-white/15" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-5 -bottom-24 h-72 w-72 rounded-full border border-white/15" />
      </section>
    </main>
  );
}
