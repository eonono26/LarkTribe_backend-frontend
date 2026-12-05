"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "./media";

const TakeOffPanel = dynamic(() => import("./TakeOffPanel"), { ssr: false });

type RailPiece = {
  product: ProductListItem;
  front: string;
  side: string | null;
};

function makePiece(product: ProductListItem): RailPiece | null {
  const images = product.images || [];
  // The catalogue photos for this rail are FRONT + BACK. Match the two
  // views within the same colour so hovering always reveals the real front.
  const frontImage = images.find((image) => image.view === "front" && image.is_primary)
    || images.find((image) => image.view === "front" && !image.color)
    || images.find((image) => image.view === "front");
  const colour = (frontImage?.color || "").trim().toLocaleLowerCase();
  const backImage = images.find((image) =>
    image.view === "back" && (image.color || "").trim().toLocaleLowerCase() === colour
  ) || images.find((image) => image.view === "back" && !image.color)
    || images.find((image) => image.view === "back");
  const fallback = leadImage(product);
  const front = abs(frontImage?.image) || fallback;
  if (!front) return null;
  return {
    product,
    front,
    side: backImage ? abs(backImage.image) : null,
  };
}

function Hanger({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 54 43" aria-hidden="true" className={`relative z-10 h-[43px] w-[54px] overflow-visible transition-transform duration-500 ${active ? "rotate-[-2deg]" : ""}`}>
      <path d="M27 14 C27 9 27 6 27 4 C27 1 31 0 33 3 C35 6 32 9 29 11" fill="none" stroke="#77736c" strokeWidth="1.45" strokeLinecap="round" />
      <path d="M27 14 C21 18 10 25 4 30 C1 33 3 36 7 36 H47 C51 36 53 33 50 30 C44 25 33 18 27 14Z" fill="#d9c5a9" stroke="#9d8668" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}

function SwingTag({ product }: { product: ProductListItem }) {
  const sale = Boolean(product.compare_at_price && Number(product.compare_at_price) > Number(product.price));
  return (
    <span className="absolute right-2 top-[54px] z-20 flex min-w-[62px] flex-col items-center border border-[#d8d2c8] bg-[#fbfaf7] px-2 py-1 text-center shadow-[0_2px_5px_rgba(0,0,0,.06)]">
      {sale && <span className="text-[8px] uppercase tracking-[.13em] text-[#a34d39]">Sale</span>}
      <span className="text-[9px] font-medium tracking-[.03em] text-[#292722]">KSh {Number(product.price).toLocaleString("en-KE", { maximumFractionDigits: 0 })}</span>
      <span className="absolute -top-[13px] left-1/2 h-[13px] w-px -translate-x-1/2 bg-[#b8b0a4]" />
    </span>
  );
}

export default function HangingRail({ products }: { products: ProductListItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const [paused, setPaused] = useState(false);
  const [activePiece, setActivePiece] = useState<string | null>(null);
  const userPausedUntil = useRef(0);
  const pieces = useMemo(() => products.map(makePiece).filter((piece): piece is RailPiece => Boolean(piece)), [products]);

  const move = useCallback((direction: -1 | 1) => {
    const el = track.current;
    if (!el) return;
    const first = el.querySelector<HTMLElement>("[data-rail-piece]");
    const step = first ? first.getBoundingClientRect().width + 20 : 250;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
    userPausedUntil.current = Date.now() + 9000;
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el || pieces.length < 2) return;
    const id = window.setInterval(() => {
      if (paused || Date.now() < userPausedUntil.current || document.hidden) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 12;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + Math.max(200, el.clientWidth * 0.3), behavior: "smooth" });
    }, 7000);
    return () => window.clearInterval(id);
  }, [pieces.length, paused]);

  if (!pieces.length) return null;

  return (
    <section aria-label="Shop the collection on the hanging rail" className="relative w-full">
      <div
        ref={track}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => { setPaused(false); setActivePiece(null); }}
        onTouchStart={() => { userPausedUntil.current = Date.now() + 9000; }}
        onWheel={() => { userPausedUntil.current = Date.now() + 9000; }}
      >
        <span aria-hidden="true" className="pointer-events-none absolute left-0 right-0 top-[12px] z-0 h-[3px] rounded-full bg-gradient-to-b from-[#e9e6df] via-[#77736d] to-[#c9c4bb] shadow-[0_2px_3px_rgba(0,0,0,.13)]" />
        {pieces.map(({ product, front, side }) => {
          const active = activePiece === product.id;
          return (
            <button
              key={product.id}
              data-rail-piece
              type="button"
              onMouseEnter={() => { setActivePiece(product.id); userPausedUntil.current = Date.now() + 9000; }}
              onFocus={() => setActivePiece(product.id)}
              onBlur={() => setActivePiece(null)}
              onClick={() => { setSelected(product); setActivePiece(null); userPausedUntil.current = Date.now() + 9000; }}
              aria-label={`View ${product.name} details`}
              className="group relative flex w-[47vw] min-w-[150px] max-w-[225px] shrink-0 snap-center flex-col items-center text-left outline-none sm:w-[22vw] sm:min-w-[185px] sm:max-w-[250px] lg:w-[17vw] lg:max-w-[245px]"
            >
              <span className="relative z-10 flex h-[52px] w-full items-start justify-center">
                <Hanger active={active} />
              </span>
              <SwingTag product={product} />
              <span className="relative block h-[220px] w-full overflow-hidden sm:h-[285px] lg:h-[320px]">
                {/* Garment views are real product gallery photos assigned in catalogue admin. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={side || front}
                  alt={`${product.name} back view`}
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-contain object-top transition-[opacity,transform] duration-500 ease-out ${side && !active ? "opacity-100" : "opacity-0"} ${active ? "scale-[1.015]" : ""}`}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={front}
                  alt={`${product.name} front view`}
                  loading="lazy"
                  decoding="async"
                  className={`absolute inset-0 h-full w-full object-contain object-top transition-[opacity,transform] duration-500 ease-out ${active || !side ? "opacity-100" : "opacity-0"} ${active ? "scale-[1.015]" : ""}`}
                />
              </span>
              <span className="mt-2 line-clamp-1 text-[10px] uppercase tracking-[.11em] text-[#292722]">{product.name}</span>
              <span className="mt-1 text-[10px] text-[#77736c]">{product.category_name}</span>
              <span className="mt-2 h-px w-0 bg-black transition-all duration-300 group-hover:w-1/3 group-focus-visible:w-1/3" />
            </button>
          );
        })}
      </div>

      {pieces.length > 3 && (
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden items-center justify-between px-1 sm:flex">
          <button type="button" aria-label="Previous garments" onClick={() => move(-1)} className="pointer-events-auto grid h-9 w-9 place-items-center rounded-full border border-black/15 bg-white/95 text-black shadow-sm transition hover:bg-black hover:text-white">
            <ChevronLeft size={17} strokeWidth={1.5} />
          </button>
          <button type="button" aria-label="Next garments" onClick={() => move(1)} className="pointer-events-auto grid h-9 w-9 place-items-center rounded-full border border-black/15 bg-white/95 text-black shadow-sm transition hover:bg-black hover:text-white">
            <ChevronRight size={17} strokeWidth={1.5} />
          </button>
        </div>
      )}
      {selected && <TakeOffPanel product={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
