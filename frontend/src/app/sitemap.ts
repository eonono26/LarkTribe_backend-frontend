import type { MetadataRoute } from "next";

const siteUrl = "https://larktribe.com";
const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "https://api.larktribe.com/api").replace(/\/+$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const routes = [
    "/", "/shop", "/showroom", "/brands", "/about", "/delivery",
    "/returns", "/faq", "/contact", "/download", "/privacy", "/terms",
  ];
  const entries: MetadataRoute.Sitemap = routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "/" ? "daily" : "weekly",
    priority: route === "/" ? 1 : route === "/shop" ? 0.9 : 0.6,
  }));

  try {
    const response = await fetch(`${apiUrl}/catalog/products/?page_size=100`, { next: { revalidate: 3600 } });
    if (response.ok) {
      const payload = await response.json();
      const products = Array.isArray(payload) ? payload : (payload.results || []);
      for (const product of products) {
        if (product.slug) entries.push({
          url: `${siteUrl}/product/${encodeURIComponent(product.slug)}`,
          lastModified: product.updated_at ? new Date(product.updated_at) : now,
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
    }
  } catch {
    // Keep the core sitemap available if the catalogue API is temporarily down.
  }

  return entries;
}
