"use client";

import { useCallback, useMemo, useState } from "react";
import { Plus, Eye, Box } from "lucide-react";
import Link from "next/link";
import { useLocalization } from "@/lib/localization-context";
import { API_BASE_URL } from "@/lib/config";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import WishlistButton from "@/components/WishlistButton";
import QuickViewModal from "@/components/QuickViewModal";
import ColorSwatch from "@/components/ColorSwatch";

function full(path?: string | null): string | null {
  if (!path) return null;
  if (/^(https?:|data:)/.test(path)) return path;
  return path.startsWith("/") ? `${API_BASE_URL}${path}` : `${API_BASE_URL}/${path}`;
}

export default function ProductTile({ product, priority = false }: { product: ProductListItem; priority?: boolean }) {
  const { formatPrice } = useLocalization();
  const [quick, setQuick] = useState(false);
  const [peek, setPeek] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const closeQuickView = useCallback(() => setQuick(false), []);
  const colors = product.colors || [];

  const [first, second] = useMemo(() => {
    const urls: string[] = [];
    const lead = selectedColor ? full(product.color_images?.[selectedColor]) : null;
    const image = lead || full(product.image_url || product.image);
    if (image) urls.push(image);
    for (const img of product.images || []) {
      const u = full(img.image);
      if (u && !urls.includes(u)) urls.push(u);
    }
    return [urls[0] ?? null, urls[1] ?? null];
  }, [product, selectedColor]);

  const href = `/product/${product.slug}`;

  return (
    <article className="group flex min-w-0 flex-col">
      <div className="relative mb-2 aspect-[3/4] w-full overflow-hidden bg-[#f5f4f1]">
        <Link href={href} aria-label={sentenceCase(product.name)} className="absolute inset-0 block">
          {first && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={first} alt={sentenceCase(product.name)} loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"} width={600} height={800}
              className={`h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.025] ${second && !selectedColor ? "lg:group-hover:opacity-0" : ""}`} />
          )}
          {second && peek && !selectedColor && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={second} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full scale-[1.02] object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          )}
        </Link>

        {product.discount_percent > 0 && (
          <span className="absolute left-2 top-2 bg-white px-2 py-1 text-[9px] font-medium uppercase tracking-wider text-black">-{product.discount_percent}%</span>
        )}
        <div className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center bg-white/95">
          <WishlistButton productId={product.id} size={15} />
        </div>
        {product.has_3d && (
          <Link href={`${href}#3d`} aria-label="View in 3D" title="View in 3D" className="absolute bottom-12 left-2 flex h-8 w-8 items-center justify-center bg-white/95 text-black hover:bg-white">
            <Box size={15} strokeWidth={1.5} />
          </Link>
        )}
        <div className="absolute inset-x-0 bottom-0 p-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setQuick(true)} className="flex h-9 flex-1 items-center justify-center gap-2 bg-white text-[9px] font-semibold uppercase tracking-[.16em] text-black shadow-sm transition-colors hover:bg-black hover:text-white">
              <Eye size={14} strokeWidth={1.6} /> Quick view
            </button>
            <button type="button" onClick={() => setQuick(true)} aria-label={`Choose options for ${sentenceCase(product.name)}`} className="grid h-9 w-9 shrink-0 place-items-center bg-black text-white transition-colors hover:bg-stone-700">
              <Plus size={17} strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </div>

      <Link href={href} className="flex min-w-0 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 line-clamp-2 text-[11px] font-medium uppercase leading-snug tracking-[.045em] text-black">{sentenceCase(product.name)}</h3>
          <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-black">{formatPrice(Number(product.price))}</span>
        </div>
        {(product.category_name || product.vendor_name) && <span className="line-clamp-1 text-[10px] text-stone-500">{product.category_name || product.vendor_name}</span>}
      </Link>

      {colors.length > 0 && (
        <div className="mt-2 flex min-h-5 items-center gap-2" role="group" aria-label="Available colours">
          <div className="flex items-center gap-1.5">
            {colors.slice(0, 5).map((color) => (
              <ColorSwatch key={color} color={color} size={15} shape="round" selected={selectedColor === color}
                onClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelectedColor(color); }} />
            ))}
          </div>
          <span className="text-[9px] text-stone-500">{colors.length} {colors.length === 1 ? "colour" : "colours"}</span>
        </div>
      )}
      {quick && <QuickViewModal slug={product.slug} fallbackProduct={product} initialColor={selectedColor} onClose={closeQuickView} />}
    </article>
  );
}
