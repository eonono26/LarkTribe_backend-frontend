import type { Metadata } from "next";
import "./globals.css";
import "./site-background.css";
import RootShell from "@/components/RootShell";

const siteUrl = "https://larktribe.com";
const siteTitle = "LarkTribe | Premium Fashion for Baby, Kids, Women & Men";
const siteDescription = "Discover premium fashion for babies, kids, women and men at LarkTribe. Explore new arrivals, curated collections and immersive 3D shopping in Kenya.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteTitle, template: "%s | LarkTribe" },
  description: siteDescription,
  applicationName: "LarkTribe",
  keywords: ["LarkTribe", "fashion Kenya", "baby clothes", "kids clothing", "women's fashion", "men's fashion", "3D shopping"],
  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "LarkTribe",
    title: siteTitle,
    description: siteDescription,
    locale: "en_KE",
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "OnlineStore",
            name: "LarkTribe",
            url: "https://larktribe.com",
            description: siteDescription,
            areaServed: { "@type": "Country", name: "Kenya" },
            currenciesAccepted: "KES",
          }) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "LarkTribe",
            url: "https://larktribe.com",
            potentialAction: {
              "@type": "SearchAction",
              target: "https://larktribe.com/search?q={search_term_string}",
              "query-input": "required name=search_term_string",
            },
          }) }}
        />
        <link rel="preconnect" href="https://ajax.googleapis.com" crossOrigin="anonymous" />
        <link rel="modulepreload" href="https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@300;400;500;600&family=Playfair+Display:ital,wght@0,400;0,500;0,600;1,400&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,300,0..1,0&icon_names=arrow_forward,close,favorite,menu,person,photo_camera,rotate_left,rotate_right,search,shopping_bag,view_in_ar,zoom_in&display=block"
        />
      </head>
      <body className="antialiased bg-white text-black ">
        <RootShell>{children}</RootShell>
      </body>
    </html>
  );
}
