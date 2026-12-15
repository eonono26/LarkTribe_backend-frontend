"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { apiErrorMessage, mediaUrl } from "@/lib/api";
import WishlistButton from "@/components/WishlistButton";
import { defaultCategoryImage } from "@/lib/default-images";
import QuickViewModal from "@/components/QuickViewModal";
import type { ProductListItem } from "@/lib/types";

const FALLBACK = "https://lh3.googleusercontent.com/aida/ALJJyrCSyMtGF7gd3iFwXy2npKFOJunmg6irsQBOXExUC2sfITk4LBrYrjAXgj9jjQwaXjiXOIzoQYAP17Kd7tR03oDPtxpbfBQm55uHDTg-vvXc-Rol3V0-Jm_7DdcdW5vsqkbpUwTxnjMvTKSyjWAAo7jsL72DagCBXbyQusVZjdn-MSuIiN9qo-31pUzdPmzm56N68slkGJbVVhyAFQr8OSSvyg6gO_xormZ74__3EsEE9i2bulVPxCA33x4xRQ";

function productImage(product: ProductListItem) {
  const value = product.image_url || product.image || product.images?.[0]?.image;
  if (!value) return "";
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
}

export default function StitchProductCard({ product, placeholder, onRemove }: { product: ProductListItem; placeholder?: string; onRemove?: () => void }) {
  const { addItem, openDrawer } = useCart();
  const { formatPrice } = useLocalization();
  const [quickView, setQuickView] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const sourceImage = productImage(product);
  const fallbackImage = placeholder || defaultCategoryImage((product.category_name || "") + " " + product.name) || FALLBACK;
  const image = !sourceImage || failedImageUrl === sourceImage ? fallbackImage : sourceImage;
  const needsOptions = Boolean(product.needs_size || product.colors?.length);

  async function addToBag() {
    if (needsOptions) {
      setQuickView(true);
      return;
    }
    if (busy || product.stock <= 0) return;
    setBusy(true);
    setError("");
    try {
      await addItem(product.id, 1);
      openDrawer();
    } catch (err) {
      setError(apiErrorMessage(err, "Could not add this item to your bag."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <article className="stitch-product-card group flex min-w-0 flex-col bg-white">
        <div className="stitch-product-image relative aspect-[3/4] w-full overflow-hidden bg-white">
          <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`} className="absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={sourceImage || fallbackImage}
              src={image}
              onError={() => sourceImage && setFailedImageUrl(sourceImage)}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
            />
          </Link>
          <div className="absolute right-3 top-3 z-[2] grid h-9 w-9 place-items-center rounded-full border border-[#DCD9D5] bg-white text-black">
            {onRemove ? (
              <button type="button" onClick={onRemove} aria-label={`Remove ${product.name} from wishlist`} className="grid h-9 w-9 place-items-center">
                <X size={17} strokeWidth={1.5} />
              </button>
            ) : (
              <WishlistButton productId={product.id} size={17} />
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1 pt-3">
          <Link href={`/product/${product.slug}`} className="block text-[13px] leading-[1.45] text-[#1C1B1B] hover:underline">
            {product.name}
          </Link>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] tabular-nums text-[#1C1B1B]">{formatPrice(product.price)}</span>
            {product.discount_percent > 0 && <span className="text-[10px] uppercase tracking-[.12em] text-[#BA1A1A]">Sale</span>}
          </div>

          <div className="mt-auto flex items-center gap-2 pt-3">
            <button
              type="button"
              onClick={addToBag}
              disabled={busy || product.stock <= 0}
              aria-label={product.stock <= 0 ? `${product.name} is out of stock` : `Add ${product.name} to bag`}
              className="stitch-add-to-bag flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 border border-black bg-white px-3 text-[10px] font-medium uppercase tracking-[.16em] text-black transition hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag size={15} strokeWidth={1.5} />
              <span className="stitch-add-label">{product.stock <= 0 ? "Out of stock" : busy ? "Adding" : "Add to Cart"}</span>
            </button>
            <button
              type="button"
              onClick={() => setQuickView(true)}
              aria-label={`Quick view ${product.name}`}
              className="stitch-quick-view flex h-10 shrink-0 items-center justify-center gap-2 border border-[#DCD9D5] bg-white px-3 text-[10px] uppercase tracking-[.14em] text-black transition hover:border-black"
            >
              <Eye size={17} strokeWidth={1.5} />
              <span className="stitch-quick-label">Quick View</span>
            </button>
          </div>
          {error && <p role="alert" className="text-xs text-[#BA1A1A]">{error}</p>}
        </div>
      </article>
      {quickView && <QuickViewModal slug={product.slug} fallbackProduct={product} onClose={() => setQuickView(false)} />}
    </>
  );
}
