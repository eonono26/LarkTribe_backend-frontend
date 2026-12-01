"use client";

import { useEffect, useState } from "react";
import ProductImageGallery from "@/components/ProductImageGallery";
import Viewer360 from "@/components/Viewer360";
import ModelViewer from "@/components/ModelViewer";
import type { ProductDetail } from "@/lib/types";

type Tab = "photos" | "360" | "3d";

/** Photos by default; adds 360° and 3D tabs only for products that have that media. */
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
  const colourAsset = (product.ar_assets || []).find((asset) =>
    asset.status === "succeeded" &&
    asset.color.trim().toLowerCase() === (color || "").trim().toLowerCase()
  );
  const modelGlbUrl = colourAsset?.model_glb_url ||
    ((product.ar_assets || []).length === 0 ? product.model_glb_url || product.model_3d_url : "");
  const modelUsdzUrl = colourAsset?.model_usdz_url ||
    ((product.ar_assets || []).length === 0 ? product.model_usdz_url || product.model_3d_ios_url : "");
  const modelPosterUrl = colourAsset?.poster_url || product.model_3d_poster_url ||
    (images[0] ? images[0].image : null);
  const has3d = !!modelGlbUrl;
  const isGenerating = product.ar_generation_status === "queued" || product.ar_generation_status === "processing";

  // When the background import finishes, switch straight to the new 3D
  // viewer instead of leaving shoppers on the photo tab.
  useEffect(() => {
    if (has3d) setTab("3d");
  }, [has3d, modelGlbUrl]);
  const tabs: { key: Tab; label: string }[] = [
    { key: "photos", label: "Photos" },
    ...(has360 ? [{ key: "360" as Tab, label: "360°" }] : []),
    ...(has3d ? [{ key: "3d" as Tab, label: "3D" }] : []),
  ];

  return (
    <div className="w-full">
      {tabs.length > 1 && (
        <div className="flex gap-1 mb-3" role="tablist" aria-label="Product media">
          {tabs.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2 text-[10px] uppercase tracking-widest border transition ${tab === t.key ? "bg-black text-white border-black" : "border-stone-300 hover:border-black"}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
      {tab === "photos" && (
        <ProductImageGallery images={images} productName={product.name} discountPercent={product.discount_percent} productId={product.id} />
      )}
      {tab === "360" && has360 && <Viewer360 frames={frames} color={color} alt={product.name} />}
      {tab === "3d" && has3d && (
        <ModelViewer glbUrl={modelGlbUrl} usdzUrl={modelUsdzUrl} poster={modelPosterUrl} alt={product.name} arLabel="View in your space" />
      )}
      {!has3d && isGenerating && (
        <div className="mt-3 border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-600" role="status">
          Your interactive 3D model is being prepared. Product photos remain available while generation finishes.
        </div>
      )}
      {!has3d && product.ar_generation_status === "failed" && (
        <div className="mt-3 border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-600">
          3D preview is temporarily unavailable. You can still view all product photos.
        </div>
      )}
    </div>
  );
}
