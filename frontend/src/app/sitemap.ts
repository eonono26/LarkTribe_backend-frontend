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
    // Walk every API page so products beyond the first page can also be indexed.
    for (let page = 1; page <= 100; page += 1) {
      const response = await fetch(apiUrl + "/catalog/products/?page=" + page, { next: { revalidate: 3600 } });
      if (!response.ok) break;
      const payload = await response.json();
      const products = Array.isArray(payload) ? payload : (payload.results || []);
      for (const product of products) {
        if (product.slug) entries.push({
          url: siteUrl + "/product/" + encodeURIComponent(product.slug),
          lastModified: product.updated_at ? new Date(product.updated_at) : now,
          changeFrequency: "weekly",
          priority: 0.7,
        });
      }
      if (Array.isArray(payload) || !payload.next || products.length === 0) break;
    }
  } catch {
    // Keep the core sitemap available if the catalogue API is temporarily down.
  }

  return entries;
}
