"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props { children: ReactNode; className?: string; railClassName?: string; label?: string; }

/** A swipeable row. Vertical wheel scrolls the page as usual; arrows appear on desktop when there is more to see. */
export default function HorizontalScrollRail({ children, className = "", railClassName = "", label = "Scroll products" }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const scroll = (direction: number) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: direction * Math.max(240, el.clientWidth * 0.8), behavior: "smooth" });
  };

  return (
    <div className={`lt-horizontal-scroller ${className}`}>
      <div ref={rail} role="region" tabIndex={0} className={railClassName} aria-label={label} onScroll={measure}>{children}</div>
      <button type="button" className="lt-rail-arrow prev" onClick={() => scroll(-1)} disabled={edge.start} aria-label="Scroll left"><ChevronLeft size={20} /></button>
      <button type="button" className="lt-rail-arrow next" onClick={() => scroll(1)} disabled={edge.end} aria-label="Scroll right"><ChevronRight size={20} /></button>
    </div>
  );
}
