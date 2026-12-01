"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { TintDefs, tintStyle } from "@/components/ColorTint";
import Link from "next/link";
import { X } from "lucide-react";
import { api, apiErrorMessage, mediaUrl } from "@/lib/api";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import ColorSwatch from "@/components/ColorSwatch";
import Product3DPreview from "@/components/Product3DPreview";
import { colorsOf, colorStock, findVariant, galleryForColor, initialColor, pickSize, sizesForColor, tintFor } from "@/lib/variants";
import type { ProductDetail, ProductListItem } from "@/lib/types";

interface QuickViewModalProps {
  slug: string;
  onClose: () => void;
  initialColor?: string | null;
  fallbackProduct?: ProductListItem;
}

export default function QuickViewModal({ slug, onClose, initialColor: initialColor_, fallbackProduct }: QuickViewModalProps) {
  const { addItem, openDrawer } = useCart();
  const { formatPrice } = useLocalization();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [view, setView] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const modalContentRef = useRef<HTMLDivElement | null>(null);

  // Load the full product detail — the list card only has summary data,
  // so quick view needs its own fetch for sizes/colors/description.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setMissing(false);

    api
      .product(slug)
      .then((p) => {
        if (cancelled) return;
        setProduct(p);
        const pv = p.variants || [];
        const startColor = initialColor(pv, initialColor_);
        setSelectedColor(startColor);
        setSelectedSize(pickSize(pv, startColor, null));
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, initialColor_]);

  // Lock page scroll while the modal is open, and let Escape close it.
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const variants = useMemo(() => product?.variants || [], [product]);
  const colors = useMemo(() => colorsOf(variants), [variants]);

  // Sizes for the SELECTED color only, with per-size stock — a sold-out size
  // is crossed out rather than hidden.
  const sizeOptions = useMemo(() => sizesForColor(variants, selectedColor), [variants, selectedColor]);
  const matchedVariant = findVariant(variants, selectedColor, selectedSize);
  const stockLeft = matchedVariant ? matchedVariant.stock : product?.stock ?? 0;

  // Only the selected color's photos, stacked vertically: its primary front
  // shot first, then back / side / detail views in display order. Changing
  // color swaps the whole gallery - other colors' photos are never mixed in.
  const images = useMemo(() => {
    const own = galleryForColor(product?.images || [], selectedColor, product?.color_galleries);
    // No photo for this colour yet? Show the uploaded photo(s) and recolour them (see `tint`).
    return own.length > 0 ? own : galleryForColor(product?.images || [], null);
  }, [product, selectedColor]);
  const tint = useMemo(
    () => (product ? tintFor(variants, product.images || [], selectedColor, product.color_galleries) : null),
    [product, variants, selectedColor],
  );

  function selectColor(color: string) {
    setSelectedColor(color);
    setSelectedSize((cur) => pickSize(variants, color, cur));
    setError(null);
    setView(0);
    setAdded(false);
    // Bring the newly selected color's first image into view.
    if (modalContentRef.current) modalContentRef.current.scrollTop = 0;
  }

  async function handleAddToCart() {
    if (!product || adding) return;
    setAdding(true);
    setError(null);
    try {
      await addItem(product.id, 1, matchedVariant?.id ?? null, { silent: true });
      setAdded(true);
    } catch (e) {
      setError(apiErrorMessage(e, "Couldn't add this to your bag. Please try again."));
    } finally {
      setAdding(false);
    }
  }

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-start sm:items-center justify-center bg-stone-950/50 p-0 sm:p-6 font-sans"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={modalContentRef}
        className="relative z-[91] bg-white w-full sm:max-w-5xl h-full sm:h-auto sm:max-h-[90vh] overflow-y-auto overscroll-contain"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-10 flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-espresso hover:opacity-60 transition-opacity"
        >
          Close
          <X size={14} />
        </button>

        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 p-5 sm:p-8 animate-pulse" aria-busy="true">
            <div className="aspect-[4/5] bg-stone-100" />
            <div className="flex flex-col gap-4 pt-2"><div className="h-5 w-2/3 bg-stone-100" /><div className="h-4 w-24 bg-stone-100" /><div className="h-8 w-40 bg-stone-100 mt-4" /><div className="h-12 w-full bg-stone-100 mt-6" /></div>
          </div>
        )}

        {!loading && missing && !fallbackProduct && (
          <div className="p-16 text-center text-stone-400 text-sm">
            Sorry, we couldn't load this product.
          </div>
        )}

        {!loading && !product && fallbackProduct && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 p-5 sm:p-8">
            <div className="relative aspect-[4/5] bg-stone-50 overflow-hidden">
              {(fallbackProduct.image_url || fallbackProduct.image) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mediaUrl(fallbackProduct.image_url || fallbackProduct.image || "")} alt={fallbackProduct.name} className="h-full w-full object-contain" />
              )}
              <Product3DPreview
                glbUrl={fallbackProduct.model_glb_url || fallbackProduct.model_3d_url}
                usdzUrl={fallbackProduct.model_usdz_url || fallbackProduct.model_3d_ios_url}
                poster={fallbackProduct.image_url || fallbackProduct.image || null}
                alt={fallbackProduct.name}
              />
            </div>
            <div className="flex min-w-0 flex-col justify-center gap-4 pr-8 sm:pr-0">
              <h2 className="text-base sm:text-lg uppercase text-espresso">{fallbackProduct.name}</h2>
              <p className="text-sm text-espresso">{formatPrice(Number(fallbackProduct.price) || 0)}</p>
              <p className="text-xs leading-relaxed text-stone-500">Product options are temporarily unavailable. You can still open the full product page to view available sizes, colours and purchase options.</p>
              <Link href={`/product/${fallbackProduct.slug}`} className="inline-flex w-fit bg-espresso px-6 py-3 text-xs uppercase tracking-widest text-white">View product</Link>
            </div>
          </div>
        )}

        {!loading && product && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 p-5 sm:p-8">
            {/* One photo at a time (fast), with a thumbnail strip to turn it around. */}
            <div key={selectedColor ?? "default"} className="flex min-w-0 flex-col gap-3" aria-label={selectedColor ? `${selectedColor} photos` : "Product photos"}>
              {images.length > 0 ? (
                <>
                  <div className="relative w-full aspect-[4/5] bg-stone-50 overflow-hidden">
                    <TintDefs color={tint} />
                    <Image
                      style={tintStyle(tint)}
                      key={images[Math.min(view, images.length - 1)].id}
                      src={mediaUrl(images[Math.min(view, images.length - 1)].image)}
                      alt={[product.name, selectedColor].filter(Boolean).join(" — ")}
                      fill
                      className="object-contain"
                      sizes="(max-width: 640px) 100vw, 44vw"
                      priority
                    />
                    <Product3DPreview
                      glbUrl={product.model_glb_url || product.model_3d_url}
                      usdzUrl={product.model_usdz_url || product.model_3d_ios_url}
                      poster={mediaUrl(images[Math.min(view, images.length - 1)].image)}
                      alt={product.name}
                    />
                  </div>
                  {images.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Photo views">
                      {images.slice(0, 6).map((img, i) => (
                        <button key={img.id} type="button" onClick={() => setView(i)} aria-label={img.view_display || `View ${i + 1}`} aria-pressed={i === view}
                          className={`relative w-16 aspect-[4/5] shrink-0 bg-stone-50 border transition ${i === view ? "border-espresso" : "border-stone-200 opacity-70 hover:opacity-100"}`}>
                          <Image src={mediaUrl(img.image)} alt="" fill className="object-cover" sizes="64px" style={tintStyle(tint)} />
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex aspect-[4/5] w-full items-center justify-center bg-stone-50 text-xs text-stone-400">
                  No image
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex min-w-0 flex-col gap-5 pr-8 sm:pr-0">
              <div className="flex flex-col gap-1.5">
                <h2 className="text-base sm:text-lg uppercase tracking-normal text-espresso">{product.name}</h2>
                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-espresso">{formatPrice(parseFloat(product.price) || 0)}</span>
                  {product.compare_at_price && parseFloat(product.compare_at_price) > parseFloat(product.price) && (
                    <span className="text-xs text-stone-400 line-through">
                      {formatPrice(parseFloat(product.compare_at_price))}
                    </span>
                  )}
                </div>
              </div>

              {colors.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-stone-500">
                    Color <span className="text-espresso">{selectedColor}</span>
                  </span>
                  <div className="flex items-center gap-3 flex-wrap" role="group" aria-label="Color">
                    {colors.map((c) => (
                      <ColorSwatch
                        key={c}
                        color={c}
                        size={28}
                        selected={selectedColor === c}
                        soldOut={colorStock(variants, c) <= 0}
                        onClick={() => selectColor(c)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {sizeOptions.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs text-stone-500">Size</span>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-2 max-w-sm">
                    {sizeOptions.map(({ size, inStock }) => (
                      <button
                        key={size}
                        disabled={!inStock}
                        onClick={() => { if (inStock) { setSelectedSize(size); setAdded(false); } }}
                        aria-label={inStock ? size : `${size}, out of stock`}
                        className={`relative py-2.5 text-center text-xs border transition ${
                          !inStock
                            ? "text-stone-300 border-stone-200 cursor-not-allowed"
                            : selectedSize === size
                            ? "bg-espresso text-white border-espresso"
                            : "border-stone-300 text-espresso hover:border-espresso"
                        }`}
                      >
                        {size}
                        {!inStock && (
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <span className="w-full h-px bg-stone-300 rotate-[-20deg]" />
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handleAddToCart}
                disabled={stockLeft <= 0 || adding || (variants.length > 0 && !matchedVariant)}
                className={`w-full py-4 text-stone-50 disabled:opacity-40 text-xs uppercase tracking-widest font-semibold transition-colors ${added ? "bg-green-600" : "bg-espresso hover:bg-stone-950"}`}
              >
                {added
                  ? "Added ✓"
                  : variants.length > 0 && !matchedVariant
                  ? "Select options"
                  : stockLeft > 0
                  ? adding
                    ? "Adding…"
                    : "Add to cart"
                  : "Out of stock"}
              </button>
              {added && (
                <button type="button" onClick={() => { onClose(); openDrawer(); }} className="text-[11px] uppercase tracking-widest text-espresso underline underline-offset-4 -mt-2 self-center">
                  View bag →
                </button>
              )}
              {error && (
                <p role="alert" className="text-xs text-red-600 -mt-2">
                  {error}
                </p>
              )}

              {product.materials && (
                <p className="text-xs text-stone-500">
                  <span className="text-stone-400">Materials: </span>
                  {product.materials}
                </p>
              )}

              {product.description && (
                <div className="pt-2 border-t border-stone-200">
                  <h3 className="text-sm text-espresso pt-4 pb-2">Description</h3>
                  <p className="text-xs text-stone-500 leading-relaxed whitespace-pre-line">
                    {product.description}
                  </p>
                </div>
              )}

              <Link
                href={`/product/${product.slug}`}
                className="text-[11px] uppercase tracking-widest text-stone-500 hover:text-espresso underline underline-offset-4 mt-1"
              >
                View full details
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}