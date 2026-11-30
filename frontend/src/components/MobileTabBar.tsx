"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, LayoutGrid, Box, Heart, ShoppingBag } from "lucide-react";
import { useCart } from "@/lib/cart-context";

/** Mobile bottom navigation from the Stitch mobile screens: Explore · Categories · 3D Room · Wishlist · Bag. */
const TABS = [
  { href: "/", label: "Explore", icon: Compass, exact: true },
  { href: "/shop", label: "Categories", icon: LayoutGrid },
  { href: "/showroom", label: "3D Room", icon: Box },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/cart", label: "Bag", icon: ShoppingBag },
] as const;

export default function MobileTabBar() {
  const pathname = usePathname() || "/";
  const { itemCount } = useCart();
  if (/^\/(admin|vendor|driver)/.test(pathname)) return null;

  return (
    <nav aria-label="Primary" className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t hair pb-[env(safe-area-inset-bottom,0px)]">
      <div className="grid grid-cols-5">
        {TABS.map((t) => {
          const exact = "exact" in t && t.exact;
          const active = exact ? pathname === t.href : pathname.startsWith(t.href);
          const Icon = t.icon;
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-3 t-label-sm !text-[9px] ${active ? "text-[var(--color-ink)]" : "text-[var(--color-stone)]"}`}>
              <span className="relative">
                <Icon size={20} strokeWidth={active ? 1.75 : 1.25} />
                {t.href === "/cart" && itemCount > 0 && <span className="absolute -top-1 -right-2 w-2 h-2 rounded-full bg-[var(--color-ink)]" />}
              </span>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
