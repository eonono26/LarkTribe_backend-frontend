import Link from "next/link";
import { Eye, Heart, ShoppingBag } from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import type { Campaign, Department, ProductListItem, ShowcaseVideoItem } from "@/lib/types";
import StitchProductCard from "@/components/StitchProductCard";
import StitchNewsletter from "@/components/StitchNewsletter";
import HeroSlider, { type HeroSlide } from "@/components/rail/HeroSlider";
import HorizontalScrollRail from "@/components/rail/HorizontalScrollRail";
import RackCarousel from "@/components/rail/RackCarousel";

export const revalidate = 0;

const STITCH = {
  hero: "https://lh3.googleusercontent.com/aida/ALJJyrBGtjoz90g0LHWVW9bPqpKUeLDuRzIZu1A4Opqvj6FH5lAA-sV7mr1UHh1vVCTLf3WERhyZBd3Qrw7dlVu6ldUdMKNE0QUfesdfO0jK8RHl6ysWZQWqjBUiiYhMT9ICHd8uWpl0E7qAXuH95MEORO584U_UGhM7fDbRckV5-2i7NNQS8-Z1kzWQbE3d1ulQ_ap-7pz-iTt09Sy86-w3VORZ1V6S8tgqK2cPrkYuHRk8u-ySJUdqWFMRrISyu-GUfQ",
  runwayCoat: "https://lh3.googleusercontent.com/aida/ALJJyrCSyMtGF7gd3iFwXy2npKFOJunmg6irsQBOXExUC2sfITk4LBrYrjAXgj9jjQwaXjiXOIzoQYAP17Kd7tR03oDPtxpbfBQm55uHDTg-vvXc-Rol3V0-Jm_7DdcdW5vsqkbpUwTxnjMvTKSyjWAAo7jsL72DagCBXbyQusVZjdn-MSuIiN9qo-31pUzdPmzm56N68slkGJbVVhyAFQr8OSSvyg6gO_xormZ74__3EsEE9i2bulVPxCA33x4xRQ",
  runwayDress: "https://lh3.googleusercontent.com/aida/ALJJyrAs0L3_45K2hZF-xUpMO3leXS6b97s0SwGm4nBXskrct6gW-wyKWOPvaQd2ZwtjBPHfL-q9ATnkc02kVxTaufaymrRxxLeeW4mwgBx5aY0DRXEA74YKitekUDsRxoZFbFdag0ilOBnS8so8NZjE_EP31z18WHF7zzQ_fHF_EOO2dvKWGGzce8V0gRSxdw-ng0FCNXpwi4sDym_6t_xeuxeeb_Ups3XYjmC3oBn3hZ_UWd9l0LmPAPEocXTfw2E",
  women: "https://lh3.googleusercontent.com/aida/ALJJyrBMXQgxEvCsccGBl3pep_HfqW7e46SHrf8fQZ35rEvdPFTzNdgt-Lv92EYVtMlPu9_1h-gsxV55786jGYPV5BKzjtHIyDbXXgdWDyHSCzURlnj0hT1CjNFuuB4iCadIQdBzWcOS0BDwYb3uci1HtszNLlB-AowUmEJYU3nVnxxW4T55HOxkMMHUh9naQOjlt3hI63ycIsQHyQ3dO25mwzGPkEMDwo3Hha--WghlvoHg4jBJtIc-lofendalrdtqOHLnHvz0",
  womenMobile: "https://lh3.googleusercontent.com/aida/ALJJyrBt5ve8fwaeKpXJ29fDYbFCmFrAPd2u1o_byo4nfVAhmnkeeObZTZmta3gqsgR-yur053jBLkToseMXU0nevIT4IIlYzbdA-CpUyQf0C9Yg3qfaE8r4b6u7Ziu90xuFOMRis1cpJM7lAT04Mya9iq8b1TDb7I91M6_tWTjF1QEu7KU7oNYAxGDaRtVFXyY59js5m4StywntXDUGNhAWwxEZR0TC7bIQaPJR9fyWvxSOHLC-rKFEjYk4sqvfESrlXV_SAJAS",
  men: "https://lh3.googleusercontent.com/aida/ALJJyrD2ZQ4WjIxkxfCEJzz-vEIKA3yYYyjY2m45Cat5KYfkwDH-Arcyq1CcZ24XTPlvZ85wQdGdBUMgpJY_YtxHzCAdCnitHhrW8oQKHvL1oL79PNnmyz0xII_IyMyLp8FRJd9U2XQlxp5ucBCmLHtyljp57UtZ-0wCNF7kCUBXhSTCvcmv0Xs0EypNE87jGzfKAB-ooEshKfUnhBmTcz7DHv0r4zbjjFS6ZnUoAtURfhwziz3_eqH5rKwtcR1IMNuBFB8Egw",
  story: "https://lh3.googleusercontent.com/aida/ALJJyrDOxdZyX790fzTiIjXdDUnVrgAmI_cqzsxAHlBEp0n0oEzMOlrfHpW1xHzw6A-FtwAdNyZvjf0DNlq2nTRVDUkf_EbUwamQofHVpWWRwyMuivDrpprAstJdmoIeeqVxYV_QMfhvBQP-ocx24wVYGCVj7Hn6ATCqq9OSDT1WM5GBU_dneGad93rPVkEfbZ3H17s6vkM4uUuQ2TOlijYvbL17SNouE_zO0nNfAjeT1-45Ce299RIavUHUnafyf6FNE8GQVQM",
  storyMobile: "https://lh3.googleusercontent.com/aida/ALJJyrBB7Rf-Jzn8mlRqN6k3me5y09pDNWRw1BtCkAilOuR9Xs4K-7Tt9uu7nmf75H_PqfxRbQVoqhdBe8pAOVSyd6SSMNaMqPucj9uiEhj1ztnRfVnrMSs5rrxsuj8savkk1U_RHoDx9bQaSWR7xoXAdFmdgBsmtwhOEjcNvUQxsnbAekeXTDia7fs5OtbdcObmNKCWBa36nc9-ZbVfpdcCcWq95sygWH4MVzBjQp47Zo4CfmkVY_gi8MJSTx2lNaih4jbLCl0",
  outerwear: "https://lh3.googleusercontent.com/aida/ALJJyrAYn5btn287qMkXMIpl6OipSlwtnAL7RCAUkGtGMrd_UyOFOPZ88LUkopXS9G8rWvPkd7WikRzAUuMArVCVlLuT0jp_WB0DWWbRAXjXLkCGqbfGFtawoyUzhRXFUX5ddGV22Kd45PBFE19Glj70o7YCKr3Yw7AYzbdqb586PubcOeV1rRArZ2iM62m-T3UBRXmtGd972nmW9RJsjb8ZcjpJtuKEZn1uwwPk5sJ9v51XC6vNMwX889saobMl2p8",
  knitwear: "https://lh3.googleusercontent.com/aida/ALJJyrBt_RLiTeVv0C_VXfCW_-yWPL6VLbGEuMhMx_UD92pnA8OwLGJvOZ7aMzL17KzmIlRjcnGVKADEZS-oXH6tPuwryHe1LxG3VixmXl-B4JgW20KjcFdKX1fdxatuQkzKgYnA0SXnUqFIKZCM-kAS3QCbnaJCYCOlcC1MFzx7mlzV5KSRR-Pvdbk6rs0fJrVZDIbn9zi61fFMIphMbfIT4HMz-dosDFXLGnoVYoBBiSOXRD5v5caPsfzxhxlzkmw",
  accessories: "https://lh3.googleusercontent.com/aida/ALJJyrDAgWJKVJ0hQ-oJRKYbyMcERnh2G277Cgr6VnTBO217s15ApUtNxu6mvkyio27abDMjFq_rGKe6rz_hcmkKV3GtL6ZRTyYrxnvjJyNVsSdIsTudhxda7C-V5oyP8d8RkU5OqdC6IjAoga32GdSuluws553J3XUk48fnkiXR3M51VONs3oonY72oQp5_BFP6Hnk-aWn2qb5a_J_keUsJcC6rposc3ivP_cqFWRnNgfWMpgPkXsWojFg6ugg",
};

const absoluteMedia = (value?: string | null) => {
  if (!value) return null;
  return /^https?:\/\//i.test(value) ? value : mediaUrl(value);
};

function departmentPhoto(departments: Department[], name: "women" | "men" | "babies-kids") {
  const item = departments.find((d) => {
    const key = `${d.slug || ""} ${d.name || ""}`.toLowerCase().replace(/[^a-z]/g, "");
    if (name === "babies-kids") return key.includes("kid") || key.includes("baby") || key.includes("child");
    return key.includes(name);
  });
  const media = item?.primary_image || item?.images?.[0];
  const fallback = name === "women" ? STITCH.women : name === "men" ? STITCH.men : STITCH.womenMobile;
  return absoluteMedia(media?.file_url || media?.file) || fallback;
}

function departmentMobilePhoto(departments: Department[], name: "women" | "men") {
  const item = departments.find((d) => d.slug?.toLowerCase() === name || d.name?.toLowerCase() === name);
  const media = item?.primary_image || item?.images?.[0];
  return absoluteMedia(media?.file_url || media?.file) || (name === "women" ? STITCH.womenMobile : STITCH.men);
}

function EditorialCollection({ title, subtitle, image, mobileImage, href, label }: { title: string; subtitle: string; image: string; mobileImage?: string; href: string; label: string }) {
  return (
    <Link href={href} className="stitch-editorial group relative block aspect-[3/4] overflow-hidden bg-[#F5F3F0]">
      <picture className="absolute inset-0">
        {mobileImage && <source media="(max-width: 767px)" srcSet={mobileImage} />}
        <img src={image} alt={label} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" />
      </picture>
      <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/5" />
      <span className="absolute bottom-6 left-6 z-[1] flex max-w-[85%] flex-col items-start text-white sm:bottom-8 sm:left-8 lg:bottom-10 lg:left-10">
        <span className="block text-[10px] uppercase tracking-[.2em]">Editorial</span>
        <span className="mt-2 block font-serif text-2xl sm:text-3xl lg:text-4xl">{title}</span>
        <span className="mt-2 hidden max-w-sm text-xs leading-5 sm:block sm:text-sm">{subtitle}</span>
        <span className="mt-4 inline-flex min-h-10 items-center bg-white px-5 text-[10px] font-medium uppercase tracking-[.16em] text-black transition-colors group-hover:bg-black group-hover:text-white sm:mt-5">Shop {title.startsWith("Women") ? "Women" : title.startsWith("Babies") ? "Babies & Kids" : "Men"}</span>
      </span>
    </Link>
  );
}

function StitchPlaceholderCard({ name, price, image, alt }: { name: string; price: string; image: string; alt: string }) {
  return (
    <article className="stitch-product-card group flex min-w-0 flex-col bg-white">
      <div className="stitch-product-image relative aspect-[3/4] w-full overflow-hidden bg-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]" />
        <button type="button" disabled aria-label={`Add ${name} to wishlist`} className="absolute right-3 top-3 z-[2] grid h-9 w-9 place-items-center rounded-full border border-[#DCD9D5] bg-white text-black">
          <Heart size={17} strokeWidth={1.5} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        <h3 className="text-[13px] leading-[1.45] text-[#1C1B1B]">{name}</h3>
        <span className="text-[13px] tabular-nums text-[#1C1B1B]">{price}</span>
        <div className="mt-auto flex items-center gap-2 pt-3">
          <button type="button" disabled aria-label={`Add ${name} to cart`} className="stitch-add-to-bag flex min-h-10 min-w-0 flex-1 items-center justify-center gap-2 border border-black bg-white px-3 text-[10px] font-medium uppercase tracking-[.16em] text-black">
            <ShoppingBag size={15} strokeWidth={1.5} />
            <span className="stitch-add-label">Add to Cart</span>
          </button>
          <button type="button" disabled aria-label={`Quick view ${name}`} className="stitch-quick-view flex h-10 shrink-0 items-center justify-center border border-[#DCD9D5] bg-white px-3 text-black">
            <Eye size={17} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default async function HomePage() {
  let departments: Department[] = [];
  let arrivals: ProductListItem[] = [];
  let trending: ProductListItem[] = [];
  let heroCampaigns: Campaign[] = [];
  let story: Campaign | null = null;
  let showcaseVideos: ShowcaseVideoItem[] = [];

  try {
    const [home, campaignResponse, trendingResponse, videoResponse] = await Promise.all([
      api.homeLite().catch(() => null),
      api.campaigns().catch(() => ({ results: [] as Campaign[], count: 0 })),
      api.products({ page_size: "8", ordering: "-rating_avg" }).catch(() => ({ results: [] as ProductListItem[], count: 0 })),
      api.showcaseVideos().catch(() => ({ results: [] as ShowcaseVideoItem[], count: 0 })),
    ]);
    departments = home?.departments || [];
    arrivals = home?.new_arrivals || [];
    const campaigns = campaignResponse.results || [];
    const campaignSlides = [...(home?.hero_campaigns || []), ...campaigns.filter((item) => item.placement === "homepage_banner" && item.is_live && Boolean(item.image))];
    heroCampaigns = campaignSlides.filter((item, index, all) => Boolean(item.image) && all.findIndex((candidate) => candidate.id === item.id) === index);
    story = campaigns.find((item) => item.placement === "category_banner" && item.is_live && Boolean(item.image)) || null;
    trending = trendingResponse.results || [];
    showcaseVideos = (videoResponse.results || []).filter((item) => item.active && Boolean(item.video_url || item.video));
  } catch {
    // The editorial layout remains visible with its supplied design placeholders.
  }

  const storyImage = absoluteMedia(story?.image) || STITCH.story;
  const heroSlides: HeroSlide[] = heroCampaigns.length ? heroCampaigns.slice(0, 5).map((item) => ({ id: String(item.id), image: absoluteMedia(item.image), title: item.title, description: item.description, href: item.link_url || "/shop", cta: "" })) : [
    { id: "stitch-hero-01", image: STITCH.hero, title: "Architectural Tailoring", description: "Precision silhouettes in double-faced wool, organic poplin, and fluid silk.", href: "/shop", cta: "" },
    { id: "stitch-hero-02", image: STITCH.women, title: "The Women’s Edit", description: "Modern proportions. Considered essentials. Timeless expression.", href: "/shop?department=women", cta: "" },
    { id: "stitch-hero-03", image: STITCH.men, title: "The Men’s Collection", description: "Refined layers and understated pieces for every day.", href: "/shop?department=men", cta: "" }
  ];
  const railProducts = [...arrivals, ...trending].filter((product, index, all) => all.findIndex((candidate) => candidate.id === product.id) === index);
  const runwayProducts = arrivals.slice(0, 2);
  const newProducts = arrivals.slice(2, 10);
  const trendingProducts = trending.length ? trending.slice(0, 8) : arrivals.slice(6, 14);

  return (
    <main className="stitch-page min-h-screen w-full bg-white text-[#1C1B1B]">
      {/* Campaign carousel: automatic sliding, swipe and arrows; no hero CTA buttons. */}
      <HeroSlider slides={heroSlides} interval={5200} />

      {/* RUNWAY — white canvas, editorial introduction and two product cards on the right. */}
      <section className="stitch-section border-b border-[#DCD9D5] bg-white pt-0 pb-12 sm:pb-16 md:pb-20" aria-labelledby="runway-title">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-4 sm:px-8 md:grid-cols-8 md:items-start md:gap-8 md:px-12 lg:grid-cols-12 lg:gap-6">
          <div className="md:col-span-3 lg:col-span-5">
            <p className="mb-3 text-[10px] uppercase tracking-[.2em] text-[#747878]">Seasonal Edition</p>
            <h2 id="runway-title" className="font-serif text-4xl leading-tight tracking-[-.025em] sm:text-5xl">RUNWAY</h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-[#747878]"><span className="hidden sm:inline">Limited-edition runway pieces crafted in small batches. Pure lines, uncompromised drape, and tactile natural fibres designed to anchor your wardrobe.</span><span className="sm:hidden">Limited-edition runway pieces crafted in pure natural fibres.</span></p>
            <Link href="/shop?collection=runway" className="mt-6 inline-flex items-center gap-3 border-b border-black pb-2 text-[10px] uppercase tracking-[.18em]">View Full Edit <span aria-hidden="true">→</span></Link>
          </div>
          <HorizontalScrollRail className="md:col-span-5 lg:col-span-7" railClassName="stitch-horizontal-rail stitch-runway-rail" label="Runway products">
            {runwayProducts.length > 0 ? runwayProducts.map((product, index) => (
              <StitchProductCard key={product.id} product={product} placeholder={index === 0 ? STITCH.runwayCoat : STITCH.runwayDress} />
            )) : (
              <>
                <StitchPlaceholderCard name="Double-Breasted Wool Coat" price="$380.00" image={STITCH.runwayCoat} alt="Double-Breasted Wool Coat in Obsidian Black" />
                <StitchPlaceholderCard name="Ivory Silk Bias-Cut Midi Dress" price="$295.00" image={STITCH.runwayDress} alt="Ivory Silk Bias-Cut Midi Dress" />
              </>
            )}
          </HorizontalScrollRail>
        </div>
      </section>

      

      {/* Interactive boutique rail based on the supplied Urban Chic PDF reference. */}
      <section id="boutique-rail" className="bg-[#f7f6f3] py-12 sm:py-16 md:py-20" aria-labelledby="boutique-rail-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-5 text-center sm:mb-8">
            <h2 id="boutique-rail-title" className="font-serif text-3xl tracking-[-.02em] text-[#201e1a] sm:text-5xl">The Boutique Rail</h2>
          </div>
          <RackCarousel products={railProducts} label="Interactive shoppable boutique clothing rail" layout="rail" tabs autoplay autoplayMs={5600} />
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="stitch-section bg-white py-12 sm:py-16 md:py-20" aria-labelledby="new-arrivals-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
            <div><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Weekly Curation</p><h2 id="new-arrivals-title" className="font-serif text-3xl sm:text-4xl">New Arrivals</h2></div>
            <Link href="/shop?ordering=-created_at" className="border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">View All</Link>
          </div>
          {newProducts.length > 0 ? <HorizontalScrollRail railClassName="stitch-horizontal-rail stitch-two-row-rail" label="New arrivals">{newProducts.map((product, i) => <StitchProductCard key={product.id} product={product} placeholder={[STITCH.runwayCoat, STITCH.runwayDress, STITCH.knitwear, STITCH.accessories][i % 4]} />)}</HorizontalScrollRail> : <HorizontalScrollRail railClassName="stitch-horizontal-rail stitch-two-row-rail" label="New arrivals">{[{name:"Structured Sand Linen Blazer",price:"$245.00",image:STITCH.outerwear},{name:"Ivory Silk Bias-Cut Midi Dress",price:"$295.00",image:STITCH.runwayDress},{name:"Ribbed Cream Cashmere Turtleneck",price:"$210.00",image:STITCH.knitwear},{name:"Minimal Leather Shoulder Bag",price:"$185.00",image:STITCH.accessories}].map((item)=><StitchPlaceholderCard key={item.name} {...item} alt={item.name} />)}</HorizontalScrollRail>}
        </div>
      </section>

      {/* WOMENSWEAR AND MENSWEAR EDITORIAL COLLECTIONS */}
      <section className="mx-auto grid max-w-[1440px] grid-cols-1 gap-4 px-4 pb-12 sm:grid-cols-2 sm:gap-6 sm:px-8 md:grid-cols-3 md:px-12 md:pb-20">
        <EditorialCollection title="Babies & Kids" subtitle="Thoughtful everyday pieces and playful essentials for little ones." image={departmentPhoto(departments, "babies-kids")} href="/shop?department=babies-kids" label="LarkTribe Babies and Kids Collection" />
        <EditorialCollection title="Women's Collection" subtitle="Soft cashmere layers, architectural outerwear, and fluid evening tailoring." image={departmentPhoto(departments, "women")} mobileImage={departmentMobilePhoto(departments, "women")} href="/shop?department=women" label="LarkTribe Women's Collection" />
        <EditorialCollection title="Men's Collection" subtitle="Structured overshirts, heavyweight merino, and sharp monochrome suiting." image={departmentPhoto(departments, "men")} mobileImage={departmentMobilePhoto(departments, "men")} href="/shop?department=men" label="LarkTribe Men's Collection" />
      </section>

      {/* TRENDING */}
      <section className="stitch-section border-t border-[#DCD9D5] bg-white py-12 sm:py-16 md:py-20" aria-labelledby="trending-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
            <div><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Most Coveted</p><h2 id="trending-title" className="font-serif text-3xl sm:text-4xl">Trending Now</h2></div>
            <Link href="/shop?ordering=-rating_avg" className="border-b border-black pb-1 text-[10px] uppercase tracking-[.16em]">Explore All</Link>
          </div>
          {trendingProducts.length > 0 ? <HorizontalScrollRail railClassName="stitch-horizontal-rail stitch-two-row-rail" label="Trending now">{trendingProducts.map((product, i) => <StitchProductCard key={product.id} product={product} placeholder={[STITCH.knitwear, STITCH.outerwear, STITCH.runwayDress, STITCH.accessories][i % 4]} />)}</HorizontalScrollRail> : <HorizontalScrollRail railClassName="stitch-horizontal-rail stitch-two-row-rail" label="Trending now">{[{name:"Ribbed Cashmere Turtleneck",price:"$210.00",image:STITCH.knitwear},{name:"Structured Wool Overcoat",price:"$420.00",image:STITCH.outerwear},{name:"Ivory Silk Bias-Cut Midi Dress",price:"$295.00",image:STITCH.runwayDress},{name:"Minimal Leather Shoulder Bag",price:"$185.00",image:STITCH.accessories}].map((item)=><StitchPlaceholderCard key={item.name} {...item} alt={item.name} />)}</HorizontalScrollRail>}
        </div>
      </section>

      {/* HOMEPAGE VIDEO SHOWCASE — videos managed from the promotions admin. */}
      {showcaseVideos.length > 0 && (
        <section id="video-showcase" className="stitch-section bg-[#F7F6F3] py-12 sm:py-16 md:py-20" aria-labelledby="video-showcase-title">
          <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
            <div className="mb-7 flex items-end justify-between gap-4 sm:mb-9">
              <div><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Behind the Collection</p><h2 id="video-showcase-title" className="font-serif text-3xl sm:text-4xl">The LarkTribe Edit</h2></div>
            </div>
            <HorizontalScrollRail className="stitch-video-rail" label="LarkTribe video showcase">
              {showcaseVideos.slice(0, 8).map((item) => {
                const videoSrc = absoluteMedia(item.video_url || item.video);
                const poster = absoluteMedia(item.thumbnail_url || item.thumbnail);
                return (
                  <article key={item.id} className="stitch-video-card">
                    <video className="stitch-video-player" controls playsInline preload="metadata" poster={poster || undefined}>
                      <source src={videoSrc || ""} />
                    </video>
                    <div className="flex items-center justify-between gap-3 px-3 py-3">
                      <h3 className="min-w-0 truncate text-sm">{item.title}</h3>
                      {(item.resolved_link || item.link_url) && <Link href={item.resolved_link || item.link_url} className="shrink-0 border-b border-black pb-1 text-[10px] uppercase tracking-[.14em]">{item.cta_label || "Shop the look"}</Link>}
                    </div>
                  </article>
                );
              })}
            </HorizontalScrollRail>
          </div>
        </section>
      )}

      {/* EDITORIAL CAMPAIGN */}
      <section className="relative flex h-[420px] w-full items-center justify-center overflow-hidden bg-[#F5F3F0] text-center sm:h-[520px]">
        <picture className="absolute inset-0">
          {!story?.image && <source media="(max-width: 767px)" srcSet={STITCH.storyMobile} />}
          <img src={storyImage} alt={story?.title || "The Tailored Capsule campaign"} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        </picture>
        <span className="absolute inset-0 bg-black/55" />
        <div className="relative z-[1] mx-auto flex max-w-[720px] flex-col items-center gap-3 px-5 text-white sm:gap-4">
          <p className="text-[10px] uppercase tracking-[.2em]">Fashion Story 02</p>
          <h2 className="font-serif text-3xl sm:text-5xl md:text-[56px]">{story?.title || "The Tailored Capsule"}</h2>
          <p className="max-w-lg text-sm leading-6">{story?.description || "Monochromatic suiting and tonal outerwear engineered for effortless transition."}</p>
          <Link href={story?.link_url || "/shop"} className="mt-2 inline-flex min-h-11 items-center bg-white px-7 text-[10px] uppercase tracking-[.16em] text-black transition hover:bg-black hover:text-white">{story?.cta_label || "Explore Campaign"}</Link>
        </div>
      </section>

      {/* FEATURED COLLECTIONS */}
      <section id="collections" className="stitch-section bg-white py-12 sm:py-16 md:py-20" aria-labelledby="featured-collections-title">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 md:px-12">
          <div className="mb-7 border-b border-[#DCD9D5] pb-4 sm:mb-9"><p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Curated Categories</p><h2 id="featured-collections-title" className="font-serif text-3xl sm:text-4xl">Featured Collections</h2></div>
          <div className="hidden grid-cols-3 gap-6 sm:grid">
            {[
              { title: "Tailored Outerwear", image: STITCH.outerwear, href: "/shop?category=outerwear" },
              { title: "Essential Knitwear", image: STITCH.knitwear, href: "/shop?category=knitwear" },
              { title: "Leather & Accessories", image: STITCH.accessories, href: "/shop?category=accessories" },
            ].map((item) => <Link key={item.title} href={item.href} className="group block bg-white">
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#FAF9F7]"><img src={item.image} alt={item.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.025]" /></div>
              <div className="flex items-baseline justify-between gap-2 pt-4"><h3 className="font-serif text-xl text-[#1C1B1B]">{item.title}</h3><span className="text-[10px] uppercase tracking-[.16em] text-[#747878]">Explore</span></div>
            </Link>)}
          </div>
          <div className="flex flex-col sm:hidden">
            {[
              { title: "Tailored Outerwear", image: STITCH.outerwear, href: "/shop?category=outerwear" },
              { title: "Essential Knitwear", image: STITCH.knitwear, href: "/shop?category=knitwear" },
              { title: "Leather & Accessories", image: STITCH.accessories, href: "/shop?category=accessories" },
            ].map((item) => <Link key={item.title} href={item.href} className="flex items-center gap-4 border-b border-[#DCD9D5] py-4">
              <img src={item.image} alt={item.title} loading="lazy" className="h-24 w-20 bg-[#F5F3F0] object-cover" />
              <span className="min-w-0 flex-1"><span className="block font-serif text-xl">{item.title}</span><span className="mt-2 block text-[10px] uppercase tracking-[.16em] text-[#747878]">Explore Collection</span></span>
              <span aria-hidden="true" className="text-lg">→</span>
            </Link>)}
          </div>
        </div>
      </section>

      {/* NEWSLETTER — the global footer remains owned by RootShell. */}
      <section className="border-t border-[#DCD9D5] bg-[#FAF9F7] px-4 py-12 sm:px-8 sm:py-16 md:px-12 md:py-20">
        <div className="mx-auto max-w-[720px] text-center">
          <p className="text-[10px] uppercase tracking-[.22em] text-[#747878]">Private Access</p>
          <h2 className="mt-3 font-serif text-3xl sm:text-4xl">Join the LarkTribe Journal</h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-[#747878]">Receive invitations to seasonal runway previews, private archive releases, and editorial lookbooks.</p>
          <StitchNewsletter />
        </div>
      </section>
    </main>
  );
}
