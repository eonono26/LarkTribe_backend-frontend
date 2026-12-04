import Link from "next/link";
import dynamic from "next/dynamic";
import { api, mediaUrl, webpMediaUrl } from "@/lib/api";
import { sentenceCase } from "@/lib/format";
import { defaultCategoryImage, DEFAULT_PRODUCT_IMAGE } from "@/lib/default-images";
import type { Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
const RackCarousel = dynamic(() => import("@/components/rail/RackCarousel"));
const ShopTheLook = dynamic(() => import("@/components/rail/ShopTheLook"));
const StoryBar = dynamic(() => import("@/components/rail/StoryBar"));
const ForYouPicks = dynamic(() => import("@/components/ForYouPicks"));
const NearbyPicks = dynamic(() => import("@/components/NearbyPicks"));
const VideoShowcase = dynamic(() => import("@/components/VideoShowcase"));
const ShowroomStage = dynamic(() => import("@/components/ShowroomStage"));
import HeroCarousel from "@/components/HeroCarousel";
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
  let campaigns: Campaign[] = [], departments: Department[] = [], arrivals: ProductListItem[] = [], showroom: ProductListItem[] = [], videos: ShowcaseVideoItem[] = [];
  let womenProducts: ProductListItem[] = [], menProducts: ProductListItem[] = [], babyProducts: ProductListItem[] = [], kidsCatalogProducts: ProductListItem[] = [];
  try {
    const [d, videoData, womenData, menData, babyData, kidsData] = await Promise.all([
      api.homeLite(),
      api.showcaseVideos().catch(() => ({ results: [] as ShowcaseVideoItem[] })),
      api.products({ department: "women", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ department: "men", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ stage: "baby", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
      api.products({ stage: "kids", page_size: "12" }).catch(() => ({ results: [] as ProductListItem[] })),
    ]);
    campaigns = d.hero_campaigns || [];
    departments = d.departments || [];
    arrivals = d.new_arrivals || [];
    showroom = (d.showroom_products || []).filter((p) => p.model_glb_url);
    videos = videoData.results || [];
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
  const recommended = allProducts.slice(12, 20);
  // The hero is reserved for admin-managed campaign banners only.
  // Product photography belongs in the interactive collection/rack sections below.
  const heroSlides: Campaign[] = campaigns.filter((c) => c.image).slice(0, 6);
  const kidsPieces = [...babyProducts, ...kidsCatalogProducts, ...arrivals]
    .filter((x, index, list) => list.findIndex((p) => p.id === x.id) === index)
    .filter((x) => x.age_groups?.some((g) => g.stage === "baby" || g.stage === "kids"));
  // The Rail uses live 3D models; a poster image is not required.
  const railProducts = allProducts.filter((p) =>
    Boolean(p.model_glb_url || p.model_3d_url || p.ar_assets?.some((asset) => asset.model_glb_url))
  );
  const looks = [0, 1, 2].map((k) => ({ id: `look${k}`, title: ["The weekend", "Out & about", "Dressed up"][k], products: allProducts.slice(k * 3, k * 3 + 3) }));
  const storyGroups = [
    { id: "new-in", label: "New in", href: "/shop?sort=-created_at", products: arrivals.slice(0, 6) },
    { id: "women", label: "Women", href: "/shop?department=women", products: womenProducts.slice(0, 6) },
    { id: "men", label: "Men", href: "/shop?department=men", products: menProducts.slice(0, 6) },
    { id: "babies", label: "Babies", href: "/shop?stage=baby", products: babyProducts.slice(0, 6) },
    { id: "kids", label: "Kids", href: "/shop?stage=kids", products: kidsCatalogProducts.slice(0, 6) },
  ].filter((s) => s.products.length > 0);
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
                <Link key={t.label} href={t.href} className="group relative flex flex-col overflow-hidden bg-stone-50 aspect-[3/5]">
                  <picture className="absolute inset-0 block">
                    {t.image.startsWith("http") ? null : <source srcSet={webpMediaUrl(t.image)} type="image/webp" />}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="absolute inset-0 w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.045]" src={t.image} alt="" loading="lazy" decoding="async" fetchPriority="low" />
                  </picture>
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-space-md flex flex-col">
                    <h4 className="font-headline-sm text-headline-sm text-on-primary mt-1">{t.label}</h4>
                    <div className="h-[1px] w-0 bg-on-primary group-hover:w-full transition-all duration-300 mt-space-xs" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* STORIES — image-led collection discovery */}
        {storyGroups.length > 0 && (
          <section className="lt-home-stories w-full bg-white py-7 md:py-9" aria-label="Shop stories">
            <div className={PAD}>
              <div className="mb-4 flex items-center justify-between"><span className="t-label-sm uppercase tracking-[0.2em] text-stone-500">Discover the edit</span></div>
              <StoryBar stories={storyGroups} />
            </div>
          </section>
        )}

        {/* NEW IN — the first direct shopping shelf */}
        {arrivals.length > 0 && (
          <section className="spatial-new-in w-full bg-white py-12 md:py-16" id="new-in">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="flex items-end justify-between gap-4 mb-space-lg">
                <div>
                  <p className="t-label-sm uppercase tracking-[0.2em] text-stone-500 mb-2">Just landed</p>
                  <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">New in</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop all</Link>
              </div>
              <DraggableProductRow products={arrivals} priorityCount={2} label="New in products" />
            </div>
          </section>
        )}

        {/* THE RAIL — clothes hang on a rail; drag, tap one to take it off */}
        {railProducts.length > 0 && (
          <section className="w-full bg-white py-12 md:py-16" id="the-rail">
            <div className={`${PAD} mx-auto max-w-[1480px]`}>
              <div className="mb-space-md">
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">The rail</h2>
                <p className="mt-2 text-sm md:text-base text-stone-500">Explore selected pieces in 3D.</p>
              </div>
              <RackCarousel products={railProducts} label="3D products on the rail" tabs={false} />
            </div>
          </section>
        )}

        {/* EDITORIAL — featured product story */}
        {latest && (
          <section className="w-full bg-[#f7f5f0] py-12 md:py-16" id="editorial">
            <div className={PAD}>
              <div className="flex items-end justify-between gap-4 mb-6 border-b border-stone-200 pb-4">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em]">The edit</span>
                  <h2 className="font-editorial text-3xl md:text-4xl text-black mt-2">Just added</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-black hover:underline underline-offset-4">View all</Link>
              </div>
              <article className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-center max-w-6xl mx-auto">
                <Link href={`/product/${latest.slug}`} aria-label={`Discover ${sentenceCase(latest.name)}`} className="group relative block aspect-[4/5] max-h-[680px] overflow-hidden bg-surface-container-low">
                  {prodImage(latest) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={prodImage(latest)!} alt={sentenceCase(latest.name)} loading="lazy" fetchPriority="low" decoding="async" className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={DEFAULT_PRODUCT_IMAGE} alt={sentenceCase(latest.name)} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                  )}
                  <span className="absolute top-4 left-4 bg-white/95 px-3 py-1.5 t-label-sm uppercase tracking-widest text-black">New</span>
                </Link>
                <div className="flex flex-col items-start py-4 md:py-10 md:pl-4">
                  <h3 className="font-editorial text-3xl md:text-4xl text-black tracking-tight">{sentenceCase(latest.name)}</h3>
                  <div className="flex items-baseline gap-3 mt-4">
                    <span className="t-label text-black text-lg">{`KSh ${Number(latest.price || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`}</span>
                    {latest.compare_at_price && Number(latest.compare_at_price) > Number(latest.price) && (
                      <span className="t-body text-stone-400 line-through">{`KSh ${Number(latest.compare_at_price).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`}</span>
                    )}
                  </div>
                  <Link href={`/product/${latest.slug}`} className="inline-flex items-center gap-2 mt-6 border-b border-black pb-2 t-label-sm uppercase tracking-[0.2em] text-black hover:gap-3 transition-all">
                    Shop now {arrow}
                  </Link>
                </div>
              </article>
            </div>
          </section>
        )}

        {/* VIDEO — admin-managed moving campaign content */}
        {videos.length > 0 && (
          <section className="w-full bg-white py-12 md:py-16" id="video-stories">
            <div className={PAD}>
              <div className="mb-6"><p className="t-label-sm uppercase tracking-[0.2em] text-stone-500">In motion</p><h2 className="mt-2 font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary">The LarkTribe edit</h2></div>
              <VideoShowcase videos={videos} />
            </div>
          </section>
        )}

        {/* RECOMMENDATIONS — personalised shopping */}
        {recommended.length > 0 && (
          <section className="w-full bg-white py-space-xl" id="recommendations">
            <div className={PAD}>
              <div className="mb-space-lg">
                <p className="t-label-sm uppercase tracking-[0.2em] text-stone-500">The edit</p>
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary mt-2">More to love</h2>
              </div>
              <DraggableProductRow products={recommended} label="More to love products" />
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
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Little ones</h2>
              </div>
              <RackCarousel products={kidsPieces} layout="ring" tabs={false} label="Kids ring" />
            </div>
          </section>
        )}

        {/* NEARBY — optional location-based discovery */}
        <NearbyPicks />

        {/* SHOWROOM — preserve the real-GLB immersive experience */}
        {showroom.length > 0 && (
          <section className="w-full bg-[#171714] py-12 md:py-16" id="showroom">
            <div className={PAD}><ShowroomStage products={showroom} enterHref="/showroom" /></div>
          </section>
        )}

        {/* TRY THE LOOK */}
        {arrivals.length > 0 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="looks">
            <div className={PAD}>
              <div className="mb-space-lg">
                <p className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em] mb-space-xs">Styled together</p>
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">The complete look</h2>
              </div>
              <ShopTheLook looks={looks} />
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
