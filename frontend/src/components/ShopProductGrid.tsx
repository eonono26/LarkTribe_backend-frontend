"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, mediaUrl } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem, Campaign } from "@/lib/types";

export default function ShopProductGrid({ initialProducts, totalCount, productParams, editorialLooks = [], view = "3" }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
  editorialLooks?: Campaign[];
  view?: "1" | "2" | "3";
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
        {products.map((product, index) => (
          <React.Fragment key={product.id}>
            <div className="lt-zara-product-slot">
              <StitchProductCard product={product} />
            </div>
            {index === 6 && editorialLooks[0] && (
              <Link href={editorialLooks[0].link_url || "/shop"} className="lt-zara-editorial-look" aria-label={editorialLooks[0].title || "Shop the look"}>
                <img src={editorialLooks[0].image ? (/^https?:\/\//i.test(editorialLooks[0].image) ? editorialLooks[0].image : mediaUrl(editorialLooks[0].image)) : ""} alt={editorialLooks[0].title || "LarkTribe editorial look"} loading="lazy" />
                <span>LOOK</span>
              </Link>
            )}
            {index === 12 && editorialLooks[1] && (
              <Link href={editorialLooks[1].link_url || "/shop"} className="lt-zara-editorial-look" aria-label={editorialLooks[1].title || "Shop the look"}>
                <img src={editorialLooks[1].image ? (/^https?:\/\//i.test(editorialLooks[1].image) ? editorialLooks[1].image : mediaUrl(editorialLooks[1].image)) : ""} alt={editorialLooks[1].title || "LarkTribe editorial look"} loading="lazy" />
                <span>LOOK</span>
              </Link>
            )}
          </React.Fragment>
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
