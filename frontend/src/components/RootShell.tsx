"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { CartProvider } from "@/lib/cart-context";
import { WishlistProvider } from "@/lib/wishlist-context";
import { LocalizationProvider } from "@/lib/localization-context";
import Header from "@/components/Header";
import TopBarOffset from "@/components/TopBarOffset";
import Footer from "@/components/Footer";
import ComingSoonModal from "@/components/ComingSoonModal";
import BackToTop from "@/components/BackToTop";

const CartDrawer = dynamic(() => import("@/components/CartDrawer"), { ssr: false });
const MarketingScripts = dynamic(() => import("@/components/MarketingScripts"), { ssr: false });
const ConsentBanner = dynamic(() => import("@/components/ConsentBanner"), { ssr: false });
const WhatsAppChatButton = dynamic(() => import("@/components/WhatsAppChatButton"), { ssr: false });
const ChatbotWidget = dynamic(() => import("@/components/ChatbotWidget"), { ssr: false });

export default function RootShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [optionalToolsReady, setOptionalToolsReady] = useState(false);

  useEffect(() => {
    // Keep third-party scripts and floating support widgets out of the critical
    // first render. They remain available shortly after the storefront appears.
    const timer = window.setTimeout(() => setOptionalToolsReady(true), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  if (pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  const isStorefrontRoute = !pathname?.startsWith("/vendor") && !pathname?.startsWith("/driver");

  return (
    <LocalizationProvider>
      <CartProvider>
        <WishlistProvider>
          <TopBarOffset />
          <Header />
          <div className={isStorefrontRoute ? "lt-customer-shell min-h-[60vh]" : "min-h-[60vh]"}>{children}</div>
          <ComingSoonModal />
          <Footer />
          <BackToTop />
          <CartDrawer />
          {optionalToolsReady && (
            <>
              <MarketingScripts />
              <ConsentBanner />
              <WhatsAppChatButton />
              <ChatbotWidget />
            </>
          )}
        </WishlistProvider>
      </CartProvider>
    </LocalizationProvider>
  );
}
