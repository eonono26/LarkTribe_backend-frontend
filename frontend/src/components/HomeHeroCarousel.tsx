"use client";

import { useEffect, useState } from "react";
import type { Campaign } from "@/lib/types";
import { mediaUrl } from "@/lib/api";

function imageUrl(value: string | null) {
  if (!value) return "";
  return value.startsWith("http://") || value.startsWith("https://") ? value : mediaUrl(value);
}

export default function HomeHeroCarousel({ campaigns }: { campaigns: Campaign[] }) {
  // Customer-facing hero uses the campaign images only. Campaign copy and
  // call-to-action fields remain available in the admin and are not rendered here.
  const slides = campaigns.filter((item) => item.active && item.image).slice(0, 5);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;

  return (
    <section id="home-hero" aria-label="Featured LarkTribe campaign images" className="relative isolate w-full overflow-hidden bg-[#eeeae4]">
      <div className="relative h-[min(72svh,620px)] min-h-[390px] max-h-[620px] sm:h-[min(58vw,660px)] sm:min-h-[460px] lg:h-[clamp(440px,43vw,640px)]">
        {slides.map((slide, index) => {
          const image = (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl(slide.image)}
              alt={slide.title || "LarkTribe collection"}
              className="absolute inset-0 h-full w-full object-cover object-center"
              fetchPriority={index === 0 ? "high" : "auto"}
              loading={index === 0 ? "eager" : "lazy"}
              decoding="async"
            />
          );
          return (
            <div
              key={slide.id}
              aria-hidden={index !== active}
              className="absolute inset-0 transition-opacity duration-700"
              style={{ opacity: index === active ? 1 : 0, pointerEvents: index === active ? "auto" : "none" }}
            >
              {slide.link_url ? (
                <a href={slide.link_url} aria-label={slide.title || "Explore collection"} className="absolute inset-0 block">
                  {image}
                </a>
              ) : image}
            </div>
          );
        })}
      </div>
    </section>
  );
}
