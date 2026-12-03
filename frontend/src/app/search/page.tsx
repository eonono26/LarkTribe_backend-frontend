"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search as SearchIcon, Camera, X } from "lucide-react";
import ProductTile from "@/components/ProductTile";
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
    if (!q) { if (!imageName) setProducts([]); return; }
    setImageName(null); setError(null); setLoading(true);
    api.smartSearch(q).then((r) => setProducts(r.results || [])).catch(() => setProducts([])).finally(() => setLoading(false));
    api.track("search", { search_query: q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function onImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true); setError(null); setImageName(file.name);
    try { setProducts(await api.imageSearch(file)); }
    catch (err) { setProducts([]); setError(apiErrorMessage(err, "Visual search is unavailable right now.")); }
    finally { setLoading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = input.trim();
    if (v) router.push(`/search?q=${encodeURIComponent(v)}`);
  }

  const searched = Boolean(q || imageName);

  return (
    <div className="spatial-atelier page-shell py-10 lg:py-16 min-h-[60vh]">
      <form onSubmit={submit} className="max-w-3xl mx-auto flex items-center gap-4 border-b border-[var(--color-ink)] pb-3">
        <SearchIcon size={20} strokeWidth={1.25} />
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="SEARCH" aria-label="Search products"
          className="flex-1 bg-transparent outline-none t-label-lg placeholder:text-[var(--color-stone)]" />
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="Search by image"
          className="t-label-sm inline-flex items-center gap-2 hover:opacity-60">
          <Camera size={18} strokeWidth={1.25} /> <span className="hidden sm:inline">Search by image</span>
        </button>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={onImage} />
      </form>

      {imageName && (
        <p className="max-w-3xl mx-auto mt-4 t-small text-[var(--color-stone)] flex items-center gap-2">
          Similar to {imageName}
          <button aria-label="Clear image" onClick={() => { setImageName(null); setProducts([]); }}><X size={14} strokeWidth={1.25} /></button>
        </p>
      )}

      <div className="mt-12">
        {loading ? (
          <p className="text-center t-label text-[var(--color-stone)]">Searching…</p>
        ) : error ? (
          <p role="alert" className="text-center t-body">{error}</p>
        ) : !searched ? null : products.length === 0 ? (
          <div className="text-center py-20">
            <p className="t-title">Nothing found</p>
            <Link href="/shop" className="hb hb-secondary mt-8">Browse all</Link>
          </div>
        ) : (
          <>
            <p className="t-label-sm text-[var(--color-stone)] mb-6">{products.length} {products.length === 1 ? "result" : "results"}</p>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-3 md:gap-x-6 gap-y-10 md:gap-y-14">
              {products.map((p) => <ProductTile key={p.id} product={p} />)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="spatial-atelier page-shell py-10 t-label text-[var(--color-stone)]">Loading…</div>}>
      <SearchResults />
    </Suspense>
  );
}
