"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "@/components/rail/media";
import CutImg from "./CutImg";
import Hanger from "./Hanger";
import PaperBag from "./PaperBag";
import FollowCursor from "./FollowCursor";
import { flyToBag, useBagAdd } from "./useBagAdd";

export type Look = { id: number; title: string; image_url: string; alt: string; who: "her" | "him" | "them"; products: ProductListItem[] };

function LookItem({ product, active, bagRef, onAdded }: { product: ProductListItem; active: boolean; bagRef: React.RefObject<HTMLDivElement | null>; onAdded: () => void }) {
  const { formatPrice } = useLocalization();
  const b = useBagAdd(product, active);
  const img = useRef<HTMLImageElement>(null);
  const { state, reset } = b;
  useEffect(() => {
    if (state !== "added") return;
    const t = window.setTimeout(reset, 3000);
    return () => window.clearTimeout(t);
  }, [state, reset]);

  const go = async (selectedSize?: string) => {
    if (!(await b.add(selectedSize))) return;
    flyToBag(img.current, bagRef.current, img.current?.src || leadImage(product));
    onAdded();
  };

  return (
    <div className="flex min-w-0 flex-col">
      <div className="relative flex flex-col items-center">
        <Hanger wood className="relative z-10 -mb-2 h-6 w-10" />
        <button type="button" onClick={() => void go()} aria-label={`Add ${sentenceCase(product.name)} to bag`} className="w-full cursor-pointer">
          <CutImg ref={img} src={leadImage(product) || ""} alt={sentenceCase(product.name)} draggable={false} className={`h-[clamp(120px,22vh,210px)] w-full object-contain mix-blend-multiply transition-opacity duration-500 ${state === "added" ? "opacity-0" : "opacity-100"}`} />
        </button>
      </div>
      <p className="mt-3 line-clamp-2 min-h-[2.4em] text-[11px] font-semibold leading-tight text-[#1d1b18]">{sentenceCase(product.name)}</p>
      <p className="mt-1 text-[11px] tabular-nums text-[#55525a]">{formatPrice(Number(product.price))}</p>
      {b.needsSize && (
        <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="Size">
          {b.sizes.map((s) => (
            <button key={s.size} type="button" disabled={!s.inStock} aria-pressed={b.size === s.size} onClick={() => { b.setSize(s.size); void go(s.size); }} className={`min-w-6 border px-1.5 py-1 text-[9px] uppercase transition disabled:opacity-30 ${b.size === s.size ? "border-black bg-black text-white" : "border-black/30 text-black hover:border-black"}`}>{s.size}</button>
          ))}
        </div>
      )}
      <button type="button" data-cursor="ADD" onClick={() => void go()} disabled={state === "busy"} className="mt-2 min-h-9 bg-[#8c1d2c] px-2 text-[10px] font-medium uppercase tracking-[.16em] text-white transition hover:bg-[#6f1623] disabled:opacity-70">
        {state === "busy" ? "Adding…" : state === "added" ? "Added ✓" : "Add"}
      </button>
      {b.err && <p role="alert" className="mt-1 text-[10px] text-[#8c1d2c]">{b.err}</p>}
    </div>
  );
}

/** Three models on a runway: tap a side one to bring her forward, add any piece of the look to the paper bag. */
export default function LookStage({ looks }: { looks: Look[] }) {
  const { itemCount, openDrawer } = useCart();
  const n = looks.length;
  const [idx, setIdx] = useState(0);
  const [move, setMove] = useState(0);
  const [bagShown, setBagShown] = useState(false);
  const zone = useRef<HTMLElement>(null);
  const bag = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const wheelLock = useRef(0);
  const hideBag = useRef<number | null>(null);
  useEffect(() => () => { if (hideBag.current) window.clearTimeout(hideBag.current); }, []);
  if (n < 1) return null;

  const go = (to: number) => { setIdx(((to % n) + n) % n); setMove((m) => m + 1); };
  const look = looks[idx];
  const half = Math.floor(n / 2);
  const showBag = () => {
    setBagShown(true);
    if (hideBag.current) window.clearTimeout(hideBag.current);
    hideBag.current = window.setTimeout(() => setBagShown(false), 3600);
  };

  return (
    <section
      ref={zone} className="vs-zone lt-stage flex flex-col bg-[#f0eff3]" aria-label="Shop the look"
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(idx + 1); if (e.key === "ArrowLeft") go(idx - 1); }}
      onWheel={(e) => { if (Math.abs(e.deltaX) > 30 && Math.abs(e.deltaX) > Math.abs(e.deltaY) && Date.now() > wheelLock.current) { wheelLock.current = Date.now() + 700; go(idx + (e.deltaX > 0 ? 1 : -1)); } }}
    >
      <FollowCursor zone={zone} />
      <div className="flex items-center justify-between px-5 pt-5 sm:px-10">
        
        <button type="button" onClick={openDrawer} className="text-[10px] uppercase tracking-[.2em] text-[#1d1b18]">Bag <span className="ml-1 inline-block min-w-5 bg-[#8c1d2c] px-1.5 py-0.5 text-center text-white">{itemCount}</span></button>
      </div>
      <div className="grid min-h-0 flex-1 md:grid-cols-[1.7fr_1fr]">
        <div
          className="relative h-[min(64svh,520px)] touch-pan-y outline-none md:h-auto md:min-h-0" tabIndex={0}
          onPointerDown={(e) => { drag.current = e.clientX; }}
          onPointerUp={(e) => { if (drag.current !== null) { const dx = e.clientX - drag.current; if (Math.abs(dx) > 60) go(idx + (dx < 0 ? 1 : -1)); } drag.current = null; }}
        >
          {looks.map((l, k) => {
            let rel = (((k - idx + n + half) % n) + n) % n - half;
            if (n === 2 && rel === -1) rel = 1;
            const visible = Math.abs(rel) <= 1;
            const center = rel === 0;
            return (
              <button
                key={l.id} type="button" data-cursor={center ? undefined : "VIEW"} tabIndex={center ? -1 : 0}
                aria-label={center ? l.alt : `Show ${l.title}`} aria-hidden={!visible}
                onClick={() => !center && go(k)}
                className="absolute bottom-0 origin-bottom transition-[left,height,opacity] duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)]"
                style={{ left: `${center ? 36 : rel < 0 ? 9 : 66}%`, height: center ? "92%" : "56%", opacity: visible ? 1 : 0, transform: "translateX(-50%)", zIndex: center ? 3 : 1, pointerEvents: visible ? "auto" : "none" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img key={`${l.id}-${move}`} src={abs(l.image_url) || ""} alt="" draggable={false} className={`h-full w-auto max-w-none object-contain object-bottom mix-blend-multiply ${center ? "vs-blur-in" : ""}`} />
              </button>
            );
          })}
          <PaperBag ref={bag} shown={bagShown} className="bottom-3 left-[36%] -translate-x-1/2" />
          {n > 1 && (
            <div className="absolute bottom-4 left-4 z-10 flex gap-2">
              <button type="button" aria-label="Previous look" onClick={() => go(idx - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-black/25 bg-white/80"><ChevronLeft size={16} /></button>
              <button type="button" aria-label="Next look" onClick={() => go(idx + 1)} className="grid h-9 w-9 place-items-center rounded-full border border-black/25 bg-white/80"><ChevronRight size={16} /></button>
            </div>
          )}
        </div>
        <div className="px-5 pb-8 pt-2 sm:px-10 md:pr-12 md:pt-[8vh]">
          <p className="text-[9px] uppercase leading-relaxed tracking-[.2em] text-[#1d1b18]">In this look<br />{look.products.length} piece{look.products.length > 1 ? "s" : ""} · worn by {look.who}</p>
          <div className="mt-4 h-px bg-black/70 shadow-[0_6px_10px_rgba(0,0,0,.12)]" aria-hidden="true" />
          <div key={look.id} className="vs-rise mt-1 grid gap-3" style={{ gridTemplateColumns: `repeat(${look.products.length}, minmax(0, 1fr))` }}>
            {look.products.map((p) => <LookItem key={p.id} product={p} active bagRef={bag} onAdded={showBag} />)}
          </div>
        </div>
      </div>
    </section>
  );
}
