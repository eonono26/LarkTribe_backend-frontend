"use client";

import { useState } from "react";
import ProductImageGallery from "@/components/ProductImageGallery";
import Viewer360 from "@/components/Viewer360";
import type { ProductDetail } from "@/lib/types";

type Tab = "photos" | "360";

/** Product photos plus an optional photo-frame spin view; no 3D model or AR layer. */
export default function ProductMedia({
  product, images, color,
}: {
  product: ProductDetail;
  images: React.ComponentProps<typeof ProductImageGallery>["images"];
  color: string | null;
}) {
  const [tab, setTab] = useState<Tab>("photos");
  const frames = (product.spin_frames || []).map((frame) => ({ ...frame, color: frame.color ?? "" }));
  const has360 = frames.length >= 4;
  const tabs: { key: Tab; label: string }[] = [
    { key: "photos", label: "Photos" },
    ...(has360 ? [{ key: "360" as Tab, label: "360° photos" }] : []),
  ];
  return (
    <div className="w-full">
      {tabs.length > 1 && (
        <div className="mb-3 flex gap-1" role="tablist" aria-label="Product photos">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`border px-4 py-2 text-[10px] uppercase tracking-widest transition ${tab === t.key ? "border-black bg-black text-white" : "border-stone-300 hover:border-black"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {tab === "photos" && <ProductImageGallery images={images} productName={product.name} discountPercent={product.discount_percent} productId={product.id} />}
      {tab === "360" && has360 && <Viewer360 frames={frames} color={color} alt={product.name} />}
    </div>
  );
}
