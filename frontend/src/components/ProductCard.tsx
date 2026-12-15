"use client";

import StitchProductCard from "@/components/StitchProductCard";
import type { ProductListItem } from "@/lib/types";

interface ProductCardProps {
  product: ProductListItem;
  className?: string;
}

export default function ProductCard({ product, className = "" }: ProductCardProps) {
  return <StitchProductCard product={product} className={className} />;
}
