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

/** Full-bleed campaign carousel with autoplay, swipe, arrows and pagination. */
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
      className="relative h-[68svh] min-h-[430px] max-h-[780px] w-full overflow-hidden bg-[#24211f] sm:h-[74svh]"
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
      <div className="absolute inset-0">
        {slides.map((slide, index) => (
          <div key={slide.id} aria-hidden={index !== active} className={"absolute inset-0 transition-opacity duration-1000 ease-in-out " + (index === active ? "z-[1] opacity-100" : "z-0 opacity-0")}>
            {slide.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.image} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
            )}
            <span className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-black/10" />
            <div className="relative z-[1] mx-auto flex h-full max-w-[1440px] items-end px-5 pb-16 text-white sm:px-10 sm:pb-20 md:px-14">
              <div className="max-w-2xl">
                <p className="mb-4 text-[10px] uppercase tracking-[.24em] sm:text-xs">LarkTribe · The edit</p>
                <h1 className="font-serif text-4xl font-normal leading-[1.08] tracking-[-.03em] sm:text-6xl md:text-7xl">{slide.title}</h1>
                {slide.description && <p className="mt-5 max-w-xl text-sm leading-6 text-white/90 sm:text-base">{slide.description}</p>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button type="button" aria-label="Previous campaign" onClick={() => go(active - 1)} className="absolute left-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/45 bg-black/15 text-white backdrop-blur-sm transition hover:bg-white hover:text-black sm:left-6 sm:h-12 sm:w-12">
            <ChevronLeft size={21} strokeWidth={1.4} />
          </button>
          <button type="button" aria-label="Next campaign" onClick={() => go(active + 1)} className="absolute right-3 top-1/2 z-20 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/45 bg-black/15 text-white backdrop-blur-sm transition hover:bg-white hover:text-black sm:right-6 sm:h-12 sm:w-12">
            <ChevronRight size={21} strokeWidth={1.4} />
          </button>
          <div className="absolute bottom-6 right-5 z-20 flex items-center gap-2 sm:bottom-8 sm:right-10" role="group" aria-label="Choose campaign slide">
            {slides.map((slide, index) => (
              <button key={slide.id} type="button" aria-label={"Go to slide " + (index + 1)} aria-current={index === active ? "true" : undefined} onClick={() => go(index)} className={"h-[3px] transition-all duration-300 " + (index === active ? "w-9 bg-white" : "w-5 bg-white/45 hover:bg-white/80")} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
