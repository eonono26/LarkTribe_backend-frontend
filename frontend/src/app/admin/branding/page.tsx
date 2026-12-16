"use client";

import { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/config";
import { getToken } from "@/lib/auth";

type LogoMode = "text" | "image";

export default function BrandingPage() {
  const [logo, setLogo] = useState("");
  const [logoMode, setLogoMode] = useState<LogoMode>("text");
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadBranding() {
      try {
        const response = await fetch(`${API_URL}/integrations/public-config/`, { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load storefront branding settings.");
        const data = await response.json();
        if (cancelled) return;
        setLogo(data.logo_url || "");
        setLogoMode(data.logo_mode === "image" ? "image" : "text");
        setLoaded(true);
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Could not load storefront branding settings.");
      }
    }
    void loadBranding();
    return () => { cancelled = true; };
  }, []);

  async function saveBranding() {
    if (!loaded) {
      setMessage("Branding settings are not loaded yet. Please try again.");
      return;
    }
    if (logoMode === "image" && !file && !logo) {
      setMessage("Upload a logo image before selecting image mode.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const body = new FormData();
      body.append("logo_mode", logoMode);
      if (file) body.append("logo", file);
      const response = await fetch(`${API_URL}/integrations/site-branding/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken() || ""}` },
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save storefront branding.");
      setLogo(data.logo_url || "");
      setLogoMode(data.logo_mode === "image" ? "image" : "text");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setMessage("Storefront branding updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save storefront branding.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="p-6 md:p-8">
      <h1 className="text-2xl font-semibold">Storefront branding</h1>
      <p className="mt-2 text-sm text-gray-600">Choose whether the public header and footer use the LarkTribe text wordmark or an uploaded image logo.</p>
      <section className="mt-6 max-w-2xl rounded-xl border border-gray-200 bg-white p-6">
        <fieldset>
          <legend className="font-medium">Logo style</legend>
          <div className="mt-3 flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="logo-mode" value="text" checked={logoMode === "text"} onChange={() => setLogoMode("text")} />
              Text logo
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="logo-mode" value="image" checked={logoMode === "image"} onChange={() => setLogoMode("image")} />
              Image logo
            </label>
          </div>
        </fieldset>

        <h2 className="mt-6 font-medium">Preview</h2>
        <div className="mt-3 flex min-h-28 items-center justify-center rounded-lg border border-dashed border-gray-300 p-5">
          {logoMode === "image" && logo ? (
            <img src={logo} alt="Current LarkTribe logo" className="max-h-20 max-w-full object-contain" />
          ) : logoMode === "image" ? (
            <span className="text-sm text-gray-500">Upload an image to use as the storefront logo.</span>
          ) : (
            <span className="font-serif text-xl uppercase tracking-[.16em] text-[#171717]">LarkTribe</span>
          )}
        </div>

        <label className="mt-6 block text-sm font-medium">Logo image (PNG, JPG or WEBP · max 5MB)</label>
        <input
          ref={fileInput}
          className="mt-2 block w-full text-sm"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
        {file && <p className="mt-2 text-xs text-gray-500">{file.name}</p>}
        <button
          type="button"
          disabled={!loaded || busy || (logoMode === "image" && !logo && !file)}
          onClick={saveBranding}
          className="mt-5 rounded-lg bg-black px-5 py-3 text-sm font-medium text-white disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save branding"}
        </button>
        {message && <p role="status" className="mt-4 text-sm text-gray-700">{message}</p>}
      </section>
    </main>
  );
}
