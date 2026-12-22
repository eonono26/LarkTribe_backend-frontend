"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import type { ProductListItem } from "@/lib/types";

export default function ShopProductTicker({ products }: { products: ProductListItem[] }) {
  const { addItem } = useCart();
  const { formatPrice } = useLocalization();
  const [adding, setAdding] = useState<string | null>(null);
  return <nav aria-label="Featured products" className="lt-shop-product-ticker">
    {products.map((product) => <div className="lt-shop-ticker-item" key={product.id}>
      <Link href={`/product/${product.slug}`} className="lt-shop-ticker-name">{product.name}</Link>
      <span className="lt-shop-ticker-price">{formatPrice(product.price)}</span>
      <button type="button" className="lt-shop-ticker-add" aria-label={product.needs_size ? `Choose options for ${product.name}` : `Add ${product.name} to bag`} disabled={adding === product.id || product.stock <= 0} onClick={async () => {
        if (product.needs_size) { window.location.assign(`/product/${product.slug}`); return; }
        setAdding(product.id);
        try { await addItem(product.id, 1, product.colors?.length ? product.color_variant_ids?.[product.colors[0]] ?? null : null); } finally { setAdding(null); }
      }}>{adding === product.id ? "…" : "+"}</button>
    </div>)}
    <Link href="/search" className="lt-shop-reference-search ml-auto shrink-0 border-b border-black pb-1 text-[10px] uppercase tracking-[.12em]">Search</Link>
  </nav>;
}
