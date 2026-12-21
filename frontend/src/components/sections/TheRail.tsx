"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import { galleryForColor } from "@/lib/variants";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "@/components/rail/media";
import ColorSwatch from "@/components/ColorSwatch";
import CutImg from "./CutImg";
import Hanger from "./Hanger";
import PaperBag from "./PaperBag";
import FollowCursor from "./FollowCursor";
import { flyToBag, useBagAdd } from "./useBagAdd";

function RailGarment({ product, index, bagRef, onSelect, onAdded }: { product: ProductListItem; index: number; bagRef: React.RefObject<HTMLDivElement | null>; onSelect: (product: ProductListItem) => void; onAdded: () => void }) {
  const b = useBagAdd(product);
  const img = useRef<HTMLImageElement>(null);
  const addFromRail = async () => {
    if (!b.detail || b.needsSize) { onSelect(product); return; }
    if (!(await b.add())) return;
    flyToBag(img.current, bagRef.current, img.current?.src || leadImage(product));
    onAdded();
  };
  return (
    <button
      type="button" role="listitem" data-cursor="ADD"
      aria-label={`${sentenceCase(product.name)}, add to bag`}
      onClick={() => void addFromRail()}
      className="vs-swing-hover relative flex w-[clamp(136px,11vw,170px)] shrink-0 flex-col items-center"
      style={{ marginTop: [0, 8, 0, 14, 0, 6, 0, 10][index % 8] }}
    >
      <Hanger wood className="relative z-10 -mb-2.5 h-7 w-12" />
      <CutImg ref={img} src={leadImage(product) || ""} alt={sentenceCase(product.name)} draggable={false} loading={index < 6 ? "eager" : "lazy"} className={`h-[clamp(220px,32vh,300px)] w-full object-contain object-top mix-blend-multiply drop-shadow-[0_10px_10px_rgba(0,0,0,.14)] ${b.state === "added" ? "opacity-50" : ""}`} />
      <span className="mt-2 text-[9px] uppercase tracking-[.14em]">{b.state === "busy" ? "Adding…" : b.state === "added" ? "Added ✓" : b.needsSize ? "Choose size" : "Add to bag"}</span>
    </button>
  );
}

/** One piece taken down: turn it by dragging, pick a size, drop it in the bag. */
function Piece({ product, onClose, count, openBag }: { product: ProductListItem; onClose: () => void; count: number; openBag: () => void }) {
  const { formatPrice } = useLocalization();
  const b = useBagAdd(product);
  const [view, setView] = useState(0);
  const [bagShown, setBagShown] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const bag = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  const gallery = useMemo(() => {
    if (!b.detail) return [];
    const own = galleryForColor(b.detail.images || [], b.color, b.detail.color_galleries);
    return own.length > 0 ? own : galleryForColor(b.detail.images || [], null);
  }, [b.detail, b.color]);
  const shot = gallery[Math.min(view, Math.max(0, gallery.length - 1))];
  const src = abs(shot?.image) || (b.color && abs(product.color_images?.[b.color])) || leadImage(product);
  const turn = (d: number) => gallery.length > 1 && setView((v) => (v + d + gallery.length) % gallery.length);
  const added = b.state === "added";

  const add = async () => {
    if (!(await b.add())) return;
    flyToBag(img.current, bag.current, img.current?.src || src);
    setBagShown(true);
  };

  return (
    <div className="absolute inset-0 z-20 overflow-y-auto md:overflow-hidden">
      <div className="absolute right-4 top-4 z-30 flex flex-col items-end gap-3 sm:right-10">
        <button type="button" onClick={openBag} className="text-[10px] uppercase tracking-[.2em] text-[#1d1b18]">Bag <span className="ml-1 inline-block min-w-5 bg-[#8c1d2c] px-1.5 py-0.5 text-center text-white">{count}</span></button>
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[.2em] text-[#1d1b18]">Hang it back <X size={12} /></button>
      </div>
      <div className="relative mx-auto flex h-[58svh] max-w-[520px] flex-col items-center md:absolute md:bottom-0 md:left-[3%] md:top-[3%] md:h-auto md:w-[48%] md:max-w-none">
        <div key={product.id} className="vs-swing flex justify-center"><Hanger wood className="h-14 w-24 sm:h-16 sm:w-28" /></div>
        <div
          className="relative -mt-2 min-h-0 w-full flex-1 touch-pan-y cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => { drag.current = e.clientX; }}
          onPointerUp={(e) => { if (drag.current !== null) { const dx = e.clientX - drag.current; if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1); } drag.current = null; }}
        >
          {src && <CutImg ref={img} key={`${b.color}-${view}`} src={src} alt={sentenceCase(product.name)} draggable={false} className={`vs-flip mx-auto h-[108%] max-w-full select-none object-contain object-top mix-blend-multiply transition-opacity duration-500 ${added ? "opacity-0" : "opacity-100"}`} />}
        </div>
      </div>
      <div className="vs-rise relative z-10 bg-[#f1f0f3]/90 px-5 pb-10 pt-4 md:absolute md:right-[4vw] md:top-[16%] md:w-[min(440px,40vw)] md:bg-transparent md:p-0">
        <p className="text-[9px] uppercase tracking-[.2em] text-[#77747d]">{product.category_name}</p>
        <h3 className="mt-2 font-sans text-[clamp(30px,4.4vw,64px)] font-black leading-[.95] tracking-[-.045em] text-[#1d1b18]">{sentenceCase(product.name)}</h3>
        <p className="mt-3 text-sm tabular-nums text-[#1d1b18]">{formatPrice(Number(product.price))}</p>
        {b.detail?.description && <p className="mt-3 line-clamp-3 text-[12px] leading-5 text-[#55525a]">{b.detail.description}</p>}
        {b.colors.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Colour">
            {b.colors.map((c) => <ColorSwatch key={c} color={c} selected={c === b.color} size={26} shape="round" onClick={() => { b.setColor(c); setView(0); }} />)}
          </div>
        )}
        {b.needsSize && (
          <div className="mt-5">
            <p className="mb-2 text-[9px] uppercase tracking-[.2em] text-[#1d1b18]">Size</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Size">
              {b.sizes.map((s) => <button key={s.size} type="button" disabled={!s.inStock} aria-pressed={b.size === s.size} onClick={() => b.setSize(s.size)} className={`min-w-9 border px-2 py-2 text-[10px] uppercase transition disabled:opacity-30 ${b.size === s.size ? "border-black bg-black text-white" : "border-black/30 hover:border-black"}`}>{s.size}</button>)}
            </div>
          </div>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" data-cursor="ADD" onClick={add} disabled={b.state === "busy"} className="min-h-11 bg-[#8c1d2c] px-3 text-[10px] font-medium uppercase tracking-[.16em] text-white transition hover:bg-[#6f1623] disabled:opacity-70">{b.state === "busy" ? "Adding…" : added ? "Added ✓" : "Add to bag"}</button>
          {gallery.length > 1
            ? <button type="button" onClick={() => turn(1)} className="min-h-11 border border-black/40 px-3 text-[10px] uppercase tracking-[.16em] text-[#1d1b18] transition hover:bg-black hover:text-white">See the back</button>
            : <Link href={`/product/${product.slug}`} className="grid min-h-11 place-items-center border border-black/40 px-3 text-[10px] uppercase tracking-[.16em] text-[#1d1b18] transition hover:bg-black hover:text-white">Full details</Link>}
        </div>
        {b.err && <p role="alert" className="mt-2 text-[11px] text-[#8c1d2c]">{b.err}</p>}
        <p className="mt-3 text-[9px] uppercase leading-relaxed tracking-[.16em] text-[#77747d]">{gallery.length > 1 ? "Drag across it for the other side. " : ""}Esc to hang it back.</p>
      </div>
      <PaperBag ref={bag} shown={bagShown} className="bottom-2 left-1/2 -translate-x-1/2 md:left-[27%]" />
    </div>
  );
}

/** Garments hang on a rod: drag the rail, tap a piece to take it down. */
export default function TheRail({ products }: { products: ProductListItem[] }) {
  const { itemCount, openDrawer } = useCart();
  const items = useMemo(() => products.filter((p) => Boolean(leadImage(p))).slice(0, 12), [products]);
  const [sel, setSel] = useState<ProductListItem | null>(null);
  const [bagShown, setBagShown] = useState(false);
  const bag = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const close = useCallback(() => setSel(null), []);
  if (items.length < 3) return null;

  return (
    <section ref={zone} className="vs-zone lt-stage bg-[#f1f0f3]" aria-label="The Rail">
      <FollowCursor zone={zone} />
      <div aria-hidden="true" className="absolute inset-x-0 top-[13%] z-0 h-px bg-black/65 shadow-[0_8px_14px_rgba(0,0,0,.12)]" />
      <div
        ref={row} role="list" aria-label="Pieces on the rail"
        className={`absolute inset-x-0 top-[13%] z-10 flex cursor-grab gap-[2.4vw] overflow-x-auto px-[4vw] pb-6 [scrollbar-width:none] active:cursor-grabbing [&::-webkit-scrollbar]:hidden transition-opacity duration-500 ${sel ? "pointer-events-none opacity-25" : ""}`}
        onPointerDown={(e) => { if (row.current) pan.current = { x: e.clientX, left: row.current.scrollLeft, moved: false }; }}
        onPointerMove={(e) => { const p = pan.current; if (!p || !row.current) return; const dx = e.clientX - p.x; if (Math.abs(dx) > 5) p.moved = true; row.current.scrollLeft = p.left - dx; }}
        onPointerUp={() => { window.setTimeout(() => { pan.current = null; }, 0); }}
        onPointerLeave={() => { pan.current = null; }}
      >
        {items.map((p, k) => (
          <RailGarment
            key={p.id}
            product={p}
            index={k}
            bagRef={bag}
            onSelect={(product) => { if (!pan.current?.moved) setSel(product); }}
            onAdded={() => { setBagShown(true); window.setTimeout(() => setBagShown(false), 2600); }}
          />
        ))}
      </div>
      <p className={`pointer-events-none absolute bottom-[5%] right-[3vw] z-10 hidden max-w-[240px] text-right text-[9px] uppercase leading-relaxed tracking-[.16em] text-[#1d1b18] transition-opacity duration-500 sm:block ${sel ? "opacity-0" : ""}`}>Click a piece to take it down.<br />Drag the rail to look along it.</p>
      <PaperBag ref={bag} shown={bagShown} className="bottom-2 left-5" />
      {!sel && (
        <button type="button" onClick={openDrawer} className="absolute right-4 top-4 z-20 text-[10px] uppercase tracking-[.2em] text-[#1d1b18] sm:right-10">Bag <span className="ml-1 inline-block min-w-5 bg-[#8c1d2c] px-1.5 py-0.5 text-center text-white">{itemCount}</span></button>
      )}
      {sel && <Piece key={sel.id} product={sel} onClose={close} count={itemCount} openBag={openDrawer} />}
    </section>
  );
}
