"use client";

import { useEffect } from "react";
import { Check } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import ColorSwatch from "@/components/ColorSwatch";
import WishlistButton from "@/components/WishlistButton";
import type { ProductListItem } from "@/lib/types";
import { useBagAdd } from "./useBagAdd";

/** Colour, size, add to bag and save, right where you are looking. No pop-ups. */
export default function QuickBuy({ product, tone = "dark", onColor }: { product: ProductListItem; tone?: "dark" | "light"; onColor?: (color: string) => void }) {
  const { openDrawer } = useCart();
  const b = useBagAdd(product);
  const { state, reset } = b;
  useEffect(() => {
    if (state !== "added") return;
    const t = window.setTimeout(reset, 4000);
    return () => window.clearTimeout(t);
  }, [state, reset]);

  const added = state === "added";
  return (
    <div className="mt-5 w-full max-w-sm text-left">
      {b.colors.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Colour">
          {b.colors.map((c) => <ColorSwatch key={c} color={c} selected={c === b.color} size={26} shape="round" onClick={() => { b.setColor(c); onColor?.(c); }} />)}
        </div>
      )}
      {b.needsSize && (
        <div className={`mb-4 flex flex-wrap gap-1.5 ${b.err ? "vs-shake" : ""}`} role="group" aria-label="Size">
          {b.sizes.map((s) => <button key={s.size} type="button" disabled={!s.inStock} aria-pressed={b.size === s.size} onClick={() => b.setSize(s.size)} className="vs-chip">{s.size}</button>)}
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button" onClick={() => void b.add()} disabled={state === "busy"}
          className={`flex min-h-12 flex-1 items-center justify-center gap-2 px-6 text-[11px] font-medium uppercase tracking-[.18em] transition ${added ? "vs-pop bg-[#2f6b4a] text-white" : tone === "dark" ? "bg-[#1d1b18] text-white hover:bg-black" : "bg-white text-black hover:bg-[#f1efea]"} disabled:opacity-70`}
        >
          {state === "busy" ? "Adding…" : added ? <><Check size={15} /> Added</> : "Add to bag"}
        </button>
        <span className="grid h-12 w-12 shrink-0 place-items-center border border-black/25 bg-white/70"><WishlistButton productId={product.id} size={18} /></span>
      </div>
      {added && <button type="button" onClick={openDrawer} className="mt-2 text-[10px] uppercase tracking-[.18em] underline underline-offset-4">View bag →</button>}
      {b.err && <p role="alert" className="mt-2 text-[11px] text-[#8c1d2c]">{b.err}</p>}
    </div>
  );
}
