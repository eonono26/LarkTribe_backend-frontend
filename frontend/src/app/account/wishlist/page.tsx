"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Heart } from "lucide-react";
import StitchProductCard from "@/components/StitchProductCard";
import { api } from "@/lib/api";
import { isLoggedIn } from "@/lib/auth";
import type { Wishlist } from "@/lib/types";

export default function WishlistPage() {
  const router = useRouter();
  const [items, setItems] = useState<Wishlist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoggedIn()) {
      router.push("/login");
      return;
    }
    api.wishlist()
      .then((response) => setItems(Array.isArray(response) ? response : response.results || []))
      .catch(() => setError("We could not load your saved pieces. Please try again."))
      .finally(() => setLoading(false));
  }, [router]);

  async function removeItem(id: number) {
    try {
      await api.removeFromWishlist(id);
      setItems((current) => current.filter((item) => item.id !== id));
    } catch {
      setError("We could not remove that piece. Please try again.");
    }
  }

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 md:px-12 lg:py-14">
        <header className="mb-8 flex flex-col gap-4 border-b border-[#DCD9D5] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Saved Pieces</p>
            <h1 className="font-serif text-4xl sm:text-5xl">Your Wishlist</h1>
          </div>
          <Link href="/shop" className="border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Continue Shopping</Link>
        </header>
        {error && <p role="alert" className="mb-6 text-sm text-[#BA1A1A]">{error}</p>}
        {loading ? (
          <p className="py-16 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Loading saved pieces…</p>
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-lg py-20 text-center">
            <Heart size={28} strokeWidth={1.3} className="mx-auto mb-6 text-[#747878]" />
            <h2 className="font-serif text-2xl">Your wishlist is currently empty</h2>
            <p className="mt-3 text-sm text-[#747878]">Save your favourite silhouettes as you browse to revisit them anytime.</p>
            <Link href="/shop" className="mt-7 inline-flex min-h-11 items-center justify-center border border-black px-7 text-[10px] uppercase tracking-[.16em] text-black hover:bg-black hover:text-white">Continue Shopping</Link>
          </div>
        ) : (
          <>
            <p className="mb-5 mt-8 text-[10px] uppercase tracking-[.16em] text-[#747878]">{items.length} Saved {items.length === 1 ? "Piece" : "Pieces"}</p>
            <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
              {items.map((item) => (
                <StitchProductCard key={item.id} product={item.product} onRemove={() => removeItem(item.id)} showQuickView={false} />
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
