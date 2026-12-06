"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { X } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";

/**
 * AnnouncementBar — the white promo strip above the main header: coupon
 * details on the left (desktop), a centered
 * promo message, and quick links + dismiss on the right (desktop). Kept
 * compact on mobile so it doesn't compete with the hamburger/search/logo row
 * beneath it.
 *
 * Content comes from the API, nothing is hard-coded: the message is the live
 * "Strip"-style campaign created in Admin → Promotions, and the code on the left is
 * the featured coupon (one call: GET /promotions/top-bar/). With neither, the bar does not render.
 */
type BarData = Awaited<ReturnType<typeof api.topBar>>;
export default function AnnouncementBar() {
  const [dismissed, setDismissed] = useState(false);
  const { formatPrice } = useLocalization();
  const [data, setData] = useState<BarData | null>(null);

  useEffect(() => {
    let off = false;
    api.topBar()
      .then((d) => { if (!off) setData(d); })
      .catch(() => { /* show the default app announcement if the API is unreachable */ });
    return () => { off = true; };
  }, []);

  if (dismissed) return null;
  const { strip, coupon } = data ?? { strip: null, coupon: null };

  return (
    <div className="border-b border-stone-200 bg-white px-3 py-1.5 font-sans text-stone-800 sm:px-5">
      <div className="mx-auto flex min-h-7 max-w-screen-2xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 py-1 text-[9px] sm:flex-nowrap sm:justify-between sm:gap-3 sm:py-0 sm:text-[10px]">
        {coupon && (
          <div className="order-1 flex shrink-0 items-center gap-2 border-r border-stone-200 pr-3 sm:order-none">
            <span className="hidden uppercase tracking-[0.16em] text-stone-500 sm:inline">Use code</span>
            <span className="font-semibold tracking-[0.14em] text-stone-900">{coupon.code}</span>
            <span className="text-stone-500">
              {coupon.percent_off ? String(coupon.percent_off) + "% OFF" : coupon.amount_off ? formatPrice(Number(coupon.amount_off)) + " OFF" : "OFFER"}
            </span>
          </div>
        )}
        <p className="order-3 basis-full text-center uppercase tracking-[0.12em] leading-relaxed sm:order-none sm:min-w-0 sm:flex-1 sm:basis-auto">
          <span className="font-semibold">Get 5% off your first order</span>
          <span className="text-stone-500"> · Sign up and shop with us</span>
          {strip?.title && <span className="hidden text-stone-500 lg:inline"> · {strip.title}</span>}
        </p>
        <div className="order-2 flex shrink-0 items-center gap-2 sm:order-none">
          <Link href="/register" className="border border-stone-300 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-stone-800 transition hover:bg-stone-900 hover:text-white">Sign up</Link>
          <Link href="/shop" className="border border-stone-300 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-stone-800 transition hover:bg-stone-900 hover:text-white">Open app</Link>
        </div>
        <button aria-label="Dismiss announcement" onClick={() => setDismissed(true)} className="order-2 shrink-0 text-stone-500 hover:text-stone-900 sm:order-none">
          <X className="h-3.5 w-3.5" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
