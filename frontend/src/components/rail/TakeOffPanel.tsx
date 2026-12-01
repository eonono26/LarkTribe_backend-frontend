"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { api, apiErrorMessage } from "@/lib/api";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import ColorSwatch from "@/components/ColorSwatch";
import Product3DPreview from "@/components/Product3DPreview";
import { colorsOf, findVariant, galleryForColor, initialColor, sizesForColor, tintFor } from "@/lib/variants";
import { TintDefs, tintStyle } from "@/components/ColorTint";
import type { ProductDetail, ProductListItem } from "@/lib/types";
import { abs, leadImage } from "./media";

const cache = new Map<string, Promise<ProductDetail>>();
const load = (slug: string) => {
  let p = cache.get(slug);
  if (!p) { p = api.product(slug); p.catch(() => cache.delete(slug)); cache.set(slug, p); }
  return p;
};

const VIEW_LABEL: Record<string, string> = { front: "Front", back: "Back", side: "Side", detail: "Detail", other: "More" };

/** The piece comes off the rail: turn it around, pick colour + size, add to bag. */
export default function TakeOffPanel({ product, onClose }: { product: ProductListItem; onClose: () => void }) {
  const { addItem, openDrawer } = useCart();
  const { formatPrice } = useLocalization();
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [view, setView] = useState(0);
  const [state, setState] = useState<"idle" | "busy" | "added">("idle");
  const [err, setErr] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let off = false;
    load(product.slug).then((d) => {
      if (off) return;
      setDetail(d);
      setColor(initialColor(d.variants || [], null));
    }).catch(() => {});
    return () => { off = true; };
  }, [product.slug]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", key); };
  }, [onClose]);

  const variants = useMemo(() => detail?.variants || [], [detail]);
  const colors = useMemo(() => colorsOf(variants), [variants]);
  const sizes = useMemo(() => sizesForColor(variants, color), [variants, color]);
  const gallery = useMemo(() => {
    if (!detail) return [];
    const own = galleryForColor(detail.images || [], color, detail.color_galleries);
    return own.length > 0 ? own : galleryForColor(detail.images || [], null);
  }, [detail, color]);
  // One photo + a colour list: other colours are recoloured on the fly.
  const tint = useMemo(() => (detail ? tintFor(variants, detail.images || [], color, detail.color_galleries) : null), [detail, variants, color]);
  const shot = gallery[Math.min(view, Math.max(0, gallery.length - 1))];
  const src = abs(shot?.image) || (color && abs(product.color_images?.[color])) || leadImage(product);
  const needsSize = sizes.length > 0;

  async function add() {
    if (state === "busy") return;
    if (needsSize && !size) { setErr("Pick a size first."); return; }
    setState("busy"); setErr(null);
    try {
      const v = findVariant(variants, color, size);
      await addItem(product.id, 1, v?.id ?? null, { silent: true });
      setState("added");
    } catch (e) {
      setState("idle");
      setErr(apiErrorMessage(e, "Couldn't add this to your bag. Please try again."));
    }
  }

  const price = Number(product.price);
  return createPortal(
    <div className="takeoff" role="dialog" aria-modal="true" aria-label={sentenceCase(product.name)}>
      <button type="button" className="takeoff-back" ref={closeRef} onClick={onClose}><X size={16} strokeWidth={1.5} /> Back to the rail</button>
      <div className="takeoff-grid">
        <div className="takeoff-stage relative">
          <div className="takeoff-hanger" aria-hidden />
          {src && /* eslint-disable-next-line @next/next/no-img-element */ <img key={`${color}-${view}`} src={src} alt={sentenceCase(product.name)} className="takeoff-img" decoding="async" style={tintStyle(tint)} />}
          <Product3DPreview
            glbUrl={detail?.model_glb_url || detail?.model_3d_url || product.model_glb_url || product.model_3d_url}
            usdzUrl={detail?.model_usdz_url || detail?.model_3d_ios_url || product.model_usdz_url || product.model_3d_ios_url}
            poster={src}
            alt={sentenceCase(product.name)}
            label="3D view"
          />
          <TintDefs color={tint} />
          {gallery.length > 1 && (
            <div className="takeoff-views" role="group" aria-label="Turn it around">
              {gallery.slice(0, 5).map((g, i) => (
                <button key={g.id} type="button" aria-pressed={i === view} onClick={() => setView(i)} className={i === view ? "on" : ""}>{VIEW_LABEL[g.view] || "View"}</button>
              ))}
            </div>
          )}
        </div>

        <div className="takeoff-card">
          <p className="t-label-sm text-[var(--color-stone)]">{product.category_name}</p>
          <h3 className="takeoff-title">{sentenceCase(product.name)}</h3>
          <p className="takeoff-price">
            {formatPrice(price)}
            {product.compare_at_price && <s>{formatPrice(Number(product.compare_at_price))}</s>}
          </p>

          {colors.length > 1 && (
            <div className="mt-5">
              <p className="t-label-sm mb-2">Colour <span className="text-[var(--color-stone)]">{color}</span></p>
              <div className="flex gap-2 flex-wrap">
                {colors.map((c) => <ColorSwatch key={c} color={c} selected={c === color} size={28} shape="round" onClick={() => { setColor(c); setSize(null); setView(0); setState("idle"); }} />)}
              </div>
            </div>
          )}

          {needsSize ? (
            <div className="mt-5">
              <p className="t-label-sm mb-2">Select size</p>
              <div className="takeoff-sizes">
                {sizes.map((s) => (
                  <button key={s.size} type="button" disabled={!s.inStock} aria-pressed={size === s.size} className={size === s.size ? "on" : ""} onClick={() => { setSize(s.size); setErr(null); setState("idle"); }}>{s.size}</button>
                ))}
              </div>
            </div>
          ) : !detail && <div className="mt-5 h-10 bg-stone-100 animate-pulse" aria-hidden />}

          <button type="button" onClick={add} disabled={state === "busy"} className={`takeoff-add ${state === "added" ? "is-added" : ""}`}>
            {state === "busy" ? "Adding…" : state === "added" ? "Added ✓" : "Add to bag"}
          </button>
          {state === "added" && <button type="button" className="takeoff-view" onClick={() => { onClose(); openDrawer(); }}>View bag →</button>}
          {err && <p role="alert" className="t-small text-red-700 mt-3">{err}</p>}

          {detail?.description && <p className="t-small text-[var(--color-stone)] mt-6 line-clamp-4">{detail.description}</p>}
          <Link href={`/product/${product.slug}`} className="takeoff-full" onClick={onClose}>Full details →</Link>
        </div>
      </div>
    </div>,
    document.body
  );
}
