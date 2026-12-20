"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Copy, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { isLoggedIn } from "@/lib/auth";
import type { ProductListItem } from "@/lib/types";

type WardrobeItem = { id: number; product_id: number; color: string; note: string; product: ProductListItem };
type SavedLook = { id: number; name: string; description: string; product_ids: number[]; is_public: boolean; share_token: string; created_at: string };

export default function AccountLooksPage() {
  const router = useRouter();
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const [items, saved] = await Promise.all([api.wardrobe(), api.savedLooks()]);
      setWardrobe(items.filter((item) => item.product));
      setLooks(saved);
    } catch {
      setError("We couldn't load your wardrobe and saved looks. Please try again.");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    if (!isLoggedIn()) { router.replace("/login?next=%2Faccount%2Flooks"); return; }
    void load();
  }, [router]);

  const selectedProducts = useMemo(() => wardrobe.filter((item) => selected.includes(item.product_id)), [wardrobe, selected]);

  async function createLook(e: React.FormEvent) {
    e.preventDefault();
    if (selected.length === 0 || selected.length > 8) { setError("Choose between one and eight pieces from your wardrobe."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const saved = await api.createSavedLook({ name: name.trim() || "My outfit", description, product_ids: selected, is_public: isPublic });
      setLooks((current) => [saved, ...current]);
      setSelected([]); setName(""); setDescription(""); setIsPublic(false);
      setNotice("Your look has been saved.");
    } catch (err) { setError(err instanceof Error ? err.message : "We couldn't save this look."); }
    finally { setSaving(false); }
  }

  async function removeLook(id: number) {
    try { await api.deleteSavedLook(id); setLooks((current) => current.filter((look) => look.id !== id)); }
    catch { setError("We couldn't delete that look. Please try again."); }
  }

  async function copyShare(token: string) {
    try { await navigator.clipboard.writeText(`${window.location.origin}/look/${token}`); setNotice("Share link copied."); }
    catch { setError("Couldn't copy the share link. Please copy it from the address bar."); }
  }

  return (
    <main className="stitch-page min-h-screen bg-white text-[#1C1B1B]">
      <div className="lt-container py-9 lg:py-14">
        <header className="mb-8 border-b border-[#DCD9D5] pb-6">
          <p className="mb-2 text-[10px] uppercase tracking-[.2em] text-[#747878]">Your style, kept</p>
          <h1 className="font-serif text-4xl sm:text-5xl">Saved looks</h1>
          <p className="mt-3 max-w-xl text-sm text-[#747878]">Build outfits from pieces in your personal wardrobe and keep them ready to revisit or share.</p>
        </header>
        {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="mb-4 text-sm text-emerald-700">{notice}</p>}
        {loading ? <p className="py-12 text-sm text-stone-500">Loading your looks…</p> : (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
            <section>
              <div className="mb-4 flex items-center justify-between"><h2 className="font-serif text-2xl">Your lookbook</h2><span className="text-xs text-stone-500">{looks.length} saved</span></div>
              {looks.length === 0 ? (
                <div className="border border-dashed border-[#DCD9D5] px-6 py-12 text-center"><Bookmark className="mx-auto mb-3 text-stone-400"/><p className="font-serif text-xl">No saved looks yet</p><p className="mt-2 text-sm text-stone-500">Choose pieces from your wardrobe to create your first outfit.</p></div>
              ) : <div className="space-y-3">{looks.map((look) => (
                <article key={look.id} className="flex flex-wrap items-center justify-between gap-4 border border-[#DCD9D5] p-5">
                  <div className="min-w-0"><h3 className="font-medium">{look.name}</h3>{look.description && <p className="mt-1 text-sm text-stone-500">{look.description}</p>}<p className="mt-2 text-xs uppercase tracking-wider text-stone-500">{look.product_ids.length} pieces · {look.is_public ? "Shared" : "Private"}</p></div>
                  <div className="flex items-center gap-3">{look.is_public && look.share_token && <button type="button" onClick={() => void copyShare(look.share_token)} className="inline-flex items-center gap-1 text-xs underline"><Copy size={14}/> Copy link</button>}<button type="button" onClick={() => void removeLook(look.id)} aria-label={`Delete ${look.name}`} className="p-2 text-stone-500 hover:text-red-700"><Trash2 size={16}/></button></div>
                </article>
              ))}</div>}
            </section>
            <aside className="border border-[#DCD9D5] p-5">
              <h2 className="font-serif text-2xl">Create a look</h2><p className="mt-2 text-sm text-stone-500">Select up to eight pieces saved in your wardrobe.</p>
              {wardrobe.length === 0 ? <p className="mt-5 text-sm text-stone-600">Your wardrobe is empty. Save products from the Fashion Studio to start styling.</p> : (
                <form onSubmit={createLook} className="mt-5 space-y-4">
                  <div className="max-h-72 space-y-2 overflow-y-auto">{wardrobe.map((item) => <label key={item.id} className="flex cursor-pointer items-center gap-3 border border-[#E7E4E0] p-3 text-sm"><input type="checkbox" checked={selected.includes(item.product_id)} onChange={(e) => setSelected((current) => e.target.checked ? [...current, item.product_id].slice(-8) : current.filter((id) => id !== item.product_id))}/><span className="min-w-0 flex-1 truncate">{item.product.name}</span>{item.color && <span className="text-xs text-stone-500">{item.color}</span>}</label>)}</div>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Look name" maxLength={120} className="w-full border border-[#DCD9D5] px-3 py-3 text-sm"/>
                  <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes" maxLength={500} rows={3} className="w-full border border-[#DCD9D5] px-3 py-3 text-sm"/>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)}/> Allow anyone with the link to view</label>
                  <button disabled={saving || selected.length === 0} className="inline-flex w-full items-center justify-center gap-2 bg-black px-4 py-3 text-xs uppercase tracking-widest text-white disabled:opacity-40"><Plus size={14}/>{saving ? "Saving…" : `Save look (${selected.length})`}</button>
                </form>
              )}
              <p className="mt-4 text-xs text-stone-400">A look can contain up to eight active catalogue pieces.</p>
            </aside>
          </div>
        )}
        <div className="mt-8"><Link href="/account" className="text-xs uppercase tracking-widest underline">Back to account</Link></div>
      </div>
    </main>
  );
}
