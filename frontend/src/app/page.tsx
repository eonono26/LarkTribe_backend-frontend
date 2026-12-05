import Link from "next/link";
import dynamic from "next/dynamic";
import { api, mediaUrl, webpMediaUrl } from "@/lib/api";
import { sentenceCase } from "@/lib/format";
import { defaultCategoryImage, DEFAULT_PRODUCT_IMAGE } from "@/lib/default-images";
import type { Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
const RackCarousel = dynamic(() => import("@/components/rail/RackCarousel"));
const HangingRail = dynamic(() => import("@/components/rail/HangingRail"));
const ShopTheLook = dynamic(() => import("@/components/rail/ShopTheLook"));
const ForYouPicks = dynamic(() => import("@/components/ForYouPicks"));
const NearbyPicks = dynamic(() => import("@/components/NearbyPicks"));
const VideoShowcase = dynamic(() => import("@/components/VideoShowcase"));
const ShowroomStage = dynamic(() => import("@/components/ShowroomStage"));
import HeroCarousel from "@/components/HeroCarousel";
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
const prodImage = (p?: ProductListItem, n = 0) => {
  if (!p) return null;
  if (n === 0) return abs(p.image_url || p.image || p.images?.[0]?.image);
  return abs(p.images?.[n]?.image) || abs(p.image_url || p.image);
};

const PAD = "w-full page-x";
const arrow = <span className="material-symbols-outlined text-[16px]">arrow_forward</span>;

export default async function HomePage() {
  let campaigns: Campaign[] = [], editorialCampaigns: Campaign[] = [], departments: Department[] = [], arrivals: ProductListItem[] = [], showroom: ProductListItem[] = [], videos: ShowcaseVideoItem[] = [];
  let womenProducts: ProductListItem[] = [], menProducts: ProductListItem[] = [], babyProducts: ProductListItem[] = [], kidsCatalogProducts: ProductListItem[] = [];
  try {
    const [d, editorialData, videoData, womenData, menData, babyData, kidsData] = await Promise.all([
      api.homeLite(),
      api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
      api.showcaseVideos().catch(() => ({ results: [] as ShowcaseVideoItem[] })),
      api.products({ department: "women", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ department: "men", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ stage: "baby", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ stage: "kids", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
    ]);
    campaigns = d.hero_campaigns || [];
    editorialCampaigns = (editorialData.results || []).filter((c) => c.placement === "category_banner" && c.style === "split" && Boolean(c.image)).slice(0, 1);
    videos = videoData.results || [];
    departments = d.departments || [];
    arrivals = d.new_arrivals || [];
    showroom = (d.showroom_products || []).filter((p) => Boolean(p.model_glb_url || p.model_3d_url || p.ar_assets?.some((asset) => asset.model_glb_url)));
    womenProducts = womenData.results || [];
    menProducts = menData.results || [];
    babyProducts = babyData.results || [];
    kidsCatalogProducts = kidsData.results || [];
  } catch { /* each section hides itself when its catalogue source is empty */ }

  // Build discovery shelves from real department/stage catalogue queries.
  // The 12-item home feed is reserved for genuinely recent arrivals only.
  const allProducts = [...new Map(
    [...arrivals, ...womenProducts, ...menProducts, ...babyProducts, ...kidsCatalogProducts]
      .map((product) => [product.id, product] as const)
  ).values()];
  const latest = arrivals[0] ?? allProducts[0] ?? null;
  // The hero is reserved for admin-managed campaign banners only.
  // Product photography belongs in the interactive collection/rack sections below.
  const heroSlides: Campaign[] = campaigns.filter((c) => c.image).slice(0, 6);
  const kidsPieces = [...babyProducts, ...kidsCatalogProducts, ...arrivals]
    .filter((x, index, list) => list.findIndex((p) => p.id === x.id) === index)
    .filter((x) => x.age_groups?.some((g) => g.stage === "baby" || g.stage === "kids"));
  // The Rail uses live 3D models; a poster image is not required.
  const hangingRailProducts = allProducts.filter((p) =>
    Boolean(p.image_url || p.image || p.images?.[0]?.image)
  );
  const looks = [0, 1, 2].map((k) => ({ id: `look${k}`, title: ["The weekend", "Out & about", "Dressed up"][k], products: allProducts.slice(k * 3, k * 3 + 3) }));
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
    <main className="ds-classic lt-home w-full bg-white min-h-screen">
      <div className="flex flex-col w-full">
        {/* HERO — slides on its own; images only, each one a link */}
        {heroSlides.length > 0 && (
          <div className="relative w-full">
            <HeroCarousel campaigns={heroSlides} />
          </div>
        )}

        {/* 02 — PILLARS */}
        <section className="spatial-category-section w-full bg-white py-10 md:py-16">
          <div className={PAD}>
            <div className="flex items-center justify-between mb-space-md">
              <span className="t-label-sm uppercase tracking-[0.2em] text-stone-500">Shop by category</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
              {pillars.map((t) => (
                <Link key={t.label} href={t.href} className="group flex min-w-0 flex-col">
                  <div className="relative aspect-[4/5] overflow-hidden bg-[#eeeae3]">
                    <picture className="absolute inset-0 block">
                      {t.image.startsWith("http") ? null : <source srcSet={webpMediaUrl(t.image)} type="image/webp" />}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]" src={t.image} alt={t.label} loading="lazy" decoding="async" fetchPriority="low" />
                    </picture>
                  </div>
                  <span className="mt-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#292722]">{t.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* THE RAIL — interactive product-by-product hanging rail */}
        {hangingRailProducts.length > 0 && (
          <section className="spatial-new-in w-full bg-[#faf9f6] py-10 md:py-14" id="the-rail">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-5 flex items-end justify-between gap-4">
                <div>
                  <p className="mb-2 text-[9px] uppercase tracking-[.2em] text-[#8a8378]">Selected pieces</p>
                  <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg tracking-tight text-[#292722]">The Rail</h2>
                </div>
                <Link href="/shop" className="pb-1 text-[10px] uppercase tracking-[0.18em] text-primary hover:underline">Shop all</Link>
              </div>
              <HangingRail products={hangingRailProducts} />
              <div className="mt-5 flex flex-col items-center gap-3 border-t border-[#e8e4dc] pt-5 text-center">
                <p className="max-w-xl text-[11px] leading-5 tracking-[.04em] text-[#77736c]">Explore each piece on the rail. Hover to see its front view, then select it to discover every angle and shop your size.</p>
                <Link href="/shop" className="border border-[#292722] px-6 py-3 text-[9px] font-medium uppercase tracking-[.18em] text-[#292722] transition-colors hover:bg-[#292722] hover:text-white">Shop the collection</Link>
              </div>
            </div>
          </section>
        )}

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
                  <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">New In</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop all</Link>
              </div>
              <DraggableProductRow products={arrivals} priorityCount={2} label="New in products" />
            </div>
          </section>
        )}


        {/* VIDEO SHOWCASE — active admin-managed videos for customer discovery */}
        {videos.some((item) => item.active && item.video_url) && (
          <section className="w-full bg-white py-12 md:py-16" id="video-showcase">
            <div className={PAD}>
              <VideoShowcase videos={videos} />
            </div>
          </section>
        )}

        {/* FOR YOU — personalised recommendations */}
        <ForYouPicks />

        {/* KIDS RING — pieces spin on a ring */}
        {kidsPieces.length > 0 && (
          <section className="w-full bg-[#eeece7] py-space-xl" id="kids-ring">
            <div className={`${PAD} mx-auto max-w-[1400px]`}>
              <div className="mb-space-md">
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Kids</h2>
              </div>
              <RackCarousel products={kidsPieces} layout="ring" tabs={false} label="Kids ring" />
            </div>
          </section>
        )}

        {/* NEARBY — optional location-based discovery */}
        <NearbyPicks />

        {/* SHOWROOM — preserve the real-GLB immersive experience */}
        {showroom.length > 0 && (
          <section className="lt-home-showroom w-full py-12 md:py-16" id="showroom">
            <div className={PAD}><ShowroomStage products={showroom} enterHref="/showroom" /></div>
          </section>
        )}

        {/* TRY THE LOOK */}
        {arrivals.length > 0 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="looks">
            <div className={PAD}>
              <div className="mb-space-lg">
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Shop the look</h2>
              </div>
              <ShopTheLook looks={looks} />
            </div>
          </section>
        )}

        {/* THE RUNWAY — connected fashion experiences */}
        <section className="w-full bg-[#f1f0ec] py-14 md:py-20" id="runway-experience">
          <div className={`${PAD} mx-auto max-w-[1480px]`}>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-[9px] uppercase tracking-[.22em] text-[#89847a]">Discover a different way to shop</p>
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg tracking-tight text-[#292722]">The LarkTribe Runway</h2>
              </div>
              <Link href="/runway" className="border border-[#292722] px-6 py-3 text-[9px] uppercase tracking-[.18em] text-[#292722] transition hover:bg-[#292722] hover:text-white">Enter the experience ↗</Link>
            </div>
            <div className="grid grid-cols-1 gap-px bg-[#d9d6cf] sm:grid-cols-2 xl:grid-cols-4">
              <Link href="/runway#lookbook" className="group relative min-h-[180px] bg-[#e7eaeb] p-6 transition hover:bg-[#dfe4e5] md:min-h-[220px]">
                <span className="text-[9px] uppercase tracking-[.2em] text-stone-500">01 / Discover</span>
                <span className="mt-10 block font-serif text-2xl text-[#292722] md:text-3xl">Depth Lookbook</span>
                <span className="mt-3 block text-[10px] text-stone-600">Move through the collection, look by look.</span>
                <span className="absolute bottom-6 right-6 text-xl transition-transform group-hover:translate-x-1">↗</span>
              </Link>
              <Link href="/runway#try-the-look" className="group relative min-h-[180px] bg-[#f4f3ef] p-6 transition hover:bg-[#eceae4] md:min-h-[220px]">
                <span className="text-[9px] uppercase tracking-[.2em] text-stone-500">02 / Shop</span>
                <span className="mt-10 block font-serif text-2xl text-[#292722] md:text-3xl">Try the Look</span>
                <span className="mt-3 block text-[10px] text-stone-600">Explore every piece and build the complete look.</span>
                <span className="absolute bottom-6 right-6 text-xl transition-transform group-hover:translate-x-1">↗</span>
              </Link>
              <Link href="/fashion-studio" className="group relative min-h-[180px] bg-[#e9e7e1] p-6 transition hover:bg-[#e1ded6] md:min-h-[220px]">
                <span className="text-[9px] uppercase tracking-[.2em] text-stone-500">03 / Create</span>
                <span className="mt-10 block font-serif text-2xl text-[#292722] md:text-3xl">Outfit Builder</span>
                <span className="mt-3 block text-[10px] text-stone-600">Combine pieces and save your own styling edits.</span>
                <span className="absolute bottom-6 right-6 text-xl transition-transform group-hover:translate-x-1">↗</span>
              </Link>
              <Link href="/runway#outerwear" className="group relative min-h-[180px] bg-[#e4e8e9] p-6 transition hover:bg-[#dce2e3] md:min-h-[220px]">
                <span className="text-[9px] uppercase tracking-[.2em] text-stone-500">04 / Explore</span>
                <span className="mt-10 block font-serif text-2xl text-[#292722] md:text-3xl">Outerwear Studio</span>
                <span className="mt-3 block text-[10px] text-stone-600">Explore the latest layers in motion.</span>
                <span className="absolute bottom-6 right-6 text-xl transition-transform group-hover:translate-x-1">↗</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
