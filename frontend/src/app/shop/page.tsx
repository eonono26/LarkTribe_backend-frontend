import Link from "next/link";
import { api } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import ShopCategoryStrip from "@/components/ShopCategoryStrip";
import ShopViewProvider from "@/components/ShopView";
import "./shop.css";
import type { Category, Brand, Department, ProductListItem, AgeGroup, AgeGroupStage } from "@/lib/types";

const DEPARTMENT_LABEL: Record<string, string> = { women: "Women", men: "Men", kids: "Kids", baby: "Babies" };
const VALID_STAGES: AgeGroupStage[] = ["baby", "kids", "teens"];

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const params = await searchParams;
  const stage = VALID_STAGES.includes(params.stage as AgeGroupStage) ? (params.stage as AgeGroupStage) : undefined;
  // Baby and Kids pages always offer the age filter, including category pages.
  const ageStage = stage || (params.department === "baby" || params.department === "kids" ? params.department : undefined);
  const sort = params.sort || "-updated_at";
  const department = params.department || "";
  const productParams: Record<string, string> = { ordering: sort, page_size: "24" };
  for (const key of ["gender", "age_group", "price_range", "price_min", "price_max", "size", "category", "brand", "on_sale", "color", "material", "rating_min", "in_stock", "min_discount", "is_featured"]) {
    if (params[key]) productParams[key] = params[key]!;
  }
  if (department) productParams.department = department;
  if (stage) productParams.stage = stage;

  const facetParams: Record<string, string> = { has_products: "true" };
  if (department) facetParams.department = department;
  if (params.gender) facetParams.gender = params.gender;
  if (params.age_group) facetParams.age_group = params.age_group;
  if (params.category) facetParams.category = params.category;
  if (stage) facetParams.stage = stage;

  const isAdultDept = department === "men" || department === "women";
  const [productsData, categoriesData, brandsData, ageGroupsData, departmentsData, categoryTreeData, filterFacets] = await Promise.all([
    api.products(productParams).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.categories(facetParams).catch(() => ({ results: [] as Category[], count: 0 })),
    api.brands(facetParams).catch(() => ({ results: [] as Brand[], count: 0 })),
    ageStage ? api.ageGroupsByStage(ageStage).catch(() => ({ stage: ageStage, age_groups: [] as AgeGroup[], count: 0 })) : Promise.resolve({ stage: "", age_groups: [] as AgeGroup[], count: 0 }),
    api.departments().catch(() => [] as Department[]),
    api.categoryTree().catch(() => [] as (Department & { categories: Category[] })[]),
    api.productFacets(facetParams).catch(() => ({ sizes: [] as string[], colors: [] as string[], materials: [] as string[] })),
  ]);

  const products = productsData.results || [];
  const totalCount = productsData.count ?? products.length;
  const categories = categoriesData.results || [];
  const sidebarCategories = categoryTreeData.length ? categoryTreeData.flatMap((group) => group.categories || []) : categories;
  const brands = brandsData.results || [];
  const ageGroups = (ageGroupsData.age_groups || []).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const currentDepartment = department ? departmentsData.find((item: Department) => item.slug === department) : undefined;
  const departmentLabel = currentDepartment?.name || DEPARTMENT_LABEL[department] || "";

  return (
    <main className="lt-plp stitch-page page-x">
      <h1 className="sr-only">{departmentLabel ? `New In ${departmentLabel}` : "New In"}</h1>
      <ShopViewProvider>
        <ShopFilters categories={categories} brands={brands} ageGroups={ageGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} colors={filterFacets.colors} sizes={filterFacets.sizes} materials={filterFacets.materials} sidebar={<ShopCategoryStrip departments={departmentsData} categories={sidebarCategories} activeDepartment={department} activeCategory={params.category} search={params} />}>
          <section aria-label="Product listing" className="min-w-0 pb-16">
            {products.length === 0 ? (
              <div className="py-24 text-center text-xs uppercase">
                <p>No products found</p>
                <Link href="/shop" className="mt-6 inline-block underline underline-offset-4">Clear filters</Link>
              </div>
            ) : <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} />}
          </section>
        </ShopFilters>
      </ShopViewProvider>
    </main>
  );
}
