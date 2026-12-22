"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { Category, Department } from "@/lib/types";

type Props = {
  departments: Department[];
  categories: Category[];
  activeDepartment: string;
  activeCategory?: string;
  search: Record<string, string | undefined>;
};

export default function ShopSidebar({ departments, categories, activeDepartment, activeCategory, search }: Props) {
  const [expanded, setExpanded] = useState<string>(activeDepartment || "");
  const href = (updates: Record<string, string>) => {
    const params = new URLSearchParams(Object.entries(search).filter((entry): entry is [string, string] => Boolean(entry[1])));
    Object.entries(updates).forEach(([key, value]) => value ? params.set(key, value) : params.delete(key));
    return `/shop${params.size ? `?${params.toString()}` : ""}`;
  };

  const sortedDepartments = [...departments].filter((item) => item.is_active).sort((a, b) => a.order - b.order);
  const sortedCategories = [...categories].filter((item) => item.is_active).sort((a, b) => a.order - b.order);

  return (
    <aside className="lt-zara-sidebar" aria-label="Shop departments and categories">
      <div className="lt-zara-sidebar-group">
        <Link href={href({ department: "", category: "", stage: "" })} className={!activeDepartment && !activeCategory ? "is-active" : ""}>NEW IN</Link>
      </div>
      <nav className="lt-zara-sidebar-accordions" aria-label="Shop departments">
        {sortedDepartments.map((department) => {
          const departmentCategories = sortedCategories.filter((category) =>
            typeof category.department === "object" && category.department?.slug === department.slug
          );
          const isExpanded = expanded === department.slug;
          const topLevel = departmentCategories.filter((category) => category.parent === null);
          const roots = topLevel.length ? topLevel : departmentCategories;
          return (
            <section className="lt-zara-sidebar-group lt-zara-department-accordion" key={department.slug}>
              <div className="lt-zara-department-heading">
                <Link
                  href={href({ department: department.slug, category: "", stage: "" })}
                  className={activeDepartment === department.slug ? "is-active" : ""}
                >
                  {department.name.toUpperCase()}
                </Link>
                <button
                  type="button"
                  aria-label={`${isExpanded ? "Collapse" : "Expand"} ${department.name} categories`}
                  aria-expanded={isExpanded}
                  onClick={() => setExpanded(isExpanded ? "" : department.slug)}
                >
                  {isExpanded ? <ChevronDown size={14} strokeWidth={1.5} /> : <ChevronRight size={14} strokeWidth={1.5} />}
                </button>
              </div>
              {isExpanded && (
                <div className="lt-zara-sidebar-category-list">
                  {roots.map((category) => {
                    const children = departmentCategories.filter((child) => child.parent === category.id);
                    return (
                      <div key={category.slug}>
                        <Link href={href({ department: department.slug, category: category.slug })} className={activeCategory === category.slug ? "is-active" : ""}>
                          {category.name}
                        </Link>
                        {children.length > 0 && (
                          <div className="lt-zara-sidebar-subcategories">
                            {children.map((child) => (
                              <Link key={child.slug} href={href({ department: department.slug, category: child.slug })} className={activeCategory === child.slug ? "is-active" : ""}>
                                {child.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {departmentCategories.length === 0 && <span className="lt-zara-sidebar-empty">No categories yet</span>}
                </div>
              )}
            </section>
          );
        })}
      </nav>
    </aside>
  );
}
