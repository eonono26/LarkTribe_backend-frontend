"use client";

import { useState, useTransition } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { X, Plus, Minus, Check, SlidersHorizontal, ChevronDown } from "lucide-react";
import type { Category, Brand, AgeGroup } from "@/lib/types";
import { swatchBackground } from "@/lib/colors";
import { useShopView, type GridView } from "@/components/ShopView";

const GENDERS = [{ value: "girls", label: "Girls" }, { value: "boys", label: "Boys" }, { value: "unisex", label: "Unisex" }];
const PRICES = [
  { value: "0-999", label: "Under KSh 1,000" },
  { value: "1000-1999", label: "KSh 1,000 – 1,999" },
  { value: "2000-2999", label: "KSh 2,000 – 2,999" },
  { value: "3000-4999", label: "KSh 3,000 – 4,999" },
  { value: "5000-", label: "KSh 5,000 and above" },
];
const SORTS = [
  { value: "-updated_at", label: "Recommended" },
  { value: "-created_at", label: "Newest arrivals" },
  { value: "price", label: "Price: low to high" },
  { value: "-price", label: "Price: high to low" },
  { value: "-rating_avg", label: "Top rated" },
  { value: "-discount_percentage", label: "Biggest discount" },
];
const FILTER_KEYS = ["gender", "age_group", "category", "price_range", "price_min", "price_max", "size", "brand", "on_sale", "color", "material", "rating_min", "in_stock", "min_discount", "is_featured"];

type Props = {
  categories: Category[];
  brands: Brand[];
  ageGroups?: AgeGroup[];
  showGender?: boolean;
  totalCount: number;
  sort: string;
  colors?: string[];
  sizes?: string[];
  materials?: string[];
  sidebar?: React.ReactNode;
  children?: React.ReactNode;
};

function FilterGroup({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return <section className="lt-filter-group">
    <button type="button" className="lt-filter-group-title" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span>{title}</span>{open ? <Minus size={14} strokeWidth={1.5} /> : <Plus size={14} strokeWidth={1.5} />}
    </button>
    {open && <div className="lt-filter-group-content">{children}</div>}
  </section>;
}
function FilterCheck({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className="lt-filter-check">
    <span className={active ? "lt-filter-checkbox is-checked" : "lt-filter-checkbox"}>{active && <Check size={11} strokeWidth={2.5} />}</span>
    <span>{children}</span>
  </button>;
}

export default function ShopFilters({ categories, brands, ageGroups = [], showGender = true, totalCount, sort, colors = [], sizes = [], materials = [], sidebar, children }: Props) {
  const { view, setView } = useShopView();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [priceMin, setPriceMin] = useState(searchParams.get("price_min") || "");
  const [priceMax, setPriceMax] = useState(searchParams.get("price_max") || "");
  const [, startTransition] = useTransition();
  const get = (key: string) => searchParams.get(key) || "";
  const activeCount = FILTER_KEYS.filter((key) => get(key)).length;

  function push(params: URLSearchParams) {
    params.delete("page");
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }
  function toggle(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get(key) === value) params.delete(key);
    else params.set(key, value);
    push(params);
  }
  function setValue(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value); else params.delete(key);
    push(params);
  }
  function clearAll() {
    const params = new URLSearchParams(searchParams.toString());
    FILTER_KEYS.forEach((key) => params.delete(key));
    setPriceMin(""); setPriceMax("");
    push(params);
  }
  function applyPrice() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("price_range");
    if (priceMin.trim()) params.set("price_min", priceMin.trim()); else params.delete("price_min");
    if (priceMax.trim()) params.set("price_max", priceMax.trim()); else params.delete("price_max");
    push(params);
  }

  const chips: { key: string; label: string }[] = [];
  const addChip = (key: string, label: string) => { if (get(key)) chips.push({ key, label }); };
  addChip("gender", GENDERS.find((item) => item.value === get("gender"))?.label || get("gender"));
  addChip("age_group", ageGroups.find((item) => item.slug === get("age_group"))?.name || get("age_group"));
  addChip("category", categories.find((item) => item.slug === get("category"))?.name || get("category"));
  addChip("size", `Size ${get("size")}`);
  addChip("color", get("color"));
  addChip("brand", brands.find((item) => item.slug === get("brand"))?.name || get("brand"));
  addChip("material", get("material"));
  addChip("price_range", PRICES.find((item) => item.value === get("price_range"))?.label || get("price_range"));
  addChip("price_min", `Min KSh ${get("price_min")}`);
  addChip("price_max", `Max KSh ${get("price_max")}`);
  addChip("rating_min", `${get("rating_min")}★ & up`);
  addChip("in_stock", "In stock");
  addChip("on_sale", "On sale");
  addChip("min_discount", `${get("min_discount")}% off or more`);
  addChip("is_featured", "Featured");

  return <div className="lt-plp-layout">
    <aside className="lt-plp-sidebar" aria-label="Shop categories and filters">
      {sidebar}
      <div className="lt-filter-mobile-bar">
        <button type="button" onClick={() => setMobileOpen((value) => !value)} aria-expanded={mobileOpen}>
          <SlidersHorizontal size={15} /> Filters {activeCount > 0 && <span className="lt-filter-count">{activeCount}</span>} <ChevronDown size={14} className={mobileOpen ? "rotate-180" : ""} />
        </button>
        {activeCount > 0 && <button type="button" onClick={clearAll}>Clear all</button>}
      </div>
      <div className={`lt-plp-filter-groups ${mobileOpen ? "is-open" : ""}`}>
        <div className="lt-plp-filter-heading"><span>Filter by</span>{activeCount > 0 && <button type="button" onClick={clearAll}>Clear all</button>}</div>
        {showGender && <FilterGroup title="Gender" defaultOpen><div className="space-y-1">{GENDERS.map((item) => <FilterCheck key={item.value} active={get("gender") === item.value} onClick={() => toggle("gender", item.value)}>{item.label}</FilterCheck>)}</div></FilterGroup>}
        {ageGroups.length > 0 && <FilterGroup title="Age range"><div className="space-y-1">{ageGroups.map((item) => <FilterCheck key={item.slug} active={get("age_group") === item.slug} onClick={() => toggle("age_group", item.slug)}>{item.name}</FilterCheck>)}</div></FilterGroup>}
        {categories.length > 0 && <FilterGroup title="Category" defaultOpen><div className="space-y-1">{categories.map((item) => <FilterCheck key={item.slug} active={get("category") === item.slug} onClick={() => toggle("category", item.slug)}>{item.name}</FilterCheck>)}</div></FilterGroup>}
        {sizes.length > 0 && <FilterGroup title="Size"><div className="lt-filter-size-grid">{sizes.map((size) => <button type="button" key={size} aria-pressed={get("size") === size} className={get("size") === size ? "is-selected" : ""} onClick={() => toggle("size", size)}>{size}</button>)}</div></FilterGroup>}
        {colors.length > 0 && <FilterGroup title="Colour"><div className="lt-filter-colour-grid">{colors.map((color) => <button type="button" key={color} aria-pressed={get("color") === color} onClick={() => toggle("color", color)} title={color} className={get("color") === color ? "is-selected" : ""}><span style={{ background: swatchBackground(color) }} /><span>{color}</span></button>)}</div></FilterGroup>}
        <FilterGroup title="Price" defaultOpen>
          <div className="space-y-1.5">{PRICES.map((item) => <FilterCheck key={item.value} active={get("price_range") === item.value} onClick={() => { setPriceMin(""); setPriceMax(""); toggle("price_range", item.value); }}>{item.label}</FilterCheck>)}</div>
          <div className="lt-filter-custom-price"><label><span>Min (KSh)</span><input inputMode="numeric" type="number" min="0" value={priceMin} onChange={(event) => setPriceMin(event.target.value)} placeholder="0" /></label><label><span>Max (KSh)</span><input inputMode="numeric" type="number" min="0" value={priceMax} onChange={(event) => setPriceMax(event.target.value)} placeholder="Any" /></label><button type="button" onClick={applyPrice}>Apply</button></div>
        </FilterGroup>
        {brands.length > 0 && <FilterGroup title="Brand"><div className="space-y-1">{brands.map((brand) => <FilterCheck key={brand.slug} active={get("brand") === brand.slug} onClick={() => toggle("brand", brand.slug)}>{brand.name}</FilterCheck>)}</div></FilterGroup>}
        {materials.length > 0 && <FilterGroup title="Material"><div className="space-y-1">{materials.map((material) => <FilterCheck key={material} active={get("material") === material} onClick={() => toggle("material", material)}>{material}</FilterCheck>)}</div></FilterGroup>}
        <FilterGroup title="Customer rating"><div className="space-y-1">{[4, 3, 2, 1].map((rating) => <FilterCheck key={rating} active={get("rating_min") === String(rating)} onClick={() => toggle("rating_min", String(rating))}><span className="text-amber-600">{"★".repeat(rating)}{"☆".repeat(5-rating)}</span> & up</FilterCheck>)}</div></FilterGroup>
        <FilterGroup title="Availability"><FilterCheck active={get("in_stock") === "true"} onClick={() => toggle("in_stock", "true")}>In stock</FilterCheck></FilterGroup>
        <FilterGroup title="Special offers">
          <div className="space-y-1">
            <FilterCheck active={get("on_sale") === "true"} onClick={() => toggle("on_sale", "true")}>On sale</FilterCheck>
            {[10, 20, 30, 50].map((discount) => (
              <FilterCheck key={discount} active={get("min_discount") === String(discount)} onClick={() => toggle("min_discount", String(discount))}>
                {discount}% off or more
              </FilterCheck>
            ))}
            <FilterCheck active={get("is_featured") === "true"} onClick={() => toggle("is_featured", "true")}>Featured products</FilterCheck>
          </div>
        </FilterGroup>
      </div>
    </aside>
    <div className="lt-plp-catalogue">
      <div className="lt-plp-toolbar">
        <span className="lt-plp-product-count">{totalCount} products</span>
        <label className="lt-plp-sort"><span>Sort by</span><select value={sort} onChange={(event) => setValue("sort", event.target.value)}>{SORTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <div className="lt-plp-controls"><div className="lt-plp-views" role="group" aria-label="Product grid view"><span>View</span>{([2,4,6] as GridView[]).map((option,index) => <button key={option} type="button" aria-pressed={view === option} aria-label={["Large images","Standard grid","Images only"][index]} onClick={() => setView(option)}>{index+1}</button>)}</div></div>
        {chips.length > 0 && <div className="lt-plp-active">{chips.map((chip) => <button key={chip.key} type="button" onClick={() => { const p = new URLSearchParams(searchParams.toString()); p.delete(chip.key); push(p); }}>{chip.label}<X size={12} /></button>)}<button type="button" onClick={clearAll}>Clear all</button></div>}
      </div>
      {children}
    </div>
  </div>;
}
