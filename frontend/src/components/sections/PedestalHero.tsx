"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Gem, Globe, ShieldCheck } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";
import QuickBuy from "./QuickBuy";

const DECOR = [
  { x: 6, y: 14, s: 46, d: 26, k: "ball" }, { x: 84, y: 10, s: 38, d: -30, k: "cube" }, { x: 90, y: 58, s: 64, d: 36, k: "ring" },
  { x: 10, y: 66, s: 56, d: -22, k: "ring" }, { x: 70, y: 82, s: 30, d: 18, k: "ball" }, { x: 24, y: 40, s: 26, d: -40, k: "cube" },
] as const;

/** A single piece floats over a marble pedestal while gold shapes drift with your pointer. */
export default function PedestalHero({ products }: { products: ProductListItem[] }) {
  const { formatPrice } = useLocalization();
  const items = products.filter((p) => Boolean(leadImage(p))).slice(0, 8);
  const [i, setI] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  if (items.length < 3) return null;
  const p = items[i];
  const go = (d: number) => setI((v) => (v + d + items.length) % items.length);
  const move = (e: React.PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    box.current?.style.setProperty("--px", String((e.clientX - r.left) / r.width - 0.5));
    box.current?.style.setProperty("--py", String((e.clientY - r.top) / r.height - 0.5));
  };

  return (
    <>
      <div ref={box} onPointerMove={move} className="lt-stage grid items-center bg-[radial-gradient(100%_90%_at_70%_20%,#f6efe2,#e4d8c3_70%,#d6c7ad)] md:grid-cols-[1fr_1.15fr]">
        <div key={p.id} className="vs-rise relative z-10 px-6 py-8 sm:px-10 lg:px-16">
          <p className="text-[10px] uppercase tracking-[.28em] text-[#8a7650]">{p.category_name}</p>
          <h3 className="mt-3 font-serif text-4xl leading-[1.05] text-[#2a2318] sm:text-5xl">{sentenceCase(p.name)}</h3>
          <p className="mt-3 text-lg tabular-nums text-[#2a2318]">{formatPrice(Number(p.price))}</p>
          <QuickBuy key={`q-${p.id}`} product={p} />
        </div>
        <div className="relative h-[360px] md:h-full">
          {DECOR.map((d, k) => (
            <span
              key={k} aria-hidden="true" className="absolute"
              style={{ left: `${d.x}%`, top: `${d.y}%`, width: d.s, height: d.s, transform: `translate(calc(var(--px,0) * ${d.d}px), calc(var(--py,0) * ${d.d}px))`, transition: "transform .4s ease-out" }}
            >
              <span
                className="vs-floaty block h-full w-full"
                style={{ animationDelay: `${k * -0.9}s`, ["--r" as string]: `${k * 25}deg`, borderRadius: d.k === "cube" ? "18%" : "50%", background: d.k === "ring" ? "transparent" : "linear-gradient(135deg,#f8e8bc,#c59a52 55%,#8a6428)", border: d.k === "ring" ? `${Math.max(5, d.s / 9)}px solid #c59a52` : undefined, boxShadow: "0 10px 24px rgba(90,60,20,.28), inset 0 2px 4px rgba(255,255,255,.55)" }}
              />
            </span>
          ))}
          <div aria-hidden="true" className="absolute bottom-[7%] left-1/2 h-[70px] w-[64%] -translate-x-1/2 rounded-[50%] bg-gradient-to-b from-white to-[#e6ddcc] shadow-[0_24px_40px_rgba(70,50,20,.28)]" />
          <div aria-hidden="true" className="absolute bottom-[3%] left-1/2 h-[60px] w-[58%] -translate-x-1/2 rounded-[50%] bg-[#d3c7b0]/70 blur-[1px]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img key={p.id} src={leadImage(p) || ""} alt={sentenceCase(p.name)} draggable={false} className="vs-floaty vs-blur-in absolute bottom-[16%] left-1/2 h-[68%] max-w-[70%] -translate-x-1/2 object-contain mix-blend-multiply drop-shadow-[0_26px_26px_rgba(60,40,10,.25)]" style={{ translate: "calc(var(--px,0) * 12px) calc(var(--py,0) * 8px)" }} />
          <div className="absolute inset-x-0 bottom-2 z-10 flex items-center justify-center gap-2">
            <button type="button" aria-label="Previous piece" onClick={() => go(-1)} className="grid h-9 w-9 place-items-center rounded-full border border-[#8a7650]/40 bg-white/70"><ChevronLeft size={16} /></button>
            {items.map((item, k) => <button key={item.id} type="button" aria-label={sentenceCase(item.name)} aria-current={k === i} onClick={() => setI(k)} className={`h-2 rounded-full transition-all ${k === i ? "w-7 bg-[#2a2318]" : "w-2 bg-[#8a7650]/50"}`} />)}
            <button type="button" aria-label="Next piece" onClick={() => go(1)} className="grid h-9 w-9 place-items-center rounded-full border border-[#8a7650]/40 bg-white/70"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-3 text-center text-[10px] uppercase tracking-[.16em] text-[#4a4132] sm:text-[11px]">
        {[[Globe, "Worldwide shipping"], [Gem, "Premium quality"], [ShieldCheck, "Secure payments"]].map(([Icon, label]) => {
          const I = Icon as typeof Globe;
          return <li key={label as string} className="flex flex-col items-center gap-2 py-2"><I size={26} strokeWidth={1.2} className="text-[#b08a45]" />{label as string}</li>;
        })}
      </ul>
    </>
  );
}
