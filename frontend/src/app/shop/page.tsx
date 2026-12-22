import Link from "next/link";
import { api } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import type { Category, Brand, Department, ProductListItem, AgeGroup, AgeGroupStage, Campaign } from "@/lib/types";

const DEPARTMENT_LABEL: Record<string, string> = { women: "Women", men: "Men", kids: "Kids", baby: "Babies" };
const VALID_STAGES: AgeGroupStage[] = ["baby", "kids", "teens"];

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const params = await searchParams;
  const stage = VALID_STAGES.includes(params.stage as AgeGroupStage) ? (params.stage as AgeGroupStage) : undefined;
  const sort = params.sort || "-updated_at";
  const department = params.department || "";
  const productParams: Record<string, string> = { ordering: sort, page_size: "24" };
  for (const key of ["gender", "age_group", "price_range", "size", "category", "brand", "on_sale", "color"]) {
    if (params[key]) productParams[key] = params[key]!;
  }
  if (department) productParams.department = department;
  if (stage) productParams.stage = stage;

  const facetParams: Record<string, string> = { has_products: "true" };
  if (department) facetParams.department = department;
  if (params.gender) facetParams.gender = params.gender;
  if (params.age_group) facetParams.age_group = params.age_group;
  if (stage) facetParams.stage = stage;

  const isAdultDept = department === "men" || department === "women";
  const [productsData, categoriesData, brandsData, ageGroupsData, departmentsData, campaignsData] = await Promise.all([
    api.products(productParams).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.categories(facetParams).catch(() => ({ results: [] as Category[], count: 0 })),
    api.brands(facetParams).catch(() => ({ results: [] as Brand[], count: 0 })),
    stage ? api.ageGroupsByStage(stage).catch(() => ({ stage, age_groups: [] as AgeGroup[], count: 0 })) : Promise.resolve({ stage: "", age_groups: [] as AgeGroup[], count: 0 }),
    api.departments().catch(() => [] as Department[]),
    api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0, next: null, previous: null })),
  ]);

  const products = productsData.results || [];
  const editorialLooks = (campaignsData.results || []).filter((campaign) => campaign.active && campaign.is_live && campaign.image && ["shop_look", "shop-look", "look"].includes(campaign.placement.toLowerCase())).slice(0, 2);
  const totalCount = productsData.count ?? products.length;
  const categories = categoriesData.results || [];
  const navigationCategories = categories.filter((category) => category.parent === null);
  const visibleNavigationCategories = navigationCategories.length ? navigationCategories : categories;
  const brands = brandsData.results || [];
  const ageGroups = (ageGroupsData.age_groups || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentDepartment = department ? departmentsData.find((item: Department) => item.slug === department) : undefined;
  const departmentLabel = currentDepartment?.name || DEPARTMENT_LABEL[department] || "";
  const heading = department === "women" ? "Women" : department === "men" ? "Men" : stage === "baby" ? "Babies" : stage === "kids" ? "Kids" : stage === "teens" ? "Teens" : departmentLabel || "New In";

  return (
    <main className="stitch-page lt-shop-reference lt-zara-shop min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-container lt-zara-catalogue mx-auto w-full max-w-[1920px] pb-16 pt-2">
        <div className="lt-zara-shop-heading">
          <div><span>{departmentLabel || "LarkTribe"}</span><h1>{heading === "New In" ? "New In" : `${heading} · New In`}</h1></div>
          <span>{totalCount} items</span>
        </div>
        <nav aria-label="Shop categories" className="lt-zara-category-nav">
          <Link href={department ? `/shop?department=${department}` : "/shop"} className={!params.category ? "is-active" : ""}>View all</Link>
          {visibleNavigationCategories.map((category) => (
            <Link key={category.slug} href={`/shop?${(() => { const query = new URLSearchParams(Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])))); query.set("category", category.slug); return query.toString(); })()}`} className={params.category === category.slug ? "is-active" : ""}>
              {category.name}
            </Link>
          ))}
        </nav>
        <div className="lt-zara-catalogue-toolbar">
          <ShopFilters categories={categories} brands={brands} ageGroups={ageGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} colors={[...new Set(products.flatMap((product) => product.colors || []))]} />
        </div>
        <section aria-label="Product listing" className="min-w-0">
          {products.length === 0 ? (
            <div className="py-24 text-center">
              <p className="font-serif text-2xl">No pieces found</p>
              <p className="mt-2 text-sm text-[#747878]">Try adjusting your filters to explore more of the collection.</p>
              <Link href="/shop" className="mt-6 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Clear filters</Link>
            </div>
          ) : <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} editorialLooks={editorialLooks} />}
        </section>
      </div>
    </main>
  );
}
