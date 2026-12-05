"use client";

import Link from "next/link";
import { sentenceCase } from "@/lib/format";
import { X, Minus, Plus } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { mediaUrl } from "@/lib/api";
import { useLocalization } from "@/lib/localization-context";
import VariantBadge from "@/components/VariantBadge";

export default function CartDrawer() {
  const { cart, drawerOpen, closeDrawer, updateItem, removeItem } = useCart();
  const { formatPrice } = useLocalization();
  const itemCount = cart?.items.reduce((total, item) => total + item.quantity, 0) || 0;
  if (!drawerOpen) return null;

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-[#0B0B0B]/40" onClick={closeDrawer} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-md bg-white flex flex-col border-l hair">
        <div className="flex items-center justify-between p-5 border-b hair">
          <h2 className="t-title !text-[1.5rem]">Shopping bag <span className="t-body text-[var(--color-stone)] ml-1">({itemCount})</span></h2>
          <button onClick={closeDrawer} aria-label="Close"><X size={20} strokeWidth={1.25} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {!cart || cart.items.length === 0 ? (
            <p className="t-body text-[var(--color-stone)] text-center mt-10">Your bag is empty.</p>
          ) : (
            cart.items.map(item => {
              const image = item.image || item.product.image_url || item.product.image;
              return (
              <div key={item.id} className="flex gap-4">
                <div className="relative w-20 aspect-[3/4] bg-[var(--color-gallery)] shrink-0 overflow-hidden">
                  {image && (
                    <img src={mediaUrl(image)} alt={sentenceCase(item.product.name)} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <Link href={`/product/${item.product.slug}`} className="t-body line-clamp-2 hover:underline underline-offset-4">{sentenceCase(item.product.name)}</Link>
                  {item.variant && <VariantBadge color={item.variant.color} size={item.variant.size} className="t-small text-[var(--color-stone)] mt-0.5" />}
                  <p className="t-label mt-1">{formatPrice(item.subtotal)}</p>
                  <div className="flex items-center gap-3 mt-3">
                    <div className="flex items-center border hair h-8">
                      <button onClick={() => updateItem(item.id, Math.max(1, item.quantity - 1))} className="w-7 h-full flex items-center justify-center hover:bg-[var(--color-gallery)]"><Minus size={12} /></button>
                      <span className="w-5 text-center text-xs">{item.quantity}</span>
                      <button onClick={() => updateItem(item.id, item.quantity + 1)} className="w-7 h-full flex items-center justify-center hover:bg-[var(--color-gallery)]"><Plus size={12} /></button>
                    </div>
                    <button onClick={() => removeItem(item.id)} className="t-label-sm text-[var(--color-stone)] hover:text-[var(--color-ink)]">Remove</button>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <div className="p-5 border-t hair space-y-3">
            <div className="flex justify-between t-label-lg">
              <span>Subtotal</span>
              <span>{formatPrice(cart.total)}</span>
            </div>
            <Link href="/checkout" onClick={closeDrawer} className="hb hb-primary w-full">Proceed to checkout</Link>
            <button onClick={closeDrawer} className="block w-full text-center text-[11px] uppercase tracking-widest text-stone-500 hover:text-black pt-1">Continue Shopping</button>
          </div>
        )}
      </aside>
    </div>
  );
}