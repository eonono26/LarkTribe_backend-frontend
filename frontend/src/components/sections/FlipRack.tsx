"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import Hanger from "./Hanger";

const TakeOffPanel = dynamic(() => import("@/components/rail/TakeOffPanel"), { ssr: false });
const ACCESSORY = /bag|cap|hat|belt|scarf|jewel|ring|watch|shoe|sock|glove|access|sunglass|wallet/i;

/** Garments stacked on a slanted rod. Flip through them one at a time (swipe, arrows or the keyboard). */
export default function FlipRack({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const usable = useMemo(() => products.filter((p) => Boolean(leadImage(p))), [products]);
  const groups = useMemo(() => ({
    Clothing: usable.filter((p) => !ACCESSORY.test(p.category_name || "")),
    Accessory: usable.filter((p) => ACCESSORY.test(p.category_name || "")),
  }), [usable]);
  const tabs = (Object.keys(groups) as Array<keyof typeof groups>).filter((k) => groups[k].length >= 2);
  const [tab, setTab] = useState<string>("");
  const [i, setI] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const x0 = useRef<number | null>(null);
  const activeTab = (tabs.includes(tab as keyof typeof groups) ? tab : tabs[0]) as keyof typeof groups | undefined;
  if (usable.length < 2) return null;
  const list = (activeTab ? groups[activeTab] : usable).slice(0, 10);
  const idx = Math.min(i, list.length - 1);
  const p = list[idx];
  const go = (d: number) => setI(Math.max(0, Math.min(list.length - 1, idx + d)));

  return (
    <div className="bg-[linear-gradient(120deg,#ecebe6,#dcdad2)] px-4 py-10 sm:px-10 md:py-14 lg:px-16">
      {tabs.length > 1 && (
        <div role="tablist" className="mb-6 flex justify-center gap-6 text-[11px] uppercase tracking-[.28em] text-[#6d6a63]">
          {tabs.map((t) => <button key={t} role="tab" aria-selected={activeTab === t} type="button" onClick={() => { setTab(t); setI(0); }} className={`pb-1 transition ${activeTab === t ? "border-b border-black text-black" : "hover:text-black"}`}>{t}</button>)}
        </div>
      )}
      <div className="mx-auto grid max-w-[1200px] items-center gap-8 md:grid-cols-[1.4fr_1fr]">
        <div
          className="relative mx-auto h-[360px] w-full max-w-[640px] touch-pan-y outline-none sm:h-[480px]" tabIndex={0} role="group" aria-label="Flip through the rack"
          onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
          onPointerDown={(e) => { x0.current = e.clientX; }}
          onPointerUp={(e) => { if (x0.current !== null) { const dx = e.clientX - x0.current; if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1); } x0.current = null; }}
        >
          <div aria-hidden="true" className="absolute left-[2%] right-[2%] top-[9%] h-[2px] origin-left rotate-[4deg] bg-[#1d1b18] shadow-[0_8px_14px_rgba(0,0,0,.18)]" />
          {list.map((item, k) => {
            const rel = k - idx;
            const gone = rel < 0;
            return (
              <button
                key={item.id} type="button" tabIndex={rel === 0 ? 0 : -1} aria-hidden={gone || rel > 5}
                onClick={() => (rel === 0 ? setOpen(item) : setI(k))}
                className="absolute left-[8%] top-[6%] flex w-[56%] flex-col items-center transition-[transform,opacity] duration-700 ease-[cubic-bezier(.2,.7,.2,1)] sm:w-[52%]"
                style={{ transform: gone ? "translateX(-70%) rotate(-8deg)" : `translate(${rel * 15}%, ${rel * 1.6}%) scale(${1 - rel * 0.035})`, opacity: gone || rel > 5 ? 0 : 1 - rel * 0.1, zIndex: list.length - rel, pointerEvents: gone || rel > 5 ? "none" : "auto", transformOrigin: "50% 0" }}
              >
                <Hanger className="-mb-2 h-8 w-12" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={leadImage(item) || ""} alt={rel === 0 ? sentenceCase(item.name) : ""} draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply" />
              </button>
            );
          })}
        </div>
        <div key={p.id} className="vs-rise text-center md:text-left">
          <p className="text-[10px] uppercase tracking-[.28em] text-[#77736c]">{String(idx + 1).padStart(2, "0")} / {String(list.length).padStart(2, "0")}</p>
          <h3 className="mt-3 text-2xl uppercase tracking-[.14em] text-[#1d1b18] sm:text-3xl">{sentenceCase(p.name)}</h3>
          <p className="mt-2 text-base tabular-nums text-[#1d1b18]">{formatPrice(Number(p.price))}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
            <button type="button" onClick={() => setOpen(p)} className="inline-flex min-h-11 items-center bg-[#1d1b18] px-7 text-[11px] uppercase tracking-[.18em] text-white transition hover:bg-black">Add to bag</button>
            <Link href={`/product/${p.slug}`} className="inline-flex min-h-11 items-center border border-[#1d1b18] px-7 text-[11px] uppercase tracking-[.18em] text-[#1d1b18] transition hover:bg-[#1d1b18] hover:text-white">Details</Link>
          </div>
          <div className="mt-8 flex items-center justify-center gap-3 md:justify-start">
            <button type="button" aria-label="Previous piece" disabled={idx === 0} onClick={() => go(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/25 transition enabled:hover:bg-white disabled:opacity-30"><ChevronLeft size={18} /></button>
            <button type="button" aria-label="Next piece" disabled={idx === list.length - 1} onClick={() => go(1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/25 transition enabled:hover:bg-white disabled:opacity-30"><ChevronRight size={18} /></button>
          </div>
        </div>
      </div>
      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
