"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { abs, leadImage } from "./media";
import ModelViewer from "@/components/ModelViewer";
import ColorSwatch from "@/components/ColorSwatch";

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
    const visible = d > -0.5 && d < 1.5;
    return { x: (d - 0.5) * w * 0.5, y: 0, s: 1, o: visible ? 1 : 0, z: 100 - Math.round(Math.abs(d - 0.5) * 10), r: 0, vis: visible };
  }
  if (layout === "ring") {
    let dd = ((d % n) + n) % n;
    if (dd > n / 2) dd -= n;
    const a = (dd / n) * Math.PI * 2;
    const depth = (Math.cos(a) + 1) / 2;
    return { x: Math.sin(a) * w * 0.34, y: (1 - depth) * -18, s: 0.5 + 0.5 * depth, o: 0.3 + 0.7 * depth, z: Math.round(depth * 100), r: -Math.sin(a) * 12, vis: true };
  }
  const ad = Math.abs(d), sg = Math.sign(d);
  // A shallow editorial arc: centre pieces sit forward and side pieces recede gently.
  const step = w < 640 ? 0.22 : 0.205;
  const x = sg * ad * w * step;
  const curve = Math.min(ad, 3.5);
  const y = Math.pow(curve, 1.55) * (w < 640 ? 9 : 13);
  const s = Math.max(0.62, 1 - Math.min(ad, 4) * 0.095);
  const o = ad > 2 ? 0 : 1 - ad * 0.16;
  return { x, y, s, o, z: 100 - Math.round(ad * 10), r: -sg * Math.min(ad, 2) * 7, vis: ad <= 2 };
}

export default function RackCarousel({ products, layout = "rail", label = "Rail", tabs = true, hasMore, onNearEnd, autoplay = true, autoplayMs = 6500 }: Props) {
  const { formatPrice } = useLocalization();
  const [cat, setCat] = useState("All");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const [touched, setTouched] = useState(false);
  const [ready, setReady] = useState(false);
  const [ringBack, setRingBack] = useState<Record<string, boolean>>({});
  const [ringColor, setRingColor] = useState<Record<string, string>>({});


  const cats = useMemo(() => {
    const c = new Map<string, number>();
    products.forEach((p) => p.category_name && c.set(p.category_name, (c.get(p.category_name) || 0) + 1));
    return ["All", ...[...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k]) => k)];
  }, [products]);
  const list = useMemo(() => {
    const filtered = cat === "All" ? products : products.filter((p) => p.category_name === cat);
    // The Rail is a 3D-only experience; products without a published GLB are not shown.
    return layout === "rail"
      ? filtered.filter((p) => Boolean(p.model_glb_url || p.model_3d_url || p.ar_assets?.some((asset) => asset.model_glb_url)))
      : filtered;
  }, [products, cat, layout]);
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
        const railY = 10 + 48 * (1 - railProgress * railProgress);
        el.style.top = `${Math.round(railY - 5)}px`;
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

  // Drag the centred Kids-ring garment to switch between its real FRONT/BACK
  // catalogue photos. The product list API already supplies these tagged images.
  const onDown = (e: React.PointerEvent) => {
    if (layoutRef.current === "ring") {
      const targetEl = (e.target as HTMLElement).closest<HTMLElement>("[data-ring-turn]");
      const turnIndex = targetEl ? Number(targetEl.dataset.ringIndex) : -1;
      const centred = Math.round(target.current);
      const activeIndex = ((centred % nRef.current) + nRef.current) % nRef.current;
      const product = turnIndex === activeIndex ? list[activeIndex] : null;
      if (product && ringViews(product, ringColor[product.id] || product.colors?.[0] || "").back) {
        const startX = e.clientX;
        const startBack = Boolean(ringBack[product.id]);
        let didTurn = false;
        const moveTurn = (ev: PointerEvent) => {
          const dx = ev.clientX - startX;
          if (Math.abs(dx) < 5) return;
          didTurn = true;
          moved.current = true;
          if (Math.abs(dx) > 28) {
            setRingBack((old) => old[product.id] === !startBack ? old : ({ ...old, [product.id]: !startBack }));
          }
        };
        const endTurn = () => {
          window.removeEventListener("pointermove", moveTurn);
          window.removeEventListener("pointerup", endTurn);
          window.removeEventListener("pointercancel", endTurn);
          if (didTurn) {
            window.setTimeout(() => { moved.current = false; }, 220);
            lastUser.current = performance.now();
          }
        };
        window.addEventListener("pointermove", moveTurn);
        window.addEventListener("pointerup", endTurn);
        window.addEventListener("pointercancel", endTurn);
        return;
      }
    }
    if (e.pointerType !== "mouse" && layoutRef.current !== "ring") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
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
  const currentColor = current ? (ringColor[current.id] || current.colors?.[0] || "") : "";
  const { back: currentBack } = current ? ringViews(current, currentColor) : { front: undefined, back: undefined };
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
              <path d="M18 10 Q600 106 1182 10" fill="none" stroke="#e8e3da" strokeWidth="9" strokeLinecap="round" opacity=".8" />
              <path d="M18 8 Q600 104 1182 8" fill="none" stroke="url(#rail-metal)" strokeWidth="5" strokeLinecap="round" />
              <path d="M18 6 Q600 102 1182 6" fill="none" stroke="#fff" strokeWidth="1" strokeLinecap="round" opacity=".72" />
            </svg>
          </div>
        )}
        <ul className="rack-list">
          {list.map((p, i) => {
            // Render a real 3D viewer for every Rail garment with a published GLB.
            // model-viewer lazy loading fetches assets as their cards approach the viewport.
            const glbUrl = p.model_glb_url || p.model_3d_url || p.ar_assets?.find((asset) => asset.model_glb_url)?.model_glb_url || null;
            const showRailModel = layout === "rail" && !!glbUrl;
            const mountRailModel = showRailModel && Math.abs(i - active) <= 2;
            const poster = leadImage(p);
            const src = layout === "rail" ? null : poster;
            const usdzUrl = p.model_usdz_url || p.model_3d_ios_url || p.ar_assets?.find((asset) => asset.model_usdz_url)?.model_usdz_url || null;
            const selectedColor = ringColor[p.id] || p.colors?.[0] || "";
            const { front: frontShot, back: backShot } = ringViews(p, selectedColor);
            const ringImage = abs((ringBack[p.id] && backShot?.image) ? backShot.image : frontShot?.image)
              || poster;
            return (
              <li key={p.id} ref={(el) => { els.current[i] = el; }} className="rack-item" aria-hidden={i !== active}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`rack-card ${layout === "rail" && glbUrl ? "rack-rail-model-card" : ""} ${i === active ? "is-active rack-sway" : ""}`}
                  data-ring-turn={layout === "ring" ? "true" : undefined}
                  data-ring-index={layout === "ring" ? i : undefined}
                  style={layout === "rail" && glbUrl ? { height: "clamp(300px, 38vw, 480px)", paddingTop: 0 } : undefined}
                  onClick={() => onItem(i)}
                  aria-label={`${sentenceCase(p.name)}${i === active ? " — view product" : ""}`}
                >
                  {mountRailModel && (
                    <span className="rack-hanging-set" aria-label={`${p.name} on a wooden hanger`}>
                      <span className="rack-hanger" aria-hidden="true">
                        <svg viewBox="0 0 88 54" width="88" height="54" role="presentation">
                          <defs>
                            <linearGradient id={`wood-hanger-${p.id}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0" stopColor="#e4c397" />
                              <stop offset=".48" stopColor="#bd8a56" />
                              <stop offset="1" stopColor="#8b5a35" />
                            </linearGradient>
                          </defs>
                          <path d="M44 26 C44 19 44 14 44 10 C44 5 48 3 52 5 C56 7 55 12 51 14" fill="none" stroke="#766b5d" strokeWidth="2.1" strokeLinecap="round" />
                          <path d="M44 25 C36 29 21 37 7 46 C4 48 5 51 9 51 H79 C83 51 84 48 81 46 C67 37 52 29 44 25 Z" fill={`url(#wood-hanger-${p.id})`} stroke="#875a37" strokeWidth="1.15" strokeLinejoin="round" />
                          <path d="M13 47 C29 45 59 45 75 47" fill="none" stroke="#f2d8b0" strokeOpacity=".78" strokeWidth="1.1" strokeLinecap="round" />
                          <path d="M44 28 L44 32" stroke="#875a37" strokeWidth="1.4" strokeLinecap="round" />
                        </svg>
                      </span>
                      <span className="rack-3d-model" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
                        <ModelViewer
                          glbUrl={glbUrl!}
                          usdzUrl={usdzUrl}
                          alt={p.name}
                          className="absolute inset-0"
                          showHint={false}
                          autoRotate
                          rotationPerSecond="18deg"
                          hideArButton
                          transparent
                          shadowIntensity={0}
                          loading={i === active ? "eager" : "lazy"}
                          maxTextureSize={2048}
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
                  {layout === "ring" && ringImage && /* eslint-disable-next-line @next/next/no-img-element */ (
                    <img src={ringImage} alt={`${p.name} ${ringBack[p.id] ? "back" : "front"} view`} draggable={false} decoding="async" loading={i < 3 ? "eager" : "lazy"} className="rack-ring-garment" />
                  )}
                  {layout === "rail" && src && /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt="" draggable={false} decoding="async" loading={i < 3 ? "eager" : "lazy"} />}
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
        {layout === "ring" && n > 0 && <div className="rack-floor" aria-hidden />}
      </div>

      {layout === "ring" && current && (
        <div className="rack-meta">
          <div className="rack-caption" aria-live="polite">
            <span className="rack-count">{String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
            <span className="rack-name">{sentenceCase(current.name)}</span>
            <span className="rack-price">{formatPrice(Number(current.price))}</span>
            <div className="rack-ring-actions">
              {(current.colors?.length || 0) > 1 && (
                <div className="rack-ring-colours" role="group" aria-label="Available colours">
                  {current.colors.map((colour) => (
                    <ColorSwatch
                      key={colour}
                      color={colour}
                      selected={currentColor.toLowerCase() === colour.toLowerCase()}
                      size={25}
                      shape="round"
                      onClick={() => {
                        setRingColor((old) => ({ ...old, [current.id]: colour }));
                        setRingBack((old) => ({ ...old, [current.id]: false }));
                      }}
                    />
                  ))}
                </div>
              )}
              <div className="rack-ring-view-switch" role="group" aria-label="Garment view">
                <button type="button" className={!ringBack[current.id] ? "on" : ""} aria-pressed={!ringBack[current.id]} onClick={() => setRingBack((old) => ({ ...old, [current.id]: false }))}>Front</button>
                <button type="button" className={ringBack[current.id] ? "on" : ""} aria-pressed={!!ringBack[current.id]} disabled={!currentBack} onClick={() => setRingBack((old) => ({ ...old, [current.id]: true }))}>Back</button>
              </div>
              <button type="button" className="rack-take" onClick={() => setOpen(current)}>Take it off the rail</button>
            </div>
          </div>
        </div>
      )}
      {layout === "rail" && !touched && n > 1 && <p className="rack-hint">←　Drag to explore　→</p>}
      {layout === "ring" && !touched && n > 1 && <p className="rack-hint">Swipe to move around the ring · drag the centre garment to turn it · select to shop</p>}
      {n === 0 && <p className="rack-hint">Nothing on this rail yet.</p>}

      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ringViews(product: ProductListItem, color: string) {
  const images = product.images || [];
  const key = color.trim().toLowerCase();
  const exact = key ? images.filter((image) => image.color.trim().toLowerCase() === key) : [];
  const general = images.filter((image) => !image.color);
  const group = exact.length ? exact : general.length ? general : images;
  const front = group.find((image) => image.view === "front" && image.is_primary)
    || group.find((image) => image.view === "front")
    || (exact.length ? general.find((image) => image.view === "front") : undefined)
    || group.find((image) => image.is_primary);
  const back = group.find((image) => image.view === "back")
    || (exact.length ? general.find((image) => image.view === "back") : undefined);
  return { front, back };
}

function shortest(d: number, n: number) {
  let x = ((d % n) + n) % n;
  if (x > n / 2) x -= n;
  return x;
}
