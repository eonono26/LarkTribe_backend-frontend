"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "./media";

const TakeOffPanel = dynamic(() => import("./TakeOffPanel"), { ssr: false });

function Hanger() {
  return (
    <svg viewBox="0 0 92 76" aria-hidden="true" className="h-[76px] w-[92px] overflow-visible">
      <path d="M46 29 C46 20 46 14 46 10 C46 4 52 2 56 6 C59 10 55 15 51 17" fill="none" stroke="#8a8175" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M46 28 C36 34 18 46 7 55 C3 59 5 63 11 63 H81 C87 63 89 59 85 55 C74 46 56 34 46 28Z" fill="#d6b58c" stroke="#9b7651" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M13 58 C29 55 63 55 79 58" fill="none" stroke="#f3dfc5" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export default function HangingRail({ products }: { products: ProductListItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const [paused, setPaused] = useState(false);
  const userPausedUntil = useRef(0);
  const items = products.filter((p) => Boolean(leadImage(p)));

  const move = useCallback((direction: -1 | 1) => {
    const el = track.current;
    if (!el) return;
    const first = el.querySelector<HTMLElement>("[data-rail-piece]");
    const step = first ? first.getBoundingClientRect().width + 26 : 280;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
    userPausedUntil.current = Date.now() + 9000;
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || items.length < 2) return;
    const id = window.setInterval(() => {
      if (paused || Date.now() < userPausedUntil.current || document.hidden) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 12;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + Math.max(220, el.clientWidth * 0.34), behavior: "smooth" });
    }, 6500);
    return () => window.clearInterval(id);
  }, [items.length, paused]);

  if (!items.length) return null;

  return (
    <section aria-label="Shop the hanging rail" className="relative w-full">
      <div
        ref={track}
        className="relative flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pb-3 pt-1 before:pointer-events-none before:absolute before:left-0 before:right-0 before:top-[10px] before:z-0 before:h-[4px] before:rounded-full before:bg-gradient-to-b before:from-[#e4e0d8] before:via-[#777168] before:to-[#c8c2b8] before:shadow-[0_3px_5px_rgba(0,0,0,0.12)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-7"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => { userPausedUntil.current = Date.now() + 9000; }}
        onWheel={() => { userPausedUntil.current = Date.now() + 9000; }}
      >
        {items.map((product) => {
          const image = leadImage(product);
          if (!image) return null;
          return (
            <button
              key={product.id}
              data-rail-piece
              type="button"
              onClick={() => setSelected(product)}
              aria-label={`View ${product.name}`}
              className="group relative flex w-[42vw] min-w-[150px] max-w-[230px] shrink-0 snap-start flex-col items-center text-left sm:w-[21vw] sm:min-w-[190px] sm:max-w-[270px] lg:w-[17vw]"
            >
              <span className="relative z-10 flex h-[66px] w-full items-start justify-center">
                <Hanger />
              </span>
              <span className="-mt-[2px] block h-[230px] w-full overflow-hidden sm:h-[300px] lg:h-[340px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-contain object-top transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                />
              </span>
              <span className="mt-2 h-px w-0 bg-black transition-all duration-300 group-hover:w-1/3" />
            </button>
          );
        })}
      </div>

      {items.length > 3 && (
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden items-center justify-between px-1 sm:flex">
          <button type="button" aria-label="Previous garments" onClick={() => move(-1)} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-black/15 bg-white/90 text-black shadow-sm transition hover:bg-black hover:text-white">
            <ChevronLeft size={18} strokeWidth={1.5} />
          </button>
          <button type="button" aria-label="Next garments" onClick={() => move(1)} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full border border-black/15 bg-white/90 text-black shadow-sm transition hover:bg-black hover:text-white">
            <ChevronRight size={18} strokeWidth={1.5} />
          </button>
        </div>
      )}

      {selected && <TakeOffPanel product={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
