"use client";
import { useCallback, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
interface Props { children: ReactNode; className?: string; railClassName?: string; label?: string; }
export default function HorizontalScrollRail({ children, className = "", railClassName = "", label = "Scroll products" }: Props) {
  const rail = useRef<HTMLDivElement>(null);
  const scroll = useCallback((direction: number) => {
    const el = rail.current;
    if (el) el.scrollBy({ left: direction * Math.max(280, el.clientWidth * .78), behavior: "smooth" });
  }, []);
  return <div className={`lt-horizontal-scroller ${className}`}>
    <div ref={rail} className={railClassName} aria-label={label} onWheel={(event) => {
      const el = rail.current;
      if (el && Math.abs(event.deltaY) > Math.abs(event.deltaX) && el.scrollWidth > el.clientWidth) {
        event.preventDefault();
        el.scrollLeft += event.deltaY;
      }
    }}>{children}</div>
    <div className="lt-horizontal-controls" aria-label={label + " controls"}>
      <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left"><ChevronLeft size={18}/></button>
      <button type="button" onClick={() => scroll(1)} aria-label="Scroll right"><ChevronRight size={18}/></button>
    </div>
  </div>;
}
