"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { features } from "@/lib/features-api";
import { api, apiErrorMessage } from "@/lib/api";

const COLS = [
  { title: "Client service", links: [
    { label: "Delivery", href: "/delivery" }, { label: "Returns", href: "/returns" },
    { label: "FAQ", href: "/faq" }, { label: "Contact", href: "/contact" } ] },
  { title: "About LarkTribe", links: [
    { label: "About", href: "/about" }, { label: "Our collections", href: "/categories" },
    { label: "Brands", href: "/brands" }, { label: "Get the app", href: "/download" } ] },
] as const;

function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    try { await api.subscribeNewsletter(email.trim()); setState("done"); setMsg("You're subscribed."); setEmail(""); }
    catch (err) { setState("error"); setMsg(apiErrorMessage(err, "Couldn't subscribe. Try again.")); }
  }
  return (
    <form onSubmit={submit} className="mt-4 max-w-sm">
      <div className="flex border-b border-[var(--color-ink)]">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email address"
          className="flex-1 bg-transparent py-3 outline-none t-body placeholder:text-[var(--color-stone)]" />
        <button type="submit" disabled={state === "busy"} className="t-label px-2 hover:opacity-60 disabled:opacity-40">Join</button>
      </div>
      {msg && <p role="status" className="t-small text-[var(--color-stone)] mt-3">{msg}</p>}
    </form>
  );
}

export default function Footer() {
  const pathname = usePathname() || "/";
  const [social, setSocial] = useState<{ instagram: string; facebook: string; tiktok: string } | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [logoMode, setLogoMode] = useState<"text" | "image">("text");
  useEffect(() => {
    features.publicConfig().then((config) => {
      setSocial(config.social);
      setLogoUrl(config.logo_url || "");
      setLogoMode(config.logo_mode === "image" ? "image" : "text");
    }).catch(() => {});
  }, []);
  if (pathname.startsWith("/admin") || pathname.startsWith("/vendor") || pathname.startsWith("/driver")) return null;

  return (
    <footer className="lt-footer border-t hair bg-white pb-20 lg:pb-0">
      <div className="lt-footer-main page-x py-10 md:py-14 grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label="LarkTribe home" className="inline-flex min-h-10 items-center">
            {logoMode === "image" && logoUrl ? (
              <img src={logoUrl} alt="LarkTribe" className="max-h-12 max-w-[190px] object-contain" />
            ) : (
              <span className="font-serif text-xl uppercase tracking-[.16em] text-[#171717]">LarkTribe</span>
            )}
          </Link>
          <p className="t-body text-[var(--color-stone)] mt-4 max-w-sm">Thoughtful pieces for every generation. Discover a more considered way to dress.</p>
          <Newsletter />
          {social && Object.values(social).some(Boolean) && (
            <nav aria-label="Social media" className="mt-5 flex flex-wrap gap-4">
              {social.instagram && <a href={social.instagram} target="_blank" rel="noopener noreferrer" className="t-label-sm hover:underline">Instagram</a>}
              {social.facebook && <a href={social.facebook} target="_blank" rel="noopener noreferrer" className="t-label-sm hover:underline">Facebook</a>}
              {social.tiktok && <a href={social.tiktok} target="_blank" rel="noopener noreferrer" className="t-label-sm hover:underline">TikTok</a>}
            </nav>
          )}
        </div>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h3 className="t-label-sm text-[var(--color-stone)] mb-4" style={{ fontFamily: "var(--font-body)", letterSpacing: "0.16em" }}>{c.title}</h3>
            <ul className="space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}><Link href={l.href} className="t-body hover:underline underline-offset-4">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="lt-footer-bottom page-x border-t hair py-6 flex flex-col sm:flex-row justify-between gap-3 t-label-sm text-[var(--color-stone)]">
        <span>© {new Date().getFullYear()} LarkTribe</span>
        <span className="flex gap-6">
          <Link href="/privacy" className="hover:text-[var(--color-ink)]">Privacy</Link>
          <Link href="/terms" className="hover:text-[var(--color-ink)]">Terms</Link>
          <button type="button" onClick={() => window.dispatchEvent(new Event("lt-consent-open"))} className="hover:text-[var(--color-ink)]">Cookie settings</button>
        </span>
      </div>
    </footer>
  );
}
