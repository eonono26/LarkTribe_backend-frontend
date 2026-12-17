"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface HeroSlide {
  id: string;
  image: string | null;
  title: string;
  href: string;
  mediaType?: "image" | "video";
}

export default function HeroSlider({ slides, interval = 6000 }: { slides: HeroSlide[]; interval?: number }) {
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
      className="lt-home-hero"
      aria-roledescription="carousel"
      aria-label="Featured LarkTribe collections"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      onTouchStart={(event) => {
        touchStart.current = event.touches[0]?.clientX ?? null;
        setPaused(true);
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        if (start !== null && end !== undefined && Math.abs(end - start) > 45) go(active + (end < start ? 1 : -1));
        touchStart.current = null;
        setPaused(false);
      }}
    >
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          aria-hidden={index !== active}
          className={`lt-home-hero-slide${index === active ? " is-active" : ""}`}
        >
          <Link href={slide.href || "/shop"} aria-label={slide.title} tabIndex={index === active ? 0 : -1} className="lt-home-hero-link">
            {slide.image ? slide.mediaType === "video" ? (
              <video src={slide.image} autoPlay muted loop playsInline preload={index === 0 ? "auto" : "metadata"} className="lt-home-hero-media" aria-label={slide.title} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.image} alt="" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
            ) : <span className="lt-home-hero-placeholder" aria-hidden="true" />}
          </Link>
        </div>
      ))}

      {count > 1 && (
        <>
          <>
            <button className="lt-home-hero-arrow lt-home-hero-arrow-prev" type="button" aria-label="Previous collection" onClick={() => go(active - 1)}><ChevronLeft size={18} /></button>
            <button className="lt-home-hero-arrow lt-home-hero-arrow-next" type="button" aria-label="Next collection" onClick={() => go(active + 1)}><ChevronRight size={18} /></button>
          </>
        </>
      )}
    </section>
  );
}
