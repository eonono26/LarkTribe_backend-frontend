import Link from "next/link";
import { api } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import ShopSidebarFilters from "@/components/ShopSidebarFilters";
import SortSelect from "@/components/SortSelect";
import type { Category, Brand, Department, ProductListItem, AgeGroup, AgeGroupStage } from "@/lib/types";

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
  const [productsData, categoriesData, brandsData, ageGroupsData, departmentsData] = await Promise.all([
    api.products(productParams).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.categories(facetParams).catch(() => ({ results: [] as Category[], count: 0 })),
    api.brands(facetParams).catch(() => ({ results: [] as Brand[], count: 0 })),
    stage ? api.ageGroupsByStage(stage).catch(() => ({ stage, age_groups: [] as AgeGroup[], count: 0 })) : Promise.resolve({ stage: "", age_groups: [] as AgeGroup[], count: 0 }),
    api.departments().catch(() => [] as Department[]),
  ]);

  const products = productsData.results || [];
  const totalCount = productsData.count ?? products.length;
  const categories = categoriesData.results || [];
  const brands = brandsData.results || [];
  const ageGroups = (ageGroupsData.age_groups || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentDepartment = department ? departmentsData.find((item: Department) => item.slug === department) : undefined;
  const departmentLabel = currentDepartment?.name || DEPARTMENT_LABEL[department] || "";
  const heading = department === "women" ? "Women" : department === "men" ? "Men" : stage === "baby" ? "Babies" : stage === "kids" ? "Kids" : stage === "teens" ? "Teens" : departmentLabel || "All Products";

  return (
    <main className="stitch-page lt-shop-reference lt-zara-shop min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-container mx-auto w-full max-w-[1920px] px-4 pb-16 pt-5 sm:px-6 lg:px-10 xl:px-12">
        <header className="lt-zara-shop-heading mb-5 md:mb-7">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[9px] font-medium uppercase tracking-[.2em] text-[#777]">LarkTribe / Collection</p>
              <h1 className="text-[25px] font-normal uppercase leading-none tracking-[-.035em] sm:text-[30px]">{heading}</h1>
            </div>
            <span className="pb-1 text-[10px] uppercase tracking-[.08em] text-[#666]">{totalCount.toLocaleString()} items</span>
          </div>
        </header>

        <div className="lt-zara-mobile-filters mb-4 lg:hidden">
          <ShopFilters categories={categories} brands={brands} ageGroups={ageGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} />
        </div>

        <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-[calc(var(--header-h,4rem)+1rem)]">
              <div className="mb-3 flex items-center justify-between border-b border-[#e8e8e8] pb-3">
                <span className="text-[10px] font-medium uppercase tracking-[.12em]">Filters</span>
                <Link href="/shop" className="text-[9px] uppercase tracking-[.1em] text-[#777] hover:text-black">Clear all</Link>
              </div>
              <ShopSidebarFilters categories={categories} ageGroups={ageGroups} showGender={!isAdultDept} colors={[...new Set(products.flatMap((product) => product.colors || []))]} />
            </div>
          </aside>

          <section aria-label="Product listing" className="min-w-0">
            <div className="lt-zara-desktop-toolbar mb-4 hidden min-h-9 items-center justify-between border-b border-[#e8e8e8] pb-3 lg:flex">
              <span className="text-[10px] uppercase tracking-[.1em] text-[#666]">{totalCount.toLocaleString()} items</span>
              <div className="flex items-center gap-2">
                <span className="text-[9px] uppercase tracking-[.12em] text-[#666]">Sort by</span>
                <SortSelect current={sort} />
              </div>
            </div>
            {products.length === 0 ? (
              <div className="py-24 text-center">
                <p className="font-serif text-2xl">No pieces found</p>
                <p className="mt-2 text-sm text-[#747878]">Try adjusting your filters to explore more of the collection.</p>
                <Link href="/shop" className="mt-6 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Clear filters</Link>
              </div>
            ) : <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} />}
          </section>
        </div>
      </div>
    </main>
  );
}
