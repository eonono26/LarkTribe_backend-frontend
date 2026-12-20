"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { apiErrorMessage, mediaUrl } from "@/lib/api";
import WishlistButton from "@/components/WishlistButton";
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

  const sourceImage = productImage(product);
  const selectedColorSource = colorImage(product, selectedColor);
  const image = [selectedColorSource, sourceImage]
    .find((candidate) => candidate && !failedImageUrls.includes(candidate)) || null;
  const optionColor = selectedColor || (product.colors?.length === 1 ? product.colors[0] : null);
  const variantId = variantForColor(product, optionColor);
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

  async function addToBag() {
    if (needsOptions) {
      setQuickView(true);
      return;
    }
    if (busy || product.stock <= 0) return;
    setBusy(true);
    setError("");
    try {
      await addItem(product.id, 1, variantId);
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add this item to your bag."));
    } finally {
      setBusy(false);
    }
  }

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
            <button type="button" className="stitch-product-action-icon" onClick={addToBag} disabled={busy || product.stock <= 0} aria-label={product.stock <= 0 ? `${product.name} sold out` : needsOptions ? `Choose options for ${product.name}` : `Add ${product.name} to cart`} title={product.stock <= 0 ? "Sold out" : needsOptions ? "Choose options" : "Add to cart"}>
              <ShoppingBag size={18} strokeWidth={1.8} />
              <span className="sr-only">{product.stock <= 0 ? "Sold out" : busy ? "Adding" : "Add to cart"}</span>
            </button>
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
            <div className="stitch-product-colors" role="group" aria-label={`Available colours for ${product.name}`}>
              {product.colors.slice(0, 6).map((color) => {
                const selected = selectedColor?.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    className="stitch-product-color-swatch"
                    style={{ background: swatchBackground(color) }}
                    aria-label={`Select ${color} colour`}
                    aria-pressed={selected}
                    aria-current={selected ? "true" : undefined}
                    title={color}
                    data-pale={isPaleColor(color) ? "true" : undefined}
                    onClick={() => setSelectedColor(color)}
                  />
                );
              })}
              {product.colors.length > 6 && (
                <span className="stitch-product-color-count">+{product.colors.length - 6}</span>
              )}
            </div>
          )}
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
