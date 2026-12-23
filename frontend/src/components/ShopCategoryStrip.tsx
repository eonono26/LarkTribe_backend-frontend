import Link from "next/link";
import type { Category, Department } from "@/lib/types";

type Props = {
  departments: Department[];
  categories: Category[];
  activeDepartment: string;
  activeCategory?: string;
  search: Record<string, string | undefined>;
};

/** Department navigation stays visible; the selected department expands into populated categories. */
export default function ShopCategoryStrip({ departments, categories, activeDepartment, activeCategory, search }: Props) {
  const href = (updates: Record<string, string>) => {
    const params = new URLSearchParams(Object.entries(search).filter((entry): entry is [string, string] => Boolean(entry[1])));
    Object.entries(updates).forEach(([key, value]) => value ? params.set(key, value) : params.delete(key));
    return `/shop${params.size ? `?${params.toString()}` : ""}`;
  };
  const visibleDepartments = departments.filter((d) => d.is_active).sort((a, b) => a.order - b.order);
  const selected = visibleDepartments.find((d) => d.slug === activeDepartment);
  const selectedCategories = categories
    .filter((c) => c.is_active && c.product_count > 0 && c.department?.slug === activeDepartment)
    .sort((a, b) => a.order - b.order)
    .filter((c, i, all) => all.findIndex((other) => other.slug === c.slug) === i);

  return (
    <nav className="lt-plp-categories" aria-label="Shop departments and categories">
      <Link href={href({ department: "", category: "", stage: "" })} aria-current={!activeDepartment ? "page" : undefined}>New in</Link>
      {visibleDepartments.map((department) => (
        <div className="lt-plp-department" key={department.id}>
          <Link
            href={href({ department: department.slug, category: "", stage: "" })}
            aria-current={activeDepartment === department.slug && !activeCategory ? "page" : undefined}
            aria-expanded={activeDepartment === department.slug}
          >{department.name}</Link>
          {selected?.slug === department.slug && (
            <div className="lt-plp-department-categories">
              <Link href={href({ category: "" })} aria-current={!activeCategory ? "page" : undefined}>View all {department.name}</Link>
              {selectedCategories.map((category) => (
                <Link key={category.id} href={href({ category: category.slug })} aria-current={activeCategory === category.slug ? "page" : undefined}>{category.name}</Link>
              ))}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
