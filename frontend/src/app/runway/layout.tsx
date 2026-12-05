import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "The Runway — Fashion Lookbook & Shoppable Looks",
  description: "Explore the LarkTribe runway, discover curated looks, shop each piece and create your own outfit in Fashion Studio.",
  openGraph: {
    title: "The LarkTribe Runway",
    description: "A fashion lookbook, shoppable runway and outerwear edit.",
    url: "https://larktribe.com/runway",
    siteName: "LarkTribe",
    type: "website",
  },
};

export default function RunwayLayout({ children }: { children: React.ReactNode }) {
  return children;
}
