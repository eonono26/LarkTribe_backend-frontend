"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import HangingRail from "@/components/rail/HangingRail";
import type { ProductListItem } from "@/lib/types";

export default function ShopProductGrid({ initialProducts, totalCount, productParams }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<"grid" | "rail">("grid");
  const hasMore = products.length < totalCount;

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const next = page + 1;
      const data = await api.products({ ...productParams, page: String(next) });
      setProducts((prev) => [...prev, ...(data.results || [])]);
      setPage(next);
    } catch (error) {
      console.error("Unable to load more catalog products", error);
    } finally {
      setLoading(false);
    }
  }

  if (products.length === 0) return null;

  return (
    <>
      <div className="mb-4 flex items-center justify-end gap-2" role="group" aria-label="Product display">
        <span className="mr-1 text-[10px] uppercase tracking-[.14em] text-[#747878]">View</span>
        {(["grid", "rail"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => setView(option)}
            className={`border px-3 py-2 text-[10px] uppercase tracking-[.12em] transition ${view === option ? "border-black bg-black text-white" : "border-[#DCD9D5] text-[#444748] hover:border-black"}`}
          >
            {option === "grid" ? "Grid" : "Interactive rail"}
          </button>
        ))}
      </div>
      {view === "rail" ? (
        <HangingRail products={products} />
      ) : (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5 2xl:grid-cols-5">
          {products.map((product) => (
            <StitchProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
      {hasMore && (
        <div className="mt-12 flex justify-center">
          <button type="button" onClick={loadMore} disabled={loading} className="min-h-11 min-w-44 border border-black px-8 text-[10px] font-medium uppercase tracking-[.18em] transition hover:bg-black hover:text-white disabled:opacity-40">
            {loading ? "Loading…" : "Load More"}
          </button>
        </div>
      )}
    </>
  );
}
