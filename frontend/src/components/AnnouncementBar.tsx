"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";

export default function AnnouncementBar() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <div className="lt-announcement-bar border-b border-stone-200 bg-white">
      <div className="lt-announcement-inner mx-auto flex min-h-9 max-w-[1800px] items-center justify-between gap-4">
        <p className="lt-announcement-offer flex shrink-0 items-center gap-2 text-[10px] uppercase tracking-[.12em] text-stone-700">
          <span className="text-stone-500">Use code</span>
          <strong className="font-bold tracking-[.16em] text-stone-950">WELCOME10</strong>
          <span className="font-semibold text-stone-700">5% OFF</span>
        </p>
        <p className="lt-announcement-message min-w-0 flex-1 text-center text-[10px] uppercase tracking-[.12em] text-stone-600">
          A little something for your next order
        </p>
        <div className="flex shrink-0 items-center gap-3">
          <Link href="/shop" className="border-b border-stone-400 pb-0.5 text-[9px] font-semibold uppercase tracking-[.12em] text-stone-800 transition hover:border-stone-900">Shop now</Link>
          <button aria-label="Dismiss announcement" onClick={() => setDismissed(true)} className="text-stone-500 hover:text-stone-900">
            <X className="h-3.5 w-3.5" strokeWidth={1.8} />
          </button>
        </div>
      </div>
    </div>
  );
}
