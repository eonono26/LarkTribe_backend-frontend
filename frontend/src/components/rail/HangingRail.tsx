"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import dynamic from "next/dynamic";
import type { ProductListItem } from "@/lib/types";
import ModelViewer from "@/components/ModelViewer";

const TakeOffPanel = dynamic(() => import("./TakeOffPanel"), { ssr: false });

type RailPiece = {
  product: ProductListItem;
  glbUrl: string;
  usdzUrl: string | null;
};

function makePiece(product: ProductListItem): RailPiece | null {
  const glbUrl = product.model_glb_url || product.model_3d_url || product.ar_assets?.find((asset) => asset.model_glb_url)?.model_glb_url;
  if (!glbUrl) return null;
  const usdzUrl = product.model_usdz_url || product.model_3d_ios_url || product.ar_assets?.find((asset) => asset.model_usdz_url)?.model_usdz_url || null;
  return { product, glbUrl, usdzUrl };
}

export default function HangingRail({ products }: { products: ProductListItem[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const [paused, setPaused] = useState(false);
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
    <section aria-label="Explore the 3D collection" className="relative w-full">
      <div
        ref={track}
        className="relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-5"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => { setPaused(false); }}
        onTouchStart={() => { userPausedUntil.current = Date.now() + 9000; }}
        onWheel={() => { userPausedUntil.current = Date.now() + 9000; }}
      >
        {pieces.map(({ product, glbUrl, usdzUrl }, index) => {
          return (
            <button
              key={product.id}
              data-rail-piece
              type="button"
              onMouseEnter={() => { userPausedUntil.current = Date.now() + 9000; }}
              onFocus={() => { userPausedUntil.current = Date.now() + 9000; }}
              onClick={() => { setSelected(product); userPausedUntil.current = Date.now() + 9000; }}
              aria-label={`View ${product.name} details`}
              className="group relative flex w-[47vw] min-w-[150px] max-w-[225px] shrink-0 snap-center flex-col items-center text-left outline-none sm:w-[22vw] sm:min-w-[185px] sm:max-w-[250px] lg:w-[17vw] lg:max-w-[245px]"
            >
              <span className="relative block h-[220px] w-full overflow-hidden bg-transparent sm:h-[285px] lg:h-[320px]">
                <ModelViewer
                  glbUrl={glbUrl}
                  usdzUrl={usdzUrl}
                  alt={product.name}
                  className="absolute inset-0"
                  showHint={false}
                  autoRotate
                  rotationPerSecond="14deg"
                  hideArButton
                  transparent
                  shadowIntensity={0}
                  loading={index < 3 ? "eager" : "lazy"}
                  maxTextureSize={2048}
                />
              </span>
              <span className="mt-2 line-clamp-1 text-[10px] uppercase tracking-[.11em] text-[#292722]">{product.name}</span>
              <span className="mt-1 text-[10px] text-[#77736c]">KSh {Number(product.price).toLocaleString("en-KE", { maximumFractionDigits: 0 })}</span>
            </button>   </button>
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
