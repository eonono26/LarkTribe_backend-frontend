"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { API_BASE_URL } from "@/lib/config";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import ModelViewer from "@/components/ModelViewer";

function glb(p: ProductListItem): string | null {
  return p.model_glb_url || p.model_3d_url || p.ar_assets?.find((asset) => asset.model_glb_url)?.model_glb_url || null;
}

function usdz(p: ProductListItem): string | null {
  return p.model_usdz_url || p.model_3d_ios_url || p.ar_assets?.find((asset) => asset.model_usdz_url)?.model_usdz_url || null;
}

function img(p: ProductListItem): string | null {
  const u = p.image_url || p.image;
  if (!u) return null;
  return /^https?:/.test(u) ? u : `${API_BASE_URL}${u.startsWith("/") ? "" : "/"}${u}`;
}

type MV = HTMLElement & { cameraOrbit: string; getCameraOrbit: () => { theta: number; phi: number; radius: number }; activateAR: () => void; canActivateAR: boolean; zoom: (n: number) => void };

const LIGHTS = [
  { id: "gallery", label: "Gallery Glow", exposure: 1, shadow: 0.6 },
  { id: "natural", label: "Natural Sun", exposure: 1.5, shadow: 0.35 },
  { id: "spot", label: "Spotlight", exposure: 0.7, shadow: 1.4 },
] as const;

/**
 * Immersive atelier stage from the Stitch home / showroom designs.
 * Renders ONLY a real generated GLB; the lighting presets, rotate buttons,
 * inspect and AR controls all drive the <model-viewer> element.
 */
export default function ShowroomStage({ products, enterHref }: { products: ProductListItem[]; enterHref?: string }) {
  const list = products.filter((p) => glb(p));
  const [i, setI] = useState(0);
  const [light, setLight] = useState<(typeof LIGHTS)[number]>(LIGHTS[0]);
  const ref = useRef<HTMLElement | null>(null);
  if (list.length === 0) return null;
  const cur = list[Math.min(i, list.length - 1)];
  const mv = () => ref.current as MV | null;

  const rotate = (deg: number) => {
    const el = mv(); if (!el) return;
    const o = el.getCameraOrbit();
    el.cameraOrbit = `${(o.theta * 180) / Math.PI + deg}deg ${(o.phi * 180) / Math.PI}deg ${o.radius}m`;
  };
  const inspect = () => { const el = mv(); if (el) el.zoom(2); };
  const ar = () => mv()?.activateAR();

  return (
    <>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-space-lg gap-space-md">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-[0.3em] text-primary-fixed-dim">Immersive Atelier</span>
          <h2 className="font-display-lg text-headline-lg-mobile md:text-headline-lg tracking-tight text-on-primary mt-space-xs">THE COLLECTION, IN THE ROUND</h2>
          <p className="font-body-lg text-body-lg text-secondary-fixed max-w-xl font-light mt-space-xs">Drag to spin</p>
        </div>
        <div className="flex flex-wrap items-center gap-space-xs bg-tertiary-container p-1.5 self-start lg:self-auto">
          {LIGHTS.map((l) => (
            <button key={l.id} type="button" onClick={() => setLight(l)}
              className={`px-space-md py-space-xs font-label-sm text-label-sm uppercase tracking-wider transition-all ${light.id === l.id ? "bg-surface-container-lowest text-primary" : "text-secondary-fixed hover:text-on-primary"}`}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative w-full h-[620px] md:h-[720px] bg-tertiary-container overflow-hidden group">
        <ModelViewer key={cur.id} viewerRef={ref} glbUrl={glb(cur)} usdzUrl={usdz(cur)} poster={img(cur)}
          alt={sentenceCase(cur.name)} className="absolute inset-0 flex flex-col" showHint={false} hideArButton
          exposure={light.exposure} shadowIntensity={light.shadow} loading="lazy" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-80 h-80 rounded-full border border-on-primary/10 animate-spin" style={{ animationDuration: "40s" }} />
          <div className="absolute w-[440px] h-[440px] rounded-full border border-on-primary/5" />
        </div>
        <div className="absolute bottom-0 inset-x-0 p-space-md md:p-space-lg flex flex-col sm:flex-row items-center justify-between gap-space-md bg-gradient-to-t from-primary via-primary/80 to-transparent">
          <div className="flex items-center gap-space-md text-on-primary font-label-sm text-label-sm uppercase tracking-widest">
            <button type="button" onClick={() => rotate(-45)} className="flex items-center gap-1 hover:text-primary-fixed-dim transition-colors">
              <span className="material-symbols-outlined text-[18px]">rotate_left</span><span>Rotate −45°</span>
            </button>
            <span className="text-on-primary/40">•</span>
            <button type="button" onClick={() => rotate(45)} className="flex items-center gap-1 hover:text-primary-fixed-dim transition-colors">
              <span className="material-symbols-outlined text-[18px]">rotate_right</span><span>Rotate +45°</span>
            </button>
            <span className="text-on-primary/40">•</span>
            <button type="button" onClick={inspect} className="hidden md:flex items-center gap-1 hover:text-primary-fixed-dim transition-colors">
              <span className="material-symbols-outlined text-[18px]">zoom_in</span><span>Inspect</span>
            </button>
          </div>
          <div className="flex items-center gap-space-sm">
            <button type="button" onClick={ar} className="px-space-md py-space-sm bg-surface-container-highest/20 hover:bg-surface-container-highest/30 text-on-primary font-label-md text-label-md uppercase tracking-wider backdrop-blur-md transition-colors flex items-center gap-space-xs">
              <span className="material-symbols-outlined text-[18px]">view_in_ar</span><span>View in AR</span>
            </button>
            {enterHref && (
              <Link href={enterHref} className="px-space-lg py-space-sm bg-on-primary text-primary font-label-md text-label-md uppercase tracking-[0.2em] hover:bg-secondary-fixed transition-colors">Enter Full Showroom</Link>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-space-md mt-space-md text-on-primary">
        <Link href={`/product/${cur.slug}`} className="font-body-md text-body-md hover:underline underline-offset-4">{sentenceCase(cur.name)}</Link>
        {list.length > 1 && (
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {list.map((p, idx) => (
              <button key={p.id} type="button" onClick={() => setI(idx)}
                className={`px-space-md py-space-xs font-label-sm text-label-sm uppercase tracking-wider border ${idx === i ? "bg-on-primary text-primary border-on-primary" : "border-on-primary/25 text-on-primary"}`}>
                {sentenceCase(p.name)}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
