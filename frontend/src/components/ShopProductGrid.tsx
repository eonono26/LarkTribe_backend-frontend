"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import StitchProductCard from "@/components/StitchProductCard";
import type { Category, ProductListItem } from "@/lib/types";
import { mediaUrl } from "@/lib/api";

export default function ShopProductGrid({ initialProducts, totalCount, productParams, view = "3", editorialCategories = [] }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
  view?: string;
  editorialCategories?: Category[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !hasMore || loading) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore();
    }, { rootMargin: "700px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, loading, page]);

  if (products.length === 0) return null;

  return (
    <>
      <div className={`lt-zara-product-grid lt-zara-view-${view}`}>
        {products.flatMap((product, index) => {
          const editorialIndex = editorialCategories.length && index >= 4 && (index - 4) % 12 === 0
            ? Math.floor((index - 4) / 12) % editorialCategories.length
            : -1;
          const editorial = editorialIndex >= 0 ? editorialCategories[editorialIndex] : null;
          const media = editorial?.primary_image?.file_url
            || editorial?.images?.find((item) => item.media_type === "image")?.file_url
            || editorial?.media_files?.find((item) => item.media_type === "image")?.file_url;
          const items = [<div key={product.id} className="lt-zara-product-slot"><StitchProductCard product={product} /></div>];
          if (media && editorial) {
            items.push(
              <Link key={`look-${editorial.id}-${index}`} className="lt-zara-editorial-look" href={`/shop?${new URLSearchParams({ ...productParams, category: editorial.slug }).toString()}`} aria-label={`Explore ${editorial.name}`}>
                <img src={media.startsWith("http") ? media : mediaUrl(media)} alt={editorial.name} loading="lazy" />
                <span>LOOK · {editorial.name}</span>
              </Link>
            );
          }
          return items;
        })}
      </div>      {hasMore && (
        <div ref={sentinelRef} className="mt-12 flex justify-center">
          <button type="button" onClick={loadMore} disabled={loading} className="min-h-11 min-w-44 border border-black px-8 text-[10px] font-medium uppercase tracking-[.18em] transition hover:bg-black hover:text-white disabled:opacity-40">
            {loading ? "Loading…" : "Load More"}
          </button>
        </div>
      )}
    </>
  );
}
