import Link from "next/link";
import { notFound } from "next/navigation";
import { API_URL } from "@/lib/config";

type SharedLook = {
  name: string;
  description: string;
  products: { id: number; name: string; slug: string; price: string; image_url: string | null; image: string | null }[];
};

export default async function SharedOutfitPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let look: SharedLook;
  try {
    const response = await fetch(API_URL + "/fashion-studio/outfits/shared/" + token + "/", { cache: "no-store" });
    if (!response.ok) notFound();
    look = await response.json();
  } catch {
    notFound();
  }

  return (
    <main className="mx-auto min-h-[65vh] max-w-[1500px] px-5 py-12 md:px-12 md:py-16">
      <p className="text-[9px] font-semibold tracking-[.25em] text-[#8b3a2a]">LARKTRIBE / SHARED LOOK</p>
      <h1 className="mt-4 font-serif text-5xl md:text-7xl">{look.name}</h1>
      {look.description && <p className="mt-4 max-w-xl text-sm text-stone-500">{look.description}</p>}
      <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {look.products.map((product) => {
          const image = product.image_url || product.image;
          return (
            <Link key={product.id} href={"/product/" + product.slug} className="group">
              <div className="aspect-[3/4] overflow-hidden bg-stone-100">
                {image && <img src={image} alt={product.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />}
              </div>
              <div className="flex justify-between gap-2 pt-3 text-xs">
                <span>{product.name}</span>
                <span className="shrink-0">KES {Number(product.price).toLocaleString("en-KE")}</span>
              </div>
            </Link>
          );
        })}
      </div>
      <Link href="/fashion-studio" className="mt-12 inline-flex bg-black px-7 py-4 text-[9px] tracking-[.18em] text-white">CREATE YOUR OWN LOOK ↗</Link>
    </main>
  );
}
