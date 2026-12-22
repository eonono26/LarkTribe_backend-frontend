"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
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

export default function ShopFilters({ categories, brands, ageGroups = [], showGender = true, totalCount, sort, colors = [] }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [showAllCats, setShowAllCats] = useState(false);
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
  function setView(view: string) {\n    const p = new URLSearchParams(searchParams.toString());\n    p.set("view", view);\n    push(p);\n  }\n  function clearAll() {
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
      {/* Zara-style compact catalogue controls; existing filter logic remains in the drawer. */}
      <div className="lt-shop-filter-bar sticky top-[var(--header-h,4rem)] z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="container-shell">
          <div className="lt-zara-controls-row">
            <div className="lt-zara-view-control" aria-label="Product grid layout">
              <span>View</span>
              {["1", "2", "3"].map((view) => (
                <button key={view} type="button" aria-pressed={get("view") === view || (!get("view") && view === "3")} onClick={() => setView(view)}>{view}</button>
              ))}
            </div>
            <div className="lt-zara-filter-sort">
              <button onClick={() => setOpen(true)} aria-expanded={open} aria-haspopup="dialog" className="lt-zara-filter-trigger">
                Filters{chips.length > 0 ? <span> ({chips.length})</span> : null}
              </button>
              <SortSelect current={sort} />
            </div>
          </div>
          {chips.length > 0 && (
            <div className="lt-zara-active-filters">
              {chips.map((c) => (
                <button key={c.key} onClick={() => toggle(c.key, get(c.key))}>{c.label} <X className="h-3 w-3" /></button>
              ))}
              <button onClick={clearAll}>Clear all</button>
            </div>
          )}
