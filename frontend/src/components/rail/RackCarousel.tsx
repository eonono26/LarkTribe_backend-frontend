"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "./media";
import { useCart } from "@/lib/cart-context";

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
  // On phones, The Rail presents two full garments side by side instead of
  // compressing the desktop five-across composition into a narrow viewport.
  if (layout === "rail" && w < 640) {
    // Keep the selected garment centred and facing forward; neighbouring
    // garments sit side-on along the same rail, ready to turn as they advance.
    const visible = Math.abs(d) < 1.55;
    const depth = Math.abs(d);
    return {
      x: d * w * 0.32,
      y: depth * 7,
      s: Math.max(0.78, 1 - depth * 0.14),
      o: visible ? Math.max(0, 1 - depth * 0.34) : 0,
      z: 100 - Math.round(depth * 10),
      r: Math.max(-82, Math.min(82, d * 78)),
      vis: visible,
    };
  }
  if (layout === "ring") {
    // Every garment occupies a point on the same elliptical ring. Advancing
    // the active index moves the whole collection around the orbit.
    if (n < 2) return { x: 0, y: 0, s: 1, o: 1, z: 20, r: 0, vis: true };
    let dd = ((d % n) + n) % n;
    if (dd > n / 2) dd -= n;
    const mobile = w < 640;
    const angle = (dd / n) * Math.PI * 2;
    const depth = Math.cos(angle);
    const x = Math.sin(angle) * w * (mobile ? 0.34 : 0.36);
    const y = -depth * (mobile ? 34 : 48);
    const scale = 0.78 + ((depth + 1) / 2) * 0.22;
    return {
      x,
      y,
      s: scale,
      o: 0.72 + ((depth + 1) / 2) * 0.28,
      z: 10 + Math.round((depth + 1) * 10),
      r: Math.sin(angle) * (mobile ? -18 : -24),
      vis: true,
    };
  }
  const ad = Math.abs(d), sg = Math.sign(d);
  // A shallow editorial arc: centre pieces sit forward and side pieces recede gently.
  const step = w < 640 ? 0.22 : 0.205;
  const x = sg * ad * w * step;
  const curve = Math.min(ad, 3.5);
  const y = Math.pow(curve, 1.55) * (w < 640 ? 9 : 13);
  const s = Math.max(0.62, 1 - Math.min(ad, 4) * 0.095);
  const o = ad > 2 ? 0 : 1 - ad * 0.16;
  // Side garments are presented edge-on. As the shopper moves them to
  // the active position, the rotation eases to zero and the garment faces front.
  const railTurn = Math.max(-82, Math.min(82, d * 78));
  return { x, y, s, o, z: 100 - Math.round(ad * 10), r: railTurn, vis: ad <= 2 };
}

export default function RackCarousel({ products, layout = "rail", label = "Rail", tabs = true, hasMore, onNearEnd, autoplay = true, autoplayMs = 6500 }: Props) {
  const { formatPrice } = useLocalization();
  const { addItem } = useCart();
  const [draggingProduct, setDraggingProduct] = useState<ProductListItem | null>(null);
  const [dropMessage, setDropMessage] = useState("");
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
  const list = useMemo(() => {
    const filtered = cat === "All" ? products : products.filter((p) => p.category_name === cat);
    // Every published catalogue product with a photograph can be browsed on the rack.
    return filtered.filter((p) => Boolean(leadImage(p)));
  }, [products, cat, layout]);
  const n = list.length;

  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLLIElement | null)[]>([]);
  const pos = useRef(0), target = useRef(0), raf = useRef(0), width = useRef(1000);
  const moved = useRef(false);
  const pendingOpen = useRef<ProductListItem | null>(null);
  const hover = useRef(false), inView = useRef(true), lastUser = useRef(-1e9), openRef = useRef(false);
  const nRef = useRef(n); nRef.current = n;
  const layoutRef = useRef(layout); layoutRef.current = layout;

  const apply = useCallback(() => {
    const count = nRef.current;
    for (let i = 0; i < count; i++) {
      const el = els.current[i];
      if (!el) continue;
      const distance = i - pos.current;
      let q = place(distance, layoutRef.current, count, width.current);
      if (layoutRef.current === "rail") {
        const sideView = el.querySelector<HTMLElement>(".rack-side-view");
        const frontView = el.querySelector<HTMLElement>(".rack-front-view");
        const hasSideView = Boolean(sideView);
        const sideMix = Math.max(0, Math.min(1, (Math.abs(distance) - 0.12) / 0.72));
        if (sideView) sideView.style.opacity = String(sideMix);
        if (frontView) frontView.style.opacity = String(1 - sideMix);
        // When an actual side photograph exists, crossfade between the
        // side and front views instead of turning one flat front photo.
        if (hasSideView) q = { ...q, r: 0 };
        const mobile = width.current < 640;
        const itemWidth = mobile ? Math.min(220, Math.max(170, width.current * 0.52)) : Math.min(300, Math.max(180, width.current * 0.22));
        const maxX = Math.max(0, width.current / 2 - itemWidth / 2 - 10);
        q = { ...q, x: Math.max(-maxX, Math.min(maxX, q.x)) };
        // Follow the SVG rail's curved profile so each rope loop meets the
        // metal rod at the correct horizontal position as the carousel moves.
        const railX = 600 + (q.x / Math.max(1, width.current)) * 1200;
        const railT = Math.max(0, Math.min(1, (railX - 18) / 1164));
        // Match the exact quadratic curve drawn by the rail SVG:
        // y = 14 + 52t(1-t), with the rope loop crossing at y=18.
        const railY = 14 + 52 * railT * (1 - railT);
        el.style.top = `${(railY - 18).toFixed(2)}px`;
      }
      el.style.transform = layoutRef.current === "rail"\n        ? `translate3d(${q.x}px,${q.y}px,0) scale(${q.s})`\n        : `translate3d(${q.x}px,${q.y}px,0) scale(${q.s}) rotateY(${q.r}deg)`;
      el.style.opacity = String(Math.max(0, q.o));
      el.style.zIndex = String(q.z);
      el.style.visibility = q.vis ? "visible" : "hidden";
    }
  }, []);

  const tick = useCallback(() => {
    const diff = target.current - pos.current;
    if (Math.abs(diff) < 0.0008) { pos.current = target.current; apply(); raf.current = 0; const selected = pendingOpen.current; if (selected) { pendingOpen.current = null; setOpen(selected); } return; }
    // The Rail glides gently between garments; retain the existing Ring pace.
    pos.current += diff * (layoutRef.current === "rail" ? 0.055 : 0.16);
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
  useEffect(() => {
    // Start with five garments in view: two on the left, the third in the
    // centre, and two on the right. Autoplay and manual scrolling keep this
    // same five-across composition as the active position advances.
    const initial = layout === "rail" ? Math.min(2, Math.max(0, n - 1)) : 0;
    pos.current = initial;
    target.current = initial;
    setActive(initial);
    apply();
    setReady(true);
  }, [cat, layout, n, apply]);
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
      // Keep the first two garments to the left when the Rail autoplay loops.
      // The third garment becomes the first centred item on every new pass.
      const railLoopStart = Math.min(2, Math.max(0, count - 1));
      goTo(layoutRef.current === "rail" && cur >= count - 1 ? railLoopStart : cur + 1, true);
    }, autoplayMs);
    return () => { window.clearInterval(id); io.disconnect(); };
  }, [autoplay, autoplayMs, n, goTo]);

  const onDown = (e: React.PointerEvent) => {
    // Let native HTML drag start from a garment; empty rail space remains draggable for carousel navigation.
    if ((e.target as HTMLElement).closest("[data-rack-draggable]")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    const startX = e.clientX, startPos = pos.current, t0 = performance.now();
    let lastX = startX, lastT = t0, v = 0;
    moved.current = false;
    pendingOpen.current = null;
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
    if (i === cur) { pendingOpen.current = null; setOpen(list[i]); return; }
    pendingOpen.current = list[i];
    goTo(layout === "ring" ? Math.round(target.current) + shortest(i - cur, n) : i);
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
        {layout === "rail" && (
          <div className="rack-bar" aria-hidden="true">
            <svg viewBox="0 0 1200 64" preserveAspectRatio="none">
              <defs>
                <linearGradient id="rail-metal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#d7d1c7" />
                  <stop offset=".48" stopColor="#756e63" />
                  <stop offset="1" stopColor="#39352f" />
                </linearGradient>
              </defs>
              <path d="M18 16 Q600 42 1182 16" fill="none" stroke="#e8e3da" strokeWidth="10" strokeLinecap="round" opacity=".8" />
              <path d="M18 14 Q600 40 1182 14" fill="none" stroke="url(#rail-metal)" strokeWidth="6" strokeLinecap="round" />
              <path d="M18 12 Q600 38 1182 12" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".8" />
            </svg>
          </div>
        )}
        <ul className="rack-list">
          {list.map((p, i) => {
            const image = leadImage(p);
            return (
              <li key={p.id} ref={(el) => { els.current[i] = el; }} className="rack-item" aria-hidden={i !== active}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`rack-card ${i === active ? "is-active rack-sway" : ""}`}
                  data-rack-draggable="true"
                  draggable
                  onDragStart={(event) => { event.dataTransfer.effectAllowed = "copy"; event.dataTransfer.setData("text/plain", String(p.id)); setDraggingProduct(p); setDropMessage(""); }}
                  onDragEnd={() => setDraggingProduct(null)}
                  style={layout === "ring" ? { height: "clamp(410px, 46vw, 560px)", paddingTop: "0" } : { height: "clamp(300px, 38vw, 480px)", paddingTop: "26px" }}
                  onClick={() => onItem(i)}
                  aria-label={`${sentenceCase(p.name)}${i === active ? " — view product" : ""}`}
                >
                  {layout === "rail" && <span className="rack-rope" aria-hidden="true"><svg viewBox="0 0 48 96" width="48" height="96">
                    <path d="M24 2 C10 2 8 14 13 25 C16 32 21 36 24 36 C27 36 32 32 35 25 C40 14 38 2 24 2" fill="none" stroke="#806344" strokeWidth="4.2" strokeLinecap="round"/>
                    <path d="M24 2 C10 2 8 14 13 25 C16 32 21 36 24 36 C27 36 32 32 35 25 C40 14 38 2 24 2" fill="none" stroke="#d8c09b" strokeWidth="2.1" strokeLinecap="round"/>
                    <path d="M19 34 C17 49 13 70 12 92 M29 34 C31 49 35 70 36 92" fill="none" stroke="#806344" strokeWidth="3.8" strokeLinecap="round"/>
                    <path d="M19 34 C17 49 13 70 12 92 M29 34 C31 49 35 70 36 92" fill="none" stroke="#e2cda9" strokeWidth="1.8" strokeLinecap="round"/>
                    <path d="M18 43 L20 45 M16 53 L18 55 M14 64 L16 66 M30 43 L28 45 M32 53 L30 55 M34 64 L32 66" fill="none" stroke="#f4e6cf" strokeWidth="1" strokeLinecap="round" opacity=".9"/>
                  </svg></span>}
                  {layout === "rail" ? (
                    <>
                      {image && <img src={image} alt={sentenceCase(p.name)} draggable={false} loading={Math.abs(i-active)<=2?"eager":"lazy"} className="rack-garment-view rack-front-view" />}
                      {(() => {
                        const side = abs(p.images?.find((item) => item.view === "side")?.image);
                        return side ? <img src={side} alt="" aria-hidden="true" draggable={false} loading="lazy" className="rack-garment-view rack-side-view" /> : null;
                      })()}
                    </>
                  ) : image && <img src={image} alt={sentenceCase(p.name)} draggable={false} loading={Math.abs(i-active)<=2?"eager":"lazy"} className="rack-ring-product-image" />}
                  {layout === "ring" && (
                    <span className="rack-ring-product-meta">
                      <span className="rack-ring-product-name">{sentenceCase(p.name)}</span>
                      <span className="rack-ring-product-price">{formatPrice(Number(p.price))}</span>
                    </span>
                  )}
                  {layout === "rail" && (
                    <span className="rack-hover-meta" aria-hidden="true">
                      <span className="rack-hover-name">{sentenceCase(p.name)}</span>
                      <span className="rack-hover-price">{formatPrice(Number(p.price))}</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {layout === "rail" && n > 0 && (

        <div className="rack-rail-controls mx-auto mt-2 flex max-w-[640px] flex-col items-center gap-2 px-3">
          <div className="flex w-full items-center justify-center gap-3">
            <button type="button" aria-label="Scroll rail left" onClick={() => goTo(Math.round(target.current) - 1)} className="rack-rail-arrow grid h-11 w-11 shrink-0 place-items-center border border-[#bcb6aa] bg-white text-[#4b473f] transition hover:border-black hover:text-black">
              <ChevronLeft size={19} strokeWidth={1.5} />
            </button>
            <div
              onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = "copy"; }}
              onDrop={async (event) => {
                event.preventDefault();
                const id = event.dataTransfer.getData("text/plain");
                const product = list.find((item) => String(item.id) === id) || draggingProduct;
                setDraggingProduct(null);
                if (!product) return;
                if (product.needs_size) { setOpen(product); setDropMessage("Choose a size to add to your bag."); return; }
                try {
                  await addItem(product.id, 1, null);
                  setDropMessage("Added to bag.");
                } catch {
                  setDropMessage("Could not add item.");
                }
              }}
              aria-label="Drop a garment here to add it to your bag"
              className={`rack-rail-bag-target flex min-h-14 min-w-0 flex-1 items-center justify-center border border-dashed transition ${draggingProduct ? "border-black bg-[#e9e5dd] text-black" : "border-[#bcb6aa] bg-white/70 text-[#77736c]"}`}
            >
              <ShoppingBag size={18} strokeWidth={1.4} aria-hidden="true" />
              <span className="rack-rail-bag-label">Drop a piece to add to bag</span>
              <span className="sr-only">Drop garment to add to bag</span>
            </div>
            <button type="button" aria-label="Scroll rail right" onClick={() => goTo(Math.round(target.current) + 1)} className="rack-rail-arrow grid h-11 w-11 shrink-0 place-items-center border border-[#bcb6aa] bg-white text-[#4b473f] transition hover:border-black hover:text-black">
              <ChevronRight size={19} strokeWidth={1.5} />
            </button>
          </div>
          {dropMessage && <p role="status" className="text-xs text-[#5d594f]">{dropMessage}</p>}
        </div>
      )}
      {layout === "ring" && !touched && n > 1 && <p className="rack-hint">Swipe around the collection · select a piece to shop</p>}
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
