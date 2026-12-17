"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import QuickBuy from "./QuickBuy";

/** Arrows swap the piece on the stage with a scan, glass cards show what is next, the bag bar sits underneath. */
export default function TryOnStage({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const all = useMemo(() => products.filter((p) => Boolean(leadImage(p))), [products]);
  const tabs = useMemo(() => {
    const c = new Map<string, number>();
    all.forEach((p) => p.category_name && c.set(p.category_name, (c.get(p.category_name) || 0) + 1));
    return [...c.entries()].filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  }, [all]);
  const [tab, setTab] = useState("All");
  const [i, setI] = useState(0);
  const [swaps, setSwaps] = useState(0);
  const list = tab === "All" ? all : all.filter((p) => p.category_name === tab);
  if (all.length < 4 || list.length < 1) return null;
  const n = list.length;
  const at = (k: number) => list[((i + k) % n + n) % n];
  const p = at(0);
  const go = (d: number) => { setI((v) => (v + d + n) % n); setSwaps((v) => v + 1); };
  const side = (ks: number[]) => ks.filter((k) => n > Math.abs(k)).map((k) => ({ k, item: at(k) }));

  return (
    <div className="lt-stage flex flex-col bg-[radial-gradient(120%_100%_at_50%_0%,#f0c48a,#c98b4a_55%,#8a5426)]">
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[2%] select-none text-center font-serif text-[22vw] leading-none tracking-[-.03em] text-white/25 md:text-[15vw]">LARK</span>
      {tabs.length > 1 && (
        <div role="tablist" className="relative z-10 mx-auto mt-4 flex gap-1 rounded-full bg-white/80 p-1 backdrop-blur">
          {["All", ...tabs].map((t) => <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => { setTab(t); setI(0); setSwaps((v) => v + 1); }} className={`rounded-full px-4 py-1.5 text-[10px] uppercase tracking-[.14em] transition ${tab === t ? "bg-black text-white" : "text-black/70"}`}>{t}</button>)}
        </div>
      )}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center gap-2 px-2 sm:gap-6 sm:px-8">
        <button type="button" aria-label="Previous piece" onClick={() => go(-1)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/85 shadow-lg"><ChevronLeft size={18} /></button>
        <div className="hidden items-center gap-3 md:flex">
          {side([-2, -1]).map(({ k, item }) => (
            <button key={k} type="button" onClick={() => go(k)} aria-label={sentenceCase(item.name)} className="w-24 rounded-xl border border-white/50 bg-white/30 p-2 backdrop-blur transition hover:bg-white/50 lg:w-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(item) || ""} alt="" draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply" />
              <span className="mt-1 block truncate text-center text-[9px] uppercase tracking-[.1em] text-white">{formatPrice(Number(item.price))}</span>
            </button>
          ))}
        </div>
        <div className="relative h-[min(46vh,340px)] w-[min(60vw,320px)] overflow-hidden md:h-full md:max-h-[360px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={`${p.id}-${swaps}`} src={leadImage(p) || ""} alt={sentenceCase(p.name)} draggable={false} className="vs-scan h-full w-full object-contain mix-blend-multiply drop-shadow-[0_24px_24px_rgba(40,20,0,.35)]" />
          <span key={`l-${swaps}`} aria-hidden="true" className="vs-scanline" />
        </div>
        <div className="hidden items-center gap-3 md:flex">
          {side([1, 2]).map(({ k, item }) => (
            <button key={k} type="button" onClick={() => go(k)} aria-label={sentenceCase(item.name)} className="w-24 rounded-xl border border-white/50 bg-white/30 p-2 backdrop-blur transition hover:bg-white/50 lg:w-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(item) || ""} alt="" draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply" />
              <span className="mt-1 block truncate text-center text-[9px] uppercase tracking-[.1em] text-white">{formatPrice(Number(item.price))}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next piece" onClick={() => go(1)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/85 shadow-lg"><ChevronRight size={18} /></button>
      </div>
      <div className="relative z-10 mx-auto mb-3 w-[min(94%,560px)] rounded-2xl border border-white/50 bg-white/85 px-4 pb-4 pt-2 shadow-xl backdrop-blur">
        <div className="flex items-baseline justify-between gap-3"><p className="truncate text-sm font-semibold">{sentenceCase(p.name)}</p><p className="text-sm tabular-nums">{formatPrice(Number(p.price))}</p></div>
        <div className="-mt-1"><QuickBuy key={`${p.id}`} product={p} /></div>
      </div>
    </div>
  );
}
