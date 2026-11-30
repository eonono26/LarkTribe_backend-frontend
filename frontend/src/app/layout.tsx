import type { Metadata } from "next";
import "./globals.css";
import RootShell from "@/components/RootShell";

export const metadata: Metadata = {
  title: "LarkTribe — Baby, Kids, Women & Men | Kenya",
  description: "Babies, kids, women and men. Premium fashion, in 3D.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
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
      <body className="antialiased bg-white text-black pb-16 lg:pb-0">
        <RootShell>{children}</RootShell>
      </body>
    </html>
  );
}
