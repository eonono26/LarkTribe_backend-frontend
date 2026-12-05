"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Eye, Minus, Plus, RotateCw, ShoppingBag, X } from "lucide-react";
import { createShowroom, type InspectView, type ShowWing } from "@/components/showroom/curved-engine";
import { productImage, type StoreWing } from "@/components/showroom/data";
import TryOnButton from "@/components/TryOnButton";
import QuickViewModal from "@/components/QuickViewModal";
import { useCart } from "@/lib/cart-context";
import { useLocalization } from "@/lib/localization-context";
import { trackEvent } from "@/lib/tracking";
import { api, apiErrorMessage } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";

type Engine = ReturnType<typeof createShowroom>;

export default function ShowroomExperience({ wings }: { wings: StoreWing[] }) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const { formatPrice } = useLocalization();
  const { addItem } = useCart();
  const [selected, setSelected] = useState<ProductListItem | null>(null);
  const [loc, setLoc] = useState({ w: 0, b: 0 });
  const [progress, setProgress] = useState({ done: 0, total: 1 });
  const [hint, setHint] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<{ p: ProductListItem; x: number; y: number } | null>(null);
  const [quick, setQuick] = useState<ProductListItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [err, setErr] = useState("");
  const [view, setView] = useState<InspectView>("front");
  const [mode, setMode] = useState<"gallery" | "index">("gallery");
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [saved, setSaved] = useState<number[]>([]);
  const [about, setAbout] = useState(false);
  useEffect(() => { try { setSaved(JSON.parse(localStorage.getItem("larktribe-showroom-saved") || "[]")); } catch { setSaved([]); } }, []);
  const toggleSaved = (id: number) => setSaved((current) => { const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id]; try { localStorage.setItem("larktribe-showroom-saved", JSON.stringify(next)); } catch {} return next; });

  const byId = useMemo(() => new Map(wings.flatMap((w) => w.bays.flatMap((b) => b.products)).map((p) => [Number(p.id), p] as [number, ProductListItem])), [wings]);

  useEffect(() => {
    if (!host.current || wings.length === 0) return;
    const data: ShowWing[] = wings.map((w) => ({
      title: w.title, subtitle: w.subtitle, accent: w.accent,
      bays: w.bays.map((b) => ({
        title: b.title,
        items: b.products.map((p) => ({ id: Number(p.id), slug: p.slug, name: p.name, priceLabel: formatPrice(parseFloat(p.price) || 0), modelUrl: p.model_glb_url || p.model_3d_url || p.ar_assets?.find((a) => ["succeeded", "completed"].includes(String(a.status).toLowerCase()) && a.model_glb_url)?.model_glb_url || "" })),
      })),
    }));
    try {
      engine.current = createShowroom(host.current, data, {
        onSelect: (id) => { const p = byId.get(id); if (!p) return; setSelected(p); setView("front"); setAdded(false); setErr(""); },
        onLocation: (w, b) => setLoc({ w, b }),
        onHover: (id, x, y) => { const p = id != null ? byId.get(id) : null; setHover(p ? { p, x, y } : null); },
        onProgress: (done, total) => setProgress({ done, total }),
      });
    } catch { void Promise.resolve().then(() => setFailed(true)); }
    return () => { engine.current?.dispose(); engine.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wings]);

  // Start inspecting when a piece is picked; use its API GLB model or 360 turntable frames when available.
  useEffect(() => {
    if (!selected || !engine.current) return;
    const id = Number(selected.id);
    engine.current.inspect(id);
    let alive = true;
    api.product(selected.slug).then((d) => {
      if (!alive) return;
      const color = selected.colors?.[0] ?? "";
      const spinFrames = (d.spin_frames ?? [])
        .filter((frame) => !frame.color || frame.color === color)
        .map((frame) => frame.url);
      // ProductDetailSerializer exposes the canonical GLB field as model_glb_url.
      // The previous model_3d_url lookup was not part of the API response, so
      // generated product models silently fell back to flat photo slabs.
      const generatedAsset = (d.ar_assets || []).find((asset) => ["succeeded", "completed"].includes(String(asset.status).toLowerCase()) && asset.model_glb_url);
      const glbUrl = d.model_glb_url || d.model_3d_url || generatedAsset?.model_glb_url || null;
      const has360 = Boolean(glbUrl || spinFrames.length > 1);
      if (has360) engine.current?.inspect(id, glbUrl, spinFrames);
    }).catch(() => {});
    return () => { alive = false; };
  }, [selected]);

  const close = () => { engine.current?.closeInspect(); setSelected(null); };
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && !quick && close(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [quick]);

  const loading = progress.done < progress.total;
  const wing = wings[loc.w];

  async function add() {
    if (!selected) return;
    setAdding(true); setErr("");
    try {
      const variant = selected.colors?.length ? selected.color_variant_ids?.[selected.colors[0]] ?? null : null;
      await addItem(Number(selected.id), 1, variant);
      trackEvent("AddToCart", { id: selected.id, name: selected.name, value: parseFloat(selected.price) || 0 });
      setAdded(true);
    } catch (e) { setErr(apiErrorMessage(e, "Couldn't add this to your bag.")); } finally { setAdding(false); }
  }

  if (failed || wings.length === 0) {
    return (
      <div className="container-shell py-24 text-center">
        <p className="font-editorial text-2xl mb-2">{failed ? "Your browser can't show the 3D store." : "The store is being stocked."}</p>
        <Link href="/shop" className="text-[11px] uppercase tracking-widest underline underline-offset-4">Browse the shop instead</Link>
      </div>
    );
  }

  const canQuickAdd = selected && !selected.needs_size && (selected.colors?.length ? selected.color_variant_ids?.[selected.colors[0]] != null : true);
  const chip = "px-4 py-2 text-[10px] uppercase tracking-widest whitespace-nowrap transition";
  const views: { k: InspectView; label: string }[] = [{ k: "front", label: "Front" }, { k: "right", label: "Right" }, { k: "back", label: "Back" }, { k: "left", label: "Left" }, { k: "top", label: "Top" }];

  return (
    <div className="relative w-full h-[calc(100vh-var(--header-h,72px))] min-h-[520px] bg-[#e9dfd2] overflow-hidden select-none text-[#49303d]">
      <div className="absolute left-3 top-3 z-30 flex items-center gap-1 rounded-full bg-[#f7f1e9]/95 p-1 shadow-md backdrop-blur">
        <button type="button" onClick={() => { setShowSavedOnly(false); setMode("gallery"); }} className={`rounded-full px-4 py-2 text-[10px] uppercase tracking-widest ${mode === "gallery" ? "bg-[#49303d] text-white" : "text-[#49303d]"}`}>Gallery</button>
        <button type="button" onClick={() => { setShowSavedOnly(false); setMode("index"); }} className={`rounded-full px-4 py-2 text-[10px] uppercase tracking-widest ${mode === "index" ? "bg-[#49303d] text-white" : "text-[#49303d]"}`}>Index</button>
      </div>
      <div className="absolute right-3 top-3 z-30 flex items-center gap-1">
        <button type="button" onClick={() => { setShowSavedOnly(true); setMode("index"); }} className="min-h-10 bg-[#f7f1e9]/95 px-3 text-[10px] uppercase tracking-widest text-[#49303d] shadow-md">Saved {saved.length}</button>
        <button type="button" onClick={() => setAbout(true)} className="min-h-10 bg-[#f7f1e9]/95 px-3 text-[10px] uppercase tracking-widest text-[#49303d] shadow-md">About the work</button>
      </div>
      {about && <div role="dialog" aria-modal="true" aria-labelledby="showroom-about-title" className="absolute inset-0 z-50 grid place-items-center bg-[#49303d]/45 p-4" onClick={() => setAbout(false)}><div className="relative max-w-lg bg-[#f7f1e9] p-7 text-[#49303d] shadow-2xl sm:p-10" onClick={(e) => e.stopPropagation()}><button type="button" onClick={() => setAbout(false)} aria-label="Close" className="absolute right-4 top-4"><X size={18}/></button><p className="text-[10px] uppercase tracking-[.22em] text-[#8b746f]">LarkTribe showroom</p><h2 id="showroom-about-title" className="mt-3 font-editorial text-3xl">A walk through the collection.</h2><p className="mt-4 text-sm leading-7 text-[#6d5960]">An immersive gallery for exploring real LarkTribe catalogue pieces. Move around the curved space, open a piece to inspect its 3D model, and save favourites to revisit them.</p></div></div>}
      {mode === "index" && <div className="absolute inset-0 z-10 overflow-y-auto bg-[#eee7dd] px-4 pb-12 pt-20 sm:px-8"><div className="mx-auto max-w-[1500px]"><div className="mb-7 flex items-end justify-between"><div><p className="text-[10px] uppercase tracking-[.24em] text-[#8b746f]">LarkTribe · Selected pieces</p><h2 className="mt-2 font-editorial text-3xl sm:text-5xl text-[#49303d]">The collection, in frame.</h2></div><span className="text-[10px] uppercase tracking-widest text-[#8b746f]">{byId.size} pieces</span></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{[...byId.values()].filter((p) => (p.image || p.image_url) && (!showSavedOnly || saved.includes(Number(p.id)))).map((p) => <article key={p.id} className="group relative bg-[#f8f4ee] p-2 shadow-sm"><button type="button" onClick={() => { setMode("gallery"); setSelected(p); engine.current?.inspect(Number(p.id)); }} className="block w-full text-left"><img src={productImage(p)} alt={p.name} loading="lazy" className="aspect-[4/5] w-full bg-[#e7ded2] object-contain transition-transform duration-500 group-hover:scale-[1.02]" /><span className="block px-2 pb-2 pt-3 text-[10px] uppercase tracking-wider text-[#49303d]">{p.name}</span><span className="block px-2 pb-2 text-xs text-[#8b746f]">{formatPrice(parseFloat(p.price) || 0)}</span></button><button type="button" aria-label={saved.includes(Number(p.id)) ? "Remove saved piece" : "Save piece"} onClick={() => toggleSaved(Number(p.id))} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full bg-[#f8f4ee]/95 text-lg shadow-sm">{saved.includes(Number(p.id)) ? "♥" : "♡"}</button></article>)}</div>{(byId.size === 0 || (showSavedOnly && saved.length === 0)) && <p className="py-16 text-center text-sm text-[#8b746f]">{showSavedOnly ? "You have not saved any pieces yet." : "No catalogue pieces are available yet."}</p>}</div></div>}
      <div ref={host} className={`absolute inset-0 ${mode === "index" ? "invisible" : ""}`} />

      {/* departments, in shopping order */}
      {mode === "gallery" && <div className="absolute top-16 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 max-w-[96vw]">
        <div className="flex max-w-full flex-nowrap items-center gap-1 bg-[#f7f1e9]/95 p-1.5 shadow-md backdrop-blur overflow-x-auto overscroll-x-contain">
          {wings.map((w, i) => (
            <button key={w.slug} onClick={() => { close(); engine.current?.goToWing(i); }} className={`${chip} shrink-0 ${loc.w === i ? "text-white" : "hover:bg-stone-100"}`} style={loc.w === i ? { background: "#" + w.accent.toString(16).padStart(6, "0") } : undefined}>
              {w.title}
            </button>
          ))}
        </div>
        {wing && (
          <div className="flex max-w-full flex-nowrap items-center gap-1 bg-[#f7f1e9]/90 p-1.5 shadow-md backdrop-blur overflow-x-auto overscroll-x-contain">
            {wing.bays.map((b, i) => (
              <button key={b.title} onClick={() => { close(); engine.current?.goToBay(loc.w, i); }} className={`${chip} !py-1.5 shrink-0 ${loc.b === i ? "bg-black text-white" : "hover:bg-stone-100"}`}>{b.title}</button>
            ))}
          </div>
        )}
      </div>}

      {mode === "gallery" && <Link href="/shop" className="absolute bottom-4 right-4 z-20 bg-[#f7f1e9]/95 backdrop-blur px-4 py-3 text-[10px] uppercase tracking-widest text-[#49303d] hover:bg-white shadow-md">Shop all</Link>}

      {mode === "gallery" && loading && <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 bg-white/90 px-4 py-2 text-[11px] tracking-wide shadow-sm">Loading · {Math.round((progress.done / progress.total) * 100)}%</div>}

      {mode === "gallery" && hint && !loading && !selected && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 bg-black/80 text-white px-4 py-2.5 text-[11px] text-center max-w-[calc(100vw-9rem)] sm:max-w-[90vw] shadow-lg cursor-pointer" onClick={() => setHint(false)}>
          Drag to explore · Select a piece to inspect
        </div>
      )}

      {/* Touch navigation: mobile users should not need a physical keyboard or mouse wheel. */}
      {mode === "gallery" && !selected && (
        <div className="absolute bottom-4 left-4 z-10 grid grid-cols-3 gap-1.5 rounded-lg bg-white/35 p-1.5 backdrop-blur-sm sm:hidden" aria-label="Showroom movement controls">
          <span />
          <button type="button" aria-label="Move forward" onClick={() => engine.current?.move("forward")} className="h-12 w-12 rounded-md flex items-center justify-center bg-white text-stone-900 shadow-md active:bg-stone-200 transition"><ArrowUp size={18} /></button>
          <span />
          <button type="button" aria-label="Move left" onClick={() => engine.current?.move("left")} className="h-12 w-12 rounded-md flex items-center justify-center bg-white text-stone-900 shadow-md active:bg-stone-200 transition"><ArrowLeft size={18} /></button>
          <button type="button" aria-label="Move backward" onClick={() => engine.current?.move("back")} className="h-12 w-12 rounded-md flex items-center justify-center bg-white text-stone-900 shadow-md active:bg-stone-200 transition"><ArrowDown size={18} /></button>
          <button type="button" aria-label="Move right" onClick={() => engine.current?.move("right")} className="h-12 w-12 rounded-md flex items-center justify-center bg-white text-stone-900 shadow-md active:bg-stone-200 transition"><ArrowRight size={18} /></button>
        </div>
      )}

      {/* Floating product label: live catalogue name + price */}
      {mode === "gallery" && hover && !selected && (
        <div className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-full bg-white px-3 py-2 shadow-lg text-center" style={{ left: hover.x, top: hover.y - 14 }}>
          <p className="text-[10px] normal-case tracking-normal">{hover.p.name.charAt(0).toUpperCase() + hover.p.name.slice(1).toLowerCase()}</p>
          <p className="text-sm font-medium">{formatPrice(parseFloat(hover.p.price) || 0)}</p>
        </div>
      )}

      {/* picked-up product: controls + quick view */}
      {mode === "gallery" && selected && (
        <aside className="absolute z-20 bg-white/95 backdrop-blur shadow-xl bottom-0 inset-x-0 max-h-[46vh] overflow-y-auto sm:inset-x-auto sm:right-0 sm:top-0 sm:bottom-auto sm:h-full sm:max-h-none sm:w-[330px]">
          <button onClick={close} aria-label="Close" className="absolute top-3 right-3 p-1.5 hover:bg-stone-100"><X size={16} /></button>
          <div className="p-5 sm:p-6 sm:pt-16">
            <p className="text-[10px] uppercase tracking-[0.2em] text-stone-500">{selected.category_name}</p>
            <h2 className="font-editorial text-2xl mt-1 pr-6">{selected.name.charAt(0).toUpperCase() + selected.name.slice(1).toLowerCase()}</h2>
            <p className="mt-1 text-lg">{formatPrice(parseFloat(selected.price) || 0)}</p>

            <p className="mt-5 mb-2 text-[10px] uppercase tracking-widest text-stone-500 flex items-center gap-1.5"><RotateCw size={12} /> Turn it · drag the product in any direction</p>
            <div className="grid grid-cols-3 gap-2">
              {views.map((v, i) => <button key={i} onClick={() => { setView(v.k); engine.current?.setInspectView(v.k); }} className={`min-h-10 px-2 py-2 text-[10px] uppercase tracking-wider border transition ${view === v.k ? "bg-black text-white border-black" : "border-stone-200 bg-white hover:border-stone-500"}`}>{v.label}</button>)}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => engine.current?.zoomInspect(-0.25)} aria-label="Zoom out" className="min-h-10 flex items-center justify-center gap-2 border border-stone-200 bg-white text-xs hover:border-stone-500"><Minus size={14} /> Zoom out</button>
              <button onClick={() => engine.current?.zoomInspect(0.25)} aria-label="Zoom in" className="min-h-10 flex items-center justify-center gap-2 border border-stone-200 bg-white text-xs hover:border-stone-500"><Plus size={14} /> Zoom in</button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2.5">
              <button onClick={() => setQuick(selected)} className="w-full min-h-12 px-4 py-3 border border-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black hover:text-white transition"><Eye size={14} /> Quick view · size &amp; colour</button>
              {canQuickAdd && (
                <button onClick={add} disabled={adding} className="w-full min-h-12 px-4 py-3 bg-black text-white text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-stone-800 transition disabled:opacity-60"><ShoppingBag size={14} /> {added ? "Added to bag ✓" : adding ? "Adding…" : "Add to bag"}</button>
              )}
              <TryOnButton variant="solid" product={{ id: selected.id, name: selected.name, slug: selected.slug, colors: selected.colors }} />
              <Link href={`/product/${selected.slug}`} className="flex min-h-11 items-center justify-center border border-stone-200 text-[11px] uppercase tracking-widest hover:border-black transition">View full details</Link>
              {err && <p className="text-xs text-red-700">{err}</p>}
            </div>
          </div>
        </aside>
      )}

      {quick && <QuickViewModal slug={quick.slug} onClose={() => setQuick(null)} />}
    </div>
  );
}
