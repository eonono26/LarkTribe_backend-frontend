import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/account/", "/checkout/", "/vendor/", "/driver/"],
    },
    sitemap: "https://larktribe.com/sitemap.xml",
    host: "https://larktribe.com",
  };
}
