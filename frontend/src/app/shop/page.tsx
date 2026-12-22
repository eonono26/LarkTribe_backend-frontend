import Link from "next/link";
import { api } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import ShopSidebarFilters from "@/components/ShopSidebarFilters";
import SortSelect from "@/components/SortSelect";
import GrowthChart from "@/components/rail/GrowthChart";
import type { Category, Brand, Department, ProductListItem, AgeGroup, AgeGroupStage } from "@/lib/types";

const GENDER_LABEL: Record<string, string> = { girls: "Girls", boys: "Boys", unisex: "Unisex" };
const DEPARTMENT_LABEL: Record<string, string> = { women: "Women", men: "Men", kids: "Kids", baby: "Babies" };
const STAGE_LABEL: Record<string, string> = { baby: "Babies", kids: "Kids", teens: "Teens" };
const VALID_STAGES: AgeGroupStage[] = ["baby", "kids", "teens"];

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const params = await searchParams;
  const stage = VALID_STAGES.includes(params.stage as AgeGroupStage) ? (params.stage as AgeGroupStage) : undefined;
  const sort = params.sort || "-updated_at";
  const department = params.department || "";

  const productParams: Record<string, string> = { ordering: sort, page_size: "24" };
  if (department) productParams.department = department;
  if (params.gender) productParams.gender = params.gender;
  if (params.age_group) productParams.age_group = params.age_group;
  if (stage) productParams.stage = stage;
  if (params.price_range) productParams.price_range = params.price_range;
  if (params.size) productParams.size = params.size;
  if (params.category) productParams.category = params.category;
  if (params.brand) productParams.brand = params.brand;
  if (params.on_sale) productParams.on_sale = params.on_sale;

  const facetParams: Record<string, string> = { has_products: "true" };
  if (department) facetParams.department = department;
  if (params.gender) facetParams.gender = params.gender;
  if (params.age_group) facetParams.age_group = params.age_group;
  if (stage) facetParams.stage = stage;

  const isAdultDept = department === "men" || department === "women";

  const [productsData, categoriesData, brandsData, ageGroupsData, departmentsData, deptCategoriesData] = await Promise.all([
    api.products(productParams).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.categories(facetParams).catch(() => ({ results: [] as Category[], count: 0 })),
    api.brands(facetParams).catch(() => ({ results: [] as Brand[], count: 0 })),
    stage ? api.ageGroupsByStage(stage).catch(() => ({ stage, age_groups: [] as AgeGroup[], count: 0 })) : Promise.resolve({ stage: "", age_groups: [] as AgeGroup[], count: 0 }),
    api.departments().catch(() => [] as Department[]),
    isAdultDept ? api.categories({ department, page_size: "300" }).catch(() => ({ results: [] as Category[], count: 0 })) : Promise.resolve({ results: [] as Category[], count: 0 }),
  ]);

  const products = productsData.results || [];
  const totalCount = productsData.count ?? products.length;
  const categories = categoriesData.results || [];
  const brands = brandsData.results || [];
  const stageAgeGroups = (ageGroupsData.age_groups || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const currentDepartment = department ? departmentsData.find((d: Department) => d.slug === department) : undefined;
  const deptLabel = department ? currentDepartment?.name || DEPARTMENT_LABEL[department] || department : "";
  const categoryLabel = params.category
    ? (deptCategoriesData.results || []).find((c) => c.slug === params.category)?.name || categories.find((c) => c.slug === params.category)?.name || ""
    : "";
  const heading = department === "women" ? (categoryLabel ? "Women's " + categoryLabel : "Women's Clothing") : department === "men" ? (categoryLabel ? "Men's " + categoryLabel : "Men's Clothing") : [deptLabel, categoryLabel, stage ? STAGE_LABEL[stage] : null, params.gender ? GENDER_LABEL[params.gender] : null].filter(Boolean).join(" ") || "All Products";
  const breadcrumbLabel = department === "women" ? "Women's Collection" : department === "men" ? "Men's Collection" : heading;
  const categoryDescription = department === "women" ? "Discover easy dresses, versatile tops, everyday denim, and polished pieces for work, weekends, and occasions." : department === "men" ? "Explore relaxed shirts, smart-casual staples, comfortable trousers, and versatile footwear for everyday life." : "Explore versatile clothing, footwear, and accessories selected for everyday style in Kenya.";

  function withParams(overrides: Record<string, string | undefined>) {
    const next: Record<string, string> = {};
    if (department) next.department = department;
    if (stage) next.stage = stage;
    if (params.gender) next.gender = params.gender;
    if (params.age_group) next.age_group = params.age_group;
    if (params.category) next.category = params.category;
    if (params.sort) next.sort = params.sort;
    if (params.brand) next.brand = params.brand;
    if (params.on_sale) next.on_sale = params.on_sale;
    if (params.price_range) next.price_range = params.price_range;
    if (params.size) next.size = params.size;
    for (const [k, v] of Object.entries(overrides)) {
      if (v === undefined) delete next[k]; else next[k] = v;
    }
    return `?${new URLSearchParams(next).toString()}`;
  }

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <header className="lt-container pb-5 pt-7 md:pt-9">
        <nav aria-label="Breadcrumb" className="mb-5 text-[10px] uppercase tracking-[.14em] text-[#747878]">
          <Link href="/" className="hover:text-black">Home</Link><span className="px-2">/</span><Link href="/shop" className="hover:text-black">Shop</Link><span className="px-2">/</span><span className="text-[#1C1B1B]">{breadcrumbLabel}</span>
        </nav>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="font-sans text-[22px] font-medium uppercase tracking-[.035em] sm:text-[26px]">{heading}</h1>
            <p className="mt-2 max-w-2xl text-xs leading-5 text-[#777]">{categoryDescription}</p>
          </div>
          <span className="hidden shrink-0 text-[11px] uppercase tracking-[.1em] text-[#555] sm:block">{totalCount.toLocaleString()} items</span>
        </div>
      </header>
      <nav aria-label="Shop departments" className="lt-container mb-5 overflow-x-auto border-y border-[#e7e5e2]">
        <div className="flex min-w-max items-center gap-7">
          {[
            { label: "All", href: "/shop", active: !department && !stage },
            { label: "Babies", href: "/shop?stage=baby", active: stage === "baby" },
            { label: "Kids", href: "/shop?stage=kids", active: stage === "kids" },
            { label: "Women", href: "/shop?department=women", active: department === "women" },
            { label: "Men", href: "/shop?department=men", active: department === "men" },
          ].map((item) => <Link key={item.label} href={item.href} aria-current={item.active ? "page" : undefined} className={`border-b pb-3 pt-4 text-[11px] uppercase tracking-[.12em] ${item.active ? "border-black text-black" : "border-transparent text-[#666]"}`}>{item.label}</Link>)}
        </div>
      </nav>
      {categories.length > 0 && <nav aria-label="Browse categories" className="lt-container mb-4 overflow-x-auto">
        <div className="flex min-w-max items-center gap-5 border-b border-[#efeeec]">
          <Link href={withParams({ category: undefined })} aria-current={!params.category ? "page" : undefined} className={`pb-3 text-[10px] uppercase tracking-[.12em] ${!params.category ? "font-medium text-black" : "text-[#777]"}`}>All</Link>
          {categories.map((category) => <Link key={category.slug} href={withParams({ category: category.slug })} aria-current={params.category === category.slug ? "page" : undefined} className={`pb-3 text-[10px] uppercase tracking-[.12em] ${params.category === category.slug ? "font-medium text-black" : "text-[#777]"}`}>{category.name}</Link>)}
        </div>
      </nav>}
      <div className="lt-container pb-16">
        <div className="mb-4 flex items-center justify-between border-b border-[#e7e5e2] py-3">
          <div className="flex items-center gap-3">
            <span className="text-[11px] uppercase tracking-[.1em] text-[#333]">{totalCount.toLocaleString()} items</span>
            <div className="lg:hidden"><ShopFilters categories={categories} brands={brands} ageGroups={stageAgeGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} /></div>
          </div>
          <div className="flex items-center gap-2"><span className="hidden text-[10px] uppercase tracking-[.12em] text-[#666] sm:inline">Sort by</span><SortSelect current={sort} /></div>
        </div>
        <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]">
          <div className="hidden lg:block"><ShopSidebarFilters categories={categories} brands={brands} ageGroups={stageAgeGroups} showGender={!isAdultDept} /></div>
          <section aria-label="Products" className="min-w-0">
            {products.length === 0 ? (
              <div className="py-24 text-center"><p className="font-serif text-2xl">No pieces found</p><p className="mt-2 text-sm text-[#747878]">Try adjusting your filters to explore more of the collection.</p><Link href={`/shop${department ? `?department=${department}` : ""}`} className="mt-6 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Clear filters</Link></div>
            ) : <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} />}
          </section>
        </div>
      </div>
      {(stage === "baby" || stage === "kids") && <div className="border-t border-[#DCD9D5] py-12"><GrowthChart initialStage={stage} /></div>}
    </main>
  );
}
