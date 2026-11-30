"use client";

import Script from "next/script";
import { useEffect, useId, useRef, useState } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export default function GoogleSignInButton({
  onSuccess,
  onError,
}: {
  onSuccess: () => void | Promise<void>;
  onError: (message: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const id = useId().replace(/:/g, "");
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!scriptReady || !clientId || !host.current || !window.google) return;
    host.current.replaceChildren();
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        try {
          const { auth } = await import("@/lib/auth");
          await auth.socialLogin("google", credential);
          await onSuccess();
        } catch {
          onError("Google sign-in failed. Please try again.");
        }
      },
    });
    window.google.accounts.id.renderButton(host.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      shape: "rectangular",
      text: "continue_with",
      width: Math.max(240, Math.min(360, host.current.clientWidth || 320)),
      logo_alignment: "left",
    });
  }, [scriptReady, clientId, onSuccess, onError]);

  if (!clientId) {
    return <p className="text-xs text-stone-500">Google sign-in needs NEXT_PUBLIC_GOOGLE_CLIENT_ID in the website environment.</p>;
  }

  return (
    <>
      <Script id={"google-identity-" + id} src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={() => setScriptReady(true)} />
      <div ref={host} className="flex min-h-11 w-full justify-center" aria-label="Continue with Google" />
    </>
  );
}
