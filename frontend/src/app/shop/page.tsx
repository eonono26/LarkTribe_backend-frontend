import Link from "next/link";
import { api } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import ShopSidebar from "@/components/ShopSidebar";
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
  const [productsData, categoriesData, brandsData, ageGroupsData, departmentsData, categoryTreeData] = await Promise.all([
    api.products(productParams).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.categories(facetParams).catch(() => ({ results: [] as Category[], count: 0 })),
    api.brands(facetParams).catch(() => ({ results: [] as Brand[], count: 0 })),
    stage ? api.ageGroupsByStage(stage).catch(() => ({ stage, age_groups: [] as AgeGroup[], count: 0 })) : Promise.resolve({ stage: "", age_groups: [] as AgeGroup[], count: 0 }),
    api.departments().catch(() => [] as Department[]),
    api.categoryTree().catch(() => [] as (Department & { categories: Category[] })[]),
  ]);

  const products = productsData.results || [];
  const totalCount = productsData.count ?? products.length;
  const categories = categoriesData.results || [];
  const sidebarCategories = categoryTreeData.length ? categoryTreeData.flatMap((group) => group.categories || []) : categories;
  const navigationCategories = categories.filter((category) => category.parent === null);
  const visibleNavigationCategories = navigationCategories.length ? navigationCategories : categories;
  const brands = brandsData.results || [];
  const ageGroups = (ageGroupsData.age_groups || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentDepartment = department ? departmentsData.find((item: Department) => item.slug === department) : undefined;
  const departmentLabel = currentDepartment?.name || DEPARTMENT_LABEL[department] || "";

  const view = params.view === "2" ? "2" : "4";
  const shopHref = (updates: Record<string, string>) => {
    const query = new URLSearchParams(Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1]))));
    Object.entries(updates).forEach(([key, value]) => value ? query.set(key, value) : query.delete(key));
    return `/shop${query.size ? `?${query.toString()}` : ""}`;
  };

  return (
    <main className="stitch-page lt-shop-reference lt-zara-shop min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-zara-shell page-x mx-auto w-full">
        <ShopSidebar
          departments={departmentsData}
          categories={sidebarCategories}
          activeDepartment={department}
          activeCategory={params.category}
          search={params}
        />
        <div className="lt-zara-catalogue">
          <h1 className="sr-only">{departmentLabel ? `New In ${departmentLabel}` : "New In"}</h1>
          <div className="lt-zara-catalogue-toolbar">
            <ShopFilters categories={categories} brands={brands} ageGroups={ageGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} colors={[...new Set(products.flatMap((product) => product.colors || []))]} view={view} />
          </div>
          <section aria-label="Product listing" className="min-w-0">
            {products.length === 0 ? (
              <div className="py-24 text-center">
                <p className="font-serif text-2xl">No pieces found</p>
                <p className="mt-2 text-sm text-[#747878]">Try adjusting your filters to explore more of the collection.</p>
                <Link href="/shop" className="mt-6 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Clear filters</Link>
              </div>
            ) : <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} view={view} />}
          </section>
        </div>
      </div>
    </main>
  );
}
