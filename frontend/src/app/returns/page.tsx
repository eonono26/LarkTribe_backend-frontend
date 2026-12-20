"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, apiErrorMessage } from "@/lib/api";

const reasons = [
  ["wrong_item", "Wrong item received"], ["damaged", "Damaged or defective"],
  ["size_fit", "Size or fit"], ["not_as_expected", "Not as expected"], ["other", "Other"],
];

export default function ReturnsPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [itemId, setItemId] = useState(searchParams.get("item") || "");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("size_fit");
  const [resolution, setResolution] = useState<"refund" | "exchange">("refund");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setOrderNumber(params.get("order") || "");
    setItemId(params.get("item") || "");
  }, []);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await api.createReturnRequest({
        order_number: orderNumber.trim(), order_item: Number(itemId), email: email.trim(),
        quantity: Number(quantity), reason, resolution, details,
      });
      setMessage("Your request has been submitted. Our team will review it and update its status.");
      setDetails("");
    } catch (err) { setError(apiErrorMessage(err, "We could not submit this request. Check the order details and try again.")); }
    finally { setBusy(false); }
  }

  return (
    <main className="spatial-atelier page-shell py-12 lg:py-16 max-w-3xl">
      <h1 className="font-editorial text-4xl sm:text-5xl font-semibold mb-3">Returns & exchanges</h1>
      <p className="text-sm text-neutral-600 mb-8">Submit a request for a delivered order. You can request a refund or an exchange for a specific item.</p>
      <form onSubmit={submit} className="space-y-5 border border-[var(--atelier-line)] bg-white p-5 sm:p-7">
        <label className="block text-sm font-medium">Order number<input required value={orderNumber} onChange={e=>setOrderNumber(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3" placeholder="e.g. A1B2C3D4E5"/></label>
        <label className="block text-sm font-medium">Guest checkout email (leave blank if signed in)<input type="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3" placeholder="Email used at checkout"/></label>
        <label className="block text-sm font-medium">Order item ID<input required type="number" min="1" value={itemId} onChange={e=>setItemId(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3" placeholder="Find this in your order details"/></label>
        <label className="block text-sm font-medium">Quantity<input required type="number" min="1" value={quantity} onChange={e=>setQuantity(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3"/></label>
        <label className="block text-sm font-medium">Reason<select value={reason} onChange={e=>setReason(e.target.value)} className="mt-2 w-full border border-neutral-300 p-3">{reasons.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block text-sm font-medium">Preferred resolution<select value={resolution} onChange={e=>setResolution(e.target.value as "refund"|"exchange")} className="mt-2 w-full border border-neutral-300 p-3"><option value="refund">Refund</option><option value="exchange">Exchange</option></select></label>
        <label className="block text-sm font-medium">Additional details<textarea value={details} onChange={e=>setDetails(e.target.value)} maxLength={2000} rows={4} className="mt-2 w-full border border-neutral-300 p-3" placeholder="Tell us what happened and include any relevant details."/></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {message && <p role="status" className="text-sm text-green-700">{message}</p>}
        <button disabled={busy} className="btn btn-ink disabled:opacity-50">{busy ? "Submitting…" : "Submit return request"}</button>
      </form>
      <p className="text-xs text-neutral-500 mt-5">Requests are available after delivery. Submission does not automatically approve a refund or trigger a payment reversal.</p>
      <p className="mt-6 text-sm"><Link href="/account/orders" className="underline">View my orders</Link></p>
    </main>
  );
}
