"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { sentenceCase } from "@/lib/format";
import type { ProductListItem } from "@/lib/types";
import { useBagAdd } from "./useBagAdd";

export type Look = { id: number; title: string; image_url: string; alt: string; who: "her" | "him" | "them"; products: ProductListItem[] };

function LookItem({ product }: { product: ProductListItem }) {
  const { formatPrice } = useLocalization();
  const bag = useBagAdd(product, true);
  const [message, setMessage] = useState("");
  const image = product.image_url || product.image || product.images?.[0]?.image || "";
  const add = async () => {
    setMessage("");
    const added = await bag.add(bag.needsSize ? bag.size || undefined : undefined);
    if (added) setMessage("Added to bag");
  };

  return (
    <article className="grid min-w-0 grid-cols-[minmax(0,42%)_minmax(0,1fr)] gap-3 border-b border-[#dedbd5] py-3 first:pt-0 last:border-b-0 sm:gap-4">
      <Link href={`/product/${product.slug}`} className="block aspect-[4/5] min-w-0 overflow-hidden bg-[#f7f6f3]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={sentenceCase(product.name)} loading="lazy" className="h-full w-full object-contain p-2 transition-transform duration-500 hover:scale-[1.04]" />
      </Link>
      <div className="flex min-w-0 flex-col justify-center py-1">
        <Link href={`/product/${product.slug}`} className="line-clamp-2 text-[11px] font-medium uppercase leading-[1.5] tracking-[.04em] text-[#282722] hover:underline sm:text-xs">{sentenceCase(product.name)}</Link>
        <p className="mt-2 text-xs tabular-nums text-[#494740]">{formatPrice(Number(product.price))}</p>
        {bag.needsSize && (
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`Sizes for ${product.name}`}>
            {bag.sizes.map((size) => (
              <button key={size.size} type="button" disabled={!size.inStock} aria-pressed={bag.size === size.size}
                onClick={() => bag.setSize(size.size)}
                className={`min-w-8 border px-2 py-1.5 text-[10px] ${bag.size === size.size ? "border-[#26251f] bg-[#26251f] text-white" : "border-[#d7d4ce] text-[#45443e]"} disabled:opacity-30`}>
                {size.size}
              </button>
            ))}
          </div>
        )}
        <button type="button" onClick={() => void add()}
          disabled={!bag.detail || bag.state === "busy" || (bag.needsSize && !bag.size)}
          className="mt-3 min-h-9 w-full max-w-[13rem] bg-[#24231f] px-3 text-[9px] font-medium uppercase tracking-[.17em] text-white transition-colors hover:bg-[#4b4942] disabled:opacity-40">
          {bag.state === "busy" ? "Adding…" : bag.state === "added" || message ? "Added ✓" : "Add to bag"}
        </button>
        {bag.err && <p role="alert" className="mt-2 text-[10px] text-red-700">{bag.err}</p>}
      </div>
    </article>
  );
}

/** Editorial image with a compact, genuinely shoppable edit alongside it. */
export default function LookStage({ looks }: { looks: Look[] }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (looks.length < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % looks.length), 8000);
    return () => window.clearInterval(timer);
  }, [looks.length]);
  if (!looks.length) return null;

  const look = looks[index];
  const move = (direction: number) => setIndex((current) => (current + direction + looks.length) % looks.length);
  const products = look.products.slice(0, 3);

  return (
    <section className="grid min-w-0 overflow-hidden bg-[#f3f1ec] lg:grid-cols-[1.08fr_.92fr]" aria-label="Shop the look">
      <div className="relative min-h-[24rem] overflow-hidden bg-[#eeece6] sm:min-h-[34rem] lg:min-h-[38rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={look.image_url} alt={look.alt || look.title} className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/35 to-transparent p-4 text-white sm:p-6">
          <div className="min-w-0">
            <p className="text-[9px] uppercase tracking-[.22em] text-white/80">The LarkTribe edit</p>
            <h4 className="mt-1 line-clamp-2 font-serif text-2xl sm:text-3xl">{look.title}</h4>
          </div>
          {looks.length > 1 && (
            <div className="flex shrink-0 gap-2">
              <button type="button" aria-label="Previous look" onClick={() => move(-1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#24231f]"><ChevronLeft size={17} /></button>
              <button type="button" aria-label="Next look" onClick={() => move(1)} className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#24231f]"><ChevronRight size={17} /></button>
            </div>
          )}
        </div>
        {looks.length > 1 && <span className="absolute right-4 top-4 bg-white/90 px-3 py-1.5 text-[9px] uppercase tracking-[.16em] text-[#292821]">{String(index + 1).padStart(2, "0")} / {String(looks.length).padStart(2, "0")}</span>}
      </div>

      <div className="flex min-w-0 flex-col justify-center px-4 py-5 sm:px-7 sm:py-7 lg:px-8 lg:py-9">
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-[#dcd9d2] pb-3">
          <div>
            <p className="text-[9px] uppercase tracking-[.2em] text-[#77746c]">Curated pieces</p>
            <h4 className="mt-1 font-serif text-xl text-[#24231f] sm:text-2xl">Complete the look</h4>
          </div>
          <Link href="/shop" className="inline-flex shrink-0 items-center gap-1 text-[9px] uppercase tracking-[.14em] text-[#4c4a43] hover:underline">Shop all <ArrowUpRight size={13} /></Link>
        </div>
        {products.length ? (
          <div className="flex min-w-0 flex-col">
            {products.map((product) => <LookItem key={product.id} product={product} />)}
          </div>
        ) : (
          <p className="py-8 text-sm text-[#77746c]">Explore the collection to find pieces from this edit.</p>
        )}
      </div>
    </section>
  );
}
