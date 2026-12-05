"use client";

import { useCallback, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useLocalization } from "@/lib/localization-context";
import { API_BASE_URL } from "@/lib/config";
import { sentenceCase } from "@/lib/format";
import { DEFAULT_PRODUCT_IMAGE } from "@/lib/default-images";
import type { ProductListItem } from "@/lib/types";
import WishlistButton from "@/components/WishlistButton";
import QuickViewModal from "@/components/QuickViewModal";

function full(path?: string | null): string | null {
  if (!path) return null;
  if (/^(https?:|data:)/.test(path)) return path;
  return path.startsWith("/") ? `${API_BASE_URL}${path}` : `${API_BASE_URL}/${path}`;
}

/**
 * Product card from the Stitch designs: 3:4 frame, second photo cross-fades
 * in on hover, a glass bar slides in with Quick view / 3D / wishlist
 * (always visible on touch), name + price on one line, subtitle below.
 */
export default function ProductTile({ product, priority = false }: { product: ProductListItem; priority?: boolean }) {
  const { formatPrice } = useLocalization();
  const [quick, setQuick] = useState(false);
  // The hover photo is only fetched once the shopper shows interest (halves image requests on long grids).
  const [peek, setPeek] = useState(false);
  const [secondLoaded, setSecondLoaded] = useState(false);
  const closeQuickView = useCallback(() => setQuick(false), []);

  const [first, second] = useMemo(() => {
    const urls: string[] = [];
    const lead = full(product.image_url || product.image);
    if (lead) urls.push(lead);
    for (const img of product.images || []) {
      const u = full(img.image);
      if (u && !urls.includes(u)) urls.push(u);
    }
    return [urls[0] ?? DEFAULT_PRODUCT_IMAGE, urls[1] ?? null];
  }, [product]);

  const href = `/product/${product.slug}`;
  const bar = "opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity duration-300";

  return (
    <article className="lt-product-tile flex flex-col group cv-auto" onPointerEnter={() => setPeek(true)} onFocus={() => setPeek(true)} onTouchStart={() => setPeek(true)}>
      <div className="lt-product-tile__media relative w-full aspect-[3/4] bg-[#f4f2ee] overflow-hidden mb-3">
        <Link href={href} aria-label={sentenceCase(product.name)} className="absolute inset-0 block">
          {first && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={first} alt={sentenceCase(product.name)} loading={priority ? "eager" : "lazy"} decoding="async" fetchPriority={priority ? "high" : "auto"} width={600} height={800}
              className={`w-full h-full object-cover transition-opacity duration-300 ease-in-out ${second && secondLoaded ? "lg:group-hover:opacity-0" : ""}`} />
          )}
          {second && peek && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={second} alt="" aria-hidden loading="lazy"
              onLoad={() => setSecondLoaded(true)}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-in-out ${secondLoaded ? "opacity-0 group-hover:opacity-100" : "opacity-0"} scale-105 group-hover:scale-100`} />
          )}
        </Link>

        {product.discount_percent > 0 && (
          <div className="absolute top-space-sm left-space-sm bg-white px-space-sm py-1">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">−{product.discount_percent}%</span>
          </div>
        )}

        <div className={`absolute top-3 right-3 ${bar}`}>
          <span className="w-9 h-9 rounded-full bg-white/95 shadow-sm backdrop-blur flex items-center justify-center">
            <WishlistButton productId={product.id} size={16} />
          </span>
        </div>

        <div className={`absolute z-20 bottom-0 inset-x-0 p-3 pt-12 bg-gradient-to-t from-black/65 via-black/20 to-transparent flex items-center justify-between gap-2 ${bar}`}>
          <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQuick(true); }} className="font-label-sm text-label-sm uppercase tracking-[0.16em] text-white hover:underline underline-offset-4">Quick view</button>
          <div className="flex items-center gap-2">
            {product.has_3d && (
              <Link href={`${href}#3d`} aria-label="View in 3D" title="View in 3D" className="h-9 w-9 rounded-full flex items-center justify-center text-white bg-white/15 backdrop-blur-sm hover:bg-white/30">
                <span className="material-symbols-outlined text-[18px]">view_in_ar</span>
              </Link>
            )}
            <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQuick(true); }} aria-label={`Choose options and add ${sentenceCase(product.name)} to cart`} title="Add to cart"
              className="h-9 w-9 rounded-full flex items-center justify-center bg-white text-black hover:bg-stone-100 transition-colors">
              <Plus size={19} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>

      <Link href={href} className="lt-product-tile__meta flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-body-md text-body-md text-primary font-normal line-clamp-2">{sentenceCase(product.name)}</h3>
          <span className="font-label-md text-label-md text-primary font-medium whitespace-nowrap">{formatPrice(Number(product.price))}</span>
        </div>
        <span className="font-body-sm text-body-sm text-secondary mt-0.5 line-clamp-1">{product.category_name || product.vendor_name}</span>
      </Link>

      {quick && <QuickViewModal slug={product.slug} fallbackProduct={product} onClose={closeQuickView} />}
    </article>
  );
}
