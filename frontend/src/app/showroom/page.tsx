"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";
import RackCarousel from "@/components/rail/RackCarousel";

export default function ShowroomPage() {
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    api.products({ page_size: "48", ordering: "-created_at" })
      .then((data) => { if (active) setProducts(data.results || []); })
      .catch(() => { if (active) setProducts([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return (
    <main className="min-h-[calc(100vh-var(--header-h,72px))] bg-white text-black">
      <section className="container-shell pb-12 pt-8 sm:pt-12">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div><p className="text-[10px] uppercase tracking-[.22em] text-stone-500">LarkTribe · The collection</p><h1 className="mt-2 font-editorial text-3xl sm:text-5xl">Browse the rack.</h1></div>
          <a href="/shop" className="shrink-0 text-[10px] uppercase tracking-widest underline underline-offset-4">Shop all</a>
        </div>
        {loading ? <p className="py-20 text-center text-sm text-stone-500">Loading collection…</p> : products.length ? <RackCarousel products={products} layout="rail" label="LarkTribe clothing rack" tabs autoplay /> : <p className="py-20 text-center text-sm text-stone-500">No products are available yet.</p>}
      </section>
    </main>
  );
}
