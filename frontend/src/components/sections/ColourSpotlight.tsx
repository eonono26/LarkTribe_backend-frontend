"use client";

import { useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "@/components/rail/media";
import QuickBuy from "./QuickBuy";

/** Three pieces side by side. Pick one and it steps forward; tap a colour and the piece changes colour. */
export default function ColourSpotlight({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const items = products.filter((p) => Boolean(leadImage(p))).slice(0, 6);
  const [sel, setSel] = useState<number | null>(null);
  const [tint, setTint] = useState<Record<string, string>>({});
  if (items.length < 3) return null;
  const trio = items.slice(0, 3);

  if (sel === null) {
    return (
      <div className="lt-stage flex flex-col items-center justify-center bg-[linear-gradient(180deg,#f1ece2,#e5dfd2)] px-4 py-8">
        <div className="relative flex w-full max-w-5xl items-end justify-center gap-2 sm:gap-8">
          <span aria-hidden="true" className="absolute inset-x-0 bottom-[8%] mx-auto h-24 w-[86%] rounded-[50%] bg-[#d9d0bf]/70 blur-sm" />
          {trio.map((p, k) => (
            <button key={p.id} type="button" onClick={() => setSel(k)} aria-label={`Open ${sentenceCase(p.name)}`} className="group relative flex-1 transition duration-500 hover:-translate-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(p) || ""} alt={sentenceCase(p.name)} draggable={false} className="aspect-[3/4] max-h-[340px] w-full object-contain mix-blend-multiply drop-shadow-[0_18px_18px_rgba(60,45,20,.2)] transition-transform duration-500 group-hover:scale-105" />
              <span className="mt-3 block text-center text-[10px] uppercase tracking-[.2em] text-[#4a4132] opacity-0 transition-opacity group-hover:opacity-100">{sentenceCase(p.name)}</span>
            </button>
          ))}
        </div>
        <p className="mt-6 text-[10px] uppercase tracking-[.28em] text-[#6e6452]">Pick one</p>
      </div>
    );
  }

  const p = items[sel];
  const color = tint[String(p.id)];
  const src = (color && abs(p.color_images?.[color])) || leadImage(p);
  const go = (d: number) => setSel((v) => (((v ?? 0) + d + items.length) % items.length));
  return (
    <div className="lt-stage grid items-center bg-[linear-gradient(180deg,#f1ece2,#e5dfd2)] md:grid-cols-2">
      <button type="button" onClick={() => setSel(null)} className="absolute left-4 top-4 z-10 inline-flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-[#2a2318]"><ArrowLeft size={14} /> All</button>
      <div className="relative flex h-[320px] items-center justify-center px-6 md:h-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={`${p.id}-${color}`} src={src || ""} alt={sentenceCase(p.name)} draggable={false} className="vs-blur-in h-[86%] max-w-full object-contain mix-blend-multiply drop-shadow-[0_22px_22px_rgba(60,45,20,.22)]" />
        <button type="button" aria-label="Previous" onClick={() => go(-1)} className="absolute left-3 grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white/70"><ChevronLeft size={18} /></button>
        <button type="button" aria-label="Next" onClick={() => go(1)} className="absolute right-3 grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white/70 md:hidden"><ChevronRight size={18} /></button>
      </div>
      <div key={p.id} className="vs-rise px-6 pb-8 sm:px-10 md:pr-16">
        <p className="text-[10px] uppercase tracking-[.24em] text-[#77705f]">{p.category_name}</p>
        <h3 className="mt-3 font-serif text-4xl leading-[1.05] text-[#2a2318] sm:text-5xl">{sentenceCase(p.name)}</h3>
        <p className="mt-3 text-lg tabular-nums">{formatPrice(Number(p.price))}</p>
        <QuickBuy key={`q-${p.id}`} product={p} onColor={(c) => setTint((t) => ({ ...t, [String(p.id)]: c }))} />
        <button type="button" onClick={() => go(1)} className="mt-5 hidden items-center gap-2 text-[10px] uppercase tracking-[.2em] md:inline-flex">Next piece <ChevronRight size={14} /></button>
      </div>
    </div>
  );
}
