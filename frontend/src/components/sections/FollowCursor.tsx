"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

/** The round red cursor that says VIEW or ADD over anything marked data-cursor. */
export default function FollowCursor({ zone }: { zone: RefObject<HTMLElement | null> }) {
  const dot = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState("");

  useEffect(() => {
    const el = zone.current;
    const d = dot.current;
    if (!el || !d || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, seen = false;
    const loop = () => {
      x += (tx - x) * 0.22; y += (ty - y) * 0.22;
      d.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      raf = requestAnimationFrame(loop);
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!seen) { x = tx; y = ty; seen = true; }
      setLabel((e.target as HTMLElement).closest("[data-cursor]")?.getAttribute("data-cursor") || "");
    };
    const leave = () => setLabel("");
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [zone]);

  return (
    <div ref={dot} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-40">
      <span className={`grid h-14 w-14 place-items-center rounded-full bg-[#8c1d2c] text-[9px] font-medium uppercase tracking-[.14em] text-white transition duration-200 ${label ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>{label}</span>
    </div>
  );
}
