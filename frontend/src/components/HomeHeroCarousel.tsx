"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Campaign } from "@/lib/types";
import { mediaUrl } from "@/lib/api";

function imageUrl(value: string | null) {
  if (!value) return "";
  return value.startsWith("http://") || value.startsWith("https://") ? value : mediaUrl(value);
}

export default function HomeHeroCarousel({ campaigns }: { campaigns: Campaign[] }) {
  const slides = campaigns.filter((item) => item.active && item.image).slice(0, 5);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;
  const item = slides[active];
  const href = item.link_url || "/shop";
  const external = href.startsWith("http://") || href.startsWith("https://");

  return (
    <section id="home-hero" aria-label="Featured LarkTribe collections" className="relative isolate w-full overflow-hidden bg-[#eeeae4]">
      <div className="relative h-[min(72svh,620px)] min-h-[390px] max-h-[620px] sm:h-[min(58vw,660px)] sm:min-h-[460px] lg:h-[clamp(440px,43vw,640px)]">
        {slides.map((slide, index) => (
          <div key={slide.id} aria-hidden={index !== active} className="absolute inset-0 transition-opacity duration-700" style={{ opacity: index === active ? 1 : 0, pointerEvents: index === active ? "auto" : "none" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl(slide.image)} alt={slide.title || "LarkTribe collection"} className="absolute inset-0 h-full w-full object-cover object-center" fetchPriority={index === 0 ? "high" : "auto"} loading={index === 0 ? "eager" : "lazy"} decoding="async" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
          </div>
        ))}
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 px-5 pb-8 sm:px-9 sm:pb-10 lg:px-14 lg:pb-12">
          <div className="min-w-0 max-w-[min(78%,620px)] text-white">
            <p className="mb-2 text-[9px] uppercase tracking-[.22em] text-white/80 sm:text-[10px]">LarkTribe · The latest edit</p>
            <h1 className="line-clamp-2 text-3xl font-normal leading-[1.02] tracking-[-.035em] sm:text-5xl lg:text-6xl">{item.title}</h1>
            {item.cta_label && (
              external ? <a href={href} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-10 items-center border-b border-white pb-1 text-[9px] uppercase tracking-[.18em]">{item.cta_label}</a>
                : <Link href={href} className="mt-5 inline-flex min-h-10 items-center border-b border-white pb-1 text-[9px] uppercase tracking-[.18em]">{item.cta_label}</Link>
            )}
          </div>
          {slides.length > 1 && (
            <div className="flex shrink-0 items-center gap-2 pb-1" aria-label="Choose featured banner">
              {slides.map((slide, index) => <button key={slide.id} type="button" onClick={() => setActive(index)} aria-label={`Show banner ${index + 1}`} aria-current={index === active ? "true" : undefined} className={`h-[3px] transition-all ${index === active ? "w-8 bg-white" : "w-4 bg-white/50"}`} />)}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
