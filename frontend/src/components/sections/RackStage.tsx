"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import Hanger from "./Hanger";

const TakeOffPanel = dynamic(() => import("@/components/rail/TakeOffPanel"), { ssr: false });

/** One garment hangs front and centre; the rest wait on the rod. Pick one, turn it around, take it off. */
export default function RackStage({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const pieces = products.filter((p) => Boolean(leadImage(p))).slice(0, 8);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  if (pieces.length < 2) return null;
  const p = pieces[i];
  const go = (d: number) => setI((v) => (v + d + pieces.length) % pieces.length);

  return (
    <div className="relative overflow-hidden rounded-none bg-[radial-gradient(120%_90%_at_30%_0%,#f4f2ed,#e3e0d8)]">
      <div aria-hidden="true" className="absolute inset-x-0 top-[14%] h-[2px] bg-[#2b2925] shadow-[0_6px_14px_rgba(0,0,0,.18)]" />
      <div className="relative grid items-center gap-6 px-4 pb-8 pt-16 sm:px-10 md:grid-cols-[1.2fr_1fr] md:gap-10 md:pb-12 md:pt-24 lg:px-16">
        <div key={p.id} className="vs-swing relative mx-auto flex w-full max-w-[460px] flex-col items-center">
          <Hanger className="relative -mb-3 h-9 w-14" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={leadImage(p) || ""} alt={sentenceCase(p.name)} draggable={false} className="h-[52vw] max-h-[480px] min-h-[260px] w-full object-contain mix-blend-multiply" />
          <span aria-hidden="true" className="mt-1 h-3 w-2/3 rounded-[50%] bg-black/15 blur-md" />
        </div>
        <div key={`info-${p.id}`} className="vs-rise text-center md:text-left">
          <p className="text-[10px] uppercase tracking-[.22em] text-[#77736c]">{p.category_name}</p>
          <h3 className="mt-3 font-serif text-4xl leading-[1.05] text-[#201e1a] sm:text-5xl">{sentenceCase(p.name)}</h3>
          <p className="mt-3 text-lg tabular-nums text-[#201e1a]">{formatPrice(Number(p.price))}</p>
          <button type="button" onClick={() => setOpen(p)} className="mt-6 inline-flex min-h-12 items-center justify-center bg-[#201e1a] px-8 text-[11px] font-medium uppercase tracking-[.18em] text-white transition hover:bg-black">Take it off the rail</button>
        </div>
      </div>
      <div className="relative flex items-center justify-center gap-3 px-4 pb-8 sm:gap-5">
        <button type="button" aria-label="Previous piece" onClick={() => go(-1)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-black/20 bg-white/80 text-black transition hover:bg-white"><ChevronLeft size={18} /></button>
        <div className="flex max-w-full items-end gap-2 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4">
          {pieces.map((item, k) => (
            <button key={item.id} type="button" onClick={() => setI(k)} aria-label={sentenceCase(item.name)} aria-current={k === i} className={`vs-swing-hover flex shrink-0 flex-col items-center transition-opacity ${k === i ? "opacity-100" : "opacity-55 hover:opacity-100"}`}>
              <Hanger className="-mb-1.5 h-5 w-8" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(item) || ""} alt="" loading="lazy" draggable={false} className="h-16 w-12 object-contain mix-blend-multiply sm:h-20 sm:w-16" />
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next piece" onClick={() => go(1)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-black/20 bg-white/80 text-black transition hover:bg-white"><ChevronRight size={18} /></button>
      </div>
      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
