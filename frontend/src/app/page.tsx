import Link from "next/link";
import { api, mediaUrl } from "@/lib/api";
import { sentenceCase } from "@/lib/format";
import type { Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
import ProductTile from "@/components/ProductTile";
import ShowroomStage from "@/components/ShowroomStage";
import RackCarousel from "@/components/rail/RackCarousel";
import StoryBar from "@/components/rail/StoryBar";
import ShopTheLook from "@/components/rail/ShopTheLook";
import BlurWords from "@/components/rail/BlurWords";
import HeroCarousel from "@/components/HeroCarousel";
import Home3DDecoration from "@/components/Home3DDecoration";
import NearbyPicks from "@/components/NearbyPicks";
import ForYouPicks from "@/components/ForYouPicks";
import VideoShowcase from "@/components/VideoShowcase";
import Tilt3DShowcase from "@/components/Tilt3DShowcase";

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
  let campaigns: Campaign[] = [], departments: Department[] = [], arrivals: ProductListItem[] = [], showroom: ProductListItem[] = [];
  let showcaseVideos: ShowcaseVideoItem[] = [];
  try {
    const d = await api.homeLite();
    campaigns = d.hero_campaigns || [];
    departments = d.departments || [];
    arrivals = d.new_arrivals || [];
    showroom = (d.showroom_products || []).filter((p) => p.model_glb_url);
  } catch { /* sections hide themselves when empty */ }
  try {
    const response = await api.showcaseVideos();
    showcaseVideos = response.results || [];
  } catch { /* optional video content stays hidden when unavailable */ }

  const latest = arrivals[0] ?? null;
  // Campaign slides first; if there are fewer than 4, pad with the newest pieces so the hero always slides.
  const heroSlides: Campaign[] = campaigns.filter((c) => c.image).slice(0, 6);
  for (const p of arrivals) {
    if (heroSlides.length >= 4) break;
    const im = p.image_url || p.image || p.images?.[0]?.image;
    if (im) heroSlides.push({ id: -Number(p.id) || heroSlides.length + 1000, title: sentenceCase(p.name), description: p.category_name, image: im, link_url: `/product/${p.slug}`, background_color: "#ffffff" } as unknown as Campaign);
  }
  const kidsPieces = arrivals.filter((x) => x.age_groups?.some((g) => g.stage === "baby" || g.stage === "kids"));
  const stories = [
    { id: "new", label: "New in", href: "/shop", products: arrivals },
    { id: "girls", label: "Girls", href: "/shop?gender=girls", products: arrivals.filter((x) => x.gender === "girls") },
    { id: "boys", label: "Boys", href: "/shop?gender=boys", products: arrivals.filter((x) => x.gender === "boys") },
    { id: "sale", label: "Sale", href: "/deals", products: arrivals.filter((x) => x.discount_percent > 0) },
    { id: "3d", label: "In 3D", href: "/showroom", products: showroom },
  ];
  const looks = [0, 1, 2].map((k) => ({ id: `look${k}`, title: ["The weekend", "Out & about", "Dressed up"][k], products: arrivals.slice(k * 3, k * 3 + 3) }));
  const pillars = PILLARS.map((p) => ({
    ...p,
    image: deptImage(departments.find((d) => p.match.some((m) => d.slug.toLowerCase().includes(m) || d.name.toLowerCase() === m))),
  }));

  return (
    <main className="ds-classic w-full bg-surface-container-lowest min-h-screen">
      <div className="flex flex-col w-full">
        {/* HERO — slides on its own; images only, each one a link */}
        <div className="relative w-full">
          <HeroCarousel campaigns={heroSlides} />
          <Home3DDecoration />
        </div>

        {/* THE COLLECTION, IN THE ROUND — restore the interactive rotating product ring */}
        {arrivals.filter((p) => p.image || p.image_url).length >= 4 && (
          <Tilt3DShowcase
            products={arrivals.filter((p) => p.image || p.image_url)}
            title="The Collection, in the Round"
          />
        )}

        {showcaseVideos.length > 0 && (
          <section className="w-full bg-white py-3 md:py-5" id="video-stories">
            <div className={PAD}>
              <VideoShowcase videos={showcaseVideos} />
            </div>
          </section>
        )}

        {/* 02 — PILLARS */}
        <section className="w-full bg-surface-container-lowest pt-space-lg pb-space-lg">
          <div className={PAD}>
            <div className="flex items-center justify-between mb-space-md">
              <span className="t-label-sm uppercase tracking-[0.2em] text-stone-500">Shop by category</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-mobile md:gap-gutter">
              {pillars.map((t) => (
                <Link key={t.label} href={t.href} className="group relative flex flex-col overflow-hidden bg-stone-50 aspect-[3/5]">
                  {t.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-105" src={t.image} alt="" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-space-md flex flex-col">
                    <span className="font-label-sm text-label-sm uppercase text-on-primary/70 tracking-widest">Explore</span>
                    <h4 className="font-headline-sm text-headline-sm text-on-primary mt-1">{t.label}</h4>
                    <div className="h-[1px] w-0 bg-on-primary group-hover:w-full transition-all duration-300 mt-space-xs" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <StoryBar stories={stories} />

        {/* THE RAIL — clothes hang on a rail; drag, tap one to take it off */}
        {arrivals.length > 2 && (
          <section className="w-full bg-surface-container-lowest pt-space-sm pb-space-lg" id="the-rail">
            <div className={PAD}>
              <p className="t-label-sm text-stone-500 uppercase tracking-[0.2em] text-center">The rail</p>
              <BlurWords text="Take one off. Turn it around." className="text-center font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight mb-space-sm mt-space-xs" />
              <RackCarousel products={arrivals} label="New arrivals rail" />
            </div>
          </section>
        )}

        {/* 01 — LATEST: one clear, API-backed product feature */}
        {latest && (
          <section className="w-full bg-white py-12 md:py-16" id="latest">
            <div className={PAD}>
              <div className="flex items-end justify-between gap-4 mb-6 border-b border-stone-200 pb-4">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em]">01 — Latest</span>
                  <h2 className="font-editorial text-3xl md:text-4xl text-black mt-2">Just added</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-black hover:underline underline-offset-4">View all</Link>
              </div>
              <article className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 items-center max-w-6xl mx-auto">
                <Link href={`/product/${latest.slug}`} aria-label={`Discover ${sentenceCase(latest.name)}`} className="group relative block aspect-[4/5] max-h-[680px] overflow-hidden bg-surface-container-low">
                  {prodImage(latest) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={prodImage(latest)!} alt={sentenceCase(latest.name)} loading="eager" fetchPriority="high" decoding="async" className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-stone-500 text-sm">Image coming soon</div>
                  )}
                  <span className="absolute top-4 left-4 bg-white/95 px-3 py-1.5 t-label-sm uppercase tracking-widest text-black">New</span>
                </Link>
                <div className="flex flex-col items-start py-4 md:py-10 md:pl-4">
                  <span className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em]">{latest.category_name || "The latest edit"}</span>
                  <h3 className="font-editorial text-3xl md:text-4xl text-black tracking-tight mt-2">{sentenceCase(latest.name)}</h3>
                  <p className="t-body text-stone-500 mt-2">
                    {latest.age_groups?.map((group) => group.name).filter(Boolean).join(" · ") || "Explore the collection"}
                  </p>
                  <div className="flex items-baseline gap-3 mt-4">
                    <span className="t-label text-black text-lg">{`KSh ${Number(latest.price || 0).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`}</span>
                    {latest.compare_at_price && Number(latest.compare_at_price) > Number(latest.price) && (
                      <span className="t-body text-stone-400 line-through">{`KSh ${Number(latest.compare_at_price).toLocaleString("en-KE", { maximumFractionDigits: 0 })}`}</span>
                    )}
                  </div>
                  <Link href={`/product/${latest.slug}`} className="inline-flex items-center gap-2 mt-6 border-b border-black pb-2 t-label-sm uppercase tracking-[0.2em] text-black hover:gap-3 transition-all">
                    Discover {arrow}
                  </Link>
                </div>
              </article>
            </div>
          </section>
        )}

        <ForYouPicks />
        <NearbyPicks />

        {/* 3D SHOWROOM — only with real generated models */}
        {showroom.length > 0 && (
          <section className="w-full bg-primary text-on-primary py-space-xl relative overflow-hidden" id="virtual-showroom">
            <div className={PAD}><ShowroomStage products={showroom} enterHref="/showroom" /></div>
          </section>
        )}

        {/* NEW ARRIVALS */}
        {arrivals.length > 0 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="new-arrivals">
            <div className={PAD}>
              <div className="flex flex-col sm:flex-row items-baseline justify-between mb-space-lg pb-space-sm border-b border-surface-container-high">
                <div>
                  <span className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em]">Curation</span>
                  <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight mt-space-xs">NEW ARRIVALS</h2>
                </div>
                <Link href="/shop" className="font-label-md text-label-md uppercase tracking-[0.16em] text-primary hover:text-secondary transition-colors underline underline-offset-8 mt-space-xs sm:mt-0">View All Pieces</Link>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-gutter-mobile md:gap-x-gutter gap-y-space-xl">
                {arrivals.slice(0, 8).map((p, i) => <ProductTile key={p.id} product={p} priority={i < 4} />)}
              </div>
            </div>
          </section>
        )}

        {/* KIDS RING — pieces spin on a ring */}
        {kidsPieces.length > 3 && (
          <section className="w-full bg-surface-container-low py-space-xl" id="kids-ring">
            <div className={PAD}>
              <p className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em] text-center">Babies &amp; kids</p>
              <BlurWords text="Spin the ring. Find the fit." className="text-center font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight mb-space-lg mt-space-xs" />
              <RackCarousel products={kidsPieces} layout="ring" tabs={false} label="Kids ring" />
            </div>
          </section>
        )}

        {/* TRY THE LOOK */}
        {arrivals.length >= 6 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="looks">
            <div className={PAD}>
              <p className="font-label-sm text-label-sm text-secondary uppercase tracking-[0.2em] mb-space-xs">Try the look</p>
              <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight mb-space-lg">Pieces that go together</h2>
              <ShopTheLook looks={looks} />
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
