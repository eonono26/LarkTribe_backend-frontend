"use client";

import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

export default function EditorialProductCard({ product }: { product: ProductListItem; badge?: string }) {
  return <StitchProductCard product={product} />;
}
