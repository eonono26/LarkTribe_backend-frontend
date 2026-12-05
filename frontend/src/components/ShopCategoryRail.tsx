import Link from "next/link";
import type { Category } from "@/lib/types";

type Props = {
  categories: Category[];
  department?: string;
  activeCategory?: string;
  gender?: string;
  ageGroup?: string;
  stage?: string;
};

export default function ShopCategoryRail({ categories, department, activeCategory, gender, ageGroup, stage }: Props) {
  const items = categories
    .map((category) => ({
      category,
      image: category.primary_image?.file_url || category.media_files?.find((media) => media.media_type === "image")?.file_url || "",
    }))
    .filter((item) => item.image);

  if (!items.length) return null;

  function hrefFor(slug?: string) {
    const params = new URLSearchParams();
    if (department) params.set("department", department);
    if (gender) params.set("gender", gender);
    if (ageGroup) params.set("age_group", ageGroup);
    if (stage) params.set("stage", stage);
    if (slug) params.set("category", slug);
    return `/shop?${params.toString()}`;
  }

  return (
    <section className="mb-7" aria-label="Shop by category">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[10px] font-medium uppercase tracking-[0.2em] text-stone-500">Shop by category</h2>
        <span className="text-[10px] uppercase tracking-[0.14em] text-stone-400">{items.length} categories</span>
      </div>
      <div className="grid grid-flow-col auto-cols-[minmax(112px,1fr)] gap-3 overflow-x-auto pb-2 no-scrollbar sm:grid-flow-row sm:grid-cols-3 sm:auto-cols-auto lg:grid-cols-4 xl:grid-cols-5">
        {items.map(({ category, image }) => (
          <Link
            key={category.slug}
            href={hrefFor(category.slug)}
            aria-current={activeCategory === category.slug ? "page" : undefined}
            className={`group block min-w-0 ${activeCategory === category.slug ? "opacity-100" : "opacity-90 hover:opacity-100"}`}
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-[#f1efeb]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={category.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]" />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2">
              <span className={`truncate text-[10px] uppercase tracking-[0.14em] ${activeCategory === category.slug ? "font-semibold text-black" : "text-stone-600"}`}>{category.name}</span>
              <span aria-hidden="true" className="text-xs text-stone-400">↗</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
