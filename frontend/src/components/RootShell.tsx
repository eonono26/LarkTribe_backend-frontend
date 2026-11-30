
"use client";

import { usePathname } from "next/navigation";
import { CartProvider } from "@/lib/cart-context";
import { WishlistProvider } from "@/lib/wishlist-context";
import { LocalizationProvider } from "@/lib/localization-context";
import Header from "@/components/Header";
import TopBarOffset from "@/components/TopBarOffset";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import MarketingScripts from "@/components/MarketingScripts";
import ConsentBanner from "@/components/ConsentBanner";
import WhatsAppChatButton from "@/components/WhatsAppChatButton";
import ChatbotWidget from "@/components/ChatbotWidget";

export default function RootShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  return (
    <LocalizationProvider>
      <CartProvider>
        <WishlistProvider>
        <TopBarOffset />
        <Header />
        <main className="min-h-[60vh]">{children}</main>
        <Footer />
        <CartDrawer />
        <MarketingScripts />
        <ConsentBanner />
        <WhatsAppChatButton />
        <ChatbotWidget />
        </WishlistProvider>
      </CartProvider>
    </LocalizationProvider>
  );
}
