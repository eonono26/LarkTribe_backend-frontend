"use client";

import Script from "next/script";
import { useEffect, useId, useRef, useState } from "react";
import { API_URL } from "@/lib/config";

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
  const [clientId, setClientId] = useState("");
  const [configLoaded, setConfigLoaded] = useState(false);
  const id = useId().replace(/:/g, "");

  // Read the public OAuth client ID from Django, which already loads
  // GOOGLE_OAUTH_CLIENT_ID from the server's configured environment file.
  useEffect(() => {
    let cancelled = false;
    fetch(`${API_URL}/auth/google-config/`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Google sign-in configuration is unavailable.");
        return response.json() as Promise<{ client_id?: string }>;
      })
      .then((config) => {
        if (!cancelled) setClientId(config.client_id?.trim() || "");
      })
      .catch(() => {
        if (!cancelled) onError("Google sign-in is temporarily unavailable. Please try again.");
      })
      .finally(() => {
        if (!cancelled) setConfigLoaded(true);
      });
    return () => { cancelled = true; };
  }, [onError]);

  useEffect(() => {
    if (!scriptReady || !clientId || !host.current || !window.google) return;
    host.current.replaceChildren();
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: async ({ credential }) => {
        if (!credential) {
          onError("Google did not return a sign-in credential. Please try again.");
          return;
        }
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

  if (configLoaded && !clientId) {
    return <p className="text-xs text-stone-500">Google sign-in is not configured. Please contact support.</p>;
  }

  return (
    <>
      <Script id={"google-identity-" + id} src="https://accounts.google.com/gsi/client" strategy="afterInteractive" onLoad={() => setScriptReady(true)} onError={() => onError("Could not load Google sign-in. Check your connection and try again.")} />
      <div ref={host} className="flex min-h-11 w-full justify-center" aria-label="Continue with Google">
        {!configLoaded && <span className="self-center text-xs text-stone-400">Loading Google sign-in…</span>}
      </div>
    </>
  );
}
