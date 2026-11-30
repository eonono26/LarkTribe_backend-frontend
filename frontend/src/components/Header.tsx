"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { AUTH_CHANGED_EVENT, isLoggedIn } from "@/lib/auth";
import { api } from "@/lib/api";

/** Category order is fixed by the brief: Babies, Kids, Women, Men. */
const NAV_LINKS = [
  { href: "/shop?stage=baby", label: "Babies" },
  { href: "/shop?stage=kids", label: "Kids" },
  { href: "/shop?department=women", label: "Women" },
  { href: "/shop?department=men", label: "Men" },
  { href: "/shop", label: "New In" },
] as const;

export default function Header() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { itemCount, openDrawer } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [wishlistCount, setWishlistCount] = useState(0);
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
    const sync = async () => {
      const ok = isLoggedIn();
      setSignedIn(ok);
      if (!ok) { setWishlistCount(0); return; }
      try { const r = await api.wishlist(); setWishlistCount(r.count ?? r.results?.length ?? 0); } catch { /* never break the header */ }
    };
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, sync);
  }, []);
  useEffect(() => { setMenuOpen(false); setSearchOpen(false); }, [pathname]);
  useEffect(() => { if (searchOpen) inputRef.current?.focus(); }, [searchOpen]);
  useEffect(() => { document.body.style.overflow = menuOpen ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menuOpen]);

  if (/^\/(vendor|driver)/.test(pathname)) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
  };
  const badge = "absolute -top-1.5 -right-2 bg-primary text-on-primary font-label-sm text-[9px] w-4 h-4 rounded-full flex items-center justify-center leading-none";
  const btn = "text-on-surface hover:text-primary transition-colors flex items-center justify-center";

  return (
    <>
      <header style={{ top: "var(--bar-offset, 0px)" }} className="fixed left-0 right-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-md border-b border-surface-container-high">
        <div className="h-20 w-full page-x flex items-center justify-between">
          <div className="flex items-center space-x-gutter flex-1">
            <nav className="hidden lg:flex items-center gap-space-lg" aria-label="Categories">
              {NAV_LINKS.map((l) => (
                <Link key={l.label} href={l.href} className="font-label-md text-label-md uppercase text-on-surface-variant hover:text-primary transition-colors py-2">{l.label}</Link>
              ))}
            </nav>
            <button aria-label="Open menu" className="lg:hidden flex items-center text-on-surface" onClick={() => setMenuOpen(true)}>
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>
          </div>

          <Link href="/" aria-label="LarkTribe home" className="flex items-center justify-center gap-space-xs">
            <span className="font-headline-md text-[22px] md:text-[26px] tracking-[0.22em] uppercase text-primary" style={{ fontFamily: "var(--font-headline-md)" }}>LarkTribe</span>
          </Link>

          <div className="flex items-center justify-end gap-space-md lg:gap-space-lg flex-1">
            <button aria-label="Search" className={btn} onClick={() => setSearchOpen((v) => !v)}>
              <span className="material-symbols-outlined text-[20px]">{searchOpen ? "close" : "search"}</span>
            </button>
            <Link href="/account/wishlist" aria-label="Wishlist" className={`relative hidden sm:flex ${btn}`}>
              <span className="material-symbols-outlined text-[20px]">favorite</span>
              {mounted && wishlistCount > 0 && <span className={badge}>{wishlistCount > 99 ? "99+" : wishlistCount}</span>}
            </Link>
            <button aria-label="Shopping bag" className={`relative ${btn}`} onClick={openDrawer}>
              <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
              {mounted && itemCount > 0 && <span className={badge}>{itemCount > 99 ? "99+" : itemCount}</span>}
            </button>
            <Link href={signedIn ? "/account" : "/login"} aria-label="Account" className="w-8 h-8 rounded-full bg-primary flex items-center justify-center ml-space-xs">
              <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>
            </Link>
          </div>
        </div>
        {searchOpen && (
          <form onSubmit={submit} className="border-t border-surface-container-high bg-surface-container-lowest">
            <div className="h-16 w-full page-x flex items-center gap-space-md">
              <span className="material-symbols-outlined text-[20px] text-secondary">search</span>
              <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="SEARCH" aria-label="Search products"
                className="flex-1 bg-transparent outline-none font-label-lg text-label-lg uppercase placeholder:text-outline" />
              <Link href="/search" className="font-label-md text-label-md uppercase text-secondary hover:text-primary hidden sm:flex items-center gap-1">
                <span className="material-symbols-outlined text-[18px]">photo_camera</span> Visual search
              </Link>
            </div>
          </form>
        )}
      </header>
      <div aria-hidden className="h-20" />

      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          <button aria-label="Close menu" className="absolute inset-0 bg-primary/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-[84%] max-w-sm bg-surface-container-lowest flex flex-col">
            <div className="h-20 px-margin-mobile flex items-center justify-between border-b border-surface-container-high">
              <span className="font-headline-md text-[22px] tracking-[0.22em] uppercase" style={{ fontFamily: "var(--font-headline-md)" }}>LarkTribe</span>
              <button aria-label="Close" onClick={() => setMenuOpen(false)}><span className="material-symbols-outlined">close</span></button>
            </div>
            <nav className="px-margin-mobile py-space-lg flex flex-col gap-space-md flex-1">
              {NAV_LINKS.map((l) => (
                <Link key={l.label} href={l.href} className="font-headline-lg-mobile text-headline-lg-mobile text-primary">{l.label}</Link>
              ))}
              <Link href="/showroom" className="font-label-md text-label-md uppercase text-secondary mt-space-sm">3D Showroom</Link>
            </nav>
            <div className="px-margin-mobile py-space-md border-t border-surface-container-high flex flex-col gap-space-sm font-label-md text-label-md uppercase">
              <Link href="/account/wishlist">Wishlist</Link>
              <Link href={signedIn ? "/account" : "/login"}>{signedIn ? "Account" : "Sign in"}</Link>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
