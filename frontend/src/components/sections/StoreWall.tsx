"use client";

import { useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import Hanger from "./Hanger";

const TakeOffPanel = dynamic(() => import("@/components/rail/TakeOffPanel"), { ssr: false });

/** A walk-in store wall: category pills switch the rail, garments swing on hover, tap one to shop it. */
export default function StoreWall({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const all = useMemo(() => products.filter((p) => Boolean(leadImage(p))), [products]);
  const tabs = useMemo(() => {
    const count = new Map<string, number>();
    all.forEach((p) => p.category_name && count.set(p.category_name, (count.get(p.category_name) || 0) + 1));
    return [...count.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
  }, [all]);
  const [tab, setTab] = useState("All");
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const track = useRef<HTMLDivElement>(null);
  if (all.length < 3) return null;
  const list = tab === "All" ? all : all.filter((p) => p.category_name === tab);
  const move = (d: number) => track.current?.scrollBy({ left: d * Math.max(240, (track.current?.clientWidth || 600) * 0.6), behavior: "smooth" });

  return (
    <div className="lt-stage flex flex-col justify-between bg-gradient-to-b from-[#f5f5f3] via-[#ecebe8] to-[#d9d8d4]">
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-b from-[#d6d5d1] to-[#c9c8c3]" />
      <div className="relative pt-14 sm:pt-20">
        <div aria-hidden="true" className="absolute inset-x-0 top-[calc(3.5rem+1px)] h-[2px] bg-[#2b2925] shadow-[0_8px_16px_rgba(0,0,0,.16)] sm:top-[calc(5rem+1px)]" />
        <div ref={track} className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 pb-12 [scrollbar-width:none] sm:gap-4 sm:px-14 [&::-webkit-scrollbar]:hidden" role="region" aria-label="Store rail" tabIndex={0}>
          {list.map((p, k) => (
            <button key={p.id} type="button" onClick={() => setOpen(p)} aria-label={`${sentenceCase(p.name)}, ${formatPrice(Number(p.price))}`} className="vs-swing-hover group relative flex w-[44vw] min-w-[150px] max-w-[230px] shrink-0 snap-center flex-col items-center outline-none sm:w-[24vw]">
              <Hanger className="-mb-2 h-8 w-12" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(p) || ""} alt="" loading={k < 4 ? "eager" : "lazy"} draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.03]" />
              <span aria-hidden="true" className="-mt-2 h-2.5 w-3/5 rounded-[50%] bg-black/15 blur-md" />
              <span className="mt-3 line-clamp-1 text-[10px] uppercase tracking-[.12em] text-[#292722]">{sentenceCase(p.name)}</span>
              <span className="mt-0.5 text-[11px] tabular-nums text-[#6d6a63]">{formatPrice(Number(p.price))}</span>
            </button>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden items-center justify-between px-3 sm:flex">
          <button type="button" aria-label="Scroll left" onClick={() => move(-1)} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-black/15 bg-white/90"><ChevronLeft size={18} /></button>
          <button type="button" aria-label="Scroll right" onClick={() => move(1)} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-black/15 bg-white/90"><ChevronRight size={18} /></button>
        </div>
      </div>
      {tabs.length > 1 && (
        <div className="relative flex justify-center px-4 pb-6">
          <div role="tablist" className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-white/90 p-1 shadow-[0_6px_24px_rgba(0,0,0,.12)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {["All", ...tabs].map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => { setTab(t); track.current?.scrollTo({ left: 0 }); }} className={`shrink-0 rounded-full px-4 py-2 text-[11px] uppercase tracking-[.1em] transition ${tab === t ? "bg-black text-white" : "text-black/70 hover:text-black"}`}>{t}</button>
            ))}
          </div>
        </div>
      )}
      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
