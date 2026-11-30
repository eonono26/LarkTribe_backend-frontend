"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Horizontal rail. Arrows fade in on hover (desktop) and stay visible on touch. */
export default function Rail({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  const arrow = "rail-arrow absolute top-[38%] -translate-y-1/2 z-10 w-10 h-10 bg-white/95 border hair flex items-center justify-center hover:bg-[var(--color-ink)] hover:text-white transition-colors";
  return (
    <div className="rail-wrap relative" role="region" aria-label={label}>
      <button type="button" aria-label="Previous" onClick={() => scroll(-1)} className={`${arrow} left-2`}>
        <ChevronLeft size={18} strokeWidth={1.25} />
      </button>
      <div ref={ref} className="rail">{children}</div>
      <button type="button" aria-label="Next" onClick={() => scroll(1)} className={`${arrow} right-2`}>
        <ChevronRight size={18} strokeWidth={1.25} />
      </button>
    </div>
  );
}
