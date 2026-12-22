"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

export default function ShopProductGrid({ initialProducts, totalCount, productParams }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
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
      <div className="lt-zara-product-grid grid grid-cols-2 gap-x-2.5 gap-y-7 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-9 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10">
        {products.map((product) => (
          <StitchProductCard key={product.id} product={product} />
        ))}
      </div>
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
