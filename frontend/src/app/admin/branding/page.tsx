"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { getToken } from "@/lib/auth";

export default function BrandingPage() {
  const [logo, setLogo] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${API_URL}/integrations/public-config/`, { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => setLogo(data.logo_url || ""))
      .catch(() => {});
  }, []);

  async function upload() {
    if (!file) { setMessage("Choose a logo image first."); return; }
    setBusy(true); setMessage("");
    try {
      const body = new FormData();
      body.append("logo", file);
      const response = await fetch(`${API_URL}/integrations/site-branding/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken() || ""}` },
        body,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Logo upload failed.");
      setLogo(data.logo_url); setFile(null); setMessage("Storefront logo updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Logo upload failed.");
    } finally { setBusy(false); }
  }

  return (
    <main className="p-6 md:p-8">
      <h1 className="text-2xl font-semibold">Storefront branding</h1>
      <p className="mt-2 text-sm text-gray-600">Upload the logo displayed in the public website header and footer.</p>
      <section className="mt-6 max-w-2xl rounded-xl border border-gray-200 bg-white p-6">
        <h2 className="font-medium">Current logo</h2>
        <div className="mt-4 flex min-h-28 items-center justify-center rounded-lg border border-dashed border-gray-300 p-5">
          {logo ? <img src={logo} alt="Current LarkTribe logo" className="max-h-20 max-w-full object-contain" /> : <span className="text-sm text-gray-500">No logo uploaded — the LarkTribe wordmark is shown.</span>}
        </div>
        <label className="mt-6 block text-sm font-medium">Choose new logo (PNG, JPG or WEBP · max 5MB)</label>
        <input className="mt-2 block w-full text-sm" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        {file && <p className="mt-2 text-xs text-gray-500">{file.name}</p>}
        <button type="button" disabled={busy || !file} onClick={upload} className="mt-5 rounded-lg bg-black px-5 py-3 text-sm font-medium text-white disabled:opacity-40">{busy ? "Uploading…" : "Save logo"}</button>
        {message && <p role="status" className="mt-4 text-sm text-gray-700">{message}</p>}
      </section>
    </main>
  );
}
