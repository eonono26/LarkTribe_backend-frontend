"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { X } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";

/**
 * AnnouncementBar — the dark ticker strip above the main header, matching
 * the Stitch design: currency indicator on the left (desktop), a centered
 * promo message, and quick links + dismiss on the right (desktop). Kept
 * intentionally simple on mobile (message only) so it doesn't compete with
 * the hamburger/search/logo row beneath it.
 *
 * Content comes from the API, nothing is hard-coded: the message is the live
 * "Strip"-style campaign created in Admin → Promotions, and the code on the left is
 * the featured coupon (one call: GET /promotions/top-bar/). With neither, the bar does not render.
 */
type BarData = Awaited<ReturnType<typeof api.topBar>>;
const CACHE_KEY = "lt_topbar_v1";
const TTL_MS = 5 * 60 * 1000;

function readCache(): BarData | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { t, d } = JSON.parse(raw) as { t: number; d: BarData };
    return Date.now() - t < TTL_MS ? d : null;
  } catch { return null; }
}
export default function AnnouncementBar() {
  const [dismissed, setDismissed] = useState(false);
  const { currencyCode, formatPrice } = useLocalization();
  const [data, setData] = useState<BarData | null>(null);

  useEffect(() => {
    const cached = readCache();
    if (cached) { setData(cached); return; }
    let off = false;
    api.topBar()
      .then((d) => {
        if (off) return;
        setData(d);
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d })); } catch { /* private mode */ }
      })
      .catch(() => { /* no bar if the API is unreachable */ });
    return () => { off = true; };
  }, []);

  if (dismissed) return null;
  const { strip, coupon } = data ?? { strip: null, coupon: null };

  return (
    <div className="bg-white text-stone-700 border-b border-stone-200 px-4 py-1 font-sans">
      <div className="mx-auto flex min-h-7 max-w-screen-2xl items-center justify-center gap-3 text-[10px] sm:text-[11px]">
        <p className="min-w-0 flex-1 truncate text-center tracking-wide">
          {strip ? (
            <>
              {strip.title}{strip.description && <> · {strip.description}</>}
              {coupon && <> · {coupon.percent_off ? `${coupon.percent_off}% off` : coupon.amount_off ? `${formatPrice(Number(coupon.amount_off))} off` : ""} with {coupon.code}</>}
            </>
          ) : coupon ? (
            <>A little something for your next order: {coupon.percent_off ? `${coupon.percent_off}% off` : coupon.amount_off ? `${formatPrice(Number(coupon.amount_off))} off` : "special savings"} · Code {coupon.code}</>
          ) : (
            <>Discover the LarkTribe experience on the app.</>
          )}
        </p>
        <Link href="/download" className="shrink-0 border border-stone-900 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-stone-900 transition hover:bg-stone-900 hover:text-white">
          Open the app
        </Link>
        <button aria-label="Dismiss announcement" onClick={() => setDismissed(true)} className="shrink-0 text-stone-400 hover:text-black">
          <X className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
