"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { leadImage } from "./media";

const TakeOffPanel = dynamic(() => import("./TakeOffPanel"), { ssr: false });

export interface Look { id: string; title: string; products: ProductListItem[] }

/** "Try the look": swipe through outfits, tap a piece to pick its size and add it. */
export default function ShopTheLook({ looks }: { looks: Look[] }) {
  const { formatPrice } = useLocalization();
  const [i, setI] = useState(0);
  const [open, setOpen] = useState<ProductListItem | null>(null);
  const [lit, setLit] = useState(0);
  const valid = looks.filter((l) => l.products.length >= 2);
  if (valid.length === 0) return null;
  const look = valid[Math.min(i, valid.length - 1)];
  const total = look.products.reduce((n, p) => n + Number(p.price), 0);
  return (
    <div className="look">
      <div className="look-tabs" role="tablist">
        {valid.map((l, k) => <button key={l.id} role="tab" aria-selected={k === i} className={k === i ? "on" : ""} onClick={() => { setI(k); setLit(0); }}>{l.title}</button>)}
      </div>
      <div className="look-body">
        <div className="look-collage" style={{ gridTemplateColumns: `repeat(${Math.min(look.products.length, 3)}, 1fr)` }}>
          {look.products.slice(0, 3).map((p, k) => {
            const src = leadImage(p);
            return (
              <button key={p.id} type="button" className={`look-photo ${lit === k ? "lit" : ""}`} onMouseEnter={() => setLit(k)} onFocus={() => setLit(k)} onClick={() => setOpen(p)} aria-label={`Pick ${sentenceCase(p.name)}`}>
                {src && /* eslint-disable-next-line @next/next/no-img-element */ <img src={src} alt="" loading="lazy" decoding="async" />}
                <span className="look-pin">{k + 1}</span>
              </button>
            );
          })}
        </div>
        <ul className="look-list">
          {look.products.slice(0, 4).map((p, k) => (
            <li key={p.id} className={lit === k ? "lit" : ""} onMouseEnter={() => setLit(k)}>
              <span className="look-pin sm">{k + 1}</span>
              <span className="flex-1 min-w-0"><b className="block truncate font-normal">{sentenceCase(p.name)}</b><span className="text-[var(--color-stone)] t-small">{formatPrice(Number(p.price))}</span></span>
              <button type="button" aria-label={`Add ${sentenceCase(p.name)}`} onClick={() => setOpen(p)}>+</button>
            </li>
          ))}
          <li className="look-total"><span>The look</span><span>{formatPrice(total)}</span></li>
        </ul>
      </div>
      {open && <TakeOffPanel product={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
