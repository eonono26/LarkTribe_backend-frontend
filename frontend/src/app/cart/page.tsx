"use client";

import Link from "next/link";
import { useState } from "react";
import { X, ShoppingBag, Heart, Lock } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { api, apiErrorMessage, mediaUrl } from "@/lib/api";
import { isLoggedIn } from "@/lib/auth";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import VariantBadge from "@/components/VariantBadge";
import RecommendedRow from "@/components/RecommendedRow";

export default function CartPage() {
  const { cart, isLoading, updateItem, removeItem } = useCart();
  const { formatPrice } = useLocalization();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function changeQty(itemId: number, next: number) {
    if (next < 1) return;
    setBusyId(itemId); setError(null);
    try { await updateItem(itemId, next); }
    catch (e) { setError(apiErrorMessage(e, "Couldn't update quantity.")); }
    finally { setBusyId(null); }
  }

  async function handleRemove(itemId: number) {
    setBusyId(itemId);
    try { await removeItem(itemId); } finally { setBusyId(null); }
  }

  async function moveToWishlist(itemId: number, productId: number | string) {
    if (!isLoggedIn()) { window.location.href = "/login"; return; }
    setBusyId(itemId); setError(null);
    try {
      await api.addToWishlist(productId);
      await removeItem(itemId);
    } catch (e) {
      setError(apiErrorMessage(e, "Couldn't move this item to your wishlist."));
    } finally { setBusyId(null); }
  }

  if (isLoading) return <main className="spatial-atelier py-32 text-center t-label text-[var(--color-stone)]">Loading…</main>;

  if (!cart || cart.items.length === 0) {
    return (
      <main className="spatial-atelier min-h-[60vh] flex flex-col items-center justify-center text-center page-x py-24">
        <ShoppingBag size={28} strokeWidth={1.25} className="mb-6 text-[var(--color-stone)]" />
        <h1 className="t-headline">Your bag is empty</h1>
        <Link href="/shop" className="hb hb-primary mt-8">Continue shopping</Link>
        <div className="w-full mt-20"><RecommendedRow title="Recommended for you" kind="recommended" /></div>
      </main>
    );
  }

  const itemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <main className="spatial-atelier bg-white min-h-screen">
      <div className="page-shell py-10 lg:py-16">
        <div className="flex items-end justify-between border-b hair pb-5 mb-8">
          <h1 className="t-headline">Shopping bag <span className="t-body text-[var(--color-stone)] ml-2">({itemCount} {itemCount === 1 ? "piece" : "pieces"})</span></h1>
        </div>

        {error && <p role="alert" className="mb-6 t-body text-[var(--color-ink)] border border-[var(--color-ink)] px-4 py-3">{error}</p>}

        <div className="grid lg:grid-cols-[1fr_400px] gap-12 lg:gap-20 items-start">
          <ul>
            {cart.items.map((item) => {
              const busy = busyId === item.id;
              const img = item.image || item.product.image_url || item.product.image;
              return (
                <li key={item.id} className="py-6 flex gap-5 border-b hair">
                  <Link href={`/product/${item.product.slug}`} className="relative shrink-0 w-28 md:w-32 aspect-[3/4] bg-[var(--color-gallery)] overflow-hidden">
                    {img && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={mediaUrl(img)} alt={sentenceCase(item.product.name)} className="absolute inset-0 w-full h-full object-cover" />
                    )}
                  </Link>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/product/${item.product.slug}`} className="t-sub !text-[1.2rem] !leading-snug hover:underline underline-offset-4 line-clamp-2">
                          {sentenceCase(item.product.name)}
                        </Link>
                        {item.variant && <VariantBadge color={item.variant.color} size={item.variant.size} className="t-small text-[var(--color-stone)] mt-1" />}
                      </div>
                      <button aria-label="Remove" disabled={busy} onClick={() => handleRemove(item.id)} className="shrink-0 h-fit text-[var(--color-stone)] hover:text-[var(--color-ink)]">
                        <X size={18} strokeWidth={1.25} />
                      </button>
                    </div>
                    <div className="flex items-end justify-between mt-4 gap-3">
                      <div className="flex items-center border hair h-10">
                        <button aria-label="Decrease" disabled={busy} onClick={() => changeQty(item.id, item.quantity - 1)} className="w-10 h-full hover:bg-[var(--color-gallery)]">—</button>
                        <span className="w-8 text-center t-body">{item.quantity}</span>
                        <button aria-label="Increase" disabled={busy} onClick={() => changeQty(item.id, item.quantity + 1)} className="w-10 h-full hover:bg-[var(--color-gallery)]">+</button>
                      </div>
                      <span className="t-label-lg">{formatPrice(item.subtotal)}</span>
                    </div>
                    <button disabled={busy} onClick={() => moveToWishlist(item.id, item.product.id)}
                      className="t-label-sm text-[var(--color-stone)] hover:text-[var(--color-ink)] inline-flex items-center gap-2 mt-4 self-start">
                      <Heart size={13} strokeWidth={1.25} /> Move to wishlist
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="bg-[var(--color-gallery)] p-6 lg:sticky lg:top-28">
            <h2 className="t-label-sm text-[var(--color-stone)] mb-5">Order summary</h2>
            <div className="space-y-3 t-body">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(cart.total)}</span></div>
              <div className="flex justify-between text-[var(--color-stone)]"><span>Delivery</span><span>Calculated at checkout</span></div>
            </div>
            <div className="flex justify-between items-baseline pt-5 mt-5 border-t hair">
              <span className="t-label-lg">Total</span>
              <span className="t-title !text-[1.75rem]">{formatPrice(cart.total)}</span>
            </div>
            <Link href="/checkout" className="hb hb-primary w-full mt-6"><Lock size={13} strokeWidth={1.5} /> Proceed to checkout</Link>
            <Link href="/shop" className="block text-center t-link text-[var(--color-stone)] mt-5">Continue shopping</Link>
          </aside>
        </div>
      </div>
      <RecommendedRow title="Recommended for you" kind="recommended" />
    </main>
  );
}
