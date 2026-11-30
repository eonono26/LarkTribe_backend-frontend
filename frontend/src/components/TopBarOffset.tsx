"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import AnnouncementBar from "@/components/AnnouncementBar";

/**
 * Shows your AnnouncementBar (API-driven) above the header. The bar scrolls
 * away with the page; the fixed header reads --bar-offset so it slides up to the
 * top of the screen as the bar leaves (and follows it if the bar is dismissed).
 */
export default function TopBarOffset() {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname() || "/";
  const hidden = /^\/(vendor|driver)/.test(pathname);

  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (hidden || !el) { root.style.setProperty("--bar-offset", "0px"); return; }
    let raf = 0;
    const set = () => { raf = 0; root.style.setProperty("--bar-offset", `${Math.max(0, el.offsetHeight - window.scrollY)}px`); };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(set); };
    set();
    window.addEventListener("scroll", onScroll, { passive: true });
    const ro = new ResizeObserver(set); ro.observe(el); // also fires when the bar is dismissed
    return () => { window.removeEventListener("scroll", onScroll); ro.disconnect(); cancelAnimationFrame(raf); root.style.setProperty("--bar-offset", "0px"); };
  }, [hidden]);

  if (hidden) return null;
  return <div ref={ref}><AnnouncementBar /></div>;
}
