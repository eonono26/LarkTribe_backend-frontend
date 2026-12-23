"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { X, Plus, Minus, Check } from "lucide-react";
import type { Category, Brand, AgeGroup } from "@/lib/types";
import { swatchBackground } from "@/lib/colors";
import { useShopView, type GridView } from "@/components/ShopView";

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
  sidebar?: React.ReactNode;
  children?: React.ReactNode;
};

function Section({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-stone-100">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-4 text-left">
        <span className="t-label">{title}</span>
        {open ? <Minus className="w-4 h-4 text-stone-400" strokeWidth={1.5} /> : <Plus className="w-4 h-4 text-stone-400" strokeWidth={1.5} />}
      </button>
      {open && <div className="pb-5">{children}</div>}
    </div>
  );
}
function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`px-3 h-8 rounded-none text-[11px] tracking-wide whitespace-nowrap shrink-0 border transition ${active ? "bg-[#0B0B0B] text-white border-[#0B0B0B]" : "bg-white text-[#1A1A1A] border-[#E5E5E5] hover:border-[#0B0B0B]"}`}>{children}</button>;
}
function Row({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="w-full flex items-center gap-2.5 py-1.5 text-left group">
      <span className={`w-3.5 h-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${active ? "bg-black border-black" : "border-stone-300 group-hover:border-black"}`}>{active && <Check className="w-3 h-3 text-white" strokeWidth={2.5} />}</span>
      <span className={`text-[12px] ${active ? "text-black" : "text-stone-600 group-hover:text-black"}`}>{children}</span>
    </button>
  );
}

export default function ShopFilters({ categories, brands, ageGroups = [], showGender = true, totalCount, sort: _sort, colors = [], sidebar, children }: Props) {
  const { view, setView } = useShopView();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showAllCats, setShowAllCats] = useState(false);
  const [, startTransition] = useTransition();
  const get = (key: string) => searchParams.get(key) || "";

  function push(params: URLSearchParams) {
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }
  function toggle(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get(key) === value) params.delete(key);
    else params.set(key, value);
    push(params);
  }
  function clearAll() {
    const params = new URLSearchParams(searchParams.toString());
    FILTER_KEYS.forEach((key) => params.delete(key));
    push(params);
  }

  const chips: { key: string; label: string }[] = [];
  if (get("gender")) chips.push({ key: "gender", label: GENDERS.find((item) => item.value === get("gender"))?.label || get("gender") });
  if (get("age_group")) chips.push({ key: "age_group", label: ageGroups.find((item) => item.slug === get("age_group"))?.name || get("age_group") });
  if (get("category")) chips.push({ key: "category", label: categories.find((item) => item.slug === get("category"))?.name || get("category") });
  if (get("price_range")) chips.push({ key: "price_range", label: PRICES.find((item) => item.value === get("price_range"))?.label || get("price_range") });
  if (get("size")) chips.push({ key: "size", label: `Size ${get("size")}` });
  if (get("brand")) chips.push({ key: "brand", label: brands.find((item) => item.slug === get("brand"))?.name || get("brand") });
  if (get("on_sale")) chips.push({ key: "on_sale", label: "On sale" });
  if (get("color")) chips.push({ key: "color", label: get("color") });
  const visibleCats = showAllCats ? categories : categories.slice(0, 8);
  const hasQuickRow = showGender || ageGroups.length > 0;

  return (
    <div className="lt-plp-layout">
      <aside className="lt-plp-sidebar" aria-label="Shop categories and filters">
        {sidebar}
        <div className="lt-plp-filter-heading"><span>Filter</span>{chips.length > 0 && <button type="button" onClick={clearAll}>Clear all</button>}</div>
        {hasQuickRow && <Section title="Department" defaultOpen>
          {showGender && <div className="flex flex-wrap gap-2">{GENDERS.map((item) => <Chip key={item.value} active={get("gender") === item.value} onClick={() => toggle("gender", item.value)}>{item.label}</Chip>)}</div>}
          {ageGroups.length > 0 && <div className="mt-3 space-y-1">{ageGroups.map((item) => <Row key={item.slug} active={get("age_group") === item.slug} onClick={() => toggle("age_group", item.slug)}>{item.name}</Row>)}</div>}
        </Section>}
        {categories.length > 0 && <Section title="Category" defaultOpen>
          <div className="space-y-1">{visibleCats.map((item) => <Row key={item.slug} active={get("category") === item.slug} onClick={() => toggle("category", item.slug)}>{item.name}</Row>)}</div>
          {categories.length > 8 && <button type="button" onClick={() => setShowAllCats((value) => !value)} className="mt-3 text-xs underline underline-offset-4">{showAllCats ? "Show less" : "Show all categories"}</button>}
        </Section>}
        <Section title="Price"><div className="space-y-1">{PRICES.map((item) => <Row key={item.value} active={get("price_range") === item.value} onClick={() => toggle("price_range", item.value)}>{item.label}</Row>)}</div></Section>
        <Section title="Size"><div className="grid grid-cols-4 gap-1.5">{SIZES.map((size) => <Chip key={size} active={get("size") === size} onClick={() => toggle("size", size)}>{size}</Chip>)}</div></Section>
        {colors.length > 0 && <Section title="Colour"><div className="grid grid-cols-2 gap-x-3 gap-y-2">{colors.map((color) => <button key={color} type="button" onClick={() => toggle("color", color)} className="flex items-center gap-2 text-left text-xs"><span className="h-4 w-4 shrink-0 rounded-full border border-stone-300" style={{ background: swatchBackground(color) }} /><span className={get("color") === color ? "font-semibold text-black" : "text-stone-600"}>{color}</span>{get("color") === color && <Check className="ml-auto h-3.5 w-3.5" />}</button>)}</div></Section>}
        {brands.length > 0 && <Section title="Brand"><div className="space-y-1">{brands.map((brand) => <Row key={brand.slug} active={get("brand") === brand.slug} onClick={() => toggle("brand", brand.slug)}>{brand.name}</Row>)}</div></Section>}
        <Section title="Special"><Row active={get("on_sale") === "true"} onClick={() => toggle("on_sale", "true")}>On sale</Row></Section>
      </aside>
      <div className="lt-plp-catalogue">
        <div className="lt-plp-toolbar">
          <span className="lt-plp-product-count">{totalCount} products</span>
          <div className="lt-plp-controls"><div className="lt-plp-views" role="group" aria-label="Product grid view">
            <span>View</span>{([2, 4, 6] as GridView[]).map((option, index) => <button key={option} type="button" aria-pressed={view === option} aria-label={["Large images", "Standard grid", "Images only"][index]} onClick={() => setView(option)}>{index + 1}</button>)}
          </div></div>
          {chips.length > 0 && <div className="lt-plp-active">{chips.map((chip) => <button key={chip.key} type="button" onClick={() => toggle(chip.key, get(chip.key))}>{chip.label} <X className="h-3 w-3" /></button>)}<button type="button" onClick={clearAll}>Clear all</button></div>}
        </div>
        {children}
      </div>
    </div>
  );
}
