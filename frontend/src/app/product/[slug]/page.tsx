"use client";

import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import PriceTag from "@/components/PriceTag";
import AddToCartButton from "@/components/AddToCartButton";
import WishlistButton from "@/components/WishlistButton";
import ReviewForm from "@/components/ReviewForm";
import RecommendedRow from "@/components/RecommendedRow";
import ProductImageGallery from "@/components/ProductImageGallery";
import { sentenceCase } from "@/lib/format";
import SizeGuideModal from "@/components/SizeGuideModal";
import SizeAdvisor from "@/components/SizeAdvisor";
import ColorSwatch from "@/components/ColorSwatch";
import { colorsOf, colorStock, findVariant, imagesForColor, initialColor, pickSize, sizesForColor, tintFor } from "@/lib/variants";
import { notFound } from "next/navigation";
import type { ProductDetail, ProductListItem } from "@/lib/types";

function Accordion({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-stone-200" open={defaultOpen}>
      <summary className="flex items-center justify-between cursor-pointer list-none py-4">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-stone-400 text-lg leading-none w-4 text-center">
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </span>
      </summary>
      <div className="pb-4 text-sm text-stone-500 leading-relaxed space-y-2">{children}</div>
    </details>
  );
}

export default function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const searchParams = useSearchParams();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [similar, setSimilar] = useState<ProductListItem[]>([]);
  const [fbt, setFbt] = useState<ProductListItem[]>([]);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const p = await api.product(slug);
        if (cancelled) return;
        api.track("product_view", { product: p.id });
        setProduct(p);
        const pv = p.variants || [];
        const startColor = initialColor(pv, searchParams.get("color"));
        setColor(startColor);
        setSize(pickSize(pv, startColor, null));
        const [sim, fbtData] = await Promise.all([
          api.similarProducts(p.id).catch(() => []),
          api.frequentlyBoughtTogether(p.id).catch(() => []),
        ]);
        if (!cancelled) { setSimilar(sim || []); setFbt(fbtData || []); }
      } catch {
        if (!cancelled) setMissing(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  if (missing) notFound();
  if (loading || !product) {
    return <main className="bg-white py-32 text-center text-stone-400 text-sm">Loading…</main>;
  }

  const variants = product.variants || [];
  const colors = colorsOf(variants);
  const reviews = product.reviews || [];
  const sizeOptions = sizesForColor(variants, color);
  const matched = findVariant(variants, color, size);
  const images = imagesForColor(product.images || [], color);
  // One photo + a colour list is enough: other colours are recoloured automatically.
  const tint = tintFor(variants, product.images || [], color, product.color_galleries);
  const requiresSelection = variants.length > 0 && !matched;
  const stockLeft = matched ? matched.stock : product.stock;
  const inStock = stockLeft > 0;
  const numericPrice = parseFloat(product.price) || 0;

  function selectColor(c: string) {
    setColor(c);
    setSize(cur => pickSize(variants, c, cur));
    setQty(1);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("color", c);
      window.history.replaceState(null, "", url.toString());
    } catch { /* noop */ }
  }

  return (
    <main className="stitch-page lt-product-detail min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-container pb-24 pt-5 sm:pt-8 md:pb-16">
        <nav aria-label="Breadcrumb" className="mb-7 text-[10px] uppercase tracking-[.14em] text-[#747878]">
          <Link href="/" className="hover:text-black">Home</Link>
          <span className="px-2">/</span>
          <Link href={`/shop?department=${product.category.department.slug}`} className="hover:text-black">{product.category.department.name}</Link>
          <span className="px-2">/</span>
          <Link href={`/shop?department=${product.category.department.slug}&category=${product.category.slug}`} className="hover:text-black">{product.category.name}</Link>
          <span className="px-2">/</span>
          <span className="text-[#1C1B1B]">{sentenceCase(product.name)}</span>
        </nav>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {/* ================= INFO — LEFT on desktop, sticky ================= */}
          <div className="order-2 lg:col-span-5 lg:order-2 lg:sticky lg:top-28">
            <div className="flex flex-col gap-5">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <h1 className="max-w-[68%] font-sans text-[22px] font-semibold leading-tight tracking-[-.02em] sm:text-3xl">
                    {sentenceCase(product.name)}
                  </h1>
                  <div className="shrink-0 text-right">
                    <PriceTag price={product.price} compareAtPrice={product.compare_at_price} size="sm" />
                  </div>
                </div>
                {product.materials || product.care_instructions ? (
                  <p className="mt-1 text-xs text-stone-500">
                    {[product.materials, product.care_instructions].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
                {product.rating_count > 0 && (
                  <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-xs text-stone-600 underline underline-offset-4">
                    <span aria-label={`Rated ${Number(product.rating_avg).toFixed(1)} out of 5`} className="tracking-[.12em] text-[#8A7048]">★★★★★</span>
                    <span>{Number(product.rating_avg).toFixed(1)} ({product.rating_count} reviews)</span>
                  </a>
                )}
                {product.brand && (
                  <Link href={`/brand/${product.brand.id}`} className="mt-1 inline-block text-xs text-stone-500 hover:text-black">
                    {product.brand.name}
                  </Link>
                )}
              </div>

              {colors.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] uppercase tracking-[.16em] text-[#747878]">
                    Colour <span className="text-[var(--color-ink)] ml-2">{color}</span>
                  </span>
                  <div className="flex gap-2 flex-wrap" role="group" aria-label="Color">
                    {colors.map(c => (
                      <ColorSwatch
                        key={c}
                        color={c}
                        size={36}
                        selected={color === c}
                        soldOut={colorStock(variants, c) <= 0}
                        onClick={() => selectColor(c)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {sizeOptions.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[.16em] text-[#747878]">Select Size</span>
                    {product.size_guide && (
                      <button
                        onClick={() => setShowSizeGuide(true)}
                        className="t-label-sm underline underline-offset-4 text-[var(--color-stone)] hover:text-[var(--color-ink)]"
                      >
                        Size Guide
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label="Size">
                    {sizeOptions.map(({ size: s, inStock: ok, stock }) => (
                      <button key={s} type="button" disabled={!ok} aria-pressed={size === s}
                        onClick={() => { setSize(s); setQty(1); }}
                        className={`flex min-h-[58px] flex-col items-center justify-center gap-1 border px-2 py-2 text-center transition ${size === s ? "border-[#171717] bg-white text-[#171717] ring-1 ring-[#171717]" : ok ? "border-[#dedede] bg-white text-[#171717] hover:border-[#171717]" : "border-[#e8e8e8] bg-[#f4f4f4] text-[#b8b8b8] cursor-not-allowed"}`}>
                        <span className={`text-sm font-semibold ${!ok ? "line-through" : ""}`}>{s}</span>
                        <span className={`text-[10px] leading-none ${!ok ? "text-[#aaa]" : stock <= 5 ? "font-medium text-[#a66a3f]" : "text-[#777]"}`}>
                          {!ok ? "Sold out" : stock <= 5 ? `Only ${stock} left` : "Available"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {product.size_guide && (
                <SizeAdvisor
                  productId={product.id}
                  onPick={(recommended) => { setSize(recommended); setQty(1); }}
                />
              )}

              <div className="flex items-center gap-3 pt-1">
                <div className="flex items-center border hair h-11">
                  <button
                    aria-label="Decrease"
                    onClick={() => setQty(q => Math.max(1, q - 1))}
                    className="w-10 h-full flex items-center justify-center hover:bg-stone-50"
                  >
                    −
                  </button>
                  <span className="w-8 text-center text-sm">{qty}</span>
                  <button
                    aria-label="Increase"
                    onClick={() => setQty(q => Math.min(Math.max(1, stockLeft), q + 1))}
                    className="w-10 h-full flex items-center justify-center hover:bg-stone-50"
                  >
                    +
                  </button>
                </div>
                <WishlistButton productId={product.id} size={20} />
              </div>

              <AddToCartButton
                productId={product.id}
                inStock={inStock}
                variantId={matched?.id ?? null}
                quantity={qty}
                requiresSelection={requiresSelection}
                fullWidth
              />

              <p className="text-[10px] uppercase tracking-[.14em] text-[#747878]">
                {inStock ? (stockLeft <= 5 ? `Only ${stockLeft} left` : "In stock") : "Out of stock"}
                {color ? ` — ${[color, size].filter(Boolean).join(" / ")}` : ""}
              </p>

              <div className="pt-2">
                {product.description && (
                  <Accordion title="Description" defaultOpen>
                    <p className="whitespace-pre-line">{product.description}</p>
                  </Accordion>
                )}
                <Accordion title="Materials & Care">
                  {product.materials && <p className="font-medium text-black">{product.materials}</p>}
                  {product.care_instructions && <p className="whitespace-pre-line">{product.care_instructions}</p>}
                  <ul className="space-y-1">
                    {(product.features?.length ? product.features : ["Quality-checked before dispatch"]).map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1 w-1 bg-black shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </Accordion>
                <Accordion title="Delivery & Returns">
                  <p>Delivery charges and available options are shown at checkout for your address. Once your order is delivered, you can request a refund or exchange through our returns process.</p>
                  <Link href="/returns" className="inline-block underline underline-offset-4 text-[#1C1B1B]">Returns & exchanges</Link>
                </Accordion>
                {product.sku && <p className="pt-4 text-[11px] text-stone-400">SKU {product.sku}</p>}
              </div>
            </div>
          </div>

          {/* ================= GALLERY — RIGHT on desktop, capped size ================= */}
         
          <div className="order-1 lg:col-span-7 lg:order-1 flex flex-col gap-4">
            <ProductImageGallery images={images} productName={product.name} discountPercent={product.discount_percent} productId={product.id} tint={tint} />
          </div>
          {product.videos?.length ? (
            <section className="order-2 lg:col-span-7 lg:order-2 space-y-3">
              {product.videos.map((video) => (
                <figure key={video.id} className="overflow-hidden bg-stone-50">
                  <video className="w-full aspect-[4/5] object-contain bg-black" controls playsInline preload="metadata" src={video.video_url || video.video} />
                  {video.caption ? <figcaption className="px-3 py-2 text-xs text-stone-600">{video.caption}</figcaption> : null}
                </figure>
              ))}
            </section>
          ) : null}

        </div>

        {/* Reviews */}
        <section id="reviews" className="mt-20 max-w-2xl border-t border-[#DCD9D5] pt-12">
          <h2 className="mb-6 font-serif text-2xl">Reviews</h2>
          {reviews.length > 0 ? (
            <div className="space-y-6 mb-10">
              {reviews.map(r => (
                <div key={r.id} className="text-sm border-b border-stone-100 pb-4">
                  <div className="font-medium">{r.user} — {r.rating}/5</div>
                  <p className="text-stone-500 mt-1">{r.comment}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-400 mb-10">No reviews yet.</p>
          )}
          <ReviewForm productId={product.id} />
        </section>

        {similar.length > 0 && (
          <RecommendedRow title="You May Also Like" kind="similar" productId={product.id} products={similar} />
        )}
        {fbt.length > 0 && (
          <RecommendedRow title="Complete the Look" kind="fbt" productId={product.id} products={fbt} />
        )}
      </div>

      {/* Sticky mobile bottom bar */}
      <div className="stitch-mobile-product-bar fixed bottom-0 left-0 z-40 flex w-full items-center justify-between gap-3 border-t border-[#DCD9D5] bg-white px-4 py-3 lg:hidden sm:px-6">
        <div>
          <p className="max-w-[140px] text-[10px] uppercase tracking-[.12em] text-[#747878] line-clamp-2 sm:truncate">{product.name}</p>
          <p className="text-base font-medium tabular-nums">{new Intl.NumberFormat().format(numericPrice)}</p>
        </div>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#dedede]"><WishlistButton productId={product.id} size={21} /></div>
          <div className="min-w-0 flex-1">
          <AddToCartButton
            productId={product.id}
            inStock={inStock}
            variantId={matched?.id ?? null}
            quantity={qty}
            requiresSelection={requiresSelection}
            fullWidth
            showError={false}
          />
          </div>
        </div>
      </div>

      {showSizeGuide && product.size_guide && (
        <SizeGuideModal guide={product.size_guide} onClose={() => setShowSizeGuide(false)} />
      )}
    </main>
  );
}