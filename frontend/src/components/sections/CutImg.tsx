"use client";

import { useEffect, useState, type ImgHTMLAttributes, type Ref } from "react";
import { API_BASE_URL } from "@/lib/config";

const cache = new Map<string, Promise<string>>();

/** Product photos sit on a plain studio backdrop. Flood it away from the edges and crop to the garment. */
async function cutOut(src: string): Promise<string> {
  const img = new Image();
  img.src = src.startsWith(API_BASE_URL) || /^https:/.test(src) ? `/api/showroom-img?u=${encodeURIComponent(src)}` : src;
  await img.decode();
  const scale = Math.min(1, 700 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  const corners = [0, w - 1, (h - 1) * w, h * w - 1].map((i) => i * 4);
  // Already transparent: only needs cropping. Otherwise the corners must be a light, plain backdrop.
  const transparent = corners.every((i) => px[i + 3] < 20);
  const bg = [0, 1, 2].map((c) => corners.map((i) => px[i + c]).sort((a, b) => a - b)[2]);
  const near = (i: number, t: number) => Math.abs(px[i] - bg[0]) <= t && Math.abs(px[i + 1] - bg[1]) <= t && Math.abs(px[i + 2] - bg[2]) <= t;
  if (!transparent && (Math.min(...bg) < 200 || corners.filter((i) => near(i, 18)).length < 3)) return src;

  if (!transparent) {
    const seen = new Uint8Array(w * h);
    const stack: number[] = [];
    const push = (p: number) => { if (!seen[p] && near(p * 4, 14)) { seen[p] = 1; stack.push(p); } };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop() as number;
      const x = p % w;
      px[p * 4 + 3] = 0;
      if (x > 0) push(p - 1);
      if (x < w - 1) push(p + 1);
      if (p >= w) push(p - w);
      if (p < w * (h - 1)) push(p + w);
    }
  }

  let x0 = w, y0 = h, x1 = 0, y1 = 0, solid = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] < 20) continue;
    solid++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  // A pale garment on white can be eaten by the flood; keep the original photo then.
  if (solid < w * h * 0.04 || solid < (x1 - x0 + 1) * (y1 - y0 + 1) * 0.25) return src;
  ctx.putImageData(data, 0, 0);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext("2d")?.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return new Promise((resolve) => out.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : src), "image/png"));
}

export function useCutout(src: string): string | null {
  const [done, setDone] = useState<{ src: string; out: string } | null>(null);
  useEffect(() => {
    if (!src) return;
    let off = false;
    let job = cache.get(src);
    if (!job) { job = cutOut(src).catch(() => src); cache.set(src, job); }
    job.then((out) => { if (!off) setDone({ src, out }); });
    return () => { off = true; };
  }, [src]);
  return done?.src === src ? done.out : null;
}

type Props = ImgHTMLAttributes<HTMLImageElement> & { src: string; ref?: Ref<HTMLImageElement> };

/** An <img> of a garment with its backdrop removed. */
export default function CutImg({ src, className = "", ...rest }: Props) {
  const out = useCutout(src);
  const cut = out !== null && out !== src;
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img {...rest} src={out ?? src} className={cut ? className.replace("mix-blend-multiply", "") : className} />;
}
