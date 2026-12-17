"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import QuickBuy from "./QuickBuy";

/** Pieces float along a curve. The one at the front is yours to buy; tap any other to bring it forward. */
export default function ArcShowcase({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const items = products.filter((p) => Boolean(leadImage(p))).slice(0, 7);
  const n = items.length;
  const [active, setActive] = useState(0);
  const lock = useRef(0);
  const x0 = useRef<number | null>(null);
  if (n < 3) return null;
  const p = items[active];
  const go = (d: number) => setActive((v) => (v + d + n) % n);

  return (
    <div
      className="lt-stage grid bg-white md:grid-cols-[minmax(240px,.8fr)_2fr]" tabIndex={0} role="group" aria-label="Floating pieces"
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
      onWheel={(e) => { if (Math.abs(e.deltaX) > 30 && Math.abs(e.deltaX) > Math.abs(e.deltaY) && Date.now() > lock.current) { lock.current = Date.now() + 700; go(e.deltaX > 0 ? 1 : -1); } }}
      onPointerDown={(e) => { x0.current = e.clientX; }}
      onPointerUp={(e) => { if (x0.current !== null && Math.abs(e.clientX - x0.current) > 60) go(e.clientX < x0.current ? 1 : -1); x0.current = null; }}
    >
      <div key={p.id} className="vs-rise relative z-10 flex flex-col justify-center px-6 py-6 sm:px-10">
        <p className="text-[10px] uppercase tracking-[.24em] text-[#77747d]">{p.category_name}</p>
        <h3 className="mt-2 font-sans text-4xl font-black uppercase leading-[.92] tracking-[-.04em] text-[#16141a] sm:text-5xl">{sentenceCase(p.name)}</h3>
        <p className="mt-3 text-base tabular-nums">{formatPrice(Number(p.price))}</p>
        <QuickBuy key={`q-${p.id}`} product={p} />
      </div>
      <div className="relative h-[340px] md:h-full">
        {items.map((item, k) => {
          const slot = (k - active + n) % n;
          const t = slot / (n - 1);
          const front = slot === 0;
          const left = 26 + t * 58 + (front ? 0 : 6);
          const top = 54 - Math.sin(t * Math.PI * 0.62) * 46;
          return (
            <button
              key={item.id} type="button" onClick={() => !front && setActive(k)} aria-label={front ? sentenceCase(item.name) : `Show ${sentenceCase(item.name)}`} tabIndex={front ? -1 : 0}
              className="absolute w-[46%] max-w-[420px] transition-[left,top,transform,opacity] duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)] sm:w-[40%]"
              style={{ left: `${left}%`, top: `${top}%`, transform: `translate(-50%,-50%) scale(${front ? 1.35 : 0.95 - t * 0.55}) rotate(${front ? -8 : -14 + t * 12}deg)`, opacity: front ? 1 : 0.9 - t * 0.35, zIndex: n - slot }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(item) || ""} alt="" draggable={false} className={`aspect-[4/3] w-full object-contain mix-blend-multiply ${front ? "drop-shadow-[0_28px_22px_rgba(0,0,0,.2)]" : "drop-shadow-[0_14px_12px_rgba(0,0,0,.14)]"}`} />
            </button>
          );
        })}
        <div className="absolute bottom-4 right-4 z-10 flex gap-2">
          <button type="button" aria-label="Previous" onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white"><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Next" onClick={() => go(1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white"><ChevronRight size={18} /></button>
        </div>
      </div>
    </div>
  );
}
