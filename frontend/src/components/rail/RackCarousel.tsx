"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "./media";
import ModelViewer from "@/components/ModelViewer";

// The take-off panel (sizes, flip, add to bag) only loads when someone opens a piece.
const TakeOffPanel = dynamic(() => import("./TakeOffPanel"), { ssr: false });

type Layout = "rail" | "ring";

interface Props {
  products: ProductListItem[];
  /** "rail" = clothes on a hanging rail (adults / default). "ring" = pieces spin on a ring (kids). */
  layout?: Layout;
  label?: string;
  /** Category pills above the rail (Nike-store style). */
  tabs?: boolean;
  hasMore?: boolean;
  onNearEnd?: () => void;
  /** Slowly advances on its own; pauses on hover, touch, focus, hidden tab, off-screen or when a piece is open. */
  autoplay?: boolean;
  autoplayMs?: number;
}

function place(d: number, layout: Layout, n: number, w: number) {
  if (layout === "ring") {
    let dd = ((d % n) + n) % n;
    if (dd > n / 2) dd -= n;
    const a = (dd / n) * Math.PI * 2;
    const depth = (Math.cos(a) + 1) / 2;
    return { x: Math.sin(a) * w * 0.34, y: (1 - depth) * -18, s: 0.5 + 0.5 * depth, o: 0.3 + 0.7 * depth, z: Math.round(depth * 100), r: -Math.sin(a) * 12, vis: true };
  }
  const ad = Math.abs(d), sg = Math.sign(d);
  const step = w < 640 ? 0.52 : 0.19;
  const outerStep = w < 640 ? 0.12 : 0.055;
  const x = sg * (Math.min(ad, 1) * w * step + Math.max(ad - 1, 0) * w * outerStep);
  return { x, y: Math.min(ad, 4) * 5, s: Math.max(0.5, 1 - Math.min(ad, 4) * 0.13), o: ad > 4.5 ? 0 : 1 - Math.min(ad, 4) * 0.14, z: 100 - Math.round(ad * 10), r: -sg * Math.min(ad, 1) * 16, vis: ad < 5 };
}

export default function RackCarousel({ products, layout = "rail", label = "Rail", tabs = true, hasMore, onNearEnd, autoplay = true, autoplayMs = 3200 }: Props) {
  const { formatPrice } = useLocalization();
  const [cat, setCat] = useState("All");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const [touched, setTouched] = useState(false);
  const [ready, setReady] = useState(false);

  const cats = useMemo(() => {
    const c = new Map<string, number>();
    products.forEach((p) => p.category_name && c.set(p.category_name, (c.get(p.category_name) || 0) + 1));
    return ["All", ...[...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k)];
  }, [products]);
  const list = useMemo(() => (cat === "All" ? products : products.filter((p) => p.category_name === cat)), [products, cat]);
  const n = list.length;

  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLLIElement | null)[]>([]);
  const pos = useRef(0), target = useRef(0), raf = useRef(0), width = useRef(1000);
  const moved = useRef(false);
  const hover = useRef(false), inView = useRef(true), lastUser = useRef(-1e9), openRef = useRef(false);
  const nRef = useRef(n); nRef.current = n;
  const layoutRef = useRef(layout); layoutRef.current = layout;

  const apply = useCallback(() => {
    const count = nRef.current;
    for (let i = 0; i < count; i++) {
      const el = els.current[i];
      if (!el) continue;
      const q = place(i - pos.current, layoutRef.current, count, width.current);
      if (layoutRef.current === "rail") {
        const railProgress = Math.max(-1, Math.min(1, q.x / (width.current * 0.43)));
        const railY = 46 + 14 * (1 - railProgress * railProgress);
        el.style.top = `${Math.round(railY - 24)}px`;
      }
      el.style.transform = `translate3d(${q.x}px,${q.y}px,0) scale(${q.s}) rotateY(${q.r}deg)`;
      el.style.opacity = String(Math.max(0, q.o));
      el.style.zIndex = String(q.z);
      el.style.visibility = q.vis ? "visible" : "hidden";
    }
  }, []);

  const tick = useCallback(() => {
    const diff = target.current - pos.current;
    if (Math.abs(diff) < 0.0008) { pos.current = target.current; apply(); raf.current = 0; return; }
    pos.current += diff * 0.16;
    apply();
    raf.current = requestAnimationFrame(tick);
  }, [apply]);
  const kick = useCallback(() => { if (!raf.current) raf.current = requestAnimationFrame(tick); }, [tick]);

  const goTo = useCallback((i: number, auto = false) => {
    if (!auto) lastUser.current = performance.now();
    const count = nRef.current;
    if (!count) return;
    const t = layoutRef.current === "ring" ? i : Math.max(0, Math.min(count - 1, i));
    if (t === target.current) return;
    target.current = t;
    setActive(((t % count) + count) % count);
    setTouched(true);
    if (!auto && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(6);
    kick();
  }, [kick]);

  // size + initial placement + reset on filter change
  useEffect(() => {
    const measure = () => { width.current = stage.current?.clientWidth || 1000; apply(); };
    measure();
    const ro = new ResizeObserver(measure);
    if (stage.current) ro.observe(stage.current);
    return () => ro.disconnect();
  }, [apply, n]);
  useEffect(() => { pos.current = 0; target.current = 0; setActive(0); apply(); setReady(true); }, [cat, layout, apply]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  useEffect(() => { if (hasMore && onNearEnd && n > 0 && active >= n - 3) onNearEnd(); }, [active, n, hasMore, onNearEnd]);

  openRef.current = !!open;

  // auto-scroll: keeps the rail moving until the shopper touches it
  useEffect(() => {
    if (!autoplay || n < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = stage.current;
    const io = new IntersectionObserver(([e]) => { inView.current = e.isIntersecting; }, { threshold: 0.3 });
    if (el) io.observe(el);
    const id = window.setInterval(() => {
      if (hover.current || !inView.current || openRef.current || document.hidden) return;
      if (performance.now() - lastUser.current < 5000) return;
      const cur = Math.round(target.current);
      const count = nRef.current;
      // rail: glide back to the start after the last piece; ring: keep turning
      goTo(layoutRef.current === "rail" && cur >= count - 1 ? 0 : cur + 1, true);
    }, autoplayMs);
    return () => { window.clearInterval(id); io.disconnect(); };
  }, [autoplay, autoplayMs, n, goTo]);

  // drag
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX, startPos = pos.current, t0 = performance.now();
    let lastX = startX, lastT = t0, v = 0;
    moved.current = false;
    const step = width.current * (layoutRef.current === "ring" ? 0.2 : 0.27);
    const mv = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      if (Math.abs(dx) > 6) moved.current = true;
      if (!moved.current) return;
      const now = performance.now();
      v = (ev.clientX - lastX) / Math.max(1, now - lastT);
      lastX = ev.clientX; lastT = now;
      let p = startPos - dx / step;
      if (layoutRef.current === "rail") p = Math.max(-0.35, Math.min(nRef.current - 0.65, p));
      pos.current = p; target.current = p;
      apply();
    };
    const up = () => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (moved.current) {
        const t = Math.round(pos.current - (v * 220) / step);
        target.current = pos.current; // let goTo accept the new target
        goTo(t);
        if (target.current === pos.current) { target.current = Math.round(pos.current); kick(); }
        // Keep the click guard alive until the browser dispatches its synthetic click.
        window.setTimeout(() => { moved.current = false; }, 220);
      }
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  // horizontal wheel / trackpad swipe (vertical scroll is left alone)
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let acc = 0, last = 0;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      acc += e.deltaX;
      const now = performance.now();
      if (Math.abs(acc) > 70 && now - last > 140) { goTo(Math.round(target.current) + Math.sign(acc)); acc = 0; last = now; }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [goTo]);

  const onKey = (e: React.KeyboardEvent) => {
    const cur = Math.round(target.current);
    if (e.key === "ArrowRight") { e.preventDefault(); goTo(cur + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); goTo(cur - 1); }
    else if (e.key === "Home") goTo(0);
    else if (e.key === "End") goTo(n - 1);
    else if ((e.key === "Enter" || e.key === " ") && list[active]) { e.preventDefault(); setOpen(list[active]); }
  };

  const onItem = (i: number) => {
    if (moved.current) return;
    const cur = ((Math.round(target.current) % n) + n) % n;
    if (i === cur) setOpen(list[i]); else goTo(layout === "ring" ? Math.round(target.current) + shortest(i - cur, n) : i);
  };

  const current = list[active];
  return (
    <div className={`rack rack-${layout} ${ready ? "is-ready" : ""}`} role="region" aria-roledescription="carousel" aria-label={label}>
      {tabs && cats.length > 2 && (
        <div className="rack-tabs" role="tablist" aria-label="Filter the rail">
          {cats.map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={`rack-pill ${cat === c ? "on" : ""}`}>{c}</button>
          ))}
        </div>
      )}

      <div ref={stage} className="rack-stage" tabIndex={0} onKeyDown={onKey} onPointerDown={onDown} onPointerEnter={(e) => { if (e.pointerType === "mouse") hover.current = true; }} onPointerLeave={() => { hover.current = false; }} onFocus={() => { hover.current = true; }} onBlur={() => { hover.current = false; }} aria-live="off">
        {layout === "rail" && <div className="rack-bar" aria-hidden />}
        <ul className="rack-list">
          {list.map((p, i) => {
            // The Rail renders the live GLB model directly, with no poster/photo background.
            const src = layout === "rail" ? null : leadImage(p);
            const glbUrl = p.model_glb_url || p.model_3d_url || p.ar_assets?.find((asset) => asset.model_glb_url)?.model_glb_url || null;
            const usdzUrl = p.model_usdz_url || p.model_3d_ios_url || p.ar_assets?.find((asset) => asset.model_usdz_url)?.model_usdz_url || null;
            const itemPosition = place(i - pos.current, layout, n, width.current);
            const railProgress = Math.max(-1, Math.min(1, itemPosition.x / (width.current * 0.43)));
            const railY = 46 + 14 * (1 - railProgress * railProgress);
            return (
              <li key={p.id} ref={(el) => { els.current[i] = el; }} className="rack-item" style={layout === "rail" ? { top: `${Math.round(railY - 24)}px` } : undefined} aria-hidden={i !== active}>
                <button type="button" tabIndex={-1} className={`rack-card ${i === active ? "is-active rack-sway" : ""}`} onClick={() => onItem(i)} aria-label={`${sentenceCase(p.name)}${i === active ? " — take it off the rail" : ""}`}>
                  {layout === "rail" && glbUrl && (
                    <span className="rack-hanging-set" aria-label={p.name}>
                      <span className="rack-hanger" aria-hidden>
                        <svg viewBox="0 0 88 54" width="88" height="54" role="presentation">
                          <defs>
                            <linearGradient id={`wood-hanger-${p.id}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0" stopColor="#d8b17e" />
                              <stop offset=".48" stopColor="#b9824e" />
                              <stop offset="1" stopColor="#8f5c36" />
                            </linearGradient>
                          </defs>
                          <path d="M44 26 C44 19 44 14 44 10 C44 5 48 3 52 5 C56 7 55 12 51 14" fill="none" stroke="#766b5d" strokeWidth="2.1" strokeLinecap="round"/>
                          <path d="M44 25 C36 29 21 37 7 46 C4 48 5 51 9 51 H79 C83 51 84 48 81 46 C67 37 52 29 44 25 Z" fill={`url(#wood-hanger-${p.id})`} stroke="#875a37" strokeWidth="1.15" strokeLinejoin="round"/>
                          <path d="M13 47 C29 45 59 45 75 47" fill="none" stroke="#edcf9f" strokeOpacity=".72" strokeWidth="1.1" strokeLinecap="round"/>
                          <path d="M44 28 L44 32" stroke="#875a37" strokeWidth="1.4" strokeLinecap="round"/>
                        </svg>
                      </span>
                      <span className="rack-3d-model" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
                        <ModelViewer
                          glbUrl={glbUrl}
                          usdzUrl={usdzUrl}
                          alt={p.name}
                          className="absolute inset-0"
                          showHint={false}
                          autoRotate
                          rotationPerSecond="18deg"
                          hideArButton
                          transparent
                          shadowIntensity={0}
                        />
                      </span>
                    </span>
                  )}
                  {layout === "rail" && glbUrl && (
                    <span className="rack-hover-meta" aria-hidden="true">
                      <span className="rack-hover-name">{sentenceCase(p.name)}</span>
                      <span className="rack-hover-price">{formatPrice(Number(p.price))}</span>
                    </span>
                  )}
                  {src && /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt="" draggable={false} decoding="async" loading={i < 3 ? "eager" : "lazy"} />}
                  {layout === "ring" && (p.model_glb_url || p.model_3d_url) && (
                    <span className="absolute right-2 top-9 z-10 bg-white/95 px-2 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-espresso shadow-sm">
                      3D
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {n > 0 && <div className="rack-floor" aria-hidden />}
      </div>

      {layout === "ring" && current && (
        <div className="rack-meta">
          <div className="rack-caption" aria-live="polite">
            <span className="rack-count">{String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
            <span className="rack-name">{sentenceCase(current.name)}</span>
            <span className="rack-price">{formatPrice(Number(current.price))}</span>
            <button type="button" className="rack-take" onClick={() => setOpen(current)}>Take it off the rail</button>
          </div>
        </div>
      )}
      {layout === "rail" && !touched && n > 1 && <p className="rack-hint">←　Drag to explore　→</p>}
      {layout === "ring" && !touched && !autoplay && n > 1 && <p className="rack-hint">Drag or swipe · tap the front piece to take it off</p>}
      {n === 0 && <p className="rack-hint">Nothing on this rail yet.</p>}

      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function shortest(d: number, n: number) {
  let x = ((d % n) + n) % n;
  if (x > n / 2) x -= n;
  return x;
}
