"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

// Typical height bands (cm) by age — a guide, not a promise; kids grow at their own pace.
const BANDS = [
  { label: "0–3 months", lo: 50, hi: 61, stage: "baby" }, { label: "3–6 months", lo: 61, hi: 67, stage: "baby" },
  { label: "6–12 months", lo: 67, hi: 76, stage: "baby" }, { label: "12–18 months", lo: 76, hi: 82, stage: "baby" },
  { label: "18–24 months", lo: 82, hi: 88, stage: "baby" }, { label: "2–3 yrs", lo: 88, hi: 96, stage: "kids" },
  { label: "3–4 yrs", lo: 96, hi: 103, stage: "kids" }, { label: "4–5 yrs", lo: 103, hi: 110, stage: "kids" },
  { label: "5–6 yrs", lo: 110, hi: 116, stage: "kids" }, { label: "6–8 yrs", lo: 116, hi: 128, stage: "kids" },
  { label: "8–10 yrs", lo: 128, hi: 140, stage: "kids" }, { label: "10–12 yrs", lo: 140, hi: 150, stage: "kids" },
  { label: "12–14 yrs", lo: 150, hi: 160, stage: "teens" }, { label: "14–16 yrs", lo: 160, hi: 170, stage: "teens" },
  { label: "16–20 yrs", lo: 170, hi: 182, stage: "teens" },
] as const;

/** "One size, a whole year": drag the ruler, see the age band and jump to it. */
export default function GrowthChart({ initialStage }: { initialStage?: "baby" | "kids" | "teens" }) {
  const start = initialStage === "baby" ? 70 : initialStage === "teens" ? 158 : 108;
  const [h, setH] = useState(start);
  const band = useMemo(() => BANDS.find((b) => h >= b.lo && h < b.hi) || BANDS[BANDS.length - 1], [h]);
  const pct = ((h - 50) / (182 - 50)) * 100;
  return (
    <section className="growth" aria-label="Find your child's size by height">
      <div>
        <p className="t-label-sm text-[var(--color-stone)]">Size by height</p>
        <h2 className="growth-title">Pick the height,<br /><em>we’ll find the fit.</em></h2>
        <p className="t-body text-[var(--color-stone)] mt-3 max-w-sm">Drag the ruler to your child’s height. Sizing runs a little roomy, so there’s a season or two of wear in every piece.</p>
        <label className="block mt-8">
          <span className="sr-only">Height in centimetres</span>
          <input type="range" min={50} max={182} value={h} onChange={(e) => setH(Number(e.target.value))} className="growth-range" aria-valuetext={`${h} centimetres`} />
        </label>
        <div className="flex items-baseline gap-4 mt-4">
          <span className="growth-num">{h}<small> cm</small></span>
          <span className="t-body">≈ {band.label}</span>
        </div>
        <Link href={`/shop?stage=${band.stage}`} className="hb hb-secondary mt-6 inline-block">Shop {band.label}</Link>
      </div>
      <div className="growth-ruler" aria-hidden>
        <div className="growth-kid" style={{ height: `${Math.max(12, pct)}%` }} />
        {[60, 80, 100, 120, 140, 160, 180].map((m) => <span key={m} style={{ bottom: `${((m - 50) / 132) * 100}%` }}>{m}</span>)}
      </div>
    </section>
  );
}
