"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const Home3DDecoration = dynamic(() => import("@/components/Home3DDecoration"), {
  ssr: false,
  loading: () => null,
});

/**
 * The decorative Three.js ornament is not needed to render the hero.
 * Load it after the main storefront has had time to become interactive.
 */
export default function DeferredHome3DDecoration() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 2200);
    return () => window.clearTimeout(timer);
  }, []);

  return ready ? <Home3DDecoration /> : null;
}
