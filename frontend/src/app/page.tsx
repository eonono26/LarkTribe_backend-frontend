import Link from "next/link";
import { api, mediaUrl } from "@/lib/api";
import type { Campaign, Department, ProductListItem } from "@/lib/types";
import StitchProductCard from "@/components/StitchProductCard";
import { defaultCategoryImage } from "@/lib/default-images";

export const revalidate = 0;

const STITCH = {
  hero: "https://lh3.googleusercontent.com/aida/ALJJyrBGtjoz90g0LHWVW9bPqpKUeLDuRzIZu1A4Opqvj6FH5lAA-sV7mr1UHh1vVCTLf3WERhyZBd3Qrw7dlVu6ldUdMKNE0QUfesdfO0jK8RHl6ysWZQWqjBUiiYhMT9I",
  runwayCoat: "https://lh3.googleusercontent.com/aida/ALJJyrCSyMtGF7gd3iFwXy2npKFOJunmg6irsQBOXExUC2sfITk4LBrYrjAXgj9jjQwaXjiXOIzoQYAP17Kd7tR03oDPtxpbfBQm55uHDTg-vvXc-Rol3V0-Jm_7DdcdW5v",
  runwayDress: "https://lh3.googleusercontent.com/aida/ALJJyrAs0L3_45K2hZF-xUpMO3leXS6b97s0SwGm4nBXskrct6gW-wyKWOPvaQd2ZwtjBPHfL-q9ATnkc02kVxTaufaymrRxxLeeW4mwgBx5aY0DRXEA74YKitekUDsRxoZ",
  women: "https://lh3.googleusercontent.com/aida/ALJJyrBMXQgxEvCsccGBl3pep_HfqW7e46SHrf8fQZ35rEvdPFTzNdgt-Lv92EYVtMlPu9_1h-gsxV55786jGYPV5BKzjtHIyDbWDyHSCzURlnj0hT1CjNFuuB4iCad",
  men: "https://lh3.googleusercontent.com/aida/ALJJyrD2ZQ4WjIxkxfCEJzz-vEIKA3yYYyjY2m45Cat5KYfkwDH-Arcyq1CcZ24XTPlvZ85wQdGdBUMgpJY_YtxHzCAdCnitHhrW8oQKHvL1oL79PNnmyz0xII_IyMyLp8F",
  story: "https://lh3.googleusercontent.com/aida/ALJJyrDOxdZyX790fzTiIjXdDUnVrgAmI_cqzsxAHlBEp0n0oEzMOlrfHpW1xHzw6A-FtwAdNyZvjf0DNlq2nTRVDUkf_EbUwamQofHVpWWRwyMuivDrpprAstJdmoIeeVq",
  outerwear: "https://lh3.googleusercontent.com/aida/ALJJyrBgjFZ24rLOFrc_-P7sI_g2cW4o_V73G-uVVxgRz-xIeFjDVT6h2bJJeyI_5Qect1RmWxP5nkuiIK5oyRIw4ucylQi3uyVXTpzdmt10U-osmLjBZfH34mbEFCIbvD5",
  knitwear: "https://lh3.googleusercontent.com/aida/ALJJyrBt_RLiTeVv0C_VXfCW_-yWPL6VLbGEuMhMx_UD92pnA8OwLGJvOZ7aMzL17KzmIlRjcnGVKADEZS-oXH6tPuwryHe1LxG3VixmXl-B4JgW20KjcFdKX1fdxatuQkz",
  accessories: "https://lh3.googleusercontent.com/aida/ALJJyrDAgWJKVJ0hQ-oJRKYbyMcERnh2G277Cgr6VnTBO217s15ApUtNxu6mvkyio27abDMjFq_rGKe6rz_hcmkKV3GtL6ZRTyYrxnvjJyNVsSdIsTudhxda7C-V5oyP8d8",
};

const absoluteMedia = (value?: string | null) => {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
};

function departmentPhoto(departments: Department[], name: "women" | "men") {
  const item = departments.find((d) => d.slug?.toLowerCase() === name || d.name?.toLowerCase() === name);
  const media = item?.primary_image || item?.images?.[0];
  return absoluteMedia(media?.file_url || media?.file) || (name === "women" ? STITCH.women : STITCH.men);
}

function EditorialCollection({ title, subtitle, image, href, label }: { title: string; subtitle: string; image: string; href: string; label: string }) {
  return (
    <Link href={href} className="stitch-editorial group relative block overflow-hidden bg-[#F5F3F0]">
      <img src={image} alt={label} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" />
      <span className="absolute inset-0 bg-black/15 transition-colors group-hover:bg-black/25" />
      <span className="absolute bottom-7 left-7 z-[1] max-w-[80%] text-white md:bottom-10 md:left-10">
        <span className="block text-[10px] uppercase tracking-[.2em]">{label}</span>
        <span className="mt-2 block font-serif text-3xl md:text-4xl">{title}</span>
        <span className="mt-2 block max-w-sm text-xs leading-5 md:text-sm">{subtitle}</span>
        <span className="mt-5 inline-block border-b border-white pb-1 text-[10px] uppercase tracking-[.18em]">Shop collection</span>
      </span>
    </Link>
  );
}

export default async function HomePage() {
  let departments: Department[] = [];
  let arrivals: ProductListItem[] = [];
  let trending: ProductListItem[] = [];
  let hero: Campaign | null = null;
  let story: Campaign | null = null;

  try {
    const [home, campaignResponse, trendingResponse] = await Promise.all([
      api.homeLite().catch(() => null),
      api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
      api.products({ page_size: "8", ordering: "-rating_avg" }).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
    ]);
    departments = home?.departments || [];
    arrivals = home?.new_arrivals || [];
    const campaigns = campaignResponse.results || [];
    hero = (home?.hero_campaigns || []).find((item) => Boolean(item.image)) || campaigns.find((item) => item.placement === "homepage_banner" && item.is_live && Boolean(item.image)) || null;
    story = campaigns.find((item) => item.placement === "category_banner" && item.is_live && Boolean(item.image)) || null;
    trending = trendingResponse.results || [];
  } catch {
    // The editorial layout remains visible with its supplied design placeholders.
  }

  const heroImage = absoluteMedia(hero?.image) || STITCH.hero;
  const storyImage = absoluteMedia(story?.image) || STITCH.story;
  const runwayProducts = arrivals.slice(0, 2);
  const newProducts = arrivals.slice(2, 6);
  const trendingProducts = trending.length ? trending.slice(0, 4) : arrivals.slice(6, 10);

  return (
    <main className="stitch-page min-h-screen w-full bg-white text-[#1C1B1B]">
      {/* Campaign hero — the shared site header is intentionally outside this page and unchanged. */}
      <section className="stitch-hero relative w-full overflow-hidden bg-[#F5F3F0]">
        <img src={heroImage} alt={hero?.title || "LarkTribe Autumn Winter editorial campaign"} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 bg-black/20" />
        <div className="relative z-[1] mx-auto flex min-h-[520px] max-w-[1440px] items-end px-5 pb-12 pt-24 text-white sm:min-h-[620px] sm:px-8 sm:pb-16 md:min-h-[680px] md:px-12 md:pb-20">
          <div className="max-w-2xl">
            <p className="mb-4 text-[10px] uppercase tracking-[.24em] sm:text-xs">Autumn / Winter 2026</p>
            <h1 className="font-serif text-[42px] font-medium leading-[1.04] tracking-[-.03em] sm:text-6xl md:text-[72px]">Architectural<br className="hidden sm:block" /> Tailoring</h1>
            <p className="mt-5 max-w-lg text-sm leading-6 text-white/90 sm:text-base">{hero?.description || "Precision silhouettes in double-faced wool, organic poplin, and fluid silk."}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop?department=women" className="inline-flex min-h-12 items-center justify-center border border-white bg-white px-7 text-[10px] font-medium uppercase tracking-[.18em] text-black transition hover:bg-transparent hover:text-white">Shop Women</Link>
              <Link href="/shop?department=men" className="inline-flex min-h-12 items-center justify-center border border-white px-7 text-[10px] font-medium uppercase tracking-[.18em] text-white transition hover:bg-white hover:text-black">Shop Men</Link>
            </div>
          </div>
        </div>
      </section>

      {/* RUNWAY — white canvas, editorial introduction and two product cards on the right. */}
      <section className="stitch-section border-b border-[#DCD9D5] bg-white py-12 sm:py-16 md:py-20" aria-labelledby="runway-title">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 sm:px-8 md:grid-cols-12 md:items-center md:gap-10 md:px-12">
          <div className="md:col-span-4">
            <p className="mb-3 text-[10px] uppercase tracking-[.2em] text-[#747878]">Seasonal Edition</p>
            <h2 id="runway-title" className="font-serif text-4xl leading-tight tracking-[-.025em] sm:text-5xl">RUNWAY</h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#747878]">Limited-edition runway pieces crafted in small batches. Pure lines, uncompromised drape, and tactile natural fibres designed to anchor your wardrobe.</p>
            <Link href="/runway" className="mt-6 inline-flex items-center gap-3 border-b border-black pb-2 text-[10px] uppercase tracking-[.18em]">View Full Edit <span aria-hidden="true">→</span></Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:col-span-8">
            {runwayProducts.length > 0 ? runwayProducts.map((product, index) => (
              <StitchProductCard key={product.id} product={product} placeholder={index === 0 ? STITCH.runwayCoat : STITCH.runwayDress} />
            )) : (
              <>
                <div className="min-w-0"><div className="aspect-[3/4] bg-[#F5F3F0]"><img src={STITCH.runwayCoat} alt="Double-Breasted Wool Coat design placeholder" className="h-full w-full object-cover" /></div><p className="mt-3 text-[13px]">Double-Breasted Wool Coat</p><p className="mt-1 text-[13px] text-[#444748]">Product image placeholder</p></div>
                <div className="min-w-0"><div className="aspect-[3/4] bg-[#F5F3F0]"><img src={STITCH.runwayDress} alt="Ivory Silk Midi Dress design placeholder" className="h-full w-full object-cover" /></div><p className="mt-3 text-[13px]">Ivory Silk Midi Dress</p><p className="mt-1 text-[13px] text-[#444748]">Product image placeholder</p></div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="stitch-section bg-white py-12 sm:py-16 md:py-20" aria-labelledby="new-arrivals-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
            <div><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Weekly Curation</p><h2 id="new-arrivals-title" className="font-serif text-3xl sm:text-4xl">New Arrivals</h2></div>
            <Link href="/shop?ordering=-created_at" className="border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">View All</Link>
          </div>
          {newProducts.length > 0 ? <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4">{newProducts.map((product, i) => <StitchProductCard key={product.id} product={product} placeholder={[STITCH.runwayCoat, STITCH.runwayDress, STITCH.knitwear, STITCH.accessories][i]} />)}</div> : <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[STITCH.runwayCoat, STITCH.runwayDress, STITCH.knitwear, STITCH.accessories].map((src, i) => <div key={src} className="aspect-[3/4] bg-[#F5F3F0]"><img src={src} alt={`New arrivals design placeholder ${i+1}`} className="h-full w-full object-cover" /></div>)}</div>}
        </div>
      </section>

      {/* WOMENSWEAR AND MENSWEAR EDITORIAL COLLECTIONS */}
      <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-3 px-4 pb-12 sm:grid-cols-2 sm:gap-5 sm:px-8 md:px-12 md:pb-20">
        <EditorialCollection title="Women's Collection" subtitle="Soft cashmere layers, architectural outerwear, and fluid evening tailoring." image={departmentPhoto(departments, "women")} href="/shop?department=women" label="The modern wardrobe" />
        <EditorialCollection title="Men's Collection" subtitle="Structured overshirts, heavyweight merino, and sharp monochrome suiting." image={departmentPhoto(departments, "men")} href="/shop?department=men" label="Considered essentials" />
      </section>

      {/* TRENDING */}
      <section className="stitch-section border-t border-[#DCD9D5] bg-white py-12 sm:py-16 md:py-20" aria-labelledby="trending-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
            <div><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Most Coveted</p><h2 id="trending-title" className="font-serif text-3xl sm:text-4xl">Trending Now</h2></div>
            <Link href="/shop?ordering=-rating_avg" className="border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Explore All</Link>
          </div>
          {trendingProducts.length > 0 ? <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-4">{trendingProducts.map((product, i) => <StitchProductCard key={product.id} product={product} placeholder={[STITCH.knitwear, STITCH.outerwear, STITCH.runwayDress, STITCH.accessories][i]} />)}</div> : <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[STITCH.knitwear, STITCH.outerwear, STITCH.runwayDress, STITCH.accessories].map((src, i) => <div key={src} className="aspect-[3/4] bg-[#F5F3F0]"><img src={src} alt={`Trending design placeholder ${i+1}`} className="h-full w-full object-cover" /></div>)}</div>}
        </div>
      </section>

      {/* EDITORIAL CAMPAIGN */}
      <section className="relative aspect-[4/5] w-full overflow-hidden bg-[#F5F3F0] sm:aspect-[16/7]">
        <img src={storyImage} alt={story?.title || "The Tailored Capsule campaign"} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        <span className="absolute inset-0 bg-black/20" />
        <div className="absolute inset-0 flex items-end px-5 pb-8 text-white sm:px-10 sm:pb-12 md:px-16 md:pb-16">
          <div className="max-w-xl">
            <p className="mb-3 text-[10px] uppercase tracking-[.2em]">Fashion Story 02</p>
            <h2 className="font-serif text-4xl sm:text-5xl md:text-6xl">{story?.title || "The Tailored Capsule"}</h2>
            <p className="mt-4 max-w-md text-sm leading-6">{story?.description || "Monochromatic suiting and tonal outerwear engineered for effortless transition."}</p>
            <Link href={story?.link_url || "/shop"} className="mt-6 inline-flex border-b border-white pb-2 text-[10px] uppercase tracking-[.18em]">{story?.cta_label || "Explore Campaign"}</Link>
          </div>
        </div>
      </section>

      {/* FEATURED COLLECTIONS */}
      <section className="stitch-section bg-white py-12 sm:py-16 md:py-20" aria-labelledby="featured-collections-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7"><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Curated Categories</p><h2 id="featured-collections-title" className="font-serif text-3xl sm:text-4xl">Featured Collections</h2></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-5">
            {[
              { title: "Tailored Outerwear", image: STITCH.outerwear, href: "/shop?category=outerwear" },
              { title: "Essential Knitwear", image: STITCH.knitwear, href: "/shop?category=knitwear" },
              { title: "Leather & Accessories", image: STITCH.accessories, href: "/shop?category=accessories" },
            ].map((item) => <Link key={item.title} href={item.href} className="group relative aspect-[5/4] overflow-hidden bg-[#F5F3F0]"><img src={item.image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" /><span className="absolute inset-0 bg-black/10" /><span className="absolute bottom-5 left-5 text-white"><span className="block font-serif text-2xl">{item.title}</span><span className="mt-2 block text-[10px] uppercase tracking-[.16em]">Explore Collection →</span></span></Link>)}
          </div>
        </div>
      </section>

      {/* NEWSLETTER — the global footer remains owned by RootShell. */}
      <section className="border-t border-[#DCD9D5] bg-[#FAF9F7] px-4 py-12 sm:px-8 sm:py-16 md:px-12 md:py-20">
        <div className="mx-auto max-w-[720px] text-center">
          <p className="text-[10px] uppercase tracking-[.22em] text-[#747878]">Private Access</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl">Join the LarkTribe Journal</h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#747878]">Receive invitations to seasonal runway previews, private archive releases, and editorial lookbooks.</p>
          <form action="/api/newsletter" method="post" className="mx-auto mt-7 flex max-w-md border-b border-black">
            <input type="email" name="email" required placeholder="Email address" aria-label="Email address" className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm outline-none placeholder:text-[#747878]" />
            <button type="submit" className="px-2 text-[10px] uppercase tracking-[.18em]">Subscribe</button>
          </form>
        </div>
      </section>
    </main>
  );
}
