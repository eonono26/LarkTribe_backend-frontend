"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import Hanger from "./Hanger";
import QuickBuy from "./QuickBuy";

/** Made for the thumb: a strip of colours on top, a swipe rail of hanging pieces, choose a size, done. */
export default function ColourSwipe({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const items = useMemo(() => products.filter((p) => Boolean(leadImage(p))).slice(0, 10), [products]);
  const [active, setActive] = useState(0);
  const [detail, setDetail] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el || !el.children.length) return;
    const first = el.children[0] as HTMLElement;
    const step = first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0);
    setActive(Math.max(0, Math.min(items.length - 1, Math.round(el.scrollLeft / step))));
  }, [items.length]);

  useEffect(() => {
    const el = strip.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [active]);

  const jump = (k: number) => {
    const el = rail.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement;
    el.scrollTo({ left: k * (first.offsetWidth + (parseFloat(getComputedStyle(el).columnGap) || 0)), behavior: "smooth" });
  };
  if (items.length < 4) return null;
  const p = items[active];

  return (
    <div className="lt-stage flex items-stretch justify-center bg-[linear-gradient(180deg,#f3f1ec,#e7e3da)] p-3 sm:p-5">
      <div className="relative flex w-full max-w-[520px] flex-col overflow-hidden rounded-[28px] border border-black/10 bg-white shadow-[0_24px_60px_rgba(0,0,0,.14)]">
        {detail ? (
          <div key={p.id} className="vs-rise flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-5 pb-5 pt-3">
            <button type="button" onClick={() => setDetail(false)} className="mr-auto inline-flex items-center gap-1 text-[10px] uppercase tracking-[.18em]"><ArrowLeft size={14} /> Back</button>
            <div className="vs-swing mt-2 flex flex-col items-center"><Hanger className="-mb-2 h-7 w-12" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={leadImage(p) || ""} alt={sentenceCase(p.name)} draggable={false} className="h-[min(34vh,260px)] object-contain mix-blend-multiply" />
            </div>
            <h3 className="mt-2 text-center text-base font-black uppercase tracking-[-.01em]">{sentenceCase(p.name)}</h3>
            <p className="text-sm tabular-nums">{formatPrice(Number(p.price))}</p>
            <QuickBuy key={`q-${p.id}`} product={p} />
          </div>
        ) : (
          <>
            <div ref={strip} className="flex gap-3 overflow-x-auto px-4 pb-2 pt-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Pieces">
              {items.map((item, k) => (
                <button key={item.id} type="button" role="tab" aria-selected={k === active} onClick={() => jump(k)} className="flex w-14 shrink-0 flex-col items-center gap-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={leadImage(item) || ""} alt="" draggable={false} className={`h-11 w-11 rounded-full bg-[#f1efea] object-contain p-1 transition ${k === active ? "ring-2 ring-black ring-offset-2" : "opacity-70"}`} />
                  <span className="line-clamp-1 w-full text-center text-[8px] uppercase tracking-[.06em]">{sentenceCase(item.name).split(" ")[0]}</span>
                </button>
              ))}
            </div>
            <div className="relative mt-1 min-h-0 flex-1">
              <div aria-hidden="true" className="absolute inset-x-0 top-[3%] h-px bg-black/25" />
              <div ref={rail} onScroll={measure} className="flex h-full snap-x snap-mandatory items-start gap-3 overflow-x-auto px-[28%] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {items.map((item, k) => (
                  <button key={item.id} type="button" aria-label={sentenceCase(item.name)} onClick={() => (k === active ? setDetail(true) : jump(k))} className={`flex w-[44%] shrink-0 snap-center flex-col items-center transition duration-300 ${k === active ? "scale-100 opacity-100" : "scale-90 opacity-50"}`}>
                    <Hanger className="-mb-2 h-6 w-10" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={leadImage(item) || ""} alt="" draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply" />
                  </button>
                ))}
              </div>
            </div>
            <div className="px-5 pb-5 text-center">
              <h3 className="text-base font-black uppercase tracking-[-.01em]">{sentenceCase(p.name)}</h3>
              <p className="text-sm tabular-nums text-[#55525a]">{formatPrice(Number(p.price))}</p>
              <button type="button" onClick={() => setDetail(true)} className="mt-3 flex min-h-12 w-full items-center justify-between rounded-full bg-black px-6 text-[11px] font-medium uppercase tracking-[.18em] text-white">Choose size <ArrowRight size={16} /></button>
              <p className="mt-2 text-[9px] uppercase tracking-[.18em] text-[#77747d]">Swipe to browse</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
