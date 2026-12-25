"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Eye, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { apiErrorMessage, mediaUrl } from "@/lib/api";
import WishlistButton from "@/components/WishlistButton";
import { findVariant, sizesForColor } from "@/lib/variants";
import { isPaleColor, swatchBackground } from "@/lib/colors";
import QuickViewModal from "@/components/QuickViewModal";
import type { ProductListItem } from "@/lib/types";

function productImage(product: ProductListItem) {
  const value = product.image_url || product.image || product.images?.[0]?.image;
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
}

function colorImage(product: ProductListItem, color: string | null) {
  if (!color) return null;
  const match = Object.entries(product.color_images || {}).find(
    ([name]) => name.toLowerCase() === color.toLowerCase()
  )?.[1];
  if (!match) return null;
  return /^https?:\/\//i.test(match) ? match : mediaUrl(match);
}

function variantForColor(product: ProductListItem, color: string | null) {
  if (!color) return null;
  const match = Object.entries(product.color_variant_ids || {}).find(
    ([name]) => name.toLowerCase() === color.toLowerCase()
  );
  return match?.[1] ?? null;
}

export default function StitchProductCard({
  product,
  onRemove,
  showQuickView = true,
  className = "",
  priority = false,
}: {
  product: ProductListItem;
  onRemove?: () => void;
  showQuickView?: boolean;
  className?: string;
  priority?: boolean;
}) {
  const { addItem } = useCart();
  const { formatPrice } = useLocalization();
  const [quickView, setQuickView] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(
    product.colors?.[0] ?? null
  );
  const [failedImageUrls, setFailedImageUrls] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddPosition, setQuickAddPosition] = useState<{ left: number; bottom: number } | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);

  const sourceImage = productImage(product);
  const selectedColorSource = colorImage(product, selectedColor);
  const image = [selectedColorSource, sourceImage]
    .find((candidate) => candidate && !failedImageUrls.includes(candidate)) || null;
  const optionColor = selectedColor || (product.colors?.length === 1 ? product.colors[0] : null);
  const variantId = variantForColor(product, optionColor);
  const variantList = product.variants || [];
  const sizeOptions = sizesForColor(variantList, selectedColor);
  const hasVariantSizes = sizeOptions.length > 0;
  const needsOptions = Boolean(
    product.needs_size ||
    (product.colors?.length && (!optionColor || variantId === null))
  );
  const alternateImage = product.images?.find((item) =>
    item.image &&
    item.image !== (selectedColorSource || sourceImage) &&
    (!selectedColor || !item.color || item.color.toLowerCase() === selectedColor.toLowerCase())
  );
  const alternateSource = alternateImage
    ? (/^https?:\/\//i.test(alternateImage.image) ? alternateImage.image : mediaUrl(alternateImage.image))
    : null;


  return (
    <>
      <article className={`stitch-product-card group flex min-w-0 flex-col ${className}`}>
        <div className="stitch-product-image relative aspect-[3/4] w-full overflow-hidden">
          <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`} className="absolute inset-0">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={image}
                src={image}
                onError={() => setFailedImageUrls((current) => current.includes(image) ? current : [...current, image])}
                alt={product.name}
                loading={priority ? "eager" : "lazy"}
                fetchPriority={priority ? "high" : "auto"}
                decoding="async"
                className="stitch-product-primary h-full w-full object-contain transition-opacity duration-300"
              />
            ) : (
              <span className="stitch-product-image-unavailable">Image unavailable</span>
            )}
            {alternateSource && !failedImageUrls.includes(alternateSource) && (
              <img
                src={alternateSource}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setFailedImageUrls((current) => current.includes(alternateSource) ? current : [...current, alternateSource])}
                className="stitch-product-alternate absolute inset-0 h-full w-full object-contain opacity-0 transition-opacity duration-300"
              />
            )}
          </Link>

          {product.discount_percent > 0 && (
            <span className="stitch-product-badge">-{product.discount_percent}%</span>
          )}
          <div className="stitch-product-wishlist">
            {onRemove ? (
              <button type="button" onClick={onRemove} aria-label={`Remove ${product.name} from wishlist`}>
                <X size={17} strokeWidth={1.5} />
              </button>
            ) : (
              <WishlistButton productId={product.id} size={17} />
            )}
          </div>

          <div className="stitch-product-actions">
            {showQuickView && (
              <button type="button" className="stitch-product-action-icon" onClick={() => setQuickView(true)} aria-label={`Quick view ${product.name}`} title="Quick view">
                <Eye size={18} strokeWidth={1.8} />
                <span className="sr-only">Quick view</span>
              </button>
            )}

          </div>
        </div>

        <div className="stitch-product-meta flex flex-1 flex-col pt-3">
          <Link href={`/product/${product.slug}`} className="stitch-product-name">
            {product.name}
          </Link>
          <div className="stitch-product-price">
            <span>{formatPrice(product.price)}</span>
            {product.compare_at_price && Number(product.compare_at_price) > Number(product.price) && (
              <span className="stitch-product-compare">{formatPrice(product.compare_at_price)}</span>
            )}
          </div>
          {product.colors?.length > 0 && (
            <div className="stitch-product-colors mt-2 flex min-h-4 items-center gap-1.5" role="group" aria-label={`Available colours for ${product.name}`}>
              {product.colors.slice(0, 5).map((color) => {
                const selected = selectedColor?.toLowerCase() === color.toLowerCase();
                return <button key={color} type="button" className={`h-3.5 w-3.5 rounded-full border ${selected ? "ring-1 ring-black ring-offset-2" : "border-black/10"}`}
                  style={{ background: swatchBackground(color) }} aria-label={`Select ${color} colour`} aria-pressed={selected}
                  data-pale={isPaleColor(color) ? "true" : undefined} onClick={() => { setSelectedColor(color); setSelectedSize(null); }} />;
              })}
              {product.colors.length > 5 && <span className="text-[10px] text-[#777]">+{product.colors.length - 5}</span>}
            </div>
          )}
          <div className={`stitch-quick-add ${quickAddOpen ? "is-open" : ""}`}>
            <button type="button" className={`stitch-quick-add-trigger ${quickAddOpen ? "is-open" : ""}`}
              aria-expanded={quickAddOpen} aria-label={`${quickAddOpen ? "Close" : "Choose options for"} ${product.name}`}
              disabled={busy || product.stock <= 0}
              onClick={(event) => {
                setError("");
                if (!variantList.length && needsOptions) {
                  setQuickView(true);
                } else if (variantList.length > 0) {
                  if (quickAddOpen) {
                    setQuickAddOpen(false);
                    setQuickAddPosition(null);
                  } else {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const panelWidth = Math.min(304, window.innerWidth - 24);
                    const left = Math.max(12, Math.min(rect.right - panelWidth, window.innerWidth - panelWidth - 12));
                    const bottom = Math.max(12, window.innerHeight - rect.top + 8);
                    setQuickAddPosition({ left, bottom });
                    setQuickAddOpen(true);
                  }
                } else {
                  void addItem(product.id, 1, null).catch((err) => setError(apiErrorMessage(err, "Could not add this item to your bag.")));
                }
              }}
            >{quickAddOpen ? "×" : "+"}</button>
            {quickAddOpen && quickAddPosition && typeof document !== "undefined" && createPortal(
              <div
                className="stitch-quick-add-panel stitch-quick-add-panel-portal"
                role="dialog"
                aria-label={`Quick add ${product.name}`}
                style={{ position: "fixed", left: quickAddPosition.left, bottom: quickAddPosition.bottom, right: "auto", zIndex: 1000, maxHeight: "calc(100dvh - 24px)", overflowY: "auto" }}
              >
                <div className="stitch-quick-add-panel-head">
                  <span>Quick add</span>
                  <button type="button" aria-label="Close quick add" onClick={() => setQuickAddOpen(false)}>×</button>
                </div>
                {product.colors?.length > 0 && (
                  <div className="stitch-quick-add-colors">
                    <span className="stitch-quick-add-caption">Colour: {selectedColor || "Select"}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      {product.colors.map((color) => (
                        <button key={color} type="button" aria-label={`Select ${color}`} aria-pressed={selectedColor?.toLowerCase() === color.toLowerCase()}
                          className={`stitch-quick-add-color ${selectedColor?.toLowerCase() === color.toLowerCase() ? "is-selected" : ""}`}
                          style={{ background: swatchBackground(color) }}
                          onClick={() => { setSelectedColor(color); setSelectedSize(null); }} />
                      ))}
                    </div>
                  </div>
                )}
                {hasVariantSizes && (
                  <>
                    <div className="stitch-quick-add-size-heading"><span>Select size</span><span>{sizeOptions.filter((option) => option.inStock).length} available</span></div>
                    <div className="stitch-quick-add-sizes">
                      {sizeOptions.map(({ size, inStock, stock }) => {
                        const variant = findVariant(variantList, selectedColor, size);
                        const label = variant?.display_size || size;
                        const active = selectedSize === size;
                        return (
                          <button key={size} type="button" disabled={!inStock} aria-pressed={active}
                            className={`stitch-quick-add-size ${active ? "is-selected" : ""} ${!inStock ? "is-sold-out" : ""}`}
                            onClick={() => setSelectedSize(size)}>
                            <span>{label || size}</span>
                            {inStock && stock <= 5 && <small>Only {stock} left</small>}
                            {!inStock && <small>Sold out</small>}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                <button type="button" className="stitch-quick-add-submit"
                  disabled={busy || (hasVariantSizes ? !selectedSize || !findVariant(variantList, selectedColor, selectedSize) || !sizeOptions.find((option) => option.size === selectedSize)?.inStock : !variantList.some((variant) => variant.stock > 0))}
                  onClick={async () => {
                    const variant = hasVariantSizes ? findVariant(variantList, selectedColor, selectedSize) : variantList.find((item) => (!selectedColor || item.color.toLowerCase() === selectedColor.toLowerCase()) && item.stock > 0) || variantList.find((item) => item.stock > 0);
                    if (!variant || variant.stock <= 0 || busy) return;
                    setBusy(true); setError("");
                    try { await addItem(product.id, 1, variant.id); setQuickAddOpen(false); setSelectedSize(null); }
                    catch (err) { setError(apiErrorMessage(err, "Could not add this item to your bag.")); }
                    finally { setBusy(false); }
                  }}
                >{busy ? "Adding…" : "Add to bag"}</button>
                {error && <p className="stitch-quick-add-error" role="alert">{error}</p>}
              </div>,
              document.body
            )}
          </div>
          {error && <p role="alert" className="mt-1 text-xs text-[#9f3026]">{error}</p>}
        </div>
      </article>
      {quickView && (
        <QuickViewModal
          slug={product.slug}
          fallbackProduct={product}
          initialColor={selectedColor}
          onClose={() => setQuickView(false)}
        />
      )}
    </>
  );
}
