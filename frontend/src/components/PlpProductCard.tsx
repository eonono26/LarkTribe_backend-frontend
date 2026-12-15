"use client";

import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

export default function PlpProductCard({ product }: { product: ProductListItem }) {
  return <StitchProductCard product={product} />;
}
