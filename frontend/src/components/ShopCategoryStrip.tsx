import Link from "next/link";
import type { Category, Department } from "@/lib/types";

type Props = {
  departments: Department[];
  categories: Category[];
  activeDepartment: string;
  activeCategory?: string;
  search: Record<string, string | undefined>;
};

/** One horizontal row: departments at the top level, their categories once inside one. */
export default function ShopCategoryStrip({ departments, categories, activeDepartment, activeCategory, search }: Props) {
  const href = (updates: Record<string, string>) => {
    const params = new URLSearchParams(Object.entries(search).filter((entry): entry is [string, string] => Boolean(entry[1])));
    Object.entries(updates).forEach(([key, value]) => value ? params.set(key, value) : params.delete(key));
    return `/shop${params.size ? `?${params.toString()}` : ""}`;
  };

  const inDepartment = categories
    .filter((c) => c.is_active && c.product_count > 0 && typeof c.department === "object" && c.department?.slug === activeDepartment)
    .sort((a, b) => a.order - b.order)
    // Two catalogue categories can share a name; show the first only.
    .filter((c, i, all) => all.findIndex((other) => other.name === c.name) === i);

  const links = activeDepartment
    ? [
        { key: "all", label: "View all", href: href({ category: "" }), active: !activeCategory },
        ...inDepartment.map((c) => ({ key: c.slug, label: c.name, href: href({ category: c.slug }), active: activeCategory === c.slug })),
      ]
    : [
        { key: "new", label: "New in", href: href({ department: "", category: "", stage: "" }), active: !activeCategory },
        ...departments.filter((d) => d.is_active && d.product_count > 0).sort((a, b) => a.order - b.order)
          .map((d) => ({ key: d.slug, label: d.name, href: href({ department: d.slug, category: "", stage: "" }), active: false })),
      ];

  return (
    <nav className="lt-plp-categories" aria-label="Shop categories">
      {links.map((link) => (
        <Link key={link.key} href={link.href} aria-current={link.active ? "page" : undefined}>{link.label}</Link>
      ))}
    </nav>
  );
}
