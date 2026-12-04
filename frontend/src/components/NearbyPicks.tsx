"use client";

import { useState } from "react";
import { MapPin, Loader2 } from "lucide-react";
import { features } from "@/lib/features-api";
import ProductTile from "@/components/ProductTile";
import type { ProductListItem } from "@/lib/types";

export default function NearbyPicks() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<ProductListItem[]>([]);

  async function discover() {
    if (!navigator.geolocation) {
      setMessage("Location is not available in this browser.");
      return;
    }
    setBusy(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(async (position) => {
      try {
        const { latitude, longitude } = position.coords;
        const place = await features.locationPing(latitude, longitude);
        const result = await features.popularNear({ lat: latitude, lng: longitude });
        setProducts(result.results || []);
        setMessage(result.city || place.city ? `Popular near ${result.city || place.city}` : "Popular picks");
      } catch {
        setMessage("Nearby picks could not be loaded. Browse the full collection instead.");
      } finally {
        setBusy(false);
      }
    }, () => {
      setMessage("Location not shared. You can keep browsing all collections.");
      setBusy(false);
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  return (
    <section className="lt-home-nearby page-x py-6">
      <div className="mx-auto flex w-full max-w-screen-xl flex-wrap items-center justify-between gap-3 border-y border-stone-200 py-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.2em] text-stone-500">Around you</p>
          <p className="text-sm text-stone-800">{message || "Find pieces trending in your area."}</p>
        </div>
        <button type="button" onClick={discover} disabled={busy}
          className="inline-flex min-h-10 items-center gap-2 border border-stone-300 px-4 text-[10px] uppercase tracking-widest hover:border-black disabled:opacity-50">
          {busy ? <Loader2 size={14} className="animate-spin" /> : <MapPin size={14} />}
          {busy ? "Finding nearby" : "Use my location"}
        </button>
      </div>
      {products.length > 0 && (
        <div className="mt-5">
          <div className="mb-4">
            <p className="t-label-sm uppercase tracking-widest text-stone-500">Near you</p>
            <h2 className="font-editorial text-2xl">Popular in your area</h2>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-5">
            {products.slice(0, 8).map((product, index) => <ProductTile key={product.id} product={product} priority={index < 4} />)}
          </div>
        </div>
      )}
    </section>
  );
}
