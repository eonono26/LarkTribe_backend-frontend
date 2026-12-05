"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { features } from "@/lib/features-api";
import type { ProductListItem } from "@/lib/types";

export default function SharedOutfitPage() {
  const params = useParams<{ token: string }>();
  const [outfit, setOutfit] = useState<{ name: string; description: string; products: ProductListItem[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!params.token) return;
    features.sharedOutfit(params.token).then(setOutfit).catch((e) => setError(e instanceof Error ? e.message : "This shared outfit is unavailable."));
  }, [params.token]);
  return <main className="spatial-atelier min-h-screen bg-white px-5 py-12 text-[#1b1916] sm:px-10">
    <div className="mx-auto max-w-6xl">
      <p className="text-[10px] uppercase tracking-[.28em] text-stone-500">LarkTribe · Shared look</p>
      <h1 className="mt-3 font-editorial text-4xl sm:text-5xl">{outfit?.name || "A LarkTribe outfit"}</h1>
      {outfit?.description && <p className="mt-3 max-w-2xl text-sm text-stone-600">{outfit.description}</p>}
      {error && <p className="mt-8 text-sm text-red-700">{error}</p>}
      {!outfit && !error && <p className="mt-8 text-sm text-stone-500">Loading shared outfit…</p>}
      {outfit && <div className="lt-product-grid mt-8 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">{outfit.products.map((p) => <article key={p.id}>
        <Link href={`/product/${p.slug}`} className="block bg-stone-100">{p.image_url && <img src={p.image_url} alt={p.name} className="aspect-[3/4] w-full object-cover" />}</Link>
        <p className="mt-2 text-sm">{p.name}</p><p className="mt-1 text-xs text-stone-500">KES {p.price}</p>
        <Link href={`/product/${p.slug}`} className="mt-2 inline-block text-[10px] uppercase tracking-widest underline">Shop this piece</Link>
      </article>)}</div>}
      <Link href="/fashion-studio" className="mt-10 inline-block bg-black px-6 py-3 text-xs uppercase tracking-widest text-white">Create your own look</Link>
    </div>
  </main>;
}
