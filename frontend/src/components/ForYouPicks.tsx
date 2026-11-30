"use client";

import { useEffect, useState } from "react";
import ProductTile from "@/components/ProductTile";
import { features } from "@/lib/features-api";
import type { ProductListItem } from "@/lib/types";

export default function ForYouPicks() {
  const [products, setProducts] = useState<ProductListItem[]>([]);
  useEffect(() => {
    let active = true;
    features.recommendedForYou(8).then((items) => {
      if (active) setProducts(items || []);
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  if (!products.length) return null;
  return (
    <section className="page-x py-10 md:py-14">
      <div className="mx-auto w-full max-w-screen-xl">
        <div className="mb-5 flex items-end justify-between border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-editorial text-2xl md:text-3xl text-black">Picked for you</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-5">
          {products.slice(0, 8).map((product, index) => (
            <ProductTile key={product.id} product={product} priority={index < 4} />
          ))}
        </div>
      </div>
    </section>
  );
}
