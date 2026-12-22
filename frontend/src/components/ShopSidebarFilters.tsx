"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import type { AgeGroup, Brand, Category } from "@/lib/types";

const PRICE_OPTIONS = [
  ["0-999", "Under KSh 1,000"],
  ["1000-1999", "KSh 1,000 – 1,999"],
  ["2000-2999", "KSh 2,000 – 2,999"],
  ["3000-4999", "KSh 3,000 – 4,999"],
  ["5000-", "KSh 5,000+"],
] as const;
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "2T", "3T", "4T"];

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-b border-[#e8e6e3] py-5">
    <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[.12em] text-[#222]">{title}</h3>
    <div className="space-y-2">{children}</div>
  </section>;
}

export default function ShopSidebarFilters({ categories, brands, ageGroups, showGender }: {
  categories: Category[]; brands: Brand[]; ageGroups: AgeGroup[]; showGender: boolean;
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
  const CheckRow = ({ name, value, label }: { name: string; value: string; label: string }) => (
    <label className="flex cursor-pointer items-center gap-2.5 text-[12px] text-[#555] hover:text-black">
      <input type="checkbox" checked={selected(name, value)} onChange={() => toggle(name, value)} className="h-3.5 w-3.5 accent-black" />
      <span>{label}</span>
    </label>
  );
  return <aside aria-label="Shop filters" className={pending ? "opacity-60" : ""}>
    {ageGroups.length > 0 && <FilterGroup title="Age">
      {ageGroups.map((item) => <CheckRow key={item.slug} name="age_group" value={item.slug} label={item.name} />)}
    </FilterGroup>}
    {showGender && <FilterGroup title="Gender">
      {["Girls", "Boys", "Unisex"].map((label) => <CheckRow key={label} name="gender" value={label.toLowerCase()} label={label} />)}
    </FilterGroup>}
    {categories.length > 0 && <FilterGroup title="Product type">
      {categories.map((item) => <CheckRow key={item.slug} name="category" value={item.slug} label={item.name} />)}
    </FilterGroup>}
    <FilterGroup title="Price">
      {PRICE_OPTIONS.map(([value, label]) => <CheckRow key={value} name="price_range" value={value} label={label} />)}
    </FilterGroup>
    <FilterGroup title="Size">
      <div className="flex flex-wrap gap-2">{SIZE_OPTIONS.map((size) =>
        <button key={size} type="button" aria-pressed={selected("size", size)} onClick={() => toggle("size", size)}
          className={`h-8 min-w-9 border px-2 text-[11px] ${selected("size", size) ? "border-black bg-black text-white" : "border-[#dedbd7] text-[#444] hover:border-black"}`}>{size}</button>
      )}</div>
    </FilterGroup>
    {brands.length > 0 && <FilterGroup title="Brand">
      {brands.map((item) => <CheckRow key={item.slug} name="brand" value={item.slug} label={item.name} />)}
    </FilterGroup>}
    <FilterGroup title="Offers">
      <CheckRow name="on_sale" value="true" label="Sale items" />
    </FilterGroup>
  </aside>;
}
