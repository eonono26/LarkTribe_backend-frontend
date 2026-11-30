"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "./media";

export interface Story { id: string; label: string; href: string; products: ProductListItem[] }

const SLIDE_MS = 5000;

/** Shopify-style story circles → full-screen product stories. */
export default function StoryBar({ stories }: { stories: Story[] }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const list = stories.filter((s) => s.products.length > 0);
  if (list.length === 0) return null;
  return (
    <>
      <div className="stories" role="list" aria-label="Stories">
        {list.map((s, i) => {
          const src = leadImage(s.products[0]);
          return (
            <button key={s.id} role="listitem" type="button" className={`story ${seen[s.id] ? "seen" : ""}`} onClick={() => setOpenIdx(i)}>
              <span className="story-ring"><span className="story-img">{src && /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt="" loading={i < 5 ? "eager" : "lazy"} decoding="async" />}</span></span>
              <span className="story-label">{s.label}</span>
            </button>
          );
        })}
      </div>
      {openIdx !== null && (
        <Viewer stories={list} start={openIdx} onSeen={(id) => setSeen((p) => ({ ...p, [id]: true }))} onClose={() => setOpenIdx(null)} />
      )}
    </>
  );
}

function Viewer({ stories, start, onSeen, onClose }: { stories: Story[]; start: number; onSeen: (id: string) => void; onClose: () => void }) {
  const { formatPrice } = useLocalization();
  const [si, setSi] = useState(start);
  const [pi, setPi] = useState(0);
  const [paused, setPaused] = useState(false);
  const bar = useRef<HTMLSpanElement>(null);
  const story = stories[si];
  const items = story.products.slice(0, 6);
  const p = items[pi];

  const next = useCallback(() => {
    if (pi < items.length - 1) setPi(pi + 1);
    else { onSeen(story.id); if (si < stories.length - 1) { setSi(si + 1); setPi(0); } else onClose(); }
  }, [pi, items.length, si, stories.length, story.id, onSeen, onClose]);
  const prev = () => { if (pi > 0) setPi(pi - 1); else if (si > 0) { setSi(si - 1); setPi(0); } };

  // progress timer (rAF so pause-on-hold works)
  useEffect(() => {
    let raf = 0, t = performance.now(), el = 0;
    const loop = (now: number) => {
      if (!paused) el += now - t;
      t = now;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, el / SLIDE_MS)})`;
      if (el >= SLIDE_MS) { next(); return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [si, pi, paused, next]);

  useEffect(() => {
    const prevOv = document.body.style.overflow; document.body.style.overflow = "hidden";
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); if (e.key === "ArrowRight") next(); if (e.key === "ArrowLeft") prev(); };
    window.addEventListener("keydown", key);
    return () => { document.body.style.overflow = prevOv; window.removeEventListener("keydown", key); };
  });

  // preload the next image
  useEffect(() => { const n = items[pi + 1]; const s = n && leadImage(n); if (s) { const im = new Image(); im.src = s; } }, [items, pi]);

  const y0 = useRef(0);
  const src = leadImage(p);
  return (
    <div className="story-view" role="dialog" aria-modal="true" aria-label={story.label}
      onPointerDown={(e) => { y0.current = e.clientY; setPaused(true); }}
      onPointerUp={(e) => { setPaused(false); if (e.clientY - y0.current > 90) onClose(); }}
      onPointerCancel={() => setPaused(false)}>
      <div className="story-frame">
        <div className="story-bars">{items.map((_, i) => (
          <span key={i}><span ref={i === pi ? bar : undefined} style={{ transform: `scaleX(${i < pi ? 1 : 0})` }} /></span>
        ))}</div>
        <div className="story-top"><span>{story.label}</span><button type="button" aria-label="Close" onClick={onClose}><X size={20} /></button></div>
        {src && /* eslint-disable-next-line @next/next/no-img-element */ <img key={p.id} src={src} alt={sentenceCase(p.name)} className="story-photo" draggable={false} />}
        <button type="button" aria-label="Previous" className="story-tap l" onClick={(e) => { e.stopPropagation(); prev(); }} />
        <button type="button" aria-label="Next" className="story-tap r" onClick={(e) => { e.stopPropagation(); next(); }} />
        <div className="story-foot">
          <p>{sentenceCase(p.name)}</p>
          <p className="opacity-80">{formatPrice(Number(p.price))}</p>
          <Link href={`/product/${p.slug}`} onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>Shop this piece</Link>
        </div>
      </div>
    </div>
  );
}
