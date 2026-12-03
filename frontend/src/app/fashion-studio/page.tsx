"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { features } from "@/lib/features-api";
import { isLoggedIn } from "@/lib/auth";
import type { ProductListItem } from "@/lib/types";
import ModelViewer from "@/components/ModelViewer";

type WardrobeEntry = { id: number; product_id: number; color: string; note: string; product: ProductListItem };
type OutfitEntry = { id: number; name: string; description: string; product_ids: number[]; is_public: boolean; share_token: string | null; products: ProductListItem[] };
type OutfitTryOnResult = { product_id: number; product_name: string; status: string; result_url: string; error: string };
type OutfitTryOnJob = { id: number; status: "pending" | "processing" | "done" | "failed"; product_ids: number[]; product_names: string[]; results?: OutfitTryOnResult[]; result_urls: string[]; error: string; credits_used: number; created_at: string };
type Scene = { id: number; title: string; slug: string; description: string; product_id: number | null; product_slug?: string | null; marker_code: string; model_url: string; model_usdz_url: string; video_url: string; poster_url: string; cta_label: string };

export default function FashionStudioPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductListItem[]>([]);
  const [collectionProducts, setCollectionProducts] = useState<ProductListItem[]>([]);
  const [collectionLoading, setCollectionLoading] = useState(true);
  const [selected, setSelected] = useState<ProductListItem[]>([]);
  const [wardrobe, setWardrobe] = useState<WardrobeEntry[]>([]);
  const [outfits, setOutfits] = useState<OutfitEntry[]>([]);
  const [outfitJobs, setOutfitJobs] = useState<OutfitTryOnJob[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [name, setName] = useState("My outfit");
  const [occasion, setOccasion] = useState("Everyday");
  const [category, setCategory] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [suggestions, setSuggestions] = useState<ProductListItem[]>([]);
  const [qrCode, setQrCode] = useState("");
  const [qrProduct, setQrProduct] = useState<ProductListItem | null>(null);
  const [qrScene, setQrScene] = useState<Scene | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [studioConfig, setStudioConfig] = useState<{ multi_garment_ai_tryon: boolean; multi_garment_note: string } | null>(null);
  const [tryOnPhoto, setTryOnPhoto] = useState<File | null>(null);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [outfitPreview, setOutfitPreview] = useState<string[]>([]);
  const autoTryOnKeyRef = useRef<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number>(0);

  const refreshPersonal = useCallback(async () => {
    if (!isLoggedIn()) return;
    const [w, o, jobs] = await Promise.all([features.wardrobe(), features.outfits(), features.outfitTryOnJobs()]);
    setWardrobe(w);
    setOutfits(o);
    setOutfitJobs(jobs);
  }, []);

  useEffect(() => {
    setLoggedIn(isLoggedIn());
    features.studioProducts().then((data) => setCollectionProducts(data.results || [])).catch(() => setCollectionProducts([])).finally(() => setCollectionLoading(false));
    features.arScenes().then(setScenes).catch(() => setScenes([]));
    features.studioConfig().then(setStudioConfig).catch(() => setStudioConfig(null));
    refreshPersonal().catch((e) => setMessage(e instanceof Error ? e.message : "Could not load your studio."));
  }, [refreshPersonal]);

  useEffect(() => () => stopScanner(), []);

  useEffect(() => {
    const incomingCode = new URLSearchParams(window.location.search).get("qr");
    if (!incomingCode) return;
    setQrCode(incomingCode);
    setBusy(true);
    features.qrResolve(incomingCode).then((data) => {
      if (data.type === "ar_scene" && data.scene) {
        setQrScene(data.scene as Scene);
        setMessage("Your LarkTribe AR experience is ready.");
      } else if (data.product) {
        setQrProduct(data.product);
        setMessage("Your LarkTribe product is ready to view.");
      }
    }).catch((err) => setMessage(err instanceof Error ? err.message : "This AR code could not be opened."))
      .finally(() => setBusy(false));
  }, []);

  function stopScanner() {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }

  async function startScanner() {
    setMessage("");
    try {
      const Detector = (window as unknown as { BarcodeDetector?: new (options?: { formats: string[] }) => { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      if (!Detector) {
        setMessage("QR camera scanning is not supported by this browser. Paste or type the product QR code below instead.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      setScanning(true);
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      const detector = new Detector({ formats: ["qr_code"] });
      const scan = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes[0]?.rawValue) {
            setQrCode(codes[0].rawValue);
            stopScanner();
            return;
          }
        } catch { /* continue scanning; manual entry remains available */ }
        frameRef.current = requestAnimationFrame(scan);
      };
      frameRef.current = requestAnimationFrame(scan);
    } catch {
      setScanning(false);
      setMessage("Camera access was unavailable. You can still enter the QR code manually.");
    }
  }

  async function searchProducts(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    try {
      const data = await features.studioSearch(query.trim());
      setResults(data.results || []);
    } catch (err) { setMessage(err instanceof Error ? err.message : "Product search failed."); }
    finally { setBusy(false); }
  }

  function toggleProduct(product: ProductListItem) {
    if (selected.some((p) => p.id === product.id)) {
      setSelected((items) => items.filter((p) => p.id !== product.id));
      return;
    }
    if (selected.length >= 5) {
      setMessage("You can add up to five garments to one outfit. Remove an item to add another.");
      return;
    }
    setSelected((items) => [...items, product]);
  }

  async function addWardrobe(product: ProductListItem) {
    try {
      await features.wardrobeAdd(Number(product.id));
      await refreshPersonal();
      setMessage("Added to your digital wardrobe.");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save this item."); }
  }

  async function saveOutfit() {
    if (!selected.length) { setMessage("Choose at least one product first."); return; }
    setBusy(true);
    try {
      await features.outfitSave({ name: name.trim() || "My outfit", product_ids: selected.map((p) => Number(p.id)), is_public: true });
      setMessage("Outfit saved. Your selected pieces are still ready for try-on.");
      await refreshPersonal();
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save this outfit."); }
    finally { setBusy(false); }
  }

  async function runOutfitTryOn() {
    if (!loggedIn || !isLoggedIn()) { setMessage("Please sign in before creating a paid AI outfit preview."); return; }
    if (!studioConfig?.multi_garment_ai_tryon) { setMessage("Multi-item try-on is not enabled by the store yet."); return; }
    if (selected.length < 2 || selected.length > 5) { setMessage("Select between two and five garments for an outfit preview."); return; }
    if (!tryOnPhoto || !photoConsent) { setMessage("Upload a full-body photo and give consent before continuing."); return; }
    setBusy(true);
    setOutfitPreview([]);
    try {
      const form = new FormData();
      form.append("photo", tryOnPhoto);
      form.append("product_ids", JSON.stringify(selected.map((p) => Number(p.id))));
      form.append("consent", "true");
      let job = await features.outfitTryOnCreate(form);
      setOutfitJobs((items) => [job, ...items.filter((item) => item.id !== job.id)]);
      for (let i = 0; i < 180 && (job.status === "pending" || job.status === "processing"); i++) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        job = await features.outfitTryOnGet(job.id);
        setOutfitJobs((items) => [job, ...items.filter((item) => item.id !== job.id)]);
      }
      if (job.status !== "done" || !job.result_urls.length) throw new Error(job.error || "Your preview is still processing. Please return to Fashion Studio and refresh your job status.");
      setOutfitPreview(job.result_urls);
      setOutfitJobs((items) => [job, ...items.filter((item) => item.id !== job.id)]);
      setMessage(`Outfit preview ready. Provider credits used: ${job.credits_used}.`);
    } catch (err) { setMessage(err instanceof Error ? err.message : "Multi-item try-on failed."); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (
      !loggedIn ||
      !isLoggedIn() ||
      !studioConfig?.multi_garment_ai_tryon ||
      selected.length < 2 ||
      selected.length > 5 ||
      !tryOnPhoto ||
      !photoConsent ||
      busy
    ) return;

    const key = [
      tryOnPhoto.name,
      tryOnPhoto.size,
      tryOnPhoto.lastModified,
      selected.map((product) => product.id).join(","),
    ].join(":");
    if (autoTryOnKeyRef.current === key) return;

    // Start once when the photo, consent, and 2–5 selected garments are all ready.
    autoTryOnKeyRef.current = key;
    void runOutfitTryOn();
  }, [loggedIn, studioConfig, selected, tryOnPhoto, photoConsent, busy]);

  async function refreshOutfitJob(id: number) {
    try {
      const job = await features.outfitTryOnGet(id);
      setOutfitJobs((items) => [job, ...items.filter((item) => item.id !== job.id)]);
      if (job.status === "done") setOutfitPreview(job.result_urls);
      if (job.status === "failed") setMessage(job.error || "The outfit preview failed.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not refresh the outfit preview.");
    }
  }

  async function getStyling() {
    setBusy(true);
    try {
      const data = await features.stylist({ occasion, category, max_price: maxPrice ? Number(maxPrice) : undefined });
      setSuggestions(data.products);
      setMessage(data.message);
    } catch (err) { setMessage(err instanceof Error ? err.message : "Stylist is unavailable."); }
    finally { setBusy(false); }
  }

  async function resolveQr(e: React.FormEvent) {
    e.preventDefault();
    if (!qrCode.trim()) return;
    setBusy(true);
    try {
      const data = await features.qrResolve(qrCode.trim());
      if (data.type === "ar_scene" && data.scene) {
        setQrScene(data.scene as Scene);
        setQrProduct(null);
        setMessage("AR fashion scene found. Launch its 3D model or campaign video below.");
      } else if (data.product) {
        setQrProduct(data.product);
        setQrScene(null);
        setMessage(data.ar_available ? "Product found. Its existing 3D model is available on the product page." : "Product found. This item does not have a published 3D model yet.");
      } else {
        throw new Error("This QR code did not resolve to a product or active AR scene.");
      }
    } catch (err) { setQrProduct(null); setMessage(err instanceof Error ? err.message : "That QR code could not be matched to a product."); }
    finally { setBusy(false); }
  }

  async function deleteWardrobe(id: number) {
    await features.wardrobeDelete(id);
    await refreshPersonal();
  }
  async function deleteOutfit(id: number) {
    await features.outfitDelete(id);
    await refreshPersonal();
  }

  return (
    <main className="min-h-screen bg-[#f8f6f2] text-[#1b1916]">
      <header className="border-b border-stone-200 px-5 py-7 sm:px-10">
        <div className="mx-auto flex max-w-7xl items-end justify-between gap-4">
          <div><p className="text-[9px] uppercase tracking-[.3em] text-stone-500">LarkTribe / Studio</p><h1 className="mt-2 font-editorial text-4xl sm:text-5xl">The fitting room</h1></div>
          <Link href="/shop" className="border-b border-black pb-1 text-[10px] uppercase tracking-widest">Shop collection</Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-14 px-5 py-10 sm:px-10">
        {message && <div role="status" className="border border-stone-300 bg-white px-4 py-3 text-sm">{message}</div>}

        <section id="outfit-builder">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[10px] uppercase tracking-widest text-stone-500">01 · Mix and match</p><h2 className="mt-2 font-editorial text-3xl">Outfit builder</h2></div>
            <span className="text-xs text-stone-500">{selected.length}/5 pieces selected</span>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
            <div><h3 className="font-editorial text-2xl">Choose your pieces</h3><p className="mt-1 text-xs text-stone-500">Tap a photo to add it to your look. Choose up to five pieces.</p></div>
            <span className="text-[10px] uppercase tracking-widest text-stone-500">{collectionProducts.length} latest pieces</span>
          </div>
          {collectionLoading ? <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="aspect-[3/4] animate-pulse bg-stone-100" />)}</div> : collectionProducts.length ? <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">{collectionProducts.map((p) => <ProductTile key={p.id} product={p} selected={selected.some((x) => x.id === p.id)} onSelect={() => toggleProduct(p)} onWardrobe={() => addWardrobe(p)} />)}</div> : <p className="mt-5 text-sm text-stone-500">The collection could not be loaded. Please refresh to try again.</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Outfit name" className="border border-stone-300 bg-white px-3 py-2 text-sm" />
            <button onClick={saveOutfit} disabled={busy || !loggedIn || !selected.length} className="bg-black px-5 py-3 text-xs uppercase tracking-widest text-white disabled:opacity-40">Save outfit</button>
            {!loggedIn && <Link href="/login?next=%2Ffashion-studio" className="text-xs underline">Sign in to save your looks</Link>}
          </div>
          <div className="mt-8 grid overflow-hidden border border-stone-200 bg-white lg:grid-cols-[.85fr_1.15fr]">
            <div className="p-5 sm:p-7">
              <p className="text-[9px] uppercase tracking-[.25em] text-stone-500">Virtual fitting room</p>
              <h3 className="mt-2 font-editorial text-3xl">Your look, on you.</h3>
              <p className="mt-2 text-xs text-stone-500">Choose 2–5 pieces, add your photo.</p>
              <label className="mt-6 flex min-h-44 cursor-pointer flex-col items-center justify-center border border-dashed border-stone-300 bg-[#faf9f6] p-5 text-center transition hover:border-black">
                <span className="text-3xl text-stone-400">＋</span>
                <span className="mt-2 text-xs uppercase tracking-widest">{tryOnPhoto ? "Change photo" : "Add your photo"}</span>
                <span className="mt-1 max-w-52 truncate text-[10px] text-stone-500">{tryOnPhoto?.name || "Full-length photo · JPG, PNG or WEBP"}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setTryOnPhoto(e.target.files?.[0] || null)} className="sr-only" aria-label="Upload a full-body photo" />
              </label>
              <label className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-stone-500"><input type="checkbox" checked={photoConsent} onChange={(e) => setPhotoConsent(e.target.checked)} className="mt-0.5 accent-black" /> I agree to send my photo and selected items to FASHN for this try-on.</label>
              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="text-[10px] uppercase tracking-widest text-stone-500">{selected.length} pieces selected</span>
                <span className="text-[10px] text-stone-500">{busy ? "Creating your look…" : !studioConfig?.multi_garment_ai_tryon ? "Temporarily unavailable" : "Preview starts automatically"}</span>
              </div>
              {!loggedIn && <Link href="/login?next=%2Ffashion-studio" className="mt-4 inline-block text-[10px] uppercase tracking-widest underline">Sign in to try on</Link>}
            </div>
            <div className="border-t border-stone-200 bg-[#f5f3ef] p-4 sm:p-6 lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between"><p className="text-[9px] uppercase tracking-[.25em] text-stone-500">Your previews</p><span className="text-[9px] text-stone-400">AI fitting</span></div>
              {outfitJobs.length ? <div className="mt-4 space-y-6">{outfitJobs.map((job) => <article key={job.id}>
                <div className="mb-3 flex items-center justify-between"><span className="text-[10px] uppercase tracking-widest">{job.status === "done" ? "Look ready" : job.status === "failed" ? "Could not create look" : "Creating your look"}</span><span className="text-[9px] text-stone-500">{job.results?.filter((r) => r.result_url).length || 0}/{job.product_ids.length}</span></div>
                {job.results?.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{job.results.map((result) => <div key={`${job.id}-${result.product_id}`} className="min-w-0"><div className="overflow-hidden bg-white">{result.result_url ? <img src={result.result_url} alt={`You wearing ${result.product_name}`} className="aspect-[3/4] w-full object-cover" /> : <div className="flex aspect-[3/4] items-center justify-center p-2 text-center text-[10px] text-stone-500">{result.status === "failed" ? "Try again later" : "Preparing…"}</div>}</div><p className="mt-2 line-clamp-1 text-[9px] uppercase tracking-wide">{result.product_name}</p></div>)}</div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{job.product_names.map((productName) => <div key={productName} className="aspect-[3/4] animate-pulse bg-stone-200" />)}</div>}
                {(job.status === "pending" || job.status === "processing") && <button onClick={() => refreshOutfitJob(job.id)} className="mt-3 text-[9px] uppercase tracking-widest underline">Refresh</button>}
                {job.error && <p className="mt-2 text-xs text-red-700">{job.error}</p>}
              </article>)}</div> : <div className="flex min-h-64 flex-col items-center justify-center text-center"><div className="grid w-full max-w-xs grid-cols-3 gap-2">{[0,1,2].map((n) => <div key={n} className="aspect-[3/4] bg-[#e9e6e0]" />)}</div><p className="mt-5 text-[10px] uppercase tracking-widest text-stone-500">Your look will appear here</p></div>}
            </div>
            <p className="border-t border-stone-200 px-5 py-3 text-[9px] leading-4 text-stone-400 lg:col-span-2">AI-generated styling preview. Garment fit, measurements and colour may vary.</p>
          </div>
          {selected.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{selected.map((p) => <button key={p.id} onClick={() => toggleProduct(p)} className="border border-stone-300 bg-white px-3 py-2 text-xs">{p.name} ×</button>)}</div>}
        </section>

        <section className="grid gap-8 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-stone-500">02 · Personal styling</p>
            <h2 className="mt-2 font-editorial text-3xl">Ask the stylist</h2>
            <p className="mt-3 text-sm leading-6 text-stone-600">Suggestions are grounded in active LarkTribe products and current stock, not invented catalogue items.</p>
            <div className="mt-5 space-y-3">
              <label className="block text-xs text-stone-600">Occasion<input value={occasion} onChange={(e) => setOccasion(e.target.value)} className="mt-1 w-full border border-stone-300 bg-white px-3 py-3 text-sm text-black" /></label>
              <label className="block text-xs text-stone-600">Product category<input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. dresses, shoes, tops" className="mt-1 w-full border border-stone-300 bg-white px-3 py-3 text-sm text-black" /></label>
              <label className="block text-xs text-stone-600">Maximum price (KES)<input type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="mt-1 w-full border border-stone-300 bg-white px-3 py-3 text-sm text-black" /></label>
              <button onClick={getStyling} disabled={busy} className="bg-black px-6 py-3 text-xs uppercase tracking-widest text-white disabled:opacity-50">Find pieces</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{suggestions.map((p) => <ProductTile key={p.id} product={p} selected={selected.some((x) => x.id === p.id)} onSelect={() => toggleProduct(p)} onWardrobe={() => addWardrobe(p)} />)}</div>
        </section>

        <section>
          <p className="text-[10px] uppercase tracking-widest text-stone-500">03 · Your pieces</p>
          <h2 className="mt-2 font-editorial text-3xl">Digital wardrobe</h2>
          {!loggedIn ? <p className="mt-3 text-sm text-stone-600"><Link href="/login?next=%2Ffashion-studio" className="underline">Sign in</Link> to save and manage your wardrobe.</p> : wardrobe.length ? <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">{wardrobe.map((entry) => <div key={entry.id} className="relative"><ProductTile product={entry.product} selected={false} onSelect={() => toggleProduct(entry.product)} onWardrobe={() => {}} /><button onClick={() => deleteWardrobe(entry.id)} className="mt-2 text-[10px] uppercase tracking-widest underline">Remove</button></div>)}</div> : <p className="mt-3 text-sm text-stone-500">Save products from the collection to start your wardrobe.</p>}
        </section>

        <section id="saved-outfits">
          <p className="text-[10px] uppercase tracking-widest text-stone-500">04 · Your saved looks</p>
          <h2 className="mt-2 font-editorial text-3xl">Outfit collection</h2>
          {!loggedIn ? <p className="mt-3 text-sm text-stone-600">Sign in to save outfits.</p> : outfits.length ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{outfits.map((o) => <article key={o.id} className="border border-stone-200 bg-white p-4"><h3 className="font-editorial text-xl">{o.name}</h3><div className="mt-3 grid grid-cols-3 gap-2">{o.products.slice(0, 3).map((p) => <div key={p.id}>{p.image_url && <img src={p.image_url} alt={p.name} className="aspect-[3/4] w-full object-cover" />}<p className="mt-1 line-clamp-1 text-[10px]">{p.name}</p></div>)}</div>{o.share_token && <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/fashion-studio/outfits/shared/${o.share_token}`)} className="mt-3 text-[10px] uppercase tracking-widest underline">Copy share token</button>}<button onClick={() => deleteOutfit(o.id)} className="ml-4 mt-3 text-[10px] uppercase tracking-widest underline">Delete</button></article>)}</div> : <p className="mt-3 text-sm text-stone-500">Your saved outfits will appear here.</p>}
        </section>

        <section className="grid gap-8 border-t border-stone-200 pt-10 lg:grid-cols-2">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-stone-500">05 · Scan to discover</p>
            <h2 className="mt-2 font-editorial text-3xl">QR fashion discovery</h2>
            <p className="mt-3 text-sm leading-6 text-stone-600">Scan a LarkTribe product QR code or paste its product URL / slug. Camera access is requested only when you start scanning.</p>
            <button onClick={scanning ? () => { setScanning(false); stopScanner(); } : startScanner} className="mt-5 border border-black px-5 py-3 text-xs uppercase tracking-widest">{scanning ? "Close camera scanner" : "Open camera scanner"}</button>
            <video ref={videoRef} muted playsInline className={`mt-4 max-h-64 w-full bg-black ${scanning ? "" : "hidden"}`} />
            <form onSubmit={resolveQr} className="mt-4 flex gap-2">
              <input value={qrCode} onChange={(e) => setQrCode(e.target.value)} placeholder="Paste QR code or product slug" className="min-w-0 flex-1 border border-stone-300 bg-white px-3 py-3 text-sm" />
              <button disabled={busy} className="bg-black px-5 text-xs uppercase tracking-widest text-white">Find</button>
            </form>
            {qrScene && <article className="mt-4 border border-stone-200 bg-white p-3"><h3 className="font-editorial text-xl">{qrScene.title}</h3><p className="mt-1 text-xs text-stone-500">{qrScene.description}</p>{qrScene.model_url && <ModelViewer glbUrl={qrScene.model_url} usdzUrl={qrScene.model_usdz_url || null} poster={qrScene.poster_url || null} alt={qrScene.title} autoplay className="mt-3 h-72 w-full bg-stone-50" />}{qrScene.video_url && <video src={qrScene.video_url} poster={qrScene.poster_url || undefined} controls playsInline className="mt-3 max-h-80 w-full bg-black" />}</article>}
            {qrProduct && <div className="mt-4 flex items-center gap-4 border border-stone-200 bg-white p-3">{qrProduct.image_url && <img src={qrProduct.image_url} alt={qrProduct.name} className="h-24 w-20 object-cover" />}<div><p className="text-sm">{qrProduct.name}</p><Link href={`/product/${qrProduct.slug}`} className="mt-2 inline-block text-xs underline">Open product and 3D / AR viewer</Link></div></div>}
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-stone-500">06 · Curated experiences</p>
            <h2 className="mt-2 font-editorial text-3xl">AR fashion moments</h2>
            <p className="mt-3 text-sm leading-6 text-stone-600">Real product GLB/USDZ assets are automatically published here as AR scenes. Each scene has a printable QR code that opens the live experience.</p>
            <div className="mt-5 space-y-5">{scenes.map((scene) => <article key={scene.id} className="border border-stone-200 bg-white p-4"><h3 className="font-editorial text-xl">{scene.title}</h3><p className="mt-1 text-sm text-stone-600">{scene.description}</p>{scene.model_url && <ModelViewer glbUrl={scene.model_url} usdzUrl={scene.model_usdz_url || null} poster={scene.poster_url || null} alt={scene.title} className="mt-3 h-72 w-full bg-stone-50" />}{scene.video_url && <video src={scene.video_url} poster={scene.poster_url || undefined} controls playsInline className="mt-3 max-h-80 w-full bg-black" />}{scene.marker_code && <><a href={features.arSceneQrUrl(scene.slug)} download={`${scene.slug}-qr.svg`} className="mt-3 mr-4 inline-block text-xs underline">Download printable QR</a><button onClick={() => navigator.clipboard.writeText(`LARKTRIBE-AR:${scene.marker_code}`)} className="mt-3 mr-4 text-xs underline">Copy AR payload</button></>}{scene.product_slug && <Link href={`/product/${scene.product_slug}`} className="mt-3 inline-block text-xs underline">{scene.cta_label}</Link>}</article>)}</div>
            {!scenes.length && <p className="mt-4 text-sm text-stone-500">No AR campaign scenes have been published yet.</p>}
          </div>
        </section>
        <p className="border-t border-stone-200 pt-5 text-xs leading-6 text-stone-500">AI try-on previews are visual simulations, not size or fit guarantees. The existing single-product try-on and product AR viewer remain available on product pages. Individual product previews use FASHN Virtual Try-On and require customer photo consent. AI previews are visual simulations, not fit guarantees.</p>
      </div>
    </main>
  );
}

function ProductTile({ product, selected, onSelect, onWardrobe }: { product: ProductListItem; selected: boolean; onSelect: () => void; onWardrobe: () => void }) {
  return <article className="group min-w-0">
    <div className="relative overflow-hidden bg-[#efede8]">
      <Link href={`/product/${product.slug}`} className="block">{product.image_url && <img src={product.image_url} alt={product.name} className="aspect-[3/4] w-full object-cover transition duration-500 group-hover:scale-[1.025]" />}</Link>
      <button onClick={onSelect} aria-label={selected ? "Remove from outfit" : "Add to outfit"} className={`absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-xl shadow-sm transition ${selected ? "bg-black text-white" : "bg-white text-black hover:bg-black hover:text-white"}`}>{selected ? "✓" : "+"}</button>
      <button onClick={onWardrobe} aria-label="Save to wardrobe" className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-sm">♡</button>
    </div>
    <p className="mt-2 line-clamp-1 text-[10px] uppercase tracking-wide">{product.name}</p>
    <p className="mt-1 text-[11px] text-stone-600">KES {product.price}</p>
  </article>;
}
