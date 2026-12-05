"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import ProductTile from "@/components/ProductTile";
import RackCarousel from "@/components/rail/RackCarousel";
import type { ProductListItem } from "@/lib/types";

export default function ShopProductGrid({ initialProducts, totalCount, productParams }: {
  initialProducts: ProductListItem[];
  totalCount: number;
  productParams: Record<string, string>;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const isKidsCatalogue = ["baby", "kids", "teens"].includes(productParams.stage || "") || ["baby", "kids"].includes(productParams.department || "");
  const railCount = initialProducts.filter((p) => Boolean(p.model_glb_url || p.model_3d_url || p.ar_assets?.some((asset) => asset.model_glb_url))).length;
  const availableViews = isKidsCatalogue ? ["ring", "grid"] as const : railCount > 0 ? ["rail", "grid"] as const : ["grid"] as const;
  const [view, setView] = useState<"grid" | "rail" | "ring">(() => isKidsCatalogue ? "ring" : railCount >= 3 ? "rail" : "grid");
  const hasMore = products.length < totalCount;

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const next = page + 1;
      const data = await api.products({ ...productParams, page: String(next) });
      setProducts(prev => [...prev, ...(data.results || [])]);
      setPage(next);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  if (products.length === 0) return null;

  return (
    <>
      <div className="flex justify-end gap-1 mb-4" role="group" aria-label="View">
        {availableViews.map((v) => (
          <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
            className={`rack-pill ${view === v ? "on" : ""}`}>{v === "grid" ? "Grid" : v === "rail" ? "Rail" : "Ring"}</button>
        ))}
      </div>
      {view !== "grid" ? (
        <RackCarousel products={products} layout={view} label="Browse as a rail" hasMore={hasMore} onNearEnd={loadMore} tabs={view === "rail"} />
      ) : (
      <div className="lt-product-grid grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-x-3 md:gap-x-5 gap-y-9 md:gap-y-12">
        {products.map(p => (
          <ProductTile key={p.id} product={p} />
        ))}
      </div>
      )}

      {hasMore && view === "grid" && (
        <div className="mt-16 flex justify-center">
          <button
            onClick={loadMore}
            disabled={loading}
            className="hb hb-secondary"
          >
            {loading ? "Loading…" : "Load More"}
          </button>
        </div>
      )}
    </>
  );
}