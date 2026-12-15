"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface HeroSlide {
  id: string;
  image: string | null;
  title: string;
  description?: string;
  href: string;
  cta?: string;
}

/** Image-only campaign carousel with autoplay, swipe and previous/next arrows. */
export default function HeroSlider({ slides, interval = 5500 }: { slides: HeroSlide[]; showroomHref?: string; interval?: number }) {
  const count = slides.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef<number | null>(null);
  const go = useCallback((next: number) => setActive(((next % count) + count) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive((current) => (current + 1) % count);
    }, interval);
    return () => window.clearInterval(timer);
  }, [count, paused, interval]);

  if (!count) return null;

  return (
    <section
      className="relative w-full bg-white px-[var(--margin-x)]"
      aria-roledescription="carousel"
      aria-label="LarkTribe featured campaigns"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }}
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; setPaused(true); }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        if (start !== null && end !== undefined && Math.abs(end - start) > 45) go(active + (end < start ? 1 : -1));
        touchStart.current = null;
        setPaused(false);
      }}
    >
      <div className="relative w-full">
        {slides.map((slide, index) => (
          <div key={slide.id} aria-hidden={index !== active} className={(index === active ? "relative z-[1] opacity-100" : "pointer-events-none absolute inset-0 z-0 opacity-0") + " transition-opacity duration-700 ease-in-out"}>
            {slide.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.image} alt="" draggable={false} className="block h-auto w-full object-contain" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
            )}
            {/* Image-only campaign slide: no copy, overlay, or call-to-action. */}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="pointer-events-none absolute inset-0 z-20 mx-auto w-full">
          <button type="button" aria-label="Previous campaign" onClick={() => go(active - 1)} className="pointer-events-auto absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/80 bg-white/90 text-black shadow-md backdrop-blur-sm transition hover:bg-black hover:text-white sm:h-12 sm:w-12">
            <ChevronLeft size={21} strokeWidth={1.4} />
          </button>
          <button type="button" aria-label="Next campaign" onClick={() => go(active + 1)} className="pointer-events-auto absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/65 bg-black/20 text-white backdrop-blur-sm transition hover:bg-white hover:text-black sm:h-12 sm:w-12">
            <ChevronRight size={21} strokeWidth={1.4} />
          </button>
        </div>
      )}
    </section>
  );
}
