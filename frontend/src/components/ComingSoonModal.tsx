"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const DISMISSED_KEY = "larktribe-prelaunch-explored-v1";

export default function ComingSoonModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(DISMISSED_KEY)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  const explore = () => {
    try { window.localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* storage may be disabled */ }
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="larktribe-coming-title"
      className="fixed inset-0 z-[100] grid place-items-center bg-black/75 px-5 py-8 backdrop-blur-sm"
    >
      <div className="prelaunch-card relative w-full max-w-xl overflow-hidden bg-[#f7f4ef] px-7 py-12 text-center shadow-2xl sm:px-14 sm:py-16">
        <div className="prelaunch-orbit pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#c8a77a]/40" />
        <div className="relative">
          <p className="mb-5 text-[10px] font-medium uppercase tracking-[.42em] text-[#98744d]">A new way to experience fashion</p>
          <div className="mx-auto mb-7 h-px w-14 bg-[#b68b5b]" />
          <p className="mb-3 font-serif text-sm italic tracking-wide text-[#75614e]">LarkTribe</p>
          <h2 id="larktribe-coming-title" className="font-serif text-4xl leading-tight tracking-tight text-[#171512] sm:text-6xl">
            Coming soon<span className="text-[#b68b5b]">.</span>
          </h2>
          <p className="mx-auto mt-6 max-w-sm text-sm leading-7 text-[#625c54]">
            We’re preparing a more considered way to discover, explore and experience the collection. Take a look around while we get ready.
          </p>
          <button
            type="button"
            onClick={explore}
            className="mt-9 inline-flex min-w-48 items-center justify-center gap-4 bg-[#171512] px-8 py-4 text-[10px] font-semibold uppercase tracking-[.28em] text-white transition hover:bg-[#98744d] focus:outline-none focus:ring-2 focus:ring-[#98744d] focus:ring-offset-2"
          >
            Explore <span aria-hidden="true" className="text-base">→</span>
          </button>
          <p className="mt-5 text-[9px] uppercase tracking-[.2em] text-[#91877b]">Preview the experience · Official launch coming soon</p>
          <Link href="/about" onClick={explore} className="mt-5 inline-block text-[10px] text-[#75614e] underline underline-offset-4">Discover LarkTribe</Link>
        </div>
      </div>
      <style jsx>{`
        .prelaunch-card { animation: prelaunch-in .65s cubic-bezier(.2,.8,.2,1) both; }
        .prelaunch-orbit { animation: prelaunch-rotate 28s linear infinite; }
        @keyframes prelaunch-in { from { opacity: 0; transform: translateY(18px) scale(.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes prelaunch-rotate { to { transform: translate(-50%,-50%) rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .prelaunch-card,.prelaunch-orbit { animation: none; } }
      `}</style>
    </div>
  );
}
