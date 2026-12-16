import Link from "next/link";
import { api, mediaUrl } from "@/lib/api";
import ShopProductGrid from "@/components/ShopProductGrid";
import ShopFilters from "@/components/ShopFilters";
import GrowthChart from "@/components/rail/GrowthChart";
import type { Category, Brand, Department, ProductListItem, AgeGroup, AgeGroupStage } from "@/lib/types";

const GENDER_LABEL: Record<string, string> = { girls: "Girls", boys: "Boys", unisex: "Unisex" };
const DEPARTMENT_LABEL: Record<string, string> = { women: "Women", men: "Men", kids: "Kids", baby: "Babies" };
const STAGE_LABEL: Record<string, string> = { baby: "Babies", kids: "Kids", teens: "Teens" };
const VALID_STAGES: AgeGroupStage[] = ["baby", "kids", "teens"];

const STITCH_CATEGORY_BANNER = "https://lh3.googleusercontent.com/aida/ALJJyrBB7Rf-Jzn8mlRqN6k3me5y09pDNWRw1BtCkAilOuR9Xs4K-7Tt9uu7nmf75H_PqfxRbQVoqhdBe8pAOVSyd6SSMNaMqPucj9uiEhj1ztnRfVnrMSs5rrxsuj8savkk1U_RHoDx9bQaSWR7xoXAdFmdgBsmtwhOEjcNvUQxsnbAekeXTDia7fs5OtbdcObmNKCWBa36nc9-ZbVfpdcCcWq95sygWH4MVzBjQp47Zo4CfmkVY_gi8MJSTx2lNaih4jbLCl0";

const STITCH_SHOP = {
  women: "https://lh3.googleusercontent.com/aida/ALJJyrBMXQgxEvCsccGBl3pep_HfqW7e46SHrf8fQZ35rEvdPFTzNdgt-Lv92EYVtMlPu9_1h-gsxV55786jGYPV5BKzjtHIyDbXXgdWDyHSCzURlnj0hT1CjNFuuB4iCadIQdBzWcOS0BDwYb3uci1HtszNLlB-AowUmEJYU3nVnxxW4T55HOxkMMHUh9naQOjlt3hI63ycIsQHyQ3dO25mwzGPkEMDwo3Hha--WghlvoHg4jBJtIc-lofendalrdtqOHLnHvz0",
  men: "https://lh3.googleusercontent.com/aida/ALJJyrD2ZQ4WjIxkxfCEJzz-vEIKA3yYYyjY2m45Cat5KYfkwDH-Arcyq1CcZ24XTPlvZ85wQdGdBUMgpJY_YtxHzCAdCnitHhrW8oQKHvL1oL79PNnmyz0xII_IyMyLp8FRJd9U2XQlxp5ucBCmLHtyljp57UtZ-0wCNF7kCUBXhSTCvcmv0Xs0EypNE87jGzfKAB-ooEshKfUnhBmTcz7DHv0r4zbjjFS6ZnUoAtURfhwziz3_eqH5rKwtcR1IMNuBFB8Egw",
  blazer: "https://lh3.googleusercontent.com/aida/ALJJyrAYn5btn287qMkXMIpl6OipSlwtnAL7RCAUkGtGMrd_UyOFOPZ88LUkopXS9G8rWvPkd7WikRzAUuMArVCVlLuT0jp_WB0DWWbRAXjXLkCGqbfGFtawoyUzhRXFUX5ddGV22Kd45PBFE19Glj70o7YCKr3Yw7AYzbdqb586PubcOeV1rRArZ2iM62m-T3UBRXmtGd972nmW9RJsjb8ZcjpJtuKEZn1uwwPk5sJ9v51XC6vNMwX889saobMl2p8",
  clothing: "https://lh3.googleusercontent.com/aida/ALJJyrBtAb1m8qtyGzFcD0XkovCsGYtwpbRD4xrI1yqKFGqPQcG-emjlwlausqBlrebx7PyhjPoesbuV1hn7DEr-odwaHvO0uOe1iYespQ_VQk2Wy-tO40DGbAbuTXi0SHhxe3IY-M-mfmNclVIGfszZBZTvbBJPTrtBjtFVfeP3kGbhSSYRS4GkcMtOVcHc7LAy69m1kYNBAPLzdG4KO5VemVDrsAEnSkrjTzHOwS49E9Vgcgb8xO59dAu27Q",
  shoes: "https://lh3.googleusercontent.com/aida/ALJJyrAJVYaOB7ap90nhbLzqylQ2LoYRwpfFrVu2ZAzf0fUkggYC5JX4HAXaspABBajxXNhMipiutZudxY_c3mbZoihFewamVU_tMUMvmxOJ58aNMZfd4zsX_AE5cuG4CnM9of9SekL2Bqqk8YpSza-xEVHMO-johbQTBEIQNPS-d8FjtYnDzMER-qzdkhNPEPq7kFT7j0eNVXqy4URO8pXnyJhGEZwSvNQWRqu_LyYOumU2STNqiNkMzWjGiE5nsQB4",
  bags: "https://lh3.googleusercontent.com/aida/ALJJyrDAgWJKVJ0hQ-oJRKYbyMcERnh2G277Cgr6VnTBO217s15ApUtNxu6mvkyio27abDMjFq_rGKe6rz_hcmkKV3GtL6ZRTyYrxnvjJyNVsSdIsTudhxda7C-V5oyP8d8RkU5OqdC6IjAoga32GdSuluws553J3XUk48fnkiXR3M51VONs3oonY72oQp5_BFP6Hnk-aWn2qb5a_J_keUsJcC6rposc3ivP_cqFWRnNgfWMpgPkXsWojFg6ugg",
  accessories: "https://lh3.googleusercontent.com/aida/ALJJyrAZgqnKx_TTkvChbm8hGRO4IW4YVPMXANbBP2ubuxdWiyHDhxt3bbGAqlOHLBXEzZPmPt8qZ47WegnxWhV5OTaLNPFDt_t-VmUHJPJo-vKacP3h713cOoqyRg1xxgE8x_Clp0CHYUOBHMYv7kNjW3ziBfNJ-W7Buy66SK_ij0Cmm618JAQH9iHwbfjsF5-iu-MJHpK87jfS4D_kloK7PhPY6wAGRpz2BxsMlgj78sEjW-JLpI78tGGmuv1wd-zTKg",
  outerwear: "https://lh3.googleusercontent.com/aida/ALJJyrBgjFZ24rLOFrc_-P7sI_g2cW4o_V73G-uVVxgRz-xIeFjDVT6h2bJJeyI_5Qect1RmWxP5nkuiIK5oyRIw4ucylQi3uyVXTpzdmt10U-osmLjBZfH34mbEFCIbvD5pYD34fV1Xdj2K1komYfwBgCTG5Ls3_kutduQXcZ__FaXiPWrdj-RDtwG7Ba1Ma8evWuthcOZ7bOTliFFFc78CcOGFSFlsPUaSTos_v1Q1vlMPPXM7mNRIK72amlrMDZa6",
  knitwear: "https://lh3.googleusercontent.com/aida/ALJJyrBt_RLiTeVv0C_VXfCW_-yWPL6VLbGEuMhMx_UD92pnA8OwLGJvOZ7aMzL17KzmIlRjcnGVKADEZS-oXH6tPuwryHe1LxG3VixmXl-B4JgW20KjcFdKX1fdxatuQkzKgYnA0SXnUqFIKZCM-kAS3QCbnaJCYCOlcC1MFzx7mlzV5KSRR-Pvdbk6rs0fJrVZDIbn9zi61fFMIphMbfIT4HMz-dosDFXLGnoVYoBBiSOXRD5v5caPsfzxhxlzkmw",
  campaign: "https://lh3.googleusercontent.com/aida/ALJJyrDOxdZyX790fzTiIjXdDUnVrgAmI_cqzsxAHlBEp0n0oEzMOlrfHpW1xHzw6A-FtwAdNyZvjf0DNlq2nTRVDUkf_EbUwamQofHVpWWRwyMuivDrpprAstJdmoIeeqVxYV_QMfhvBQP-ocx24wVYGCVj7Hn6ATCqq9OSDT1WM5GBU_dneGad93rPVkEfbZ3H17s6vkM4uUuQ2TOlijYvbL17SNouE_zO0nNfAjeT1-45Ce299RIavUHUnafyf6FNE8GQVQM",
};

const absoluteMedia = (value?: string | null) => {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
};

function mediaForCategory(categories: Category[], matcher: RegExp, fallback: string) {
  const category = categories.find((item) => matcher.test(`${item.name} ${item.slug}`.toLowerCase()));
  const image = category?.primary_image?.file_url || category?.media_files?.find((media) => media.media_type === "image")?.file_url;
  return absoluteMedia(image) || fallback;
}

async function ShopLanding() {
  const [home, categoryResponse, productResponse] = await Promise.all([
    api.homeLite().catch(() => null),
    api.categories({ page_size: "300" }).catch(() => ({ results: [] as Category[], count: 0 })),
    api.products({ page_size: "8", ordering: "-updated_at" }).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
  ]);
  const departments = home?.departments || [];
  const categories = categoryResponse.results || [];
  const arrivals = productResponse.results.length ? productResponse.results : home?.new_arrivals || [];
  const arrivalCount = productResponse.results.length ? productResponse.count : arrivals.length;
  const departmentImage = (slug: "women" | "men", fallback: string) => {
    const department = departments.find((item) => item.slug.toLowerCase() === slug);
    const media = department?.primary_image?.file_url || department?.images?.[0]?.file_url;
    return absoluteMedia(media) || fallback;
  };
  const tiles = [
    { title: "New Arrivals", count: arrivals.length ? `${arrivals.length} pieces` : "New season", image: arrivals[0]?.image_url ? absoluteMedia(arrivals[0].image_url)! : STITCH_SHOP.blazer, href: "/shop?sort=-created_at" },
    { title: "Clothing", count: "Explore the collection", image: mediaForCategory(categories, /clothing|apparel|shirts|dresses/, STITCH_SHOP.clothing), href: "/shop?category=clothing" },
    { title: "Shoes", count: "Footwear", image: mediaForCategory(categories, /shoe|footwear|boots/, STITCH_SHOP.shoes), href: "/shop?category=shoes" },
    { title: "Bags", count: "Leather goods", image: mediaForCategory(categories, /bag|leather-goods/, STITCH_SHOP.bags), href: "/shop?category=bags" },
    { title: "Accessories", count: "Finishing pieces", image: mediaForCategory(categories, /accessor/, STITCH_SHOP.accessories), href: "/shop?category=accessories" },
    { title: "Seasonal Sale", count: "Selected pieces", image: STITCH_SHOP.outerwear, href: "/shop?on_sale=true" },
  ];

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <section className="mx-auto max-w-[1440px] border-b border-[#DCD9D5] px-4 py-10 sm:px-8 sm:py-14 md:px-12 md:py-16">
        <p className="text-[10px] uppercase tracking-[.2em] text-[#747878]">The LarkTribe Catalogue</p>
        <div className="mt-3 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <h1 className="font-serif text-4xl leading-tight tracking-[-.03em] sm:text-5xl md:text-6xl">Shop Autumn / Winter</h1>
          <p className="max-w-md text-sm leading-6 text-[#747878]">Explore our complete seasonal wardrobe across womenswear, menswear, footwear, and architectural leather goods.</p>
        </div>
        <nav aria-label="Shop departments" className="mt-8 flex gap-6 overflow-x-auto border-t border-[#DCD9D5] pt-4">
          {["Women", "Men", "New Arrivals", "Clothing", "Shoes", "Bags", "Accessories", "Sale"].map((label) => (
            <Link key={label} href={label === "Women" ? "/shop?department=women" : label === "Men" ? "/shop?department=men" : label === "Sale" ? "/shop?on_sale=true" : "/shop"} className="shrink-0 text-[10px] uppercase tracking-[.16em] text-[#444748] hover:text-black">{label}</Link>
          ))}
        </nav>
      </section>

      <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 px-4 py-10 sm:grid-cols-2 sm:px-8 md:gap-6 md:px-12 md:py-16">
        {[
          { title: "Womenswear", subtitle: "Women's Fashion", description: "Dresses, tailored coats, cashmere knitwear, and silk separates.", image: departmentImage("women", STITCH_SHOP.women), href: "/shop?department=women", cta: "Explore Women" },
          { title: "Menswear", subtitle: "Men's Fashion", description: "Overshirts, structured blazers, pleated trousers, and leather footwear.", image: departmentImage("men", STITCH_SHOP.men), href: "/shop?department=men", cta: "Explore Men" },
        ].map((item) => (
          <Link key={item.title} href={item.href} className="group block">
            <div className="aspect-[4/5] overflow-hidden bg-[#F5F3F0]">
              <img src={item.image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" />
            </div>
            <div className="pt-4">
              <p className="text-[10px] uppercase tracking-[.18em] text-[#747878]">{item.subtitle}</p>
              <h2 className="mt-2 font-serif text-3xl">{item.title}</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-[#747878]">{item.description}</p>
              <span className="mt-4 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">{item.cta}</span>
            </div>
          </Link>
        ))}
      </section>

      <section className="mx-auto max-w-[1440px] px-4 pb-12 sm:px-8 md:px-12 md:pb-20">
        <div className="mb-7 flex items-end justify-between">
          <div><p className="text-[10px] uppercase tracking-[.2em] text-[#747878]">Explore the collection</p><h2 className="mt-2 font-serif text-3xl sm:text-4xl">Shop by Department</h2></div>
          <span className="text-[10px] uppercase tracking-[.14em] text-[#747878]">6 Departments</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
          {tiles.map((tile) => (
            <Link key={tile.title} href={tile.href} className="group block">
              <div className="aspect-[4/5] overflow-hidden bg-[#F5F3F0]">
                <img src={tile.image} alt={tile.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              </div>
              <div className="flex items-start justify-between gap-2 pt-3">
                <span className="text-[12px] text-[#1C1B1B]">{tile.title}</span>
                <span className="text-[10px] text-[#747878]">{tile.count}</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {arrivals.length > 0 && (
        <section className="mx-auto max-w-[1440px] px-4 pb-14 sm:px-8 md:px-12 md:pb-20" aria-labelledby="shop-new-arrivals">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[.2em] text-[#747878]">Just landed</p>
              <h2 id="shop-new-arrivals" className="mt-2 font-serif text-3xl sm:text-4xl">New Arrivals</h2>
            </div>
            <Link href="/shop?sort=-updated_at" className="shrink-0 border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Shop all</Link>
          </div>
          <ShopProductGrid
            initialProducts={arrivals}
            totalCount={arrivalCount}
            productParams={{ ordering: "-updated_at", page_size: "8" }}
          />
        </section>
      )}

      <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-3 px-4 pb-14 sm:grid-cols-3 sm:px-8 md:px-12 md:pb-20">
        {[
          { eyebrow: "Featured Collection", title: "Architectural Outerwear", image: STITCH_SHOP.outerwear, href: "/shop?category=outerwear" },
          { eyebrow: "Trending Now", title: "Cashmere & Knitwear", image: STITCH_SHOP.knitwear, href: "/shop?category=knitwear" },
          { eyebrow: "Seasonal Campaign", title: "The Tailored Capsule", image: STITCH_SHOP.campaign, href: "/shop" },
        ].map((item) => (
          <Link key={item.title} href={item.href} className="group block">
            <div className="aspect-[5/4] overflow-hidden bg-[#F5F3F0]"><img src={item.image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" /></div>
            <p className="mt-3 text-[10px] uppercase tracking-[.18em] text-[#747878]">{item.eyebrow}</p>
            <h3 className="mt-1 font-serif text-2xl">{item.title}</h3>
          </Link>
        ))}
      </section>
    </main>
  );
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | undefined }> }) {
  const params = await searchParams;
  const stage = VALID_STAGES.includes(params.stage as AgeGroupStage) ? (params.stage as AgeGroupStage) : undefined;
  const sort = params.sort || "-updated_at";
  const department = params.department || "";

  const hasListingParams = Boolean(
    department || stage || params.gender || params.age_group || params.category ||
    params.brand || params.on_sale || params.price_range || params.size || params.sort
  );
  if (!hasListingParams) return <ShopLanding />;

  const productParams: Record<string, string> = { ordering: sort };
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
  const categoryDescription = department === "women" ? "Tailored outerwear, fluid silk dresses, structured blazers, and minimalist essentials crafted for the modern wardrobe." : department === "men" ? "Structured overshirts, heavyweight knitwear, sharp tailoring, and considered leather essentials." : "Explore the collection of considered silhouettes, natural fibres, and everyday essentials.";
  const categoryBanner = absoluteMedia(currentDepartment?.primary_image?.file_url || currentDepartment?.images?.[0]?.file_url) || STITCH_CATEGORY_BANNER;

  function withParams(overrides: Record<string, string | undefined>) {
    const next: Record<string, string> = {};
    if (department) next.department = department;
    if (stage) next.stage = stage;
    if (params.gender) next.gender = params.gender;
    if (params.age_group) next.age_group = params.age_group;
    if (params.category) next.category = params.category;
    if (params.sort) next.sort = params.sort;
    for (const [k, v] of Object.entries(overrides)) {
      if (v === undefined) delete next[k]; else next[k] = v;
    }
    return `?${new URLSearchParams(next).toString()}`;
  }

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <header className="mx-auto max-w-[1440px] px-4 pb-7 pt-8 sm:px-8 md:px-12 md:pt-12">
        <nav aria-label="Breadcrumb" className="mb-6 text-[10px] uppercase tracking-[.14em] text-[#747878]">
          <Link href="/" className="hover:text-black">Home</Link><span className="px-2">/</span><Link href="/shop" className="hover:text-black">Shop</Link><span className="px-2">/</span><span className="text-[#1C1B1B]">{breadcrumbLabel}</span>
        </nav>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,40%)] lg:items-center lg:gap-8">
          <div>
            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-serif text-4xl leading-tight sm:text-5xl">{heading}</h1>
              <span className="text-sm tabular-nums text-[#747878]">{totalCount} items</span>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#747878]">{categoryDescription}</p>
          </div>
          <div className="hidden aspect-[16/9] overflow-hidden bg-[#F5F3F0] lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={categoryBanner} alt="Collection editorial campaign" className="h-full w-full object-cover" />
          </div>
        </div>
      </header>

      {categories.length > 0 && (
        <nav aria-label="Browse categories" className="mx-auto mb-5 max-w-[1440px] overflow-x-auto border-y border-[#DCD9D5] px-4 sm:px-8 md:px-12">
          <div className="flex min-w-max items-center gap-6">
            <Link href={withParams({ category: undefined })} aria-current={!params.category ? "page" : undefined} className={`border-b pb-3 pt-4 text-[10px] uppercase tracking-[.16em] ${!params.category ? "border-black text-black" : "border-transparent text-[#747878]"}`}>All</Link>
            {categories.map((category) => (
              <Link key={category.slug} href={withParams({ category: category.slug })} aria-current={params.category === category.slug ? "page" : undefined} className={`border-b pb-3 pt-4 text-[10px] uppercase tracking-[.16em] ${params.category === category.slug ? "border-black text-black" : "border-transparent text-[#747878]"}`}>{category.name}</Link>
            ))}
          </div>
        </nav>
      )}

      <div className="stitch-shop-filters">
        <ShopFilters categories={categories} brands={brands} ageGroups={stageAgeGroups} showGender={!isAdultDept} totalCount={totalCount} sort={sort} />
      </div>

      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 md:px-12">
        {products.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-serif text-2xl">No pieces found</p>
            <p className="mt-2 text-sm text-[#747878]">Try adjusting your filters to explore more of the collection.</p>
            <Link href={`/shop${department ? `?department=${department}` : ""}`} className="mt-6 inline-block border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Clear filters</Link>
          </div>
        ) : (
          <ShopProductGrid key={JSON.stringify(productParams)} initialProducts={products} totalCount={totalCount} productParams={productParams} />
        )}
      </section>

      {(stage === "baby" || stage === "kids") && <div className="border-t border-[#DCD9D5] py-12"><GrowthChart initialStage={stage} /></div>}
    </main>
  );
}
