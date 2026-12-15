"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { apiErrorMessage, mediaUrl } from "@/lib/api";
import WishlistButton from "@/components/WishlistButton";
import QuickViewModal from "@/components/QuickViewModal";
import type { ProductListItem } from "@/lib/types";

const FALLBACK = "https://lh3.googleusercontent.com/aida/ALJJyrCSyMtGF7gd3iFwXy2npKFOJunmg6irsQBOXExUC2sfITk4LBrYrjAXgj9jjQwaXjiXOIzoQYAP17Kd7tR03oDPtxpbfBQm55uHDTg-vvXc-Rol3V0-Jm_7DdcdW5vsqkbpUwTxnjMvTKSyjWAAo7jsL72DagCBXbyQusVZjdn-MSuIiN9qo-31pUzdPmzm56N68slkGJbVVhyAFQr8OSSvyg6gO_xormZ74__3EsEE9i2bulVPxCA33x4xRQ";

function productImage(product: ProductListItem) {
  const value = product.image_url || product.image || product.images?.[0]?.image;
  if (!value) return FALLBACK;
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
}

export default function StitchProductCard({ product, placeholder, onRemove }: { product: ProductListItem; placeholder?: string; onRemove?: () => void }) {
  const { addItem, openDrawer } = useCart();
  const { formatPrice } = useLocalization();
  const [quickView, setQuickView] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const image = product.image_url || product.image || product.images?.[0]?.image
    ? productImage(product)
    : placeholder || FALLBACK;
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
      <article className="stitch-product-card group min-w-0">
        <div className="stitch-product-image relative overflow-hidden bg-[#F5F3F0]">
          <Link href={`/product/${product.slug}`} aria-label={`View ${product.name}`} className="absolute inset-0 z-[1]">
            <img src={imageFailed ? (placeholder || FALLBACK) : image} onError={() => setImageFailed(true)} alt={product.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]" />
          </Link>
          <div className="absolute right-3 top-3 z-[3] grid h-9 w-9 place-items-center rounded-full bg-white/95">
            {onRemove ? (
              <button type="button" onClick={onRemove} aria-label={`Remove ${product.name} from wishlist`} className="grid h-9 w-9 place-items-center text-black"><X size={17} strokeWidth={1.6} /></button>
            ) : <WishlistButton productId={product.id} size={17} />}
          </div>
          <button type="button" onClick={() => setQuickView(true)} aria-label={`Quick view ${product.name}`} className="stitch-quick-view absolute bottom-3 left-3 z-[3] grid h-10 w-10 place-items-center bg-white text-black opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
            <Eye size={17} strokeWidth={1.6} />
          </button>
        </div>
        <div className="pt-3">
          <Link href={`/product/${product.slug}`} className="block text-[13px] leading-[1.45] text-[#1C1B1B] hover:underline">{product.name}</Link>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="text-[13px] tabular-nums text-[#444748]">{formatPrice(product.price)}</span>
            {product.discount_percent > 0 && <span className="text-[10px] uppercase tracking-[.12em] text-[#BA1A1A]">Sale</span>}
          </div>
          <button type="button" onClick={addToBag} disabled={busy || product.stock <= 0} aria-label={`Add ${product.name} to bag`} className="stitch-add-to-bag mt-3 flex min-h-10 w-full items-center justify-center gap-2 border border-black bg-black px-3 text-[10px] font-medium uppercase tracking-[.16em] text-white transition hover:bg-white hover:text-black disabled:cursor-not-allowed disabled:opacity-40">
            <ShoppingBag size={15} strokeWidth={1.6} />
            <span className="stitch-add-label">{product.stock <= 0 ? "Out of stock" : busy ? "Adding" : "Add to bag"}</span>
          </button>
          {error && <p role="alert" className="mt-2 text-xs text-[#BA1A1A]">{error}</p>}
        </div>
      </article>
      {quickView && <QuickViewModal slug={product.slug} fallbackProduct={product} onClose={() => setQuickView(false)} />}
    </>
  );
}
