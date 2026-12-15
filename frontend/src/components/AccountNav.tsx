"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Bell,
  ChevronRight,
  Heart,
  MapPin,
  Package,
  UserRound,
  MessagesSquare,
  Truck,
  KeyRound,
} from "lucide-react";

const LINKS = [
  { href: "/account", label: "Overview", icon: UserRound },
  { href: "/account/profile", label: "Profile & Password", icon: KeyRound },
  { href: "/account/addresses", label: "Address Book", icon: MapPin },
  { href: "/account/orders", label: "Order History", icon: Package },
  { href: "/account/orders?view=tracking", label: "Order Details & Tracking", icon: Truck },
  { href: "/account/notifications", label: "Notifications", icon: Bell },
  { href: "/account/support", label: "Customer Support", icon: MessagesSquare },
];

export default function AccountNav({ variant = "tabs" }: { variant?: "tabs" | "sidebar" }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (variant === "sidebar") {
    return (
      <nav aria-label="Customer account" className="flex flex-col border border-[#DCD9D5] bg-white">
        <p className="border-b border-[#DCD9D5] px-4 py-4 text-[10px] font-medium uppercase tracking-[.18em] text-[#747878]">Customer Account</p>
        {LINKS.map(({ href, label, icon: Icon }) => {
          const path = href.split("?")[0];
          const tracking = href.includes("view=tracking");
          const active = pathname === path && (tracking ? searchParams.get("view") === "tracking" : path !== "/account/orders" || searchParams.get("view") !== "tracking");
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-12 items-center justify-between border-b border-[#DCD9D5] px-4 py-3 text-[10px] uppercase tracking-[.12em] transition ${active ? "bg-black text-white" : "text-[#444748] hover:bg-[#F5F3F0]"}`}>
              <span className="flex items-center gap-3"><Icon size={15} strokeWidth={1.4} /><span>{label}</span></span>
              <ChevronRight size={15} strokeWidth={1.4} />
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Account sections" className="lt-account-nav mb-10 flex gap-0 overflow-x-auto border-b border-[#DCD9D5]">
      {LINKS.map(({ href, label, icon: Icon }) => {
        const path = href.split("?")[0];
        const tracking = href.includes("view=tracking");
        const active = pathname === path && (tracking ? searchParams.get("view") === "tracking" : path !== "/account/orders" || searchParams.get("view") !== "tracking");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-[10px] uppercase tracking-[0.11em] transition-colors ${active ? "border-black text-black" : "border-transparent text-[#747878] hover:text-black"}`}>
            <Icon size={14} strokeWidth={1.4} aria-hidden="true" />
            <span className="whitespace-nowrap">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
