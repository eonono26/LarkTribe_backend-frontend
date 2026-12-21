"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, apiErrorMessage } from "@/lib/api";
import { useCart } from "@/lib/cart-context";
import { colorsOf, findVariant, initialColor, sizesForColor } from "@/lib/variants";
import type { ProductDetail, ProductListItem } from "@/lib/types";

const cache = new Map<string, Promise<ProductDetail>>();
export const loadDetail = (slug: string) => {
  let p = cache.get(slug);
  if (!p) { p = api.product(slug); p.catch(() => cache.delete(slug)); cache.set(slug, p); }
  return p;
};

/** Loads one product's variants and adds it to the real cart. */
export function useBagAdd(product: ProductListItem, enabled = true) {
  const { addItem } = useCart();
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [size, setSizeState] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let off = false;
    loadDetail(product.slug).then((d) => { if (!off) setDetail(d); }).catch(() => {});
    return () => { off = true; };
  }, [product.slug, enabled]);

  const variants = useMemo(() => detail?.variants || [], [detail]);
  const colors = useMemo(() => colorsOf(variants), [variants]);
  const color = picked ?? (detail ? initialColor(variants, null) : null);
  const sizes = useMemo(() => sizesForColor(variants, color), [variants, color]);
  const needsSize = sizes.length > 0;

  const add = useCallback(async (sizeOverride?: string | null): Promise<boolean> => {
    if (state === "busy") return false;
    if (needsSize && !(sizeOverride ?? size)) { setErr("Pick a size first."); return false; }
    setState("busy"); setErr(null);
    try {
      const v = findVariant(variants, color, sizeOverride ?? size);
      await addItem(product.id, 1, v?.id ?? null, { silent: true });
      setState("added");
      return true;
    } catch (e) {
      setState("idle");
      setErr(apiErrorMessage(e, "Couldn't add this to your bag. Please try again."));
      return false;
    }
  }, [state, needsSize, size, variants, color, addItem, product.id]);

  return {
    detail, variants, colors, color, sizes, size, needsSize, state, err, add,
    setColor: (c: string) => { setPicked(c); setSizeState(null); setState("idle"); },
    setSize: (s: string) => { setSizeState(s); setErr(null); setState("idle"); },
    reset: useCallback(() => setState("idle"), []),
  };
}

/** Flies a copy of a garment into the paper bag. */
export function flyToBag(from: HTMLElement | null, to: HTMLElement | null, src: string | null) {
  if (!from || !to || !src || typeof document === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = src; img.alt = "";
  Object.assign(img.style, { position: "fixed", left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, objectFit: "contain", mixBlendMode: "multiply", pointerEvents: "none", zIndex: "60" });
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height * 0.4 - (a.top + a.height / 2);
  const anim = img.animate(
    [
      { transform: "translate(0,0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.55}px,${dy * 0.25 - 48}px) scale(.62)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${dx}px,${dy}px) scale(.16)`, opacity: 0.1 },
    ],
    { duration: 850, easing: "cubic-bezier(.5,0,.3,1)" },
  );
  anim.onfinish = () => img.remove();
  anim.oncancel = () => img.remove();
}
