"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "@/components/rail/media";

const TakeOffPanel = dynamic(() => import("@/components/rail/TakeOffPanel"), { ssr: false });

const norm = (deg: number) => ((deg % 360) + 540) % 360 - 180;

/** Pieces ride a slow ring. Drag to spin, tap the one in front to shop it, tap a colour to try it. */
export default function RingRunway({ products, word = "TRIBE" }: { products: ProductListItem[]; word?: string }) {
  const { formatPrice } = useLocalization();
  const pieces = products.filter((p) => Boolean(leadImage(p))).slice(0, 7);
  const n = pieces.length;
  const [angle, setAngle] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const [tint, setTint] = useState<Record<string, string>>({});
  const [inView, setInView] = useState(false);
  const target = useRef(0);
  const current = useRef(0);
  const hold = useRef(false);
  const resumeAt = useRef(0);
  const drag = useRef<{ x: number; t: number; moved: boolean } | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "100px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (n < 2 || !inView) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    let raf = 0;
    const frame = () => {
      if (!hold.current && !document.hidden && Date.now() > resumeAt.current) target.current -= 0.14;
      current.current += (target.current - current.current) * 0.09;
      setAngle(current.current);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [n, inView]);

  const step = 360 / n;
  const pause = useCallback(() => { resumeAt.current = Date.now() + 3500; }, []);
  const spinTo = useCallback((k: number) => {
    target.current = angle + norm(-k * step - angle);
    pause();
  }, [angle, pause, step]);
  if (n < 2) return null;
  const front = Math.round(-angle / step);
  const frontIdx = ((front % n) + n) % n;
  const p = pieces[frontIdx];
  const colors = p.colors?.filter((c) => p.color_images?.[c]) ?? [];

  return (
    <div className="lt-stage flex flex-col justify-center bg-[radial-gradient(90%_80%_at_50%_30%,#f6efe3,#ece3d2)] px-4 pb-6 pt-4 sm:px-8">
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[8%] select-none text-center font-serif text-[34vw] leading-none tracking-[-.04em] text-[#b88a4a]/[.13] md:text-[24vw]">{word}</span>
      <div
        ref={stage}
        className="relative mx-auto h-[300px] w-full max-w-[1100px] cursor-grab touch-pan-y select-none active:cursor-grabbing sm:h-[330px] md:h-[360px]"
        role="group" aria-label="Spinning ring of pieces"
        onPointerDown={(e) => { drag.current = { x: e.clientX, t: target.current, moved: false }; hold.current = true; }}
        onPointerMove={(e) => {
          const d = drag.current; if (!d) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 6) d.moved = true;
          target.current = d.t + dx * 0.35;
        }}
        onPointerUp={() => { hold.current = false; pause(); window.setTimeout(() => { drag.current = null; }, 0); }}
        onPointerLeave={() => { if (drag.current) { hold.current = false; pause(); drag.current = null; } }}
        onDragStart={(e) => e.preventDefault()}
      >
        {pieces.map((item, k) => {
          const a = norm(angle + k * step);
          const rad = (a * Math.PI) / 180;
          const depth = (Math.cos(rad) + 1) / 2;
          const isFront = k === frontIdx;
          const src = (tint[String(item.id)] && item.color_images?.[tint[String(item.id)]]) || leadImage(item);
          return (
            <button
              key={item.id} type="button" tabIndex={isFront ? 0 : -1}
              aria-label={isFront ? `Shop ${sentenceCase(item.name)}` : `Show ${sentenceCase(item.name)}`}
              onClick={() => { if (drag.current?.moved) return; if (isFront) setOpen(item); else spinTo(k); }}
              className="absolute left-1/2 top-1/2 w-[46%] max-w-[330px] will-change-transform sm:w-[34%]"
              style={{ transform: `translate(-50%,-50%) translateX(${Math.sin(rad) * 112}%) translateY(${-Math.cos(rad) * 5}%) scale(${0.5 + depth * 0.5})`, opacity: 0.25 + depth * 0.75, zIndex: Math.round(depth * 100), filter: isFront ? "none" : `blur(${(1 - depth) * 1.6}px)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src || ""} alt={isFront ? sentenceCase(item.name) : ""} draggable={false} className="aspect-[3/4] w-full object-contain mix-blend-multiply" />
            </button>
          );
        })}
      </div>
      <div className="relative mx-auto -mt-2 flex max-w-xl flex-col items-center text-center">
        <h3 className="font-serif text-2xl text-[#2a241b] sm:text-3xl">{sentenceCase(p.name)}</h3>
        <p className="mt-1 text-sm tabular-nums text-[#6d6254]">{formatPrice(Number(p.price))}</p>
        {colors.length > 1 && (
          <div className="mt-3 flex items-center gap-2" role="group" aria-label="Colours">
            {colors.map((c) => (
              <button key={c} type="button" aria-label={c} aria-pressed={(tint[String(p.id)] || colors[0]) === c} onClick={() => { setTint((t) => ({ ...t, [String(p.id)]: c })); pause(); }}
                className={`h-6 w-6 rounded-full border border-black/20 ${(tint[String(p.id)] || colors[0]) === c ? "ring-2 ring-[#2a241b] ring-offset-2 ring-offset-[#efe6d6]" : ""}`} style={{ background: c.toLowerCase().replace(/\s+/g, "") }} />
            ))}
          </div>
        )}
        <div className="mt-5 flex items-center gap-3">
          <button type="button" aria-label="Previous piece" onClick={() => spinTo(frontIdx + 1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white/70"><ChevronLeft size={18} /></button>
          <button type="button" onClick={() => setOpen(p)} className="inline-flex min-h-11 items-center bg-[#2a241b] px-7 text-[11px] font-medium uppercase tracking-[.18em] text-white transition hover:bg-black">Shop this piece</button>
          <button type="button" aria-label="Next piece" onClick={() => spinTo(frontIdx - 1)} className="grid h-10 w-10 place-items-center rounded-full border border-black/20 bg-white/70"><ChevronRight size={18} /></button>
        </div>
      </div>
      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
