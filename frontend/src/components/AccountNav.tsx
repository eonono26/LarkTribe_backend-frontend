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
  ArrowRight,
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
    <nav aria-label="Account sections" className="mb-10 grid gap-2 sm:grid-cols-2">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 items-center gap-4 border px-4 transition-colors ${
              active ? "border-[var(--color-ink)] bg-[var(--color-ink)] text-white" : "hair bg-white hover:border-[var(--color-ink)]"
            }`}
          >
            <span className={`w-9 h-9 flex items-center justify-center ${active ? "bg-white/10" : "bg-[var(--color-mist)]"}`}>
              <Icon size={16} strokeWidth={1.25} aria-hidden="true" />
            </span>
            <span className="t-body flex-1">{label}</span>
            <ArrowRight size={14} strokeWidth={1.25} aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
