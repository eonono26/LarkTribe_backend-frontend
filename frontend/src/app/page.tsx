import Link from "next/link";
import dynamic from "next/dynamic";
import { api, mediaUrl, webpMediaUrl } from "@/lib/api";
import { sentenceCase } from "@/lib/format";
import type { Campaign, Department, ProductListItem } from "@/lib/types";
const RackCarousel = dynamic(() => import("@/components/rail/RackCarousel"));
import StoryBar from "@/components/rail/StoryBar";
const ShopTheLook = dynamic(() => import("@/components/rail/ShopTheLook"));
const BlurWords = dynamic(() => import("@/components/rail/BlurWords"));
import HeroCarousel from "@/components/HeroCarousel";
import ProductTile from "@/components/ProductTile";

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
  try {
    const d = await api.homeLite();
    campaigns = d.hero_campaigns || [];
    departments = d.departments || [];
    arrivals = d.new_arrivals || [];
    showroom = (d.showroom_products || []).filter((p) => p.model_glb_url);
  } catch { /* sections hide themselves when empty */ }

  const latest = arrivals[0] ?? null;
  const recommended = arrivals.slice(4, 8);
  // The hero is reserved for admin-managed campaign banners only.
  // Product photography belongs in the interactive collection/rack sections below.
  const heroSlides: Campaign[] = campaigns.filter((c) => c.image).slice(0, 6);
  const kidsPieces = arrivals.filter((x) => x.age_groups?.some((g) => g.stage === "baby" || g.stage === "kids"));
  const stories = [
    { id: "new", label: "New in", href: "/shop", products: arrivals },
    { id: "girls", label: "Girls", href: "/shop?gender=girls", products: arrivals.filter((x) => x.gender === "girls") },
    { id: "boys", label: "Boys", href: "/shop?gender=boys", products: arrivals.filter((x) => x.gender === "boys") },
    { id: "sale", label: "Sale", href: "/deals", products: arrivals.filter((x) => x.discount_percent > 0) },
    { id: "3d", label: "In 3D", href: "/showroom", products: showroom },
  ];
  const looks = [0, 1, 2].map((k) => ({ id: `look${k}`, title: ["The weekend", "Out & about", "Dressed up"][k], products: arrivals.slice(k * 3, k * 3 + 3) }));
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
    return { ...p, image: deptImage(department) };
  });

  return (
    <main className="ds-classic w-full bg-surface-container-lowest min-h-screen">
      <div className="flex flex-col w-full">
        {/* HERO — slides on its own; images only, each one a link */}
        {heroSlides.length > 0 && (
          <div className="relative w-full">
            <HeroCarousel campaigns={heroSlides} />
          </div>
        )}

        {/* 02 — PILLARS */}
        <section className="w-full bg-surface-container-lowest pt-space-lg pb-space-lg">
          <div className={PAD}>
            <div className="flex items-end justify-between gap-4 mb-space-lg">
              <div>
                <p className="t-label-sm uppercase tracking-[0.2em] text-stone-500">Explore the collection</p>
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary mt-2">Shop by category</h2>
              </div>
              <Link href="/shop" className="t-label-sm uppercase tracking-widest text-primary hover:underline underline-offset-4">Shop all</Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
              {pillars.map((t) => (
                <Link key={t.label} href={t.href} className="group relative flex flex-col overflow-hidden bg-stone-50 aspect-[4/5]">
                  {t.image && (
                    <picture>
                      <source srcSet={webpMediaUrl(t.image)} type="image/webp" />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="w-full h-full object-cover transition-transform duration-1000 ease-out group-hover:scale-105" src={t.image} alt="" loading="lazy" decoding="async" fetchPriority="low" />
                    </picture>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/80 via-primary/20 to-transparent" />
                  <div className="absolute bottom-0 inset-x-0 p-4 md:p-5 flex flex-col">
                    <h4 className="font-headline-sm text-headline-sm text-on-primary mt-1">{t.label}</h4>
                    <div className="h-[1px] w-0 bg-on-primary group-hover:w-full transition-all duration-300 mt-space-xs" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <StoryBar stories={stories} />

        {/* NEW IN — product cards are back on the homepage */}
        {arrivals.length > 0 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="new-in">
            <div className={PAD}>
              <div className="flex items-end justify-between gap-4 mb-space-lg">
                <div>
                  <p className="t-label-sm uppercase tracking-[0.2em] text-stone-500">Fresh from the rail</p>
                  <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary mt-2">New in</h2>
                </div>
                <Link href="/shop?sort=-created_at" className="t-label-sm uppercase tracking-widest text-primary hover:underline">Shop all</Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-x-3 md:gap-x-4 gap-y-8">
                {arrivals.slice(0, 4).map((product, index) => (
                  <ProductTile key={product.id} product={product} priority={index < 2} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* THE RAIL — clothes hang on a rail; drag, tap one to take it off */}
        {arrivals.length > 0 && (
          <section className="w-full bg-[#EBECF0] pt-space-sm pb-space-lg" id="the-rail">
            <div className="w-full px-2 sm:px-4 lg:px-6">
              <div className="mb-space-md">
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">The rail</h2>
              </div>
              <RackCarousel products={arrivals} label="New arrivals rail" />
            </div>
          </section>
        )}

        {/* EDITORIAL — featured product story */}
        {latest && (
          <section className="w-full bg-white py-12 md:py-16" id="editorial">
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
                    <div className="w-full h-full flex items-center justify-center text-stone-500 text-sm">Image coming soon</div>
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

        {/* RECOMMENDATIONS — a second edit from the current product feed */}
        {recommended.length > 0 && (
          <section className="w-full bg-surface-container-lowest py-space-xl" id="recommendations">
            <div className={PAD}>
              <div className="mb-space-lg">
                <p className="t-label-sm uppercase tracking-[0.2em] text-stone-500">The edit</p>
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary mt-2">More to love</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-x-3 md:gap-x-4 gap-y-8">
                {recommended.map((product) => <ProductTile key={product.id} product={product} />)}
              </div>
            </div>
          </section>
        )}

        {/* KIDS RING — pieces spin on a ring */}
        {kidsPieces.length > 0 && (
          <section className="w-full bg-surface-container-low py-space-xl" id="kids-ring">
            <div className={PAD}>
              <div className="mb-space-md">
                <h2 className="font-headline-lg text-headline-lg-mobile md:text-headline-lg text-primary tracking-tight">Little ones</h2>
              </div>
              <RackCarousel products={kidsPieces} layout="ring" tabs={false} label="Kids ring" />
            </div>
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
