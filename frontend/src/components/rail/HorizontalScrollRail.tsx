"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props { children: ReactNode; className?: string; railClassName?: string; label?: string; autoScroll?: boolean; }

/** A swipeable row. Vertical wheel scrolls the page as usual; arrows appear on desktop when there is more to see. */
export default function HorizontalScrollRail({ children, className = "", railClassName = "", label = "Scroll products", autoScroll = false }: Props) {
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

  useEffect(() => {
    if (!autoScroll) return;
    const el = rail.current;
    if (!el) return;
    let paused = false;
    const pause = () => { paused = true; };
    const resume = () => { paused = false; };
    el.addEventListener("pointerenter", pause);
    el.addEventListener("pointerleave", resume);
    el.addEventListener("focusin", pause);
    el.addEventListener("focusout", resume);
    el.addEventListener("touchstart", pause, { passive: true });
    el.addEventListener("touchend", resume, { passive: true });
    const timer = window.setInterval(() => {
      if (paused || !el.isConnected || el.scrollWidth <= el.clientWidth + 4) return;
      const max = el.scrollWidth - el.clientWidth;
      if (el.scrollLeft >= max - 8) el.scrollTo({ left: 0, behavior: "smooth" });
      else el.scrollBy({ left: Math.max(180, el.clientWidth * 0.72), behavior: "smooth" });
    }, 4500);
    return () => {
      window.clearInterval(timer);
      el.removeEventListener("pointerenter", pause);
      el.removeEventListener("pointerleave", resume);
      el.removeEventListener("focusin", pause);
      el.removeEventListener("focusout", resume);
      el.removeEventListener("touchstart", pause);
      el.removeEventListener("touchend", resume);
    };
  }, [autoScroll]);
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
