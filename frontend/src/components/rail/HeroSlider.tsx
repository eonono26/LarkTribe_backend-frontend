"use client";

import Link from "next/link";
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
          <Link href={slide.href || "/shop"} tabIndex={index === active ? 0 : -1} className="lt-home-hero-link">
            {slide.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={slide.image} alt="" loading={index === 0 ? "eager" : "lazy"} fetchPriority={index === 0 ? "high" : "auto"} decoding="async" />
            ) : <span className="lt-home-hero-placeholder" aria-hidden="true" />}
            <span className="lt-home-hero-shade" aria-hidden="true" />
            <span className="lt-home-hero-copy">
              <span className="lt-eyebrow">LarkTribe · New season</span>
              <span className="lt-home-hero-title">{slide.title}</span>
              {slide.description && <span className="lt-home-hero-description">{slide.description}</span>}
              <span className="lt-home-hero-cta">{slide.cta || "Discover the edit"} <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        </div>
      ))}

      {count > 1 && (
        <>
          <div className="lt-home-hero-controls">
            <button type="button" aria-label="Previous collection" onClick={() => go(active - 1)}><ChevronLeft size={18} /></button>
            <button type="button" aria-label="Next collection" onClick={() => go(active + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className="lt-home-hero-dots" aria-label="Choose a collection">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Show collection ${index + 1}: ${slide.title}`}
                aria-current={index === active ? "true" : undefined}
                onClick={() => go(index)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
