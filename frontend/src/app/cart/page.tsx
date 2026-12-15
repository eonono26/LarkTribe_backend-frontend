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
import { DEFAULT_PRODUCT_IMAGE } from "@/lib/default-images";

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

  if (isLoading) return <main className="stitch-page min-h-[60vh] py-32 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Loading your bag…</main>;

  if (!cart || cart.items.length === 0) {
    return (
      <main className="stitch-page min-h-[60vh] flex flex-col items-center justify-center bg-white px-4 py-24 text-center">
        <ShoppingBag size={28} strokeWidth={1.25} className="mb-6 text-[#747878]" />
        <h1 className="font-serif text-3xl">Your shopping bag is empty</h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-[#747878]">Explore our Autumn / Winter collection to discover tailored coats, silk dresses, and leather accessories.</p>
        <Link href="/shop" className="mt-8 inline-flex min-h-11 items-center border border-black px-7 text-[10px] uppercase tracking-[.16em] hover:bg-black hover:text-white">Continue Shopping</Link>
      </main>
    );
  }

  const itemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 lg:py-14 md:px-12">
        <div className="mb-8 border-b border-[#DCD9D5] pb-6">
          <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Your Selection</p>
          <div className="flex items-end justify-between gap-4">
            <h1 className="font-serif text-4xl sm:text-5xl">Shopping Bag</h1>
            <span className="text-[10px] uppercase tracking-[.14em] text-[#747878]">{itemCount} {itemCount === 1 ? "item" : "items"}</span>
          </div>
        </div>

        {error && <p role="alert" className="mb-6 t-body text-[var(--color-ink)] border border-[var(--color-ink)] px-4 py-3">{error}</p>}

        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16">
          <ul>
            {cart.items.map((item) => {
              const busy = busyId === item.id;
              const img = item.image || item.product.image_url || item.product.image;
              return (
                <li key={item.id} className="flex gap-4 border-b border-[#DCD9D5] py-6 sm:gap-6">
                  <Link href={`/product/${item.product.slug}`} className="relative aspect-[3/4] w-28 shrink-0 overflow-hidden bg-[#F5F3F0] sm:w-36">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img ? mediaUrl(img) : DEFAULT_PRODUCT_IMAGE} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = DEFAULT_PRODUCT_IMAGE; }} alt={sentenceCase(item.product.name)} className="absolute inset-0 h-full w-full object-cover" />
                  </Link>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/product/${item.product.slug}`} className="text-[14px] font-medium leading-snug text-[#1C1B1B] hover:underline underline-offset-4 line-clamp-2">
                          {sentenceCase(item.product.name)}
                        </Link>
                        {item.variant && <VariantBadge color={item.variant.color} size={item.variant.size} className="t-small text-[var(--color-stone)] mt-1" />}
                      </div>
                      <button aria-label="Remove" disabled={busy} onClick={() => handleRemove(item.id)} className="shrink-0 h-fit text-[var(--color-stone)] hover:text-[var(--color-ink)]">
                        <X size={18} strokeWidth={1.25} />
                      </button>
                    </div>
                    <div className="flex items-end justify-between mt-4 gap-3">
                      <div className="flex h-10 items-center border border-[#DCD9D5]">
                        <button aria-label="Decrease" disabled={busy} onClick={() => changeQty(item.id, item.quantity - 1)} className="h-full w-10 hover:bg-[#F5F3F0]">—</button>
                        <span className="w-8 text-center text-sm tabular-nums">{item.quantity}</span>
                        <button aria-label="Increase" disabled={busy} onClick={() => changeQty(item.id, item.quantity + 1)} className="w-10 h-full hover:bg-[var(--color-gallery)]">+</button>
                      </div>
                      <span className="text-[13px] font-medium tabular-nums">{formatPrice(item.subtotal)}</span>
                    </div>
                    <button disabled={busy} onClick={() => moveToWishlist(item.id, item.product.id)}
                      className="mt-4 inline-flex items-center gap-2 self-start text-[10px] uppercase tracking-[.14em] text-[#747878] hover:text-black">
                      <Heart size={13} strokeWidth={1.25} /> Move to wishlist
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <aside className="border border-[#DCD9D5] bg-white p-5 sm:p-6 lg:sticky lg:top-28">
            <h2 className="mb-5 text-[10px] uppercase tracking-[.18em] text-[#747878]">Order Summary</h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPrice(cart.total)}</span></div>
              <div className="flex justify-between text-[#747878]"><span>Delivery</span><span>Calculated at checkout</span></div>
            </div>
            <div className="mt-5 flex items-baseline justify-between border-t border-[#DCD9D5] pt-5">
              <span className="text-[10px] uppercase tracking-[.16em]">Total</span>
              <span className="font-serif text-2xl tabular-nums">{formatPrice(cart.total)}</span>
            </div>
            <Link href="/checkout" className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 bg-black px-5 text-[10px] font-medium uppercase tracking-[.16em] text-white transition hover:bg-[#444748]"><Lock size={13} strokeWidth={1.5} /> Proceed to Checkout</Link>
            <Link href="/shop" className="mt-5 block text-center text-[10px] uppercase tracking-[.14em] text-[#747878] hover:text-black">Continue shopping</Link>
          </aside>
        </div>
      </div>
      <RecommendedRow title="Recommended for you" kind="recommended" />
    </main>
  );
}
