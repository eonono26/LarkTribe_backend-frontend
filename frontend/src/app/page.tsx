import Link from "next/link";
import { api, mediaUrl, webpMediaUrl } from "@/lib/api";
import { defaultCategoryImage } from "@/lib/default-images";
import type { Brand, Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
import type { RunwayCollection } from "@/lib/api";
import StoryCircles from "@/components/StoryCircles";
import VideoShowcase from "@/components/VideoShowcase";
import EditorialFeature from "@/components/EditorialFeature";
import DraggableProductRow from "@/components/rail/DraggableProductRow";
import RackCarousel from "@/components/rail/RackCarousel";
import { BannerGroup } from "@/components/Banner";

export const revalidate = 0;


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
  let homepageSettings = { homepage_hero_enabled: true, homepage_3d_enabled: false };
  let editorialCampaign: Campaign | null = null;
  let departments: Department[] = [];
  let arrivals: ProductListItem[] = [];
  let ringProducts: ProductListItem[] = [];
  let showcaseVideos: ShowcaseVideoItem[] = [];
  let brands: Brand[] = [];
  let stories: ShowcaseVideoItem[] = [];
  let runwayCover = "";
  let heroCampaigns: Campaign[] = [];

  try {
    homepageSettings = await api.homepageSettings().catch(() => homepageSettings);
    const [homeData, campaignData, ringData, videoData, brandData, runwayData] = await Promise.all([
      api.homeLite(),
      api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
      homepageSettings.homepage_3d_enabled ? api.products({ page_size: "8", department: "kids", has_3d: "1", ordering: "-updated_at" }).catch((error) => {
        console.error("Failed to load homepage Kids' Ring products:", error);
        return { results: [] as ProductListItem[], count: 0 };
      }) : Promise.resolve({ results: [] as ProductListItem[], count: 0 }),
      api.showcaseVideos().catch((error) => {
        console.error("Failed to load homepage stories and showcase videos:", error);
        return { results: [] as ShowcaseVideoItem[], count: 0 };
      }),
      api.brands().catch((error) => {
        console.error("Failed to load homepage brands:", error);
        return { results: [] as Brand[], count: 0 };
      }),
      api.runwayCollections().catch(() => [] as RunwayCollection[]),
    ]);

    heroCampaigns = homeData.hero_campaigns || [];
    departments = homeData.departments || [];
    arrivals = homeData.new_arrivals || [];
    editorialCampaign = (campaignData.results || []).find(
      (campaign) => campaign.placement === "category_banner" && campaign.style === "split" && Boolean(campaign.image),
    ) || null;
    ringProducts = ringData.results || [];
    showcaseVideos = (videoData.results || []).filter((video) => video.active);
    stories = showcaseVideos.filter((video) =>
      Boolean(video.thumbnail_url || video.thumbnail) &&
      Boolean(video.resolved_link || video.link_url || video.product_slug || video.department_slug),
    );
    brands = (brandData.results || []).filter((brand) => brand.is_active).slice(0, 12);
    runwayCover = abs(runwayData.find((collection) => collection.cover_image_url)?.cover_image_url) || "";
  } catch {
    // Each admin-managed section stays hidden when its source is unavailable.
  }

  const normalizeDepartmentKey = (value: string) =>
    value.toLowerCase().trim().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const pillars = PILLARS.map((pillar) => {
    const department = departments.find((item) => {
      const slug = normalizeDepartmentKey(item.slug || "");
      const name = normalizeDepartmentKey(item.name || "");
      return pillar.match.some((alias) => {
        const key = normalizeDepartmentKey(alias);
        return slug === key || name === key;
      });
    });
    return { ...pillar, image: deptImage(department) || defaultCategoryImage(pillar.label) };
  });

  return (
    <main className="ds-classic lt-home w-full min-h-screen">
      <div className="flex flex-col w-full">
        {/* 01 — ADMIN-MANAGED HOMEPAGE HERO BANNERS. Runway remains a separate page. */}
        {homepageSettings.homepage_hero_enabled && <BannerGroup campaigns={heroCampaigns} placement="homepage_banner" styles={["hero"]} />}

        {/* 02 — SHOP BY CATEGORY */}
        <section className="spatial-category-section w-full bg-white py-10 md:py-14">
          <div className={`${PAD} mx-auto max-w-[1480px]`}>
            <div className="mb-space-lg flex items-end justify-between gap-4">
              <h2 className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Shop by Category</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
              {pillars.map((item) => (
                <Link key={item.label} href={item.href} className="group relative block min-w-0 aspect-[4/5] overflow-hidden">
                  <div className="absolute inset-0 h-full w-full overflow-hidden bg-[#eeeae3]">
                    <picture className="absolute inset-0 block">
                      {item.image.startsWith("http") ? null : <source srcSet={webpMediaUrl(item.image)} type="image/webp" />}
                      <img src={item.image} alt={item.label} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]" />
                    </picture>
                    <span className="absolute inset-x-0 bottom-0 z-10 p-3 text-white drop-shadow-sm sm:p-4" style={{ textShadow: "0 1px 5px rgba(0,0,0,.8)" }}>{item.label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 03 — LARKTRIBE STORIES. Only published, linked admin stories appear. */}
        {stories.length > 0 && (
          <section className="w-full bg-white py-5 md:py-7">
            <StoryCircles videos={stories} />
          </section>
        )}

        {/* 04 — THE RAIL */}
        {arrivals.length > 0 && (
          <section className="spatial-new-in w-full bg-white py-10 md:py-14" id="new-in">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-space-lg flex items-end justify-between gap-4">
                <h2 className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">The Rail</h2>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-primary hover:underline">View all</Link>
              </div>
              <DraggableProductRow products={arrivals} priorityCount={2} label="The Rail — new arrivals and selected products" />
            </div>
          </section>
        )}

        {/* 05 — EDITORIAL CAMPAIGN. Admin-managed photography and destination only. */}
        {editorialCampaign?.image && (
          <EditorialFeature campaign={editorialCampaign} imageUrl={abs(editorialCampaign.image) || ""} />
        )}

        {/* 06 — KIDS' RING */}
        {homepageSettings.homepage_3d_enabled && ringProducts.length > 0 && (
          <section id="kids-ring" className="w-full overflow-hidden bg-[#f7f6f3]" aria-labelledby="kids-ring-title">
            <div className={`${PAD} mx-auto max-w-[1480px] py-10 sm:py-14`}>
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="mb-2 text-[9px] uppercase tracking-[.2em] text-stone-500">Discover every angle</p>
                  <h2 id="kids-ring-title" className="lt-home-section-title font-headline-lg text-headline-lg-mobile text-primary md:text-headline-lg">Kids&apos; Ring</h2>
                </div>
                <Link href="/shop?stage=kids" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop Kids</Link>
              </div>
              <RackCarousel products={ringProducts} layout="ring" label="Kids' 3D product ring" tabs={false} />
            </div>
          </section>
        )}

        {/* 07 — TRY THE LOOK. Links into the existing shoppable runway and Fashion Studio flows. */}
        <section id="try-the-look" className="w-full bg-[#f5f3ef]">
          <div className={`${PAD} mx-auto grid max-w-[1480px] grid-cols-1 items-center gap-0 md:grid-cols-2`}>
            <div className="relative aspect-[5/4] overflow-hidden bg-[#e8e5de] md:aspect-[5/4]">
              {runwayCover ? (
                <img src={runwayCover} alt="LarkTribe runway collection" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              ) : (
                <div className="absolute inset-0 bg-[linear-gradient(135deg,#e8e5de,#f8f7f4)]" />
              )}
            </div>
            <div className="flex flex-col items-start px-0 py-9 md:px-12 lg:px-16">
              <p className="mb-3 text-[10px] uppercase tracking-[.22em] text-stone-500">Style it your way</p>
              <h2 className="mb-4 font-serif text-3xl font-normal leading-tight tracking-tight text-[#171714] sm:text-4xl lg:text-5xl">Try the Look</h2>
              <p className="mb-7 max-w-md text-sm leading-7 text-stone-600">Explore complete outfits, discover each piece and create a look that feels like you.</p>
              <div className="flex flex-wrap gap-5">
                <Link href="/runway#try-the-look" className="inline-flex min-h-11 items-center border-b border-black pb-1 text-[10px] font-medium uppercase tracking-[.18em] text-black hover:opacity-60">Explore the looks</Link>
                <Link href="/fashion-studio" className="inline-flex min-h-11 items-center border-b border-black pb-1 text-[10px] font-medium uppercase tracking-[.18em] text-black hover:opacity-60">Open Fashion Studio</Link>
              </div>
            </div>
          </div>
        </section>

        {/* 08 — BRANDS. Active admin-managed brands only; never a carousel. */}
        {brands.length > 0 && (
          <section id="shop-by-brand" className="w-full bg-white py-10 md:py-14" aria-labelledby="shop-by-brand-title">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-6 flex items-end justify-between gap-4">
                <h2 id="shop-by-brand-title" className="lt-home-section-title font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Brands</h2>
                <Link href="/brands" className="t-label-sm uppercase tracking-widest text-primary hover:underline">View all</Link>
              </div>
              <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 md:gap-4">
                {brands.map((brand) => (
                  <Link key={brand.id} href={`/brand/${brand.id}`} aria-label={`Shop ${brand.name}`} className="group flex min-h-[88px] items-center justify-center bg-[#f7f6f3] px-3 py-5 transition-colors hover:bg-[#eeeae3] md:min-h-[112px]">
                    {brand.logo_url ? (
                      <img src={brand.logo_url} alt={brand.name} loading="lazy" decoding="async" className="max-h-10 max-w-full object-contain grayscale transition duration-300 group-hover:grayscale-0 md:max-h-12" />
                    ) : (
                      <span className="text-center text-sm font-medium tracking-wide text-stone-700 transition-colors group-hover:text-black">{brand.name}</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 09 — FULL-WIDTH VIDEO SHOWCASE. Intentionally no heading. */}
        {showcaseVideos.some((video) => video.active && video.video_url) && (
          <section className="w-full bg-white py-8 md:py-12">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <VideoShowcase videos={showcaseVideos} />
            </div>
          </section>
        )}

        {/* 10 — FOOTER is rendered globally by RootShell; keep one footer only. */}
      </div>
    </main>
  );
}
