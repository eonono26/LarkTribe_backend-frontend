import Link from "next/link";
import { api } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";
import ShowroomStage from "@/components/ShowroomStage";
import { VIEWER_HINT } from "@/components/ModelViewer";

export const revalidate = 60;
export const metadata = { title: "The collection, in the round — LarkTribe" };

export default async function ShowroomPage() {
  let products: ProductListItem[] = [];
  try {
    const res = await api.products({ has_3d: "true", ordering: "-updated_at" });
    products = (res.results || []).filter((p) => p.model_glb_url);
  } catch { /* shown as unavailable below */ }

  return (
    <main className="page-shell py-12 md:py-20">
      <header className="text-center mb-10 md:mb-14">
        <h1 className="t-display !text-[clamp(2rem,5vw,3.75rem)] uppercase">The collection, in the round</h1>
        <p className="t-label text-[var(--color-stone)] mt-4">Drag to spin</p>
      </header>

      {products.length > 0 ? (
        <>
          <div className="ds-classic bg-primary text-on-primary py-space-xl px-margin-mobile md:px-space-lg lg:px-margin -mx-[var(--margin-x)]"><ShowroomStage products={products} /></div>
          <p className="t-label-sm text-center text-[var(--color-stone)] mt-6">{VIEWER_HINT}</p>
        </>
      ) : (
        <div className="border hair py-24 text-center">
          <p className="t-title">No 3D models are available yet</p>
          <p className="t-body text-[var(--color-stone)] mt-3">Models appear here as soon as they are generated for a product.</p>
          <Link href="/shop" className="hb hb-primary mt-8">Shop the collection</Link>
        </div>
      )}
    </main>
  );
}
