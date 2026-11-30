import type { Metadata } from "next";

const siteUrl = "https://larktribe.com";
const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "https://api.larktribe.com/api").replace(/\/+$/, "");

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const response = await fetch(`${apiUrl}/catalog/products/${encodeURIComponent(slug)}/`, {
      next: { revalidate: 1800 },
    });
    if (!response.ok) throw new Error("Product not found");
    const product = await response.json();
    const title = `${product.name} | LarkTribe`;
    const description = String(product.description || `Shop ${product.name} at LarkTribe.`).replace(/\s+/g, " ").slice(0, 160);
    const image = product.image_url || product.image || product.images?.[0]?.image;
    const imageUrl = image ? (String(image).startsWith("http") ? image : `${siteUrl}${image}`) : undefined;

    return {
      title,
      description,
      alternates: { canonical: `${siteUrl}/product/${encodeURIComponent(slug)}` },
      openGraph: {
        type: "website",
        url: `${siteUrl}/product/${encodeURIComponent(slug)}`,
        title,
        description,
        ...(imageUrl ? { images: [{ url: imageUrl, alt: String(product.name) }] } : {}),
      },
      twitter: {
        card: imageUrl ? "summary_large_image" : "summary",
        title,
        description,
        ...(imageUrl ? { images: [imageUrl] } : {}),
      },
    };
  } catch {
    return {
      title: "Shop fashion",
      description: "Discover curated fashion for baby, kids, women and men at LarkTribe.",
    };
  }
}

export default function ProductLayout({ children }: { children: React.ReactNode }) {
  return children;
}
