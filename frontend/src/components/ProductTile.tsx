"use client";

import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

export default function ProductTile({ product, priority = false }: { product: ProductListItem; priority?: boolean }) {
  return <StitchProductCard product={product} priority={priority} />;
}
