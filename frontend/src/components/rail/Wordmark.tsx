"use client";

import { useEffect, useRef } from "react";

/** Giant cut-out LARKTRIBE wordmark: the colour field slides as it scrolls into view. */
export default function Wordmark() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, vis = false;
    const upd = () => { raf = 0; const r = el.getBoundingClientRect(); const t = Math.min(1, Math.max(0, 1 - r.top / window.innerHeight)); el.style.setProperty("--wm-x", `${t * 100}%`); };
    const onScroll = () => { if (vis && !raf) raf = requestAnimationFrame(upd); };
    const io = new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) onScroll(); });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return <div ref={ref} className="wordmark" aria-hidden>LarkTribe</div>;
}
