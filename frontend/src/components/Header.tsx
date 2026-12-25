"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useCart } from "@/lib/cart-context";
import { AUTH_CHANGED_EVENT, auth, isLoggedIn } from "@/lib/auth";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { features } from "@/lib/features-api";
import { buildTree, MobileMenuBody, type MenuData } from "@/components/MegaMenu";
import SideMenu from "@/components/SideMenu";

function seasonalGreeting(date: Date) {
  const month = date.getMonth();
  const day = date.getDate();
  if (month === 11 && day >= 24 && day <= 26) return "christmas" as const;
  if ((month === 11 && day >= 31) || (month === 0 && day <= 2)) return "new-year" as const;
  return null;
}


function getSearchSuggestionImage(item: { image?: string | null; image_url?: string | null }): string | null {
  const source = item.image_url || item.image;
  if (!source) return null;
  if (/^https?:\/\//i.test(source) || source.startsWith("data:") || source.startsWith("blob:")) return source;
  if (source.startsWith("//")) return `${typeof window !== "undefined" ? window.location.protocol : "https:"}${source}`;
  return `${API_BASE_URL}/${source.replace(/^\/+/, "")}`;
}

export default function Header() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const { itemCount, openDrawer } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Awaited<ReturnType<typeof api.smartSearch>>["results"]>([]);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [menuData, setMenuData] = useState<Record<string, MenuData>>({});
  const [signedIn, setSignedIn] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [logoMode, setLogoMode] = useState<"text" | "image">("text");
  const [wishlistCount, setWishlistCount] = useState(0);
  const [profilePictureUrl, setProfilePictureUrl] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [seasonalMark, setSeasonalMark] = useState<"christmas" | "new-year" | null>(null);
  // Departments, their order and names all come from the admin.
  const [departmentLinks, setDepartmentLinks] = useState<{ href: string; label: string; key: string }[]>([]);
  const navLinks = [...departmentLinks, { href: "/shop", label: "New In", key: "" }];
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeSideMenu = useCallback(() => setActiveCategory(null), []);

  useEffect(() => {
    const updateSeasonalMark = () => setSeasonalMark(seasonalGreeting(new Date()));
    updateSeasonalMark();
    const timer = window.setInterval(updateSeasonalMark, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    features.publicConfig().then((config) => {
      if (!cancelled) {
        setLogoUrl(config.logo_url || "");
        setLogoMode(config.logo_mode === "image" ? "image" : "text");
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    const sync = async () => {
      const ok = isLoggedIn();
      setSignedIn(ok);
      if (!ok) { setWishlistCount(0); setProfilePictureUrl(null); return; }
      try {
        const [r, user] = await Promise.all([api.wishlist(), auth.me()]);
        setWishlistCount(r.count ?? r.results?.length ?? 0);
        const photo = user.profile_picture_url || null;
        setProfilePictureUrl(photo ? `${photo}${photo.includes("?") ? "&" : "?"}v=${encodeURIComponent(photo)}` : null);
      } catch { /* never break the header */ }
    };
    sync();
    window.addEventListener(AUTH_CHANGED_EVENT, sync);
    return () => { window.cancelAnimationFrame(frame); window.removeEventListener(AUTH_CHANGED_EVENT, sync); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.categoryTree().then((departments) => {
      if (cancelled) return;
      const data: Record<string, MenuData> = {};
      for (const department of departments) {
        const slug = department.slug;
        const nodes = buildTree(`department=${slug}`, department.categories ?? []);
        // Menu = the admin's categories and subcategories, names exactly as typed.
        if (nodes.length) data[slug] = { nodes, quick: [] };
      }
      setDepartmentLinks(departments.map((d) => ({ href: `/shop?department=${d.slug}`, label: d.name, key: d.slug })));
      setMenuData(data);
    }).catch(() => { /* keep the primary category links usable if menu data is unavailable */ });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!searchOpen || !q) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setSuggestions([]);
      api.smartSearch(q).then((result) => {
        if (!cancelled) setSuggestions(result.results.slice(0, 6));
      }).catch(() => { if (!cancelled) setSuggestions([]); });
    }, 220);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [query, searchOpen]);
  useEffect(() => { if (searchOpen) inputRef.current?.focus(); }, [searchOpen]);
  useEffect(() => { document.body.style.overflow = menuOpen ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menuOpen]);

  if (/^\/(vendor|driver)/.test(pathname)) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (q) {
      setSearchOpen(false);
      setActiveCategory(null);
      router.push(`/search?q=${encodeURIComponent(q)}`);
    }
  };
  const badge = "absolute -top-1.5 -right-2 bg-primary text-on-primary font-label-sm text-[9px] w-4 h-4 rounded-full flex items-center justify-center leading-none";
  const btn = "text-on-surface hover:text-primary transition-colors flex items-center justify-center";
  return (
    <>
      <header ref={headerRef} className="lt-site-header sticky top-0 left-0 right-0 w-full z-50 bg-surface-container-lowest/95 border-b border-surface-container-high">
        <div className="lt-site-header-inner relative h-20 w-full page-x flex items-center justify-between">
          <div className="flex items-center space-x-gutter flex-1">
            <nav className="hidden lg:flex flex-wrap items-center gap-x-space-lg" aria-label="Categories">
              {navLinks.map((l) => (
                <div key={l.label} onMouseEnter={() => { setKeyboardOpen(false); setSearchOpen(false); setActiveCategory(l.key || null); }}>
                  <Link href={l.href} onClick={() => setActiveCategory(null)} onKeyDown={(e) => { if (l.key && e.key === "ArrowDown") { e.preventDefault(); setKeyboardOpen(true); setActiveCategory(l.key); } }} className={`font-label-md text-label-md uppercase transition-colors py-2 ${activeCategory === (l.key || null) ? "text-primary" : "text-on-surface-variant hover:text-primary"}`}>{l.label}</Link>
                </div>
              ))}
            </nav>
            <button aria-label="Open menu" className="lg:hidden flex items-center text-on-surface" onClick={() => setMenuOpen(true)}>
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>
          </div>

          <Link href="/" aria-label="LarkTribe home" onMouseEnter={closeSideMenu} className={`lt-seasonal-logo flex items-center justify-center gap-space-xs max-sm:absolute max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:mr-0 max-sm:max-w-[116px] ${seasonalMark ? `is-${seasonalMark}` : ""}`}>
            <span className="lt-seasonal-logo-art">
              {logoMode === "image" && logoUrl ? (
                <img src={logoUrl} alt="LarkTribe" className="max-h-12 max-w-[180px] max-sm:max-w-[132px] object-contain" />
              ) : (
                <span className="font-sans text-[15px] font-black uppercase tracking-[.08em] text-[#171717] sm:text-[18px] [-webkit-text-stroke:0.45px_currentColor]">LarkTribe</span>
              )}
              {seasonalMark && (
                <span className={`lt-seasonal-logo-scene ${seasonalMark}`} aria-hidden="true">
                  <span className="lt-seasonal-balloon balloon-left" />
                  <span className="lt-seasonal-balloon balloon-right" />
                  <span className="lt-seasonal-balloon balloon-top" />
                  <span className="lt-seasonal-confetti confetti-one">✦</span>
                  <span className="lt-seasonal-confetti confetti-two">✧</span>
                  <span className="lt-seasonal-confetti confetti-three">•</span>
                  {seasonalMark === "christmas" && <span className="lt-seasonal-holly">❧</span>}
                </span>
              )}
            </span>
            {seasonalMark && <span className="lt-seasonal-logo-greeting">{seasonalMark === "christmas" ? "Merry Christmas" : "Happy New Year"}</span>}
          </Link>

          <div onMouseEnter={closeSideMenu} className="flex flex-1 items-center justify-end gap-2 sm:gap-space-md lg:gap-space-lg min-w-0">
            <button aria-label="Search" className={btn} onClick={() => { setActiveCategory(null); setSearchOpen((v) => !v); }}>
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
            <Link href={signedIn ? "/account" : "/login"} aria-label="Account" className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary overflow-hidden flex shrink-0 items-center justify-center ml-0 sm:ml-space-xs">
              {signedIn && profilePictureUrl ? (
                <img key={profilePictureUrl} src={profilePictureUrl} alt="Your profile" className="h-full w-full object-cover" />
              ) : <span className="material-symbols-outlined text-on-primary text-[18px]">person</span>}
            </Link>
          </div>
        </div>
        {searchOpen && (
          <div className="absolute left-0 right-0 top-full z-[51] p-3 sm:p-6" role="presentation">
            <form onSubmit={submit} className="relative z-[1] mx-auto w-full max-w-3xl max-h-[calc(100dvh-var(--lt-header-height,4.5rem)-1.5rem)] overflow-y-auto bg-white shadow-2xl">
              <div className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b border-stone-100 bg-white px-4 sm:px-6">
                <span className="material-symbols-outlined text-[20px] text-secondary">search</span>
                <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="SEARCH" aria-label="Search products"
                  className="!min-w-0 !flex-1 !border-0 !bg-transparent !p-0 !outline-none !ring-0 !shadow-none focus:!border-0 focus:!outline-none focus:!ring-0 focus:!shadow-none focus-visible:!outline-none focus-visible:!ring-0 appearance-none font-label-lg text-label-lg uppercase placeholder:text-outline" style={{ border: "0", outline: "none", boxShadow: "none" }} />
                <Link href="/search" onClick={() => setSearchOpen(false)} className="font-label-md text-label-md uppercase text-secondary hover:text-primary hidden sm:flex items-center gap-1">
                  <span className="material-symbols-outlined text-[18px]">photo_camera</span> Visual search
                </Link>
                <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)} className="ml-1 text-secondary hover:text-primary">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <div className="px-4 py-4 sm:px-6 sm:py-5">
                {query.trim() ? (
                  suggestions.length > 0 ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                      {suggestions.map((item) => {
                        const imageSrc = getSearchSuggestionImage(item);
                        if (!imageSrc) return null;
                        return (
                          <Link key={item.id} href={`/product/${item.slug}`} onClick={() => setSearchOpen(false)}
                            aria-label={item.name} title={item.name}
                            className="group relative block aspect-[3/4] overflow-hidden bg-stone-100">
                            <img src={imageSrc} alt={item.name} loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              onError={(event) => { event.currentTarget.style.visibility = "hidden"; }} />
                          </Link>
                        );
                      })}
                    </div>
                  ) : <p className="py-3 text-xs text-stone-500">Searching products…</p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {[
                      { term: "New arrivals", image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=500&auto=format&fit=crop" },
                      { term: "Baby essentials", image: "https://images.unsplash.com/photo-1519689680058-324335c77eba?w=500&auto=format&fit=crop" },
                      { term: "Kids clothing", image: "https://images.unsplash.com/photo-1503919005314-30d93d07d823?w=500&auto=format&fit=crop" },
                      { term: "Women's dresses", image: "https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=500&auto=format&fit=crop" },
                      { term: "Men's essentials", image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=500&auto=format&fit=crop" },
                    ].map(({term,image}) => (
                      <button key={term} type="button" aria-label={term} title={term}
                        onClick={() => { setQuery(term); router.push("/search?q=" + encodeURIComponent(term)); setSearchOpen(false); }}
                        className="aspect-[3/4] overflow-hidden bg-stone-100">
                        <img src={image} alt={term} className="h-full w-full object-cover transition-transform duration-500 hover:scale-105" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </form>
          </div>
        )}
      </header>
      {activeCategory && (
        <SideMenu
          departments={departmentLinks}
          data={menuData}
          active={activeCategory}
          focusOnOpen={keyboardOpen}
          headerRef={headerRef}
          onClose={closeSideMenu}
        />
      )}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          <button aria-label="Close menu" className="absolute inset-0 bg-primary/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-[84%] max-w-sm bg-surface-container-lowest flex flex-col">
            <div className="h-20 px-margin-mobile flex items-center justify-between border-b border-surface-container-high">
              {logoMode === "image" && logoUrl ? (
                <img src={logoUrl} alt="LarkTribe" className="max-h-10 max-w-[160px] object-contain" />
              ) : (
                <span className="font-sans text-base font-black uppercase tracking-[.08em] text-[#171717] [-webkit-text-stroke:0.45px_currentColor]">LarkTribe</span>
              )}
              <button aria-label="Close" onClick={() => setMenuOpen(false)}><span className="material-symbols-outlined">close</span></button>
            </div>
            <nav className="px-margin-mobile py-space-lg flex flex-col gap-space-md flex-1">
              {navLinks.map((l) => (
                l.key ? (
                  <details key={l.label} className="border-b border-stone-100 pb-2">
                    <summary className="cursor-pointer list-none font-headline-lg-mobile text-headline-lg-mobile text-primary">{l.label}</summary>
                    {menuData[l.key] && <MobileMenuBody data={menuData[l.key]} href={l.href} label={l.label} onNavigate={() => setMenuOpen(false)} />}
                  </details>
                ) : <Link key={l.label} href={l.href} onClick={() => setMenuOpen(false)} className="font-headline-lg-mobile text-headline-lg-mobile text-primary">{l.label}</Link>
              ))}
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
