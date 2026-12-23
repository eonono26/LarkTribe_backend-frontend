"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { useBagAdd } from "./useBagAdd";

export type Look = { id: number; title: string; image_url: string; alt: string; who: "her" | "him" | "them"; products: ProductListItem[] };

function LookItem({ product }: { product: ProductListItem }) {
  const { formatPrice } = useLocalization();
  const bag = useBagAdd(product, true);
  const [message, setMessage] = useState("");
  const add = async (size?: string) => {
    setMessage("");
    const added = await bag.add(size);
    if (added) setMessage("Added to bag");
  };
  return (
    <article className="min-w-0 border-b border-black/10 pb-4">
      <Link href={`/product/${product.slug}`} className="block aspect-[4/5] overflow-hidden bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={product.image_url || product.image || product.images?.[0]?.image || ""} alt={sentenceCase(product.name)} loading="lazy" className="h-full w-full object-contain" />
      </Link>
      <p className="mt-3 line-clamp-2 min-h-[2.5em] text-[11px] uppercase leading-snug">{sentenceCase(product.name)}</p>
      <p className="mt-1 text-xs tabular-nums">{formatPrice(Number(product.price))}</p>
      {bag.needsSize && (
        <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label={`Sizes for ${product.name}`}>
          {bag.sizes.map((size) => (
            <button key={size.size} type="button" disabled={!size.inStock} aria-pressed={bag.size === size.size}
              onClick={() => bag.setSize(size.size)}
              className={`min-w-7 border px-2 py-1 text-[10px] ${bag.size === size.size ? "border-black bg-black text-white" : "border-black/25"} disabled:opacity-30`}>
              {size.size}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => void add(bag.needsSize ? bag.size || undefined : undefined)}
        disabled={!bag.detail || bag.state === "busy" || (bag.needsSize && !bag.size)}
        className="mt-3 min-h-9 w-full bg-black px-3 text-[10px] uppercase tracking-[.15em] text-white disabled:opacity-40">
        {bag.state === "busy" ? "Adding…" : bag.state === "added" || message ? "Added ✓" : "Add to bag"}
      </button>
      {bag.err && <p role="alert" className="mt-2 text-[10px] text-red-700">{bag.err}</p>}
    </article>
  );
}

/** A single editorial look with shoppable products; no duplicated or blurred model layers. */
export default function LookStage({ looks }: { looks: Look[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (looks.length < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % looks.length), 7000);
    return () => window.clearInterval(timer);
  }, [looks.length]);
  if (!looks.length) return null;
  const look = looks[index];
  const move = (direction: number) => setIndex((current) => (current + direction + looks.length) % looks.length);
  return (
    <section className="grid min-w-0 gap-5 bg-[#f4f2ee] p-4 sm:p-6 lg:grid-cols-[1.15fr_1fr] lg:gap-8 lg:p-8" aria-label="Shop the look">
      <div className="relative flex min-h-[20rem] items-center justify-center overflow-hidden bg-[#f8f7f4] sm:min-h-[28rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={look.image_url} alt={look.alt || look.title} className="absolute inset-0 h-full w-full object-contain" />
        {looks.length > 1 && (
          <div className="absolute bottom-3 left-3 flex gap-2">
            <button type="button" aria-label="Previous look" onClick={() => move(-1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/90"><ChevronLeft size={17} /></button>
            <button type="button" aria-label="Next look" onClick={() => move(1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/90"><ChevronRight size={17} /></button>
          </div>
        )}
        <span className="absolute bottom-4 right-4 bg-white/90 px-3 py-1 text-[9px] uppercase tracking-[.16em]">{look.title}</span>
      </div>
      <div className="flex min-w-0 flex-col justify-center">
        <p className="mb-4 text-[10px] uppercase tracking-[.2em] text-[#777]">Shop the look</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {look.products.slice(0,3).map((product) => <LookItem key={product.id} product={product} />)}
        </div>
      </div>
    </section>
  );
}
