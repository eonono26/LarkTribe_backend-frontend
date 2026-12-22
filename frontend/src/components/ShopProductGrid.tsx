"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

export default function ShopProductGrid({ initialProducts, totalCount, productParams, view = "4" }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
  view?: "2" | "4";
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const hasMore = products.length < totalCount;

  const loadMore = useCallback(async () => {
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
  }, [loading, hasMore, page, productParams]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loading) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { rootMargin: "700px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, loadMore]);

  if (products.length === 0) return null;

  return (
    <>
      <div className={`lt-zara-product-grid lt-zara-view-${view}`}>
        {products.map((product) => (
          <div key={product.id} className="lt-zara-product-slot">
            <StitchProductCard product={product} />
          </div>
        ))}
      </div>
      {hasMore && (
        <div ref={sentinelRef} className="mt-12 flex justify-center">
          <button type="button" onClick={loadMore} disabled={loading} className="min-h-11 min-w-44 border border-black px-8 text-[10px] font-medium uppercase tracking-[.18em] transition hover:bg-black hover:text-white disabled:opacity-40">
            {loading ? "Loading…" : "Load More"}
          </button>
        </div>
      )}
    </>
  );
}
