"use client";

import { useState } from "react";
import { api, apiErrorMessage } from "@/lib/api";

export default function StitchNewsletter() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");
    try {
      await api.subscribeNewsletter(email.trim());
      setStatus("success");
      setMessage("Thank you. You are subscribed.");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(apiErrorMessage(error, "We could not complete your subscription. Please try again."));
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-7 flex max-w-md border-b border-black">
      <input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="Email address" aria-label="Email address" className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm outline-none placeholder:text-[#747878]" />
      <button type="submit" disabled={status === "sending"} className="px-2 text-[10px] uppercase tracking-[.18em] disabled:opacity-50">{status === "sending" ? "Sending" : "Subscribe"}</button>
      {message && <span role="status" className={`sr-only ${status === "error" ? "text-[#BA1A1A]" : ""}`}>{message}</span>}
    </form>
  );
}
