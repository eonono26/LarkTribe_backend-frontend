"use client";

import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { getToken } from "@/lib/auth";

type PaymentKey = "mpesa" | "card" | "cod";
type Settings = {
  enabled: Record<PaymentKey, boolean>;
  configured: Record<"mpesa" | "card", boolean>;
  available: Record<PaymentKey, boolean>;
};

const methods: { key: PaymentKey; title: string; description: string }[] = [
  { key: "mpesa", title: "M-Pesa", description: "Safaricom Daraja STK Push. Requires valid production Daraja credentials." },
  { key: "card", title: "Visa / Mastercard", description: "Secure hosted card checkout through the configured card gateway (Paystack or Stripe)." },
  { key: "cod", title: "Cash on Delivery", description: "Customers pay when their order is delivered." },
];

export default function PaymentSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [draft, setDraft] = useState<Record<PaymentKey, boolean>>({ mpesa: true, card: false, cod: true });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/integrations/admin/payment-settings/`, {
        cache: "no-store",
        headers: { Authorization: `Bearer ${getToken() || ""}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not load payment settings.");
      setSettings(data);
      setDraft(data.enabled);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load payment settings.");
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function save() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`${API_URL}/integrations/admin/payment-settings/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken() || ""}` },
        body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not save payment settings.");
      setSettings(data);
      setDraft(data.enabled);
      setMessage("Payment settings saved. Customer checkout has been updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save payment settings.");
    } finally { setBusy(false); }
  }

  return (
    <main className="p-6 md:p-8">
      <h1 className="text-2xl font-semibold">Payment settings</h1>
      <p className="mt-2 max-w-3xl text-sm text-gray-600">Choose which payment methods customers can use at checkout. Changes are enforced by the backend and reflected on the website and mobile app.</p>
      {loading ? <p className="mt-8 text-sm text-gray-500">Loading payment settings…</p> : (
        <div className="mt-6 max-w-3xl space-y-4">
          {methods.map((method) => {
            const configured = method.key === "cod" ? true : Boolean(settings?.configured[method.key]);
            return (
              <section key={method.key} className="rounded-xl border border-gray-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">{method.title}</h2>
                    <p className="mt-1 text-sm text-gray-600">{method.description}</p>
                    <p className={`mt-2 text-xs ${method.key === "cod" || configured ? "text-emerald-700" : "text-amber-700"}`}>
                      {method.key === "cod" ? "No payment gateway required" : configured ? "Gateway credentials detected" : "Gateway not configured — enabling this will not make it available to customers"}
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-3 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={draft[method.key]}
                      onChange={(event) => setDraft((current) => ({ ...current, [method.key]: event.target.checked }))}
                      className="h-5 w-5 accent-black"
                    />
                    {draft[method.key] ? "Enabled" : "Disabled"}
                  </label>
                </div>
              </section>
            );
          })}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button type="button" disabled={busy} onClick={save} className="rounded-lg bg-black px-6 py-3 text-sm font-medium text-white disabled:opacity-50">{busy ? "Saving…" : "Save changes"}</button>
            {message && <p role="status" className="text-sm text-gray-700">{message}</p>}
          </div>
          <p className="text-xs leading-relaxed text-gray-500">An online method appears to customers only when both its admin switch and gateway configuration are active. Disabling a method also blocks checkout requests sent directly to the API.</p>
        </div>
      )}
    </main>
  );
}
