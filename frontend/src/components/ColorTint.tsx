"use client";

import type { CSSProperties } from "react";
import { cssColorOf } from "@/lib/colors";

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255) as [number, number, number];
}

/** Resolve any CSS colour string (names, rgb(), hsl()) to a hex the filter can use. */
function toHex(name: string): string {
  const raw = cssColorOf(name);
  if (/^#[0-9a-f]{3,6}$/i.test(raw)) return raw.length === 4 ? "#" + raw.slice(1).split("").map((c) => c + c).join("") : raw.toLowerCase();
  if (typeof document !== "undefined") {
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) { ctx.fillStyle = "#e7e5e4"; ctx.fillStyle = raw; const v = ctx.fillStyle; if (/^#/.test(v)) return v.toLowerCase(); }
  }
  return "#8c8f94";
}

export const tintId = (hex: string) => `lt-${hex.replace("#", "")}`;

/** CSS for an <img>/<Image> to wear the tint. Pass the colour NAME (or null for "as uploaded"). */
export function tintStyle(color: string | null | undefined): CSSProperties | undefined {
  if (!color) return undefined;
  return { filter: `url(#${tintId(toHex(color))})` };
}

/**
 * Hidden SVG filter that recolours a product photo from ONE upload:
 * photo -> luminance (shading/folds kept) -> mapped onto the chosen colour,
 * while white studio backgrounds stay white. No server work, no extra uploads,
 * no CORS needed, and it runs on the GPU so swapping colours is instant.
 */
export function TintDefs({ color }: { color: string | null | undefined }) {
  if (!color) return null;
  const hex = toHex(color);
  const c = rgb(hex) ?? [0.55, 0.56, 0.58];
  // luminance (after lift) -> colour, 7 evenly spaced stops; top end fades to white.
  const stops = (v: number) => [
    v * 0.3, v * 0.72, v, v + (1 - v) * 0.1, v + (1 - v) * 0.3, v + (1 - v) * 0.7, 1,
  ].map((x) => Math.min(1, Math.max(0, x)).toFixed(3)).join(" ");
  return (
    <svg aria-hidden width="0" height="0" style={{ position: "absolute" }} focusable="false">
      <filter id={tintId(hex)} colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix type="saturate" values="0" />
        {/* lift very dark garments (e.g. black) so the new colour reads clearly */}
        <feComponentTransfer>
          <feFuncR type="gamma" amplitude="1" exponent="0.55" offset="0" />
          <feFuncG type="gamma" amplitude="1" exponent="0.55" offset="0" />
          <feFuncB type="gamma" amplitude="1" exponent="0.55" offset="0" />
        </feComponentTransfer>
        <feComponentTransfer>
          <feFuncR type="table" tableValues={stops(c[0])} />
          <feFuncG type="table" tableValues={stops(c[1])} />
          <feFuncB type="table" tableValues={stops(c[2])} />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

/** Same rule as `tintFor`, for product cards that only know colour names + a colour→photo map. */
export function cardTint(
  colors: string[],
  images: { color: string }[],
  colorImages: Record<string, string> | undefined,
  selected: string | undefined | null
): string | null {
  if (!selected || images.length === 0 && !colorImages) return null;
  const eq = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  if (images.some((i) => i.color && eq(i.color, selected))) return null;
  if (colorImages && Object.keys(colorImages).some((k) => eq(k, selected) && colorImages[k])) return null;
  const anyTagged = images.some((i) => !!i.color) || (colorImages && Object.keys(colorImages).length > 0);
  if (!anyTagged && (!colors[0] || eq(colors[0], selected))) return null;
  return selected;
}
