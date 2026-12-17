import Link from "next/link";
import HorizontalScrollRail from "@/components/rail/HorizontalScrollRail";
import HeroSlider, { type HeroSlide } from "@/components/rail/HeroSlider";
import HomepageInteractions from "@/components/sections/HomepageInteractions";
import StitchProductCard from "@/components/StitchProductCard";
import StitchNewsletter from "@/components/StitchNewsletter";
import VideoShowcase from "@/components/VideoShowcase";
import { api, mediaUrl, type RunwayCollection } from "@/lib/api";
import LookStage, { type Look } from "@/components/sections/LookStage";
import TheRail from "@/components/sections/TheRail";
import PedestalHero from "@/components/sections/PedestalHero";
import ColourSpotlight from "@/components/sections/ColourSpotlight";
import ArcShowcase from "@/components/sections/ArcShowcase";
import ClothesLine from "@/components/sections/ClothesLine";
import TryOnStage from "@/components/sections/TryOnStage";
import ColourSwipe from "@/components/sections/ColourSwipe";
import type { Brand, Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";

export const revalidate = 0;

function absoluteMedia(value?: string | null) {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
}

function departmentImage(department: Department) {
  const media = department.primary_image || department.images?.[0];
  return absoluteMedia(media?.file_url || media?.file);
}

function departmentHref(department: Department) {
  const slug = department.slug.toLowerCase();
  if (slug.includes("baby")) return "/shop?stage=baby";
  if (slug.includes("kid") || slug.includes("child")) return "/shop?stage=kids";
  return `/shop?department=${encodeURIComponent(department.slug)}`;
}

function productImage(product?: ProductListItem) {
  if (!product) return null;
  return absoluteMedia(product.image_url || product.image || product.images?.[0]?.image);
}

function ProductSection({
  eyebrow,
  title,
  href,
  products,
}: {
  eyebrow: string;
  title: string;
  href: string;
  products: ProductListItem[];
}) {
  if (!products.length) return null;

  return (
    <section className="lt-home-section" aria-label={title}>
      <div className="lt-home-section-heading">
        <div>
          <p className="lt-eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <Link href={href} className="lt-text-link">Shop all <span aria-hidden="true">→</span></Link>
      </div>
      <HorizontalScrollRail railClassName="lt-rail" label={title}>
        {products.slice(0, 12).map((product, index) => (
          <StitchProductCard key={product.id} product={product} priority={index < 4} />
        ))}
      </HorizontalScrollRail>
    </section>
  );
}

export default async function HomePage() {
  const [home, campaignResponse, arrivalResponse, popularResponse, brandResponse, runwayResponse, videoResponse] = await Promise.all([
    api.homeLite().catch(() => null),
    api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
    api.products({ page_size: "12", ordering: "-created_at" }).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.products({ page_size: "12", ordering: "-rating_avg" }).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    api.brands({ page_size: "12", ordering: "name" }).catch(() => ({ results: [] as Brand[], count: 0 })),
    api.runwayCollections().catch(() => [] as RunwayCollection[]),
    api.showcaseVideos().catch(() => ({ results: [] as ShowcaseVideoItem[], count: 0 })),
  ]);

  const departments = (home?.departments || []).filter((item) => item.is_active);
  const campaigns = campaignResponse.results || [];
  const arrivals = arrivalResponse.results?.length ? arrivalResponse.results : home?.new_arrivals || [];
  const popular = popularResponse.results || [];
  const brands = brandResponse.results || [];
  const liveHeroCampaigns = [
    ...(home?.hero_campaigns || []),
    ...campaigns.filter((campaign) => campaign.placement === "homepage_banner" && campaign.is_live),
  ].filter((campaign, index, all) =>
    Boolean(campaign.image) && all.findIndex((item) => item.id === campaign.id) === index
  );

  let heroSlides: HeroSlide[] = liveHeroCampaigns.slice(0, 4).map((campaign) => ({
    id: `campaign-${campaign.id}`,
    image: absoluteMedia(campaign.image),
    mediaType: /\.(mp4|webm|ogg|mov)(?:[?#].*)?$/i.test(campaign.image || "") ? "video" : "image",
    title: campaign.title,
    href: campaign.link_url || "/shop",
  }));

  if (!heroSlides.length) {
    heroSlides = departments
      .filter((department) => departmentImage(department))
      .slice(0, 3)
      .map((department) => ({
        id: `department-${department.id}`,
        image: departmentImage(department),
        title: department.name,
        href: departmentHref(department),
      }));
  }

  if (!heroSlides.length) {
    heroSlides = [{
      id: "larktribe-edit",
      image: productImage(arrivals[0]),
      title: "The LarkTribe edit",
      href: "/shop",
    }];
  }

  const story = campaigns.find((campaign) =>
    campaign.placement === "category_banner" && campaign.is_live && Boolean(campaign.image)
  );
  const featuredStoryImage = absoluteMedia(story?.image);
  const uniqueArrivals = arrivals.filter((product, index, all) =>
    all.findIndex((item) => item.id === product.id) === index
  );
  const uniquePopular = popular
    .filter((product) => !uniqueArrivals.some((arrival) => arrival.id === product.id))
    .slice(0, 12);
  const interactiveProducts = [...uniqueArrivals.slice(0, 8), ...popular]
    .filter((product, index, all) =>
      all.findIndex((candidate) => candidate.id === product.id) === index
    )
    .slice(0, 16);
  const departmentTiles = [
    { label: "Babies", href: "/shop?stage=baby", match: /bab(?:y|ies)|infant/i },
    { label: "Kids", href: "/shop?stage=kids", match: /kid|child/i },
    { label: "Women", href: "/shop?department=women", match: /\bwomen\b|\bwoman\b/i },
    { label: "Men", href: "/shop?department=men", match: /\bmen\b|\bmenswear\b/i },
  ].map((tile) => {
    const department = departments.find((item) =>
      tile.match.test(`${item.slug} ${item.name}`)
    );
    return { ...tile, image: department ? departmentImage(department) : null };
  });
  const lookbook: Look[] = (runwayResponse || []).flatMap((collection) => (collection.looks || [])
    .filter((look) => look.image_url && look.products?.length)
    .map((look) => ({ id: look.id, title: look.title, image_url: look.image_url, alt: look.alt_text || look.title, who: (/girl|women/.test(collection.category) ? "her" : /boy|men/.test(collection.category) ? "him" : "them") as Look["who"], products: look.products.slice(0, 3) }))).slice(0, 7);
  const railProducts = interactiveProducts.filter((product) => Boolean(product.image_url || product.image || product.images?.length));
  const brandLogos = brands.filter((brand) => brand.is_active && (brand.logo_url || brand.primary_image?.file_url));

  return (
    <main className="lt-home stitch-page">
      <HeroSlider slides={heroSlides} interval={6000} />

      <section className="lt-home-section lt-home-categories" aria-labelledby="home-categories-title">
        <div className="lt-home-section-heading">
          <div>
            <p className="lt-eyebrow">Find your edit</p>
            <h2 id="home-categories-title">Shop by category</h2>
          </div>
          <Link href="/categories" className="lt-text-link">All collections <span aria-hidden="true">→</span></Link>
        </div>
        <div className="lt-category-grid">
          {departmentTiles.map((tile) => (
            <Link key={tile.label} href={tile.href} className={`lt-category-tile${tile.image ? "" : " lt-category-tile-empty"}`}>
              {tile.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tile.image} alt="" loading="lazy" decoding="async" />
              )}
              <span>{tile.label}<span aria-hidden="true"> ↗</span></span>
            </Link>
          ))}
        </div>
      </section>

      <ProductSection
        eyebrow="Just landed"
        title="New arrivals"
        href="/shop?sort=-created_at"
        products={uniqueArrivals}
      />

      <HomepageInteractions products={interactiveProducts} />

      {(lookbook.length > 0 || railProducts.length >= 3) && (
        <div id="lookbook" className="lt-container lt-stack">
          {lookbook.length > 0 && (
            <section aria-labelledby="home-look-title">
              <h3 id="home-look-title" className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">Shop the look</h3>
              <LookStage looks={lookbook} />
            </section>
          )}
          {railProducts.length >= 3 && <TheRail products={railProducts} />}
        </div>
      )}

      {railProducts.length >= 5 && (
        <div id="experiences" className="lt-container lt-stack">
          {([
            ["Spotlight", <PedestalHero key="a" products={railProducts} />],
            ["Pick a colour", <ColourSpotlight key="b" products={railProducts} />],
            ["Step into it", <ArcShowcase key="c" products={railProducts} />],
            [null, <ClothesLine key="d" products={railProducts} />],
            ["Try it on", <TryOnStage key="e" products={railProducts} />],
            ["Swipe to shop", <ColourSwipe key="f" products={railProducts} />],
          ] as const).map(([title, node], index) => (
            <section key={index} aria-label={title || "The line"}>
              {title && <h3 className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">{title}</h3>}
              {node}
            </section>
          ))}
        </div>
      )}

      {story && featuredStoryImage && (
        <section className="lt-home-campaign" aria-label={story.title}>
          <Link href={story.link_url || "/shop"} className="lt-home-campaign-link">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={featuredStoryImage} alt="" loading="lazy" decoding="async" />
            <span className="lt-home-campaign-copy">
              <span className="lt-eyebrow">The LarkTribe edit</span>
              <span className="lt-home-campaign-title">{story.title}</span>
              {story.description && <span className="lt-home-campaign-description">{story.description}</span>}
              <span className="lt-home-campaign-cta">{story.cta_label || "Discover the edit"} <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        </section>
      )}

      <ProductSection
        eyebrow="Loved by the community"
        title="Trending now"
        href="/shop?sort=-rating_avg"
        products={uniquePopular}
      />

      {brandLogos.length > 0 && (
        <section className="lt-home-brands" aria-labelledby="home-brands-title">
          <div className="lt-home-section-heading">
            <div>
              <p className="lt-eyebrow">A considered selection</p>
              <h2 id="home-brands-title">Shop by brand</h2>
            </div>
            <Link href="/brands" className="lt-text-link">All brands <span aria-hidden="true">→</span></Link>
          </div>
          <div className="lt-brand-grid">
            {brandLogos.slice(0, 6).map((brand) => {
              const image = absoluteMedia(brand.logo_url || brand.primary_image?.file_url);
              return (
                <Link key={brand.id} href={`/brand/${brand.id}`} aria-label={`Shop ${brand.name}`} className="lt-brand-tile">
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={brand.name} loading="lazy" />
                  ) : <span>{brand.name}</span>}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="lt-home-video-section lt-home-section" aria-labelledby="home-video-title">
        <div className="lt-home-section-heading">
          <div>
            <p className="lt-eyebrow">Watch the latest</p>
            <h2 id="home-video-title">Stories in motion</h2>
          </div>
        </div>
        <VideoShowcase videos={videoResponse.results || []} />
      </section>

      <section className="lt-home-newsletter" aria-labelledby="home-newsletter-title">
        <p className="lt-eyebrow">Notes from LarkTribe</p>
        <h2 id="home-newsletter-title">A little more style in your inbox.</h2>
        <p>New arrivals, thoughtful edits and news from the LarkTribe community.</p>
        <StitchNewsletter />
      </section>
    </main>
  );
}
