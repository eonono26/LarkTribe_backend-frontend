"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CreditCard,
  Heart,
  MapPin,
  Package,
  TicketPercent,
  UserRound,
  MessagesSquare,
} from "lucide-react";

const LINKS = [
  { href: "/account", label: "Profile", icon: UserRound },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/payment-methods", label: "Payment", icon: CreditCard },
  { href: "/account/coupons", label: "Coupons", icon: TicketPercent },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/support", label: "Support", icon: MessagesSquare },
];

export default function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account sections" className="lt-account-nav mb-10 flex gap-0 overflow-x-auto border-b border-stone-200">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-[11px] uppercase tracking-[0.12em] transition-colors ${
              active ? "border-black text-black" : "border-transparent text-stone-500 hover:text-black"
            }`}
          >
            <Icon size={14} strokeWidth={1.4} aria-hidden="true" />
            <span className="whitespace-nowrap">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
