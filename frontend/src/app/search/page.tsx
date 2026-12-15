"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search as SearchIcon, Camera, X } from "lucide-react";
import StitchProductCard from "@/components/StitchProductCard";
import { api, apiErrorMessage } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";

function SearchResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = searchParams.get("q") || "";
  const [input, setInput] = useState(q);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [imageName, setImageName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInput(q);
    if (!q) {
      if (!imageName) setProducts([]);
      return;
    }
    setImageName(null);
    setError(null);
    setLoading(true);
    api.smartSearch(q)
      .then((response) => setProducts(response.results || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
    api.track("search", { search_query: q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function onImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(null);
    setImageName(file.name);
    try {
      setProducts(await api.imageSearch(file));
    } catch (err) {
      setProducts([]);
      setError(apiErrorMessage(err, "Visual search is unavailable right now."));
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = input.trim();
    if (value) router.push(`/search?q=${encodeURIComponent(value)}`);
  }

  const searched = Boolean(q || imageName);

  return (
    <main className="stitch-page min-h-[60vh] bg-white text-[#1C1B1B]">
      <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 md:px-12 lg:py-14">
        <header className="mx-auto mb-9 max-w-3xl">
          <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Discover</p>
          <h1 className="mb-6 font-serif text-4xl sm:text-5xl">Search the Collection</h1>
          <form onSubmit={submit} className="flex items-center gap-4 border-b border-black pb-3">
            <SearchIcon size={20} strokeWidth={1.4} />
            <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Search pieces, styles, or categories" aria-label="Search products" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#747878]" />
            <button type="button" onClick={() => fileRef.current?.click()} aria-label="Search by image" className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[.14em] text-[#444748] hover:opacity-60">
              <Camera size={18} strokeWidth={1.4} /><span className="hidden sm:inline">Search by image</span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={onImage} />
          </form>
        </header>

        {imageName && (
          <p className="mx-auto mt-4 flex max-w-3xl items-center gap-2 text-xs text-[#747878]">
            Similar to {imageName}
            <button aria-label="Clear image search" onClick={() => { setImageName(null); setProducts([]); }}><X size={14} strokeWidth={1.4} /></button>
          </p>
        )}

        <section className="mt-10">
          {loading ? (
            <p className="py-16 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Searching…</p>
          ) : error ? (
            <p role="alert" className="py-12 text-center text-sm text-[#BA1A1A]">{error}</p>
          ) : !searched ? (
            <div className="py-16 text-center">
              <p className="font-serif text-2xl">Find your next essential</p>
              <p className="mt-3 text-sm text-[#747878]">Search by name, category, style, or upload an image.</p>
              <Link href="/shop" className="mt-7 inline-flex min-h-11 items-center border border-black px-7 text-[10px] uppercase tracking-[.16em] hover:bg-black hover:text-white">Explore the Collection</Link>
            </div>
          ) : products.length === 0 ? (
            <div className="py-20 text-center">
              <p className="font-serif text-2xl">Nothing found</p>
              <p className="mt-3 text-sm text-[#747878]">Try another search or explore the full collection.</p>
              <Link href="/shop" className="mt-8 inline-flex min-h-11 items-center border border-black px-7 text-[10px] uppercase tracking-[.16em] hover:bg-black hover:text-white">Browse All</Link>
            </div>
          ) : (
            <>
              <p className="mb-6 text-[10px] uppercase tracking-[.16em] text-[#747878]">{products.length} {products.length === 1 ? "result" : "results"}</p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
                {products.map((product) => <StitchProductCard key={product.id} product={product} />)}
              </div>
            </>
          )}
        </section>
      </div>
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
