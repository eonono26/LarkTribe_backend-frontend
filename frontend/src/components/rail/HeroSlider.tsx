"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface HeroSlide { id: string; image: string | null; title: string; description?: string; href: string; cta: string }

/** Full-bleed hero that slides on its own (pauses on hover/touch/hidden tab), with swipe, arrows and dots. */
export default function HeroSlider({ slides, interval = 5500 }: { slides: HeroSlide[]; showroomHref?: string; interval?: number }) {
  const n = slides.length;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const x0 = useRef<number | null>(null);
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    if (n < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => { if (!document.hidden) setI((c) => (c + 1) % n); }, interval);
    return () => window.clearInterval(id);
  }, [n, paused, interval, i]);

  if (n === 0) return null;
  return (
    <section className="relative w-full h-[72svh] min-h-[380px] md:h-[min(86svh,780px)] overflow-hidden bg-stone-200 -mb-px -mt-20 block leading-[0]" aria-roledescription="carousel" aria-label="Featured"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { x0.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - (x0.current ?? 0); if (Math.abs(d) > 50) go(i + (d < 0 ? 1 : -1)); x0.current = null; setPaused(false); }}>
      <div className="flex h-full will-change-transform transition-transform duration-[900ms] ease-[cubic-bezier(.65,0,.25,1)]" style={{ transform: `translate3d(-${i * 100}%,0,0)` }}>
        {slides.map((s, k) => (
          <Link key={s.id} href={s.href} tabIndex={k === i ? 0 : -1} aria-label={s.title} aria-hidden={k !== i} role="group" className="relative block w-full h-full shrink-0">
            {s.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.image} alt={s.title} draggable={false} className="absolute inset-0 w-full h-full object-cover" loading={k === 0 ? "eager" : "lazy"} fetchPriority={k === 0 ? "high" : "auto"} decoding="async" />}
          </Link>
        ))}
      </div>

      {n > 1 && (
        <>
          <button type="button" aria-label="Previous slide" onClick={() => go(i - 1)} className="hidden md:grid absolute left-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white hover:text-black transition"><ChevronLeft size={20} strokeWidth={1.25} /></button>
          <button type="button" aria-label="Next slide" onClick={() => go(i + 1)} className="hidden md:grid absolute right-5 top-1/2 -translate-y-1/2 z-20 w-11 h-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white hover:text-black transition"><ChevronRight size={20} strokeWidth={1.25} /></button>
        </>
      )}
    </section>
  );
}
