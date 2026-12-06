import Link from "next/link";
import dynamic from "next/dynamic";
import { api, mediaUrl, webpMediaUrl } from "@/lib/api";
import { defaultCategoryImage } from "@/lib/default-images";
import type { Brand, Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
const RunwayExperience = dynamic(() => import("@/app/runway/page"));
const HomeHeroCarousel = dynamic(() => import("@/components/HomeHeroCarousel"));
const RackCarousel = dynamic(() => import("@/components/rail/RackCarousel"));
import VideoShowcase from "@/components/VideoShowcase";
import EditorialFeature from "@/components/EditorialFeature";
import DraggableProductRow from "@/components/rail/DraggableProductRow";

export const revalidate = 60;

/** Order required by the brief. */
const PILLARS = [
  { label: "Babies", match: ["baby", "babies"], href: "/shop?stage=baby" },
  { label: "Kids", match: ["kids", "kid"], href: "/shop?stage=kids" },
  { label: "Women", match: ["women", "woman"], href: "/shop?department=women" },
  { label: "Men", match: ["men", "man"], href: "/shop?department=men" },
] as const;

const abs = (p?: string | null) => (p ? (/^https?:/.test(p) ? p : mediaUrl(p)) : null);
const deptImage = (d?: Department) => {
  const m = d?.primary_image || d?.images?.[0];
  return abs(m?.file_url || m?.file);
};

const PAD = "w-full page-x";

export default async function HomePage() {
  let heroCampaigns: Campaign[] = [], editorialCampaigns: Campaign[] = [], departments: Department[] = [], arrivals: ProductListItem[] = [], kidsProducts: ProductListItem[] = [], ringProducts: ProductListItem[] = [], showcaseVideos: ShowcaseVideoItem[] = [], brands: Brand[] = [];
  try {
    const [d, editorialData, kidsData, kidsRingData, showcaseData, brandData] = await Promise.all([
      api.homeLite(),
      api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
      api.products({ page_size: "8", stage: "kids", ordering: "-updated_at" }).catch((error) => {
        console.error("Failed to load homepage kids products:", error);
        return { results: [] as ProductListItem[], count: 0 };
      }),
      api.products({ page_size: "8", department: "kids", has_3d: "1", ordering: "-updated_at" }).catch((error) => {
        console.error("Failed to load homepage kids 3D products:", error);
        return { results: [] as ProductListItem[], count: 0 };
      }),
      api.showcaseVideos().catch((error) => {
        console.error("Failed to load homepage showcase videos:", error);
        return { results: [] as ShowcaseVideoItem[], count: 0 };
      }),
      api.brands().catch((error) => {
        console.error("Failed to load homepage brands:", error);
        return { results: [] as Brand[], count: 0 };
      }),
    ]);
    editorialCampaigns = (editorialData.results || []).filter((c) => c.placement === "category_banner" && c.style === "split" && Boolean(c.image)).slice(0, 1);
    heroCampaigns = (d.hero_campaigns || []).filter((campaign) => Boolean(campaign.active && campaign.image)).slice(0, 5);
    departments = d.departments || [];
    arrivals = d.new_arrivals || [];
    kidsProducts = kidsData.results || [];
    ringProducts = kidsRingData.results || [];
    showcaseVideos = showcaseData.results || [];
    brands = (brandData.results || []).filter((brand) => brand.is_active).slice(0, 12);
  } catch { /* each section hides itself when its catalogue source is empty */ }
  // Match department identity exactly. Substring matching is unsafe:
  // "men" is contained in "women", which caused the Men tile to reuse Women's image.
  const normalizeDepartmentKey = (value: string) =>
    value.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const pillars = PILLARS.map((p) => {
    const department = departments.find((d) => {
      const slug = normalizeDepartmentKey(d.slug || "");
      const name = normalizeDepartmentKey(d.name || "");
      return p.match.some((alias) => {
        const key = normalizeDepartmentKey(alias);
        return slug === key || name === key;
      });
    });
    return { ...p, image: deptImage(department) || defaultCategoryImage(p.label) };
  });
  return (
    <main className="ds-classic lt-home w-full min-h-screen">
      <div className="flex flex-col w-full">
        {/* HERO — responsive admin-managed campaign banner carousel */}
        <HomeHeroCarousel campaigns={heroCampaigns} />

        {/* 02 — PILLARS */}
        <section className="spatial-category-section w-full bg-white pt-0 pb-12 md:pb-16">
          <div className={`${PAD} mx-auto max-w-[1480px]`}>
            <div className="mb-space-lg flex items-end justify-between gap-4">
              <h2 className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Shop by Category</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
              {pillars.map((t) => (
                <Link key={t.label} href={t.href} className="group relative flex min-w-0 flex-col">
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#eeeae3]">
                    <picture className="absolute inset-0 block">
                      {t.image.startsWith("http") ? null : <source srcSet={webpMediaUrl(t.image)} type="image/webp" />}
                      <img className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]" src={t.image} alt={t.label} loading="lazy" decoding="async" fetchPriority="low" />
                    </picture>
                    <span className="absolute inset-x-0 bottom-0 z-10 p-3 text-white drop-shadow-sm sm:p-4" style={{ textShadow: "0 1px 5px rgba(0,0,0,.8)" }}>{t.label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* RUNWAY — immersive shoppable lookbook */}
        <RunwayExperience heroOnly />

        {/* EDITORIAL — uses a live, admin-managed split campaign; no placeholder content */}
        {editorialCampaigns[0]?.image && (
          <EditorialFeature campaign={editorialCampaigns[0]} imageUrl={abs(editorialCampaigns[0].image) || ""} />
        )}

        {/* NEW IN — the first direct shopping shelf */}
        {arrivals.length > 0 && (
          <section className="spatial-new-in w-full bg-white py-12 md:py-16" id="new-in">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="flex items-end justify-between gap-4 mb-space-lg">
                <div>
                  <h2 className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">New In</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop all</Link>
              </div>
              <DraggableProductRow products={arrivals} priorityCount={2} label="New in products" />
            </div>
          </section>
        )}

        {ringProducts.length > 0 && (
          <section id="kids-ring" className="w-full overflow-hidden bg-[#eeece7]" aria-labelledby="kids-ring-title">
            <div className={`${PAD} mx-auto max-w-[1480px] py-10 sm:py-12`}>
              <div className="mb-3 text-center">
                <p className="mb-2 text-[9px] uppercase tracking-[.2em] text-stone-500">A closer look</p>
                <h2 id="kids-ring-title" className="lt-home-section-title font-headline-lg text-headline-lg-mobile text-primary md:text-headline-lg">Kids&apos; 3D Ring</h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-stone-600">Explore each piece from every angle.</p>
              </div>
              <RackCarousel products={ringProducts} layout="ring" label="Kids' 3D product ring" tabs={false} />
            </div>
          </section>
        )}

        {showcaseVideos.some((video) => video.active && video.video_url) && (
          <section className="w-full bg-white py-12 md:py-16" aria-labelledby="video-showcase-title">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <h2 id="video-showcase-title" className="lt-home-section-title mb-space-lg font-headline-lg text-headline-lg-mobile text-primary md:text-headline-lg">Watch &amp; Shop</h2>
              <VideoShowcase videos={showcaseVideos} />
            </div>
          </section>
        )}

        {kidsProducts.length > 0 && (
          <section id="kids-products" className="spatial-kids w-full bg-white py-12 md:py-16" aria-labelledby="kids-products-title">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-space-lg flex items-end justify-between gap-4">
                <div>
                  <p className="mb-2 text-[9px] uppercase tracking-[.2em] text-stone-500">Made for growing days</p>
                  <h2 id="kids-products-title" className="lt-home-section-title font-headline-lg text-headline-lg-mobile text-primary md:text-headline-lg">Kids</h2>
                </div>
                <Link href="/shop?stage=kids" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop Kids</Link>
              </div>
              <DraggableProductRow products={kidsProducts} priorityCount={2} label="Kids collection" />
            </div>
          </section>
        )}

        {/* SHOP BY BRAND — live active brands, never a carousel */}
        {brands.length > 0 && (
          <section id="shop-by-brand" className="w-full bg-[#f7f6f3] py-10 md:py-14" aria-labelledby="shop-by-brand-title">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-6 flex items-end justify-between gap-4">
                <h2 id="shop-by-brand-title" className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Shop by Brand</h2>
                <Link href="/brands" className="t-label-sm uppercase tracking-widest text-primary hover:underline">View all</Link>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 md:gap-4">
                {brands.map((brand) => (
                  <Link key={brand.id} href={`/brand/${brand.id}`} aria-label={`Shop ${brand.name}`} className="group flex min-h-[88px] items-center justify-center bg-white px-3 py-5 transition-colors hover:bg-[#eeeae3] md:min-h-[112px]">
                    {brand.logo_url ? (
                      <img src={brand.logo_url} alt={brand.name} loading="lazy" decoding="async" className="max-h-10 max-w-full object-contain grayscale transition duration-300 group-hover:grayscale-0 md:max-h-12" />
                    ) : (
                      <span className="text-center font-semibold text-sm tracking-wide text-stone-700 transition-colors group-hover:text-black">{brand.name}</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}


      </div>
    </main>
  );
}
