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

  if (dismissed || !data || (!data.strip && !data.coupon)) return null;
  const { strip, coupon } = data;
  const off = coupon ? (coupon.percent_off ? `${coupon.percent_off}% Off` : coupon.amount_off ? `${formatPrice(Number(coupon.amount_off))} Off` : "") : "";

  return (
    <div className="bg-stone-950 text-stone-300 text-[11px] py-2.5 page-x tracking-wider uppercase font-medium border-b border-stone-800/80 font-sans">
      <div className="w-full flex items-center justify-between gap-3">
        <div className="hidden md:flex items-center space-x-4 text-stone-400 shrink-0">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            <span>{currencyCode || "KES"}</span>
          </span>
          {coupon && (
            <>
              <span className="text-stone-700">|</span>
              <span className="tracking-normal normal-case">
                Code: <strong className="text-white font-semibold">{coupon.code}</strong>{off && <> for {off}</>}
              </span>
            </>
          )}
        </div>

        <div className="flex-1 text-center truncate px-1 sm:px-3 text-stone-200">
          {strip && (
            strip.link_url ? (
              <Link href={strip.link_url} className="hover:text-white transition">
                {strip.title}{strip.description && <> • {strip.description}</>}{strip.cta_label && <span className="underline underline-offset-2 ml-2">{strip.cta_label}</span>}
              </Link>
            ) : (
              <>{strip.title}{strip.description && <> • {strip.description}</>}</>
            )
          )}
        </div>

        <div className="hidden lg:flex items-center space-x-5 text-stone-400 shrink-0">
          <a className="hover:text-white transition" href="/contact">
            Client Services
          </a>
          <a className="hover:text-white transition" href="/delivery">
            Showrooms
          </a>
          <button
            aria-label="Dismiss announcement"
            onClick={() => setDismissed(true)}
            className="text-stone-500 hover:text-stone-300 transition"
          >
            <X className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}
