"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search as SearchIcon } from "lucide-react";
import { api, apiErrorMessage } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

const RECENT_SEARCHES = ["Wool Coat", "Silk Dress", "Penny Loafers"];

function SearchResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") || "Cashmere";
  const [input, setInput] = useState(q);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setInput(q);
      setError("");
      setLoading(true);
      api.smartSearch(q)
        .then((response) => setProducts(response.results || []))
        .catch((err) => {
          setProducts([]);
          setError(apiErrorMessage(err, "Search is unavailable right now."));
        })
        .finally(() => setLoading(false));
      api.track("search", { search_query: q });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [q]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (value) router.push(`/search?q=${encodeURIComponent(value)}`);
  }

  function searchRecent(value: string) {
    setInput(value);
    router.push(`/search?q=${encodeURIComponent(value)}`);
  }

  return (
    <main className="stitch-page min-h-[60vh] bg-white text-[#1C1B1B]">
      <section className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 md:px-12 lg:py-14">
        <form onSubmit={submit} className="mb-7 flex items-center gap-4 border-b border-[#DCD9D5] pb-4">
          <SearchIcon size={24} strokeWidth={1.4} aria-hidden="true" />
          <input type="search" aria-label="Search results query" value={input}
            onChange={(event) => setInput(event.target.value)}
            className="min-w-0 flex-1 border-0 bg-transparent font-serif text-2xl outline-none focus:ring-0 sm:text-3xl"
          />
          <span className="shrink-0 text-[10px] uppercase tracking-[.14em] text-[#747878]">
            {loading ? "Searching" : `${products.length} Results`}
          </span>
        </form>

        <div className="mb-8 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] uppercase tracking-[.14em] text-[#747878]">Recent Searches:</span>
          {RECENT_SEARCHES.map((item) => (
            <button key={item} type="button" onClick={() => searchRecent(item)}
              className="border border-[#DCD9D5] px-3 py-2 text-xs text-[#444748] transition hover:border-black hover:text-black">
              {item}
            </button>
          ))}
        </div>

        {error ? (
          <p role="alert" className="py-12 text-center text-sm text-[#BA1A1A]">{error}</p>
        ) : loading ? (
          <p className="py-16 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Searching…</p>
        ) : products.length === 0 ? (
          <div className="py-20 text-center">
            <p className="font-serif text-2xl">No matching pieces</p>
            <p className="mt-3 text-sm text-[#747878]">Try another search to explore the collection.</p>
            <Link href="/shop" className="mt-8 inline-flex min-h-11 items-center border border-black px-7 text-[10px] uppercase tracking-[.16em] hover:bg-black hover:text-white">Continue Shopping</Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 lg:gap-x-6">
            {products.map((product) => <StitchProductCard key={product.id} product={product} />)}
          </div>
        )}
      </section>
    </main>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="stitch-page px-4 py-10 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Loading…</div>}>
      <SearchResults />
    </Suspense>
  );
}
