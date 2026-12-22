"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition, useState } from "react";
import { Plus, Minus } from "lucide-react";
import type { AgeGroup, Brand, Category } from "@/lib/types";

const PRICE_OPTIONS = [
  ["0-999", "Under KSh 1,000"],
  ["1000-1999", "KSh 1,000 – 1,999"],
  ["2000-2999", "KSh 2,000 – 2,999"],
  ["3000-4999", "KSh 3,000 – 4,999"],
  ["5000-", "KSh 5,000+"],
] as const;

function FilterGroup({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return <section className="lt-shop-filter-group">
    <button type="button" className="lt-shop-filter-heading" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span>{title}</span>{open ? <Minus size={13} strokeWidth={1.5} /> : <Plus size={13} strokeWidth={1.5} />}
    </button>
    {open && <div className="lt-shop-filter-options">{children}</div>}
  </section>;
}

export default function ShopSidebarFilters({ categories, brands, ageGroups, showGender, colors }: {
  categories: Category[]; brands: Brand[]; ageGroups: AgeGroup[]; showGender: boolean; colors: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const selected = (key: string, value: string) => params.get(key) === value;
  function toggle(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (next.get(key) === value) next.delete(key); else next.set(key, value);
    next.delete("page");
    startTransition(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  }
  const check = (key: string, value: string, label: string) => <label key={value} className="lt-shop-filter-row">
    <input type="checkbox" checked={selected(key, value)} onChange={() => toggle(key, value)} />
    <span>{label}</span>
  </label>;
  return <div aria-label="Shop filters" className={pending ? "opacity-60" : ""}>
    {ageGroups.length > 0 && <FilterGroup title="Age (months)">
      {ageGroups.map((item) => <label key={item.slug} className="lt-shop-filter-row">
        <input type="radio" name="age_group" checked={selected("age_group", item.slug)} onChange={() => toggle("age_group", item.slug)} />
        <span>{item.name}</span>
      </label>)}
    </FilterGroup>}
    {showGender && <FilterGroup title="Gender">
      {["Girls", "Boys", "Unisex"].map((label) => check("gender", label.toLowerCase(), label))}
    </FilterGroup>}
    {categories.length > 0 && <FilterGroup title="Product type">
      {categories.map((item) => check("category", item.slug, item.name))}
    </FilterGroup>}
    {colors.length > 0 && <FilterGroup title="Colour" defaultOpen={false}>
      <div className="lt-shop-filter-colors">{colors.map((color) => <button key={color} type="button" aria-label={`Filter by ${color}`} aria-pressed={selected("color", color)} onClick={() => toggle("color", color)} title={color} className={selected("color", color) ? "is-selected" : ""}><span style={{ background: color.toLowerCase() }} /></button>)}</div>
    </FilterGroup>}
    <FilterGroup title="Price" defaultOpen={false}>
      {PRICE_OPTIONS.map(([value, label]) => check("price_range", value, label))}
    </FilterGroup>
    {brands.length > 0 && <FilterGroup title="Brand" defaultOpen={false}>
      {brands.map((item) => check("brand", item.slug, item.name))}
    </FilterGroup>}
  </div>;
}
