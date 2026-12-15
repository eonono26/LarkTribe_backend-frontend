"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Package, Heart } from "lucide-react";
import AccountNav from "@/components/AccountNav";
import { api } from "@/lib/api";
import { auth, isLoggedIn, type AuthUser } from "@/lib/auth";
import { useLocalization } from "@/lib/localization-context";

type OrderRow = {
  order_number: string;
  status?: string;
  payment_status?: string;
  payment_method?: string;
  total: string;
  created_at?: string;
};

type AddressRow = {
  id: number | string;
  label?: string;
  full_name?: string;
  address_line?: string;
  address?: string;
  city?: string;
  is_default?: boolean;
  isDefault?: boolean;
};

function rows<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && "results" in value && Array.isArray((value as { results: unknown }).results)) {
    return (value as { results: T[] }).results;
  }
  return [];
}

function countOf(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value && typeof value === "object" && "count" in value) {
    const count = Number((value as { count: unknown }).count);
    return Number.isFinite(count) ? count : 0;
  }
  return rows<unknown>(value).length;
}

export default function AccountOverviewPage() {
  const router = useRouter();
  const { formatPrice } = useLocalization();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [addresses, setAddresses] = useState<AddressRow[]>([]);
  const [wishlistCount, setWishlistCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isLoggedIn()) {
      router.replace("/login?next=%2Faccount");
      return;
    }
    Promise.all([
      auth.me(),
      api.myOrders(),
      api.addresses(),
      api.wishlist(),
    ]).then(([profile, orderResponse, addressResponse, wishlistResponse]) => {
      setUser(profile);
      setOrders(rows<OrderRow>(orderResponse));
      setAddresses(rows<AddressRow>(addressResponse));
      setWishlistCount(countOf(wishlistResponse));
    }).catch(() => {
      setError("We couldn't load your account overview. Please refresh and try again.");
    }).finally(() => setLoading(false));
  }, [router]);

  const recentOrder = orders[0] ?? null;
  const defaultAddress = useMemo(
    () => addresses.find((address) => address.is_default || address.isDefault) ?? addresses[0] ?? null,
    [addresses],
  );
  const customerName = user ? [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username : "Customer";

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <div className="mx-auto max-w-[1440px] px-4 py-9 sm:px-8 md:px-12 lg:py-14">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          <aside className="lg:col-span-3 lg:sticky lg:top-24">
            <AccountNav variant="sidebar" />
          </aside>
          <section className="min-w-0 lg:col-span-9">
            <div className="mb-8 border-b border-[#DCD9D5] pb-5">
              <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Customer Account</p>
              <h1 className="font-serif text-3xl sm:text-4xl">Welcome back, {customerName}</h1>
            </div>

            {loading ? (
              <p className="py-12 text-center text-[10px] uppercase tracking-[.16em] text-[#747878]">Loading your account…</p>
            ) : error ? (
              <p role="alert" className="border border-[#DCD9D5] p-5 text-sm text-[#BA1A1A]">{error}</p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                <article className="flex min-h-48 flex-col border border-[#DCD9D5] p-5">
                  <p className="mb-3 text-[10px] uppercase tracking-[.16em] text-[#747878]">Recent Order</p>
                  {recentOrder ? (
                    <>
                      <p className="font-mono text-sm">{recentOrder.order_number}</p>
                      <p className="mt-2 text-xs text-[#747878]">{recentOrder.status || "Order received"} · {recentOrder.payment_status || recentOrder.payment_method || "Payment pending"}</p>
                      <p className="mt-3 font-serif text-2xl tabular-nums">{formatPrice(recentOrder.total)}</p>
                      <Link href={`/orders/${recentOrder.order_number}`} className="mt-auto inline-flex items-center gap-2 pt-5 text-[10px] uppercase tracking-[.14em] underline underline-offset-4">Track Order <ArrowRight size={13} /></Link>
                    </>
                  ) : (
                    <>
                      <p className="font-serif text-xl">No recent orders</p>
                      <p className="mt-2 text-sm text-[#747878]">Your purchases will appear here.</p>
                      <Link href="/shop" className="mt-auto pt-5 text-[10px] uppercase tracking-[.14em] underline underline-offset-4">Explore the Collection</Link>
                    </>
                  )}
                </article>

                <article className="flex min-h-48 flex-col border border-[#DCD9D5] p-5">
                  <p className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-[.16em] text-[#747878]"><MapPin size={14} /> Default Address</p>
                  {defaultAddress ? (
                    <>
                      <p className="text-sm font-medium">{defaultAddress.full_name || customerName}</p>
                      <p className="mt-2 text-sm leading-6 text-[#747878]">{defaultAddress.address_line || defaultAddress.address || ""}{defaultAddress.city ? `, ${defaultAddress.city}` : ""}</p>
                      <Link href="/account/addresses" className="mt-auto inline-flex items-center gap-2 pt-5 text-[10px] uppercase tracking-[.14em] underline underline-offset-4">Manage Addresses <ArrowRight size={13} /></Link>
                    </>
                  ) : (
                    <>
                      <p className="font-serif text-xl">No saved address</p>
                      <p className="mt-2 text-sm text-[#747878]">Add a delivery address for a faster checkout.</p>
                      <Link href="/account/addresses" className="mt-auto pt-5 text-[10px] uppercase tracking-[.14em] underline underline-offset-4">Add Address</Link>
                    </>
                  )}
                </article>

                <article className="flex min-h-48 flex-col border border-[#DCD9D5] p-5">
                  <p className="mb-3 flex items-center gap-2 text-[10px] uppercase tracking-[.16em] text-[#747878]"><Heart size={14} /> Wishlist Summary</p>
                  <p className="font-serif text-3xl tabular-nums">{wishlistCount ?? "—"}</p>
                  <p className="mt-2 text-sm text-[#747878]">{wishlistCount === 1 ? "saved silhouette" : "saved silhouettes"}</p>
                  <Link href="/account/wishlist" className="mt-auto inline-flex items-center gap-2 pt-5 text-[10px] uppercase tracking-[.14em] underline underline-offset-4">View Wishlist <ArrowRight size={13} /></Link>
                </article>
              </div>
            )}

            <div className="mt-8 flex flex-wrap gap-3 border-t border-[#DCD9D5] pt-6">
              <Link href="/account/orders" className="inline-flex min-h-11 items-center gap-2 border border-[#DCD9D5] px-5 text-[10px] uppercase tracking-[.14em] hover:border-black"><Package size={14} /> Order History</Link>
              <Link href="/account/profile" className="inline-flex min-h-11 items-center border border-[#DCD9D5] px-5 text-[10px] uppercase tracking-[.14em] hover:border-black">Profile & Password</Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
