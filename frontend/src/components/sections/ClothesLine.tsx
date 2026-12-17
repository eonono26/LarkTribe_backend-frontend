"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import CutImg from "./CutImg";
import Hanger from "./Hanger";
import QuickBuy from "./QuickBuy";

/** A line of garments sagging between two posts. Drag along it, hover to pull one forward, tap to take it down. */
export default function ClothesLine({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const items = useMemo(() => products.filter((p) => Boolean(leadImage(p))).slice(0, 14), [products]);
  const [sel, setSel] = useState<ProductListItem | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (!sel) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setSel(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [sel]);
  if (items.length < 5) return null;
  const n = items.length;
  const widthVw = Math.max(100, n * 8);

  return (
    <div className="lt-stage bg-white">
      <div
        ref={scroller} className="absolute inset-0 cursor-grab overflow-x-auto overflow-y-hidden [scrollbar-width:none] active:cursor-grabbing [&::-webkit-scrollbar]:hidden" role="list" aria-label="Pieces on the line"
        onPointerDown={(e) => { if (scroller.current) pan.current = { x: e.clientX, left: scroller.current.scrollLeft, moved: false }; }}
        onPointerMove={(e) => { const p = pan.current; if (!p || !scroller.current) return; const dx = e.clientX - p.x; if (Math.abs(dx) > 5) p.moved = true; scroller.current.scrollLeft = p.left - dx; }}
        onPointerUp={() => window.setTimeout(() => { pan.current = null; }, 0)}
        onPointerLeave={() => { pan.current = null; }}
      >
        <div className="relative h-full" style={{ width: `${widthVw}%`, minWidth: n * 118 }}>
          <svg aria-hidden="true" viewBox="0 0 1000 300" preserveAspectRatio="none" className="absolute inset-x-0 top-[26%] h-[34%] w-full">
            <path d="M0 10 Q500 150 1000 10" fill="none" stroke="#8d8a93" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
          {items.map((p, k) => {
            const t = (k + 0.5) / n;
            const sag = 26 + 34 * ((1 - t) * (1 - t) * 0.0333 + 2 * (1 - t) * t * 0.5 + t * t * 0.0333);
            const tilt = (1 - 2 * t) * -9;
            return (
              <button
                key={p.id} type="button" role="listitem" aria-label={`${sentenceCase(p.name)}, take it down`}
                onClick={() => { if (!pan.current?.moved) setSel(p); }}
                className="group absolute flex w-[clamp(150px,12vw,190px)] -translate-x-1/2 flex-col items-center outline-none transition-[transform,z-index] duration-300 hover:z-20 hover:scale-[1.28] focus-visible:z-20 focus-visible:scale-[1.28]"
                style={{ left: `${t * 100}%`, top: `${sag - 2 + (k % 3) * 0.6}%`, transformOrigin: "50% 0" }}
              >
                <span style={{ transform: `rotate(${tilt}deg)` }}><Hanger className="-mb-2 h-6 w-10" /></span>
                <CutImg src={leadImage(p) || ""} alt="" draggable={false} loading={k < 8 ? "eager" : "lazy"} className="vs-sway h-[clamp(240px,38vh,310px)] w-full object-contain object-top mix-blend-multiply" style={{ animationDelay: `${k * -0.7}s` }} />
                <span className="mt-1 text-center text-[10px] uppercase tracking-[.1em] text-[#16141a] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{formatPrice(Number(p.price))}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-4 top-7 text-center">
        <p className="text-[9px] uppercase tracking-[.24em] text-[#77747d]"><span className="font-semibold text-[#16141a]">New collection</span> · LarkTribe</p>
        <p className="mt-3 font-sans text-[clamp(28px,4vw,52px)] font-semibold leading-none tracking-[-.04em] text-[#16141a]">Layers that <span className="text-[#8d8a93]">hang right.</span></p>
      </div>
      <Link href="/shop" className="absolute bottom-6 right-5 z-10 text-[11px] font-semibold underline underline-offset-4">Shop the collection →</Link>
      <p className="pointer-events-none absolute bottom-5 left-5 font-sans text-[clamp(30px,6vw,84px)] font-black leading-[.85] tracking-[-.06em] text-[#16141a]">The Line</p>
      <p className="pointer-events-none absolute bottom-12 right-5 hidden text-right text-[9px] uppercase leading-relaxed tracking-[.16em] sm:block">Drag along the line.<br />Tap a piece to take it down.</p>
      {sel && (
        <div className="absolute inset-0 z-30 grid items-center overflow-y-auto bg-white/96 md:grid-cols-2" role="dialog" aria-label={sentenceCase(sel.name)}>
          <button type="button" onClick={() => setSel(null)} className="absolute right-4 top-4 z-10 inline-flex items-center gap-1 text-[10px] uppercase tracking-[.2em]">Hang it back <X size={12} /></button>
          <div key={sel.id} className="vs-swing flex h-[300px] flex-col items-center justify-center md:h-full">
            <Hanger wood className="h-14 w-24" />
            <CutImg src={leadImage(sel) || ""} alt={sentenceCase(sel.name)} draggable={false} className="-mt-2 h-[78%] max-w-[80%] object-contain mix-blend-multiply" />
          </div>
          <div className="vs-rise px-6 pb-8 sm:px-10">
            <h3 className="font-sans text-3xl font-black leading-none tracking-[-.04em] sm:text-5xl">{sentenceCase(sel.name)}</h3>
            <p className="mt-3 text-base tabular-nums">{formatPrice(Number(sel.price))}</p>
            <QuickBuy key={sel.id} product={sel} />
          </div>
        </div>
      )}
    </div>
  );
}
