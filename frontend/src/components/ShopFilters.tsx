"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal, X, Plus, Minus, Check } from "lucide-react";
import type { Category, Brand, AgeGroup } from "@/lib/types";
import SortSelect from "@/components/SortSelect";
import { swatchBackground } from "@/lib/colors";

const GENDERS = [
  { value: "girls", label: "Girls" },
  { value: "boys", label: "Boys" },
  { value: "unisex", label: "Unisex" },
];

const PRICES = [
  { value: "0-999", label: "Under KSh 1,000" },
  { value: "1000-1999", label: "KSh 1,000 – 1,999" },
  { value: "2000-2999", label: "KSh 2,000 – 2,999" },
  { value: "3000-4999", label: "KSh 3,000 – 4,999" },
  { value: "5000-", label: "KSh 5,000 and above" },
];

const SIZES = ["2T", "3T", "4T", "XS", "S", "M", "L", "XL"];

const FILTER_KEYS = ["gender", "age_group", "category", "price_range", "size", "brand", "on_sale", "color"];

type Props = {
  categories: Category[];
  brands: Brand[];
  ageGroups?: AgeGroup[];
  showGender?: boolean;
  totalCount: number;
  sort: string;
  colors?: string[];
  view?: "2" | "4";
};

/* ---------- small building blocks ---------- */

function Section({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-stone-100">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-4 text-left">
        <span className="t-label">{title}</span>
        {open ? <Minus className="w-4 h-4 text-stone-400" strokeWidth={1.5} /> : <Plus className="w-4 h-4 text-stone-400" strokeWidth={1.5} />}
      </button>
      {open && <div className="pb-5">{children}</div>}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-3.5 h-9 rounded-none text-[12px] tracking-wide whitespace-nowrap shrink-0 border transition ${
        active ? "bg-[#0B0B0B] text-white border-[#0B0B0B]" : "bg-white text-[#1A1A1A] border-[#E5E5E5] hover:border-[#0B0B0B]"
      }`}
    >
      {children}
    </button>
  );
}

function Row({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="w-full flex items-center gap-3 py-1.5 text-left group">
      <span className={`w-4 h-4 rounded-[4px] border flex items-center justify-center transition ${active ? "bg-black border-black" : "border-stone-300 group-hover:border-black"}`}>
        {active && <Check className="w-3 h-3 text-white" strokeWidth={2.5} />}
      </span>
      <span className={`text-[14px] ${active ? "text-black" : "text-stone-600 group-hover:text-black"}`}>{children}</span>
    </button>
  );
}

/* ---------- main component ---------- */

export default function ShopFilters({ categories, brands, ageGroups = [], showGender = true, totalCount, sort, colors = [], view = "4" }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pending, startTransition] = useTransition();

  const get = (k: string) => searchParams.get(k) || "";

  function push(params: URLSearchParams) {
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }
  function toggle(key: string, value: string) {
    const p = new URLSearchParams(searchParams.toString());
    if (p.get(key) === value) p.delete(key);
    else p.set(key, value);
    push(p);
  }
  function clearAll() {
    const p = new URLSearchParams(searchParams.toString());
    FILTER_KEYS.forEach((k) => p.delete(k));
    push(p);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);

  /* active chips */
  const chips: { key: string; label: string }[] = [];
  if (get("gender")) chips.push({ key: "gender", label: GENDERS.find((g) => g.value === get("gender"))?.label || get("gender") });
  if (get("age_group")) chips.push({ key: "age_group", label: ageGroups.find((a) => a.slug === get("age_group"))?.name || get("age_group") });
  if (get("category")) chips.push({ key: "category", label: categories.find((c) => c.slug === get("category"))?.name || get("category") });
  if (get("price_range")) chips.push({ key: "price_range", label: PRICES.find((p) => p.value === get("price_range"))?.label || get("price_range") });
  if (get("size")) chips.push({ key: "size", label: `Size ${get("size")}` });
  if (get("brand")) chips.push({ key: "brand", label: brands.find((b) => b.slug === get("brand"))?.name || get("brand") });
  if (get("on_sale")) chips.push({ key: "on_sale", label: "On sale" });
  if (get("color")) chips.push({ key: "color", label: get("color") });

  const visibleCats = showAllCats ? categories : categories.slice(0, 8);
  const hasQuickRow = showGender || ageGroups.length > 0;

  return (
    <>
      <div className="lt-shop-filter-bar zara-catalogue-controls">
        <div className="lt-zara-toolbar-top">
          {searchExpanded && (
            <form className="lt-zara-search-form" onSubmit={(event) => { event.preventDefault(); const q = searchQuery.trim(); if (q) router.push(`/search?q=${encodeURIComponent(q)}`); }}>
              <input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} aria-label="Search products" placeholder="Search" />
            </form>
          )}
          <button type="button" className="lt-zara-search-link" onClick={() => setSearchExpanded((value) => !value)}>SEARCH</button>
          <span aria-hidden="true">|</span>
          <button onClick={() => setOpen(true)} aria-expanded={open} aria-haspopup="dialog" className="lt-zara-filter-trigger">
            FILTER{chips.length > 0 ? <span> ({chips.length})</span> : null}
          </button>
        </div>
        <div className="lt-zara-toolbar-bottom">
          <div className="lt-zara-view-control" aria-label="Product grid view">
            <span>VIEW</span>
            {(["2", "4"] as const).map((item) => {
              const params = new URLSearchParams(searchParams.toString());
              params.set("view", item);
              return <button key={item} type="button" aria-pressed={view === item} onClick={() => push(params)}>{item}</button>;
            })}
          </div>
          <span className="lt-zara-product-count">{totalCount} products</span>
        </div>
        {chips.length > 0 && (
          <div className="lt-zara-active-filters">
            {chips.map((c) => (
              <button key={c.key} onClick={() => toggle(c.key, get(c.key))}>{c.label} <X className="h-3 w-3" /></button>
            ))}
            <button onClick={clearAll}>Clear all</button>
          </div>
        )}
      </div>

      {open && (
        <div className="fixed inset-0 z-[80] flex justify-end" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <div className="absolute inset-0 bg-black/30" />
          <section role="dialog" aria-modal="true" aria-label="Shop filters" className="relative flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-stone-200 px-6 py-5">
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-4 w-4" />
                <h2 className="text-sm font-medium uppercase tracking-[0.12em]">Filters</h2>
                <span className="text-xs text-stone-500">{totalCount} items</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close filters" className="p-2"><X className="h-5 w-5" /></button>
            </header>

            <div className="flex-1 overflow-y-auto px-6">
              {hasQuickRow && (
                <Section title="Department">
                  {showGender && <div className="flex flex-wrap gap-2">{GENDERS.map((item) => <Chip key={item.value} active={get("gender") === item.value} onClick={() => toggle("gender", item.value)}>{item.label}</Chip>)}</div>}
                  {ageGroups.length > 0 && <div className="mt-3 space-y-1">{ageGroups.map((item) => <Row key={item.slug} active={get("age_group") === item.slug} onClick={() => toggle("age_group", item.slug)}>{item.name}</Row>)}</div>}
                </Section>
              )}

              {categories.length > 0 && (
                <Section title="Category">
                  <div className="space-y-1">
                    {visibleCats.map((item) => <Row key={item.slug} active={get("category") === item.slug} onClick={() => toggle("category", item.slug)}>{item.name}</Row>)}
                  </div>
                  {categories.length > 8 && <button type="button" onClick={() => setShowAllCats((value) => !value)} className="mt-3 text-xs underline underline-offset-4">{showAllCats ? "Show less" : "Show all categories"}</button>}
                </Section>
              )}

              <Section title="Price">
                <div className="flex flex-wrap gap-2">{PRICES.map((item) => <Chip key={item.value} active={get("price_range") === item.value} onClick={() => toggle("price_range", item.value)}>{item.label}</Chip>)}</div>
              </Section>

              <Section title="Size">
                <div className="grid grid-cols-4 gap-2">{SIZES.map((size) => <Chip key={size} active={get("size") === size} onClick={() => toggle("size", size)}>{size}</Chip>)}</div>
              </Section>

              {colors.length > 0 && (
                <Section title="Colour">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                    {colors.map((color) => (
                      <button key={color} type="button" onClick={() => toggle("color", color)} className="flex items-center gap-2 text-left text-sm">
                        <span className="h-5 w-5 shrink-0 rounded-full border border-stone-300" style={{ background: swatchBackground(color) }} />
                        <span className={get("color") === color ? "font-semibold text-black" : "text-stone-600"}>{color}</span>
                        {get("color") === color && <Check className="ml-auto h-3.5 w-3.5" />}
                      </button>
                    ))}
                  </div>
                </Section>
              )}

              {brands.length > 0 && (
                <Section title="Brand">
                  <div className="space-y-1">{brands.map((brand) => <Row key={brand.slug} active={get("brand") === brand.slug} onClick={() => toggle("brand", brand.slug)}>{brand.name}</Row>)}</div>
                </Section>
              )}

              <Section title="Special">
                <Row active={get("on_sale") === "true"} onClick={() => toggle("on_sale", "true")}>On sale</Row>
              </Section>
            </div>

            <footer className="flex gap-3 border-t border-stone-200 px-6 py-4">
              <button type="button" onClick={clearAll} disabled={pending} className="h-12 flex-1 border border-stone-300 text-xs uppercase tracking-wider disabled:opacity-50">Clear all</button>
              <button type="button" onClick={() => setOpen(false)} className="h-12 flex-[2] bg-black text-white text-xs uppercase tracking-wider">Show {totalCount} items</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
