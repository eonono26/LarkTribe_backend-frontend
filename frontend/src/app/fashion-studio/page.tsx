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

type OutfitSlot = "tops" | "bottoms" | "shoes" | "bags";
function studioVariantAsset(product: ProductListItem, slot: OutfitSlot) {
  const tone = [product.name, ...(product.colors || [])].join(" ").toLowerCase();
  if (slot === "tops") {
    if (/black|charcoal|ebony/.test(tone)) return "/images/fashion-studio/top-black.webp";
    if (/burgundy|maroon|wine|rust/.test(tone)) return "/images/fashion-studio/top-burgundy.webp";
  }
  if (slot === "bottoms") {
    if (/cream|ivory|beige|white/.test(tone)) return "/images/fashion-studio/bottom-cream.webp";
    if (/black|charcoal|ebony/.test(tone)) return "/images/fashion-studio/bottom-black.webp";
  }
  if (slot === "shoes") {
    if (/white|ivory|cream/.test(tone)) return "/images/fashion-studio/shoes-white.webp";
    if (/black|charcoal|ebony/.test(tone)) return "/images/fashion-studio/shoes-black.webp";
  }
  if (slot === "bags") {
    if (/cream|ivory|beige|white/.test(tone)) return "/images/fashion-studio/bag-cream.webp";
    if (/burgundy|maroon|wine/.test(tone)) return "/images/fashion-studio/bag-burgundy.webp";
  }
  return "";
}
function studioVariantClip(slot: OutfitSlot) {
  if (slot === "tops") return "polygon(18% 18%,82% 18%,91% 50%,72% 54%,66% 42%,34% 42%,28% 54%,9% 50%)";
  if (slot === "bottoms") return "polygon(29% 42%,71% 42%,78% 82%,56% 82%,50% 61%,44% 82%,22% 82%)";
  if (slot === "shoes") return "polygon(22% 88%,78% 88%,84% 98%,16% 98%)";
  return "polygon(58% 38%,88% 38%,88% 70%,58% 70%)";
}

export default function FashionStudioPage() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ProductListItem[]>([]);
  const [collectionProducts, setCollectionProducts] = useState<ProductListItem[]>([]);
  const [collectionLoading, setCollectionLoading] = useState(true);
  const [builderCategory, setBuilderCategory] = useState("All");
  const [builderVendor, setBuilderVendor] = useState("All");
  const [builderSearch, setBuilderSearch] = useState("");
  const [draggingPiece, setDraggingPiece] = useState<ProductListItem | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [builderZoom, setBuilderZoom] = useState(1);
  const [modelBaseLoaded, setModelBaseLoaded] = useState(false);
  const aboutCloseRef = useRef<HTMLButtonElement>(null);
  const [builderMobileTab, setBuilderMobileTab] = useState<"Shop"|"Style preview"|"Your look">("Shop");
  const [shopLookOpen, setShopLookOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileStyle, setProfileStyle] = useState("Minimal");
  const [selected, setSelected] = useState<ProductListItem[]>([]);
  const [wardrobe, setWardrobe] = useState<WardrobeEntry[]>([]);
  const [localFavorites, setLocalFavorites] = useState<number[]>([]);
  const [outfits, setOutfits] = useState<OutfitEntry[]>([]);
  const [localOutfits, setLocalOutfits] = useState<Array<{ product_ids:number[]; name:string; saved_at:string }>>([]);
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
  const [tryOnPhotos, setTryOnPhotos] = useState<Record<number, File>>({});
  const [photoConsent, setPhotoConsent] = useState(false);
  const [outfitPreview, setOutfitPreview] = useState<string[]>([]);
  const builderVendors = Array.from(new Set(collectionProducts.map((product) => product.vendor_name).filter((vendor): vendor is string => Boolean(vendor)))).sort((a,b)=>a.localeCompare(b));
  const builderProducts = collectionProducts.filter((product) => {
    const categoryText = (product.category_name + " " + product.name).toLowerCase();
    const categoryMatch = builderCategory === "All"
      || (builderCategory === "Tops" && /top|shirt|blouse|tee|sweater|hoodie|jacket|coat|dress/.test(categoryText))
      || (builderCategory === "Bottoms" && /trouser|pant|jean|short|skirt|legging/.test(categoryText))
      || (builderCategory === "Shoes" && /shoe|sneaker|boot|sandal|heel|loafer/.test(categoryText))
      || (builderCategory === "Bags" && /bag|purse|handbag|backpack/.test(categoryText));
    const searchMatch = !builderSearch.trim() || (product.name + " " + product.category_name + " " + product.vendor_name + " " + (product.colors || []).join(" ")).toLowerCase().includes(builderSearch.toLowerCase());
    const vendorMatch = builderVendor === "All" || product.vendor_name === builderVendor;
    return categoryMatch && searchMatch && vendorMatch;
  });
  const outfitTotal = selected.reduce((total, product) => total + Number(product.price || 0), 0);
  const localOutfitCards = localOutfits.map((entry,index)=>({...entry,key:entry.saved_at+"-"+index,products:entry.product_ids.map(id=>collectionProducts.find(product=>Number(product.id)===id)).filter((product):product is ProductListItem=>Boolean(product))}));
  const localFavoriteProducts = localFavorites.map(id=>collectionProducts.find(product=>Number(product.id)===id)).filter((product):product is ProductListItem=>Boolean(product));
  const dragState = (product: ProductListItem, active: boolean, point?: { x: number; y: number }) => {
    setDraggingPiece(active ? product : null);
    if (active && point) setDropActive(Boolean(document.elementFromPoint(point.x, point.y)?.closest("[data-outfit-dropzone]")));
    else setDropActive(false);
  };

  const autoTryOnKeyRef = useRef<string | null>(null);
  const initialOutfitRef = useRef<ProductListItem[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    let stored: number[] = [];
    try { stored = (JSON.parse(window.localStorage.getItem("larktribe-studio-favorites") || "[]") as number[]).map(Number).filter(Number.isFinite); } catch { stored = []; }
    const frame = window.requestAnimationFrame(() => setLocalFavorites(stored));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let stored: Array<{ product_ids:number[]; name:string; saved_at:string }> = [];
    try { stored = JSON.parse(window.localStorage.getItem("larktribe-studio-outfits") || "[]") as Array<{ product_ids:number[]; name:string; saved_at:string }>; } catch { stored = []; }
    const frame = window.requestAnimationFrame(() => setLocalOutfits(stored));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const refreshPersonal = useCallback(async () => {
    if (!isLoggedIn()) return;
    const [w, o, jobs] = await Promise.all([features.wardrobe(), features.outfits(), features.outfitTryOnJobs()]);
    setWardrobe(w);
    setOutfits(o);
    setOutfitJobs(jobs);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => { if (active) setLoggedIn(isLoggedIn()); });
    features.studioProducts()
      .then((data) => {
        if (!active) return;
        const products = data.results || [];
        setCollectionProducts(products);
        const firstFor = (pattern: RegExp) => products.find((product) => pattern.test((product.category_name + " " + product.name).toLowerCase()));
        const initial = [
          firstFor(/top|shirt|blouse|tee|sweater|hoodie|jacket|coat|dress/),
          firstFor(/trouser|pant|jean|short|skirt|legging/),
          firstFor(/shoe|sneaker|boot|sandal|heel|loafer/),
          firstFor(/bag|purse|handbag|backpack/)
        ].filter((product): product is ProductListItem => Boolean(product));
        initialOutfitRef.current = initial;
        setSelected((current) => current.length ? current : initial);
      })
      .catch(() => { if (active) setCollectionProducts([]); })
      .finally(() => { if (active) setCollectionLoading(false); });
    features.arScenes().then((data) => { if (active) setScenes(data); }).catch(() => { if (active) setScenes([]); });
    features.studioConfig().then((data) => { if (active) setStudioConfig(data); }).catch(() => { if (active) setStudioConfig(null); });
    Promise.resolve().then(() => active ? refreshPersonal() : undefined).catch((e) => { if (active) setMessage(e instanceof Error ? e.message : "Could not load your studio."); });
    return () => { active = false; };
  }, [refreshPersonal]);

  useEffect(() => () => stopScanner(), []);

  useEffect(() => {
    if (!aboutOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    aboutCloseRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setAboutOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [aboutOpen]);

  useEffect(() => {
    const incomingCode = new URLSearchParams(window.location.search).get("qr");
    if (!incomingCode) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return null;
      setQrCode(incomingCode);
      setBusy(true);
      return features.qrResolve(incomingCode);
    }).then((data) => {
      if (!active || !data) return;
      if (data.type === "ar_scene" && data.scene) {
        setQrScene(data.scene as Scene);
        setMessage("Your LarkTribe AR experience is ready.");
      } else if (data.product) {
        setQrProduct(data.product);
        setMessage("Your LarkTribe product is ready to view.");
      }
    }).catch((err) => { if (active) setMessage(err instanceof Error ? err.message : "This AR code could not be opened."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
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
    const categoryText = (product.category_name + " " + product.name).toLowerCase();
    const slot = /shoe|sneaker|boot|sandal|heel|loafer/.test(categoryText) ? "shoes"
      : /bag|purse|handbag|backpack/.test(categoryText) ? "bags"
      : /trouser|pant|jean|short|skirt|legging/.test(categoryText) ? "bottoms"
      : "tops";
    const existing = selected.find((item) => {
      const text = (item.category_name + " " + item.name).toLowerCase();
      const itemSlot = /shoe|sneaker|boot|sandal|heel|loafer/.test(text) ? "shoes"
        : /bag|purse|handbag|backpack/.test(text) ? "bags"
        : /trouser|pant|jean|short|skirt|legging/.test(text) ? "bottoms"
        : "tops";
      return itemSlot === slot;
    });
    if (existing?.id === product.id) {
      setSelected((items) => items.filter((p) => p.id !== product.id));
      setTryOnPhotos((current) => { const next = { ...current }; delete next[Number(product.id)]; return next; });
      return;
    }
    setSelected((items) => [...items.filter((item) => item.id !== existing?.id), product]);
  }

  async function addWardrobe(product: ProductListItem) {
    const id=Number(product.id);
    const isSaved=localFavorites.includes(id);
    const next=isSaved?localFavorites.filter(value=>value!==id):[...localFavorites,id];
    setLocalFavorites(next);
    window.localStorage.setItem("larktribe-studio-favorites",JSON.stringify(next));
    if (loggedIn && isLoggedIn()) {
      try {
        const saved = wardrobe.find((entry) => entry.product_id === id);
        if (saved && isSaved) await features.wardrobeDelete(saved.id);
        else if (!saved && !isSaved) await features.wardrobeAdd(id);
        await refreshPersonal();
      } catch (err) { setMessage(err instanceof Error ? err.message : "Saved on this device; account sync is unavailable."); return; }
    }
    setMessage(isSaved?"Removed from saved pieces.":"Saved to your pieces.");
  }

  function shuffleOutfit() {
    const slots = ["tops","bottoms","shoes","bags"];
    const next = slots.map((slot) => {
      const matches = collectionProducts.filter((product) => {
        const value = (product.category_name + " " + product.name).toLowerCase();
        return slot === "tops" ? /top|shirt|blouse|tee|sweater|hoodie|jacket|coat|dress/.test(value)
          : slot === "bottoms" ? /trouser|pant|jean|short|skirt|legging/.test(value)
          : slot === "shoes" ? /shoe|sneaker|boot|sandal|heel|loafer/.test(value)
          : /bag|purse|handbag|backpack/.test(value);
      });
      return matches.length ? matches[Math.floor(Math.random() * matches.length)] : null;
    }).filter((item): item is ProductListItem => Boolean(item));
    setSelected(next);
    setTryOnPhotos({});
  }

  async function downloadLook() {
    if (!selected.length) { setMessage("Add a few pieces to your look first."); return; }
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080; canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Image export is not available in this browser.");
      ctx.fillStyle = "#efeeea"; ctx.fillRect(0,0,1080,1350);
      let modelDrawn = false;
      try {
        const baseModel = new Image();
        baseModel.src = "/images/fashion-studio/model-base.webp";
        await baseModel.decode();
        const scale = Math.min(1080/baseModel.naturalWidth,1350/baseModel.naturalHeight);
        const width = baseModel.naturalWidth*scale;
        const height = baseModel.naturalHeight*scale;
        ctx.drawImage(baseModel,(1080-width)/2,(1350-height)/2,width,height);
        modelDrawn = true;
      } catch { /* use the neutral fallback figure below until the model asset is supplied */ }
      if (!modelDrawn) {
        ctx.fillStyle = "#d6d3cc"; ctx.beginPath(); ctx.arc(540,185,68,0,Math.PI*2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(465,280); ctx.quadraticCurveTo(540,245,615,280); ctx.lineTo(690,570); ctx.lineTo(620,650); ctx.lineTo(625,1060); ctx.lineTo(700,1210); ctx.lineTo(590,1210); ctx.lineTo(540,900); ctx.lineTo(490,1210); ctx.lineTo(380,1210); ctx.lineTo(455,1060); ctx.lineTo(460,650); ctx.lineTo(390,570); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#c9c6bf"; ctx.beginPath(); ctx.ellipse(540,1250,250,34,0,0,Math.PI*2); ctx.fill();
      const boxes:Record<string,[number,number,number,number]>={tops:[360,300,360,390],bottoms:[360,620,360,440],shoes:[360,1050,360,150],bags:[650,560,230,310]};
      for(const product of selected){
        const text=(product.category_name+" "+product.name).toLowerCase();
        const slot=/shoe|sneaker|boot|sandal|heel|loafer/.test(text)?"shoes":/bag|purse|handbag|backpack/.test(text)?"bags":/trouser|pant|jean|short|skirt|legging/.test(text)?"bottoms":"tops";
        const source=product.image_url||product.image||"";
        if(!source)continue;
        const img=new Image(); img.crossOrigin="anonymous"; img.src=source;
        await img.decode();
        const [x,y,w,h]=boxes[slot];
        const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight);
        const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
        ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
      }
      ctx.fillStyle="#292927"; ctx.font="500 26px Arial"; ctx.fillText("LARKTRIBE",72,82);
      ctx.font="400 22px Arial"; ctx.fillText("MY LOOK",72,130);
      ctx.font="400 24px Arial"; ctx.fillText("KES "+outfitTotal.toLocaleString("en-KE"),72,1300);
      const link=document.createElement("a"); link.download="larktribe-look.png"; link.href=canvas.toDataURL("image/png"); link.click();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not export this look. Some product images may block image export.");
    }
  }

  async function saveOutfit() {
    if (!selected.length) { setMessage("Choose at least one product first."); return; }
    setBusy(true);
    try {
      const productIds = selected.map((p) => Number(p.id));
      const localKey = "larktribe-studio-outfits";
      const stored = JSON.parse(window.localStorage.getItem(localKey) || "[]") as Array<{ product_ids: number[]; name: string; saved_at: string }>;
      if (!stored.some((item) => item.product_ids.join(",") === productIds.join(","))) {
        stored.unshift({ product_ids: productIds, name: name.trim() || "My outfit", saved_at: new Date().toISOString() });
        window.localStorage.setItem(localKey, JSON.stringify(stored.slice(0,30)));
      }
      setLocalOutfits(stored.slice(0,30));
      if (loggedIn && isLoggedIn()) {
        await features.outfitSave({ name: name.trim() || "My outfit", product_ids: productIds, is_public: true });
        await refreshPersonal();
      }
      setMessage(loggedIn ? "Outfit saved to your account and this device." : "Outfit saved on this device.");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Could not save this outfit."); }
    finally { setBusy(false); }
  }

  async function runOutfitTryOn() {
    if (!loggedIn || !isLoggedIn()) { setMessage("Please sign in before creating a paid AI outfit preview."); return; }
    if (!studioConfig?.multi_garment_ai_tryon) { setMessage("Multi-item try-on is not enabled by the store yet."); return; }
    if (selected.length < 2 || selected.length > 5) { setMessage("Select between two and five garments for an outfit preview."); return; }
    if (selected.some((product) => !tryOnPhotos[Number(product.id)]) || !photoConsent) { setMessage("Upload one full-body photo for each selected garment and give consent before continuing."); return; }
    setBusy(true);
    setOutfitPreview([]);
    try {
      const form = new FormData();
      selected.forEach((product) => form.append(`photo_${Number(product.id)}`, tryOnPhotos[Number(product.id)]));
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
      selected.some((product) => !tryOnPhotos[Number(product.id)]) ||
      !photoConsent ||
      busy
    ) return;

    const key = [
      selected.map((product) => {
        const file = tryOnPhotos[Number(product.id)];
        return [product.id, file.name, file.size, file.lastModified].join(":");
      }).join("|"),
    ].join(":");
    if (autoTryOnKeyRef.current === key) return;

    // Start once when the photo, consent, and 2–5 selected garments are all ready.
    autoTryOnKeyRef.current = key;
    void runOutfitTryOn();
  }, [loggedIn, studioConfig, selected, tryOnPhotos, photoConsent, busy]);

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
    <main className="spatial-atelier min-h-screen bg-[#f5f2ec] text-[#191815]">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-8">
        {message && <div role="status" className="mx-auto mt-4 max-w-4xl border-b border-black/15 px-2 py-2 text-xs text-stone-700">{message}</div>}

        <section id="outfit-builder" className={`grid grid-cols-1 h-[calc(100svh-150px)] min-h-[calc(100svh-150px)] overflow-hidden bg-[#efeeea] ${builderMobileTab==="Shop"?"grid-rows-[40px_minmax(0,52fr)_minmax(0,48fr)_0px]":"grid-rows-[40px_minmax(0,1fr)_0px_0px]"} lg:h-[min(860px,calc(100svh-180px))] lg:min-h-[720px] lg:grid-cols-[minmax(280px,.85fr)_minmax(320px,1.1fr)_minmax(250px,.7fr)] lg:grid-rows-1`}><div className="col-span-full grid grid-cols-3 border-b border-black/10 bg-[#faf9f6] lg:hidden">
            {(["Shop","Style preview","Your look"] as const).map((tab)=><button key={tab} onClick={()=>setBuilderMobileTab(tab)} aria-label={tab} aria-pressed={builderMobileTab===tab} className={`h-10 min-w-0 whitespace-nowrap px-1 uppercase tracking-[.08em] ${builderMobileTab===tab?"border-b-2 border-[#292927] text-[#292927]":"text-stone-400"}`} style={{fontSize:"10px",lineHeight:1}}>{tab==="Style preview"?"Preview":tab}</button>)}
          </div>
          <div className={`order-2 flex min-h-0 max-h-[48svh] flex-col border-b border-black/10 bg-[#faf9f6] lg:order-1 lg:max-h-none lg:border-b-0 lg:border-r ${builderMobileTab==="Shop"?"":"hidden lg:flex"}`}>
            <div className="p-4 sm:p-5">
              <div className="flex items-center justify-between"><h2 className="font-editorial text-2xl">The wardrobe</h2><span className="text-[9px] text-stone-500">{builderProducts.length}</span></div>
              <label className="mt-4 flex h-10 items-center gap-2 border-b border-black/20 px-1"><span className="text-stone-400">⌕</span><input value={builderSearch} onChange={(e)=>setBuilderSearch(e.target.value)} placeholder="Search pieces" className="min-w-0 flex-1 bg-transparent text-xs outline-none"/></label>
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {["All","Tops","Bottoms","Shoes","Bags"].map((category)=> <button key={category} onClick={()=>setBuilderCategory(category)} className={`shrink-0 border px-3 py-2 text-[9px] uppercase tracking-[.12em] transition ${builderCategory===category?"border-[#292927] bg-[#292927] text-white":"border-black/15 text-[#72726c]"}`}>{category}</button>)}
              </div>
              {builderVendors.length>0 && <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
                <button onClick={()=>setBuilderVendor("All")} className={`shrink-0 text-[8px] uppercase tracking-[.12em] underline underline-offset-4 ${builderVendor==="All"?"text-[#292927]":"text-stone-400"}`}>All brands</button>
                {builderVendors.map((vendor)=><button key={vendor} onClick={()=>setBuilderVendor(vendor)} className={`shrink-0 text-[8px] uppercase tracking-[.12em] ${builderVendor===vendor?"text-[#292927] underline underline-offset-4":"text-stone-400"}`}>{vendor}</button>)}
              </div>}

            </div>
            <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto overflow-y-hidden px-4 pb-5 sm:px-5 lg:grid lg:grid-cols-2 lg:overflow-x-hidden lg:overflow-y-auto lg:content-start">
              {collectionLoading ? Array.from({length:8},(_,i)=><div key={i} className="aspect-[3/4] animate-pulse bg-[#e8e5df]"/>) :
                builderProducts.map((product)=><div key={product.id} className="w-[148px] shrink-0 lg:w-auto lg:min-w-0"><ProductTile key={product.id} product={product} selected={selected.some((item)=>item.id===product.id)} onSelect={()=>toggleProduct(product)} onWardrobe={()=>addWardrobe(product)} saved={wardrobe.some((entry)=>entry.product_id===Number(product.id))} onDragState={(active,point)=>dragState(product,active,point)} onDrop={(dropped)=>{window.setTimeout(()=>{toggleProduct(dropped);setBuilderMobileTab("Style preview");},240);}}/></div>)}
              {!collectionLoading && !builderProducts.length && <p className="col-span-2 py-12 text-center text-xs text-stone-500">No matching pieces.</p>}
            </div>
            <nav aria-label="Outfit studio navigation" className="grid shrink-0 grid-cols-5 border-t border-black/10 bg-[#f5f4f0] px-2 py-3">
              <button onClick={()=>{setBuilderMobileTab("Shop");setBuilderCategory("All");setBuilderVendor("All");setBuilderSearch("");window.scrollTo({top:0,behavior:"smooth"});}} className="text-[8px] uppercase tracking-[.1em]">Home</button>
              <button onClick={()=>{setBuilderMobileTab("Shop");setBuilderCategory("All");setBuilderVendor("All");setBuilderSearch("");}} className="text-[8px] uppercase tracking-[.1em]">Explore</button>
              <button onClick={()=>{const node=document.getElementById("saved-outfits");if(node instanceof HTMLDetailsElement)node.open=true;node?.scrollIntoView({behavior:"smooth",block:"start"});}} className="text-[8px] uppercase tracking-[.1em]">Outfits</button>
              <button onClick={()=>{const node=document.getElementById("saved-wardrobe");if(node instanceof HTMLDetailsElement)node.open=true;node?.scrollIntoView({behavior:"smooth",block:"start"});}} className="text-[8px] uppercase tracking-[.1em]">Saved</button>
              <button onClick={()=>{setProfileName(window.localStorage.getItem("larktribe-studio-profile-name")||"");setProfileStyle(window.localStorage.getItem("larktribe-studio-profile-style")||"Minimal");setProfileOpen(true);}} className="text-[8px] uppercase tracking-[.1em]">Profile</button>
            </nav>
          </div>

          <div className={`order-1 relative flex min-h-0 flex-col items-center justify-center overflow-hidden px-4 py-5 transition lg:order-2 ${builderMobileTab==="Your look"?"hidden lg:flex":""} ${dropActive?"bg-[#e4e2dc] ring-2 ring-inset ring-[#292927]":"bg-[#efeeea]"}`} data-outfit-dropzone onDragOver={(e)=>e.preventDefault()} onDrop={(e)=>{e.preventDefault();const id=e.dataTransfer.getData("text/plain");const product=collectionProducts.find((item)=>String(item.id)===id);if(product){toggleProduct(product);setBuilderMobileTab("Style preview");}}}>
            <div className="absolute left-5 right-5 top-5 z-30 flex items-center justify-between gap-2"><span className="text-[9px] uppercase tracking-[.18em] text-[#72726c]">{draggingPiece?"Release to style":"Your fitting"}</span><div className="flex gap-1"><button onClick={()=>{setSelected(initialOutfitRef.current);setTryOnPhotos({});}} aria-label="Reset outfit" className="grid h-9 w-9 place-items-center bg-white/80 text-sm">↺</button><button onClick={shuffleOutfit} aria-label="Shuffle outfit" className="grid h-9 w-9 place-items-center bg-white/80 text-sm">⤨</button><button onClick={()=>setBuilderZoom(value=>Math.max(1,value-.1))} aria-label="Zoom out" className="grid h-9 w-9 place-items-center bg-white/80">−</button><button onClick={()=>setBuilderZoom(value=>Math.min(1.8,value+.1))} aria-label="Zoom in" className="grid h-9 w-9 place-items-center bg-white/80">+</button><button onClick={downloadLook} aria-label="Download look" className="grid h-9 w-9 place-items-center bg-white/80">↓</button></div></div>
            <div className={`relative flex ${builderMobileTab==="Style preview"?"h-[62svh]":"h-[42svh]"} w-full max-w-[390px] items-end justify-center transition-transform duration-300 lg:h-[470px]`} style={{transform:`scale(${builderZoom})`}}>
              <div className="relative h-full aspect-[2/3] w-auto max-w-full">
              <img src="/images/fashion-studio/model-base.webp" alt="Outfit preview model" draggable={false} onLoad={()=>setModelBaseLoaded(true)} onError={()=>setModelBaseLoaded(false)} className={`absolute inset-0 h-full w-full object-contain ${modelBaseLoaded?"opacity-100":"opacity-0"}`}/>
              <svg viewBox="0 0 260 620" className={`absolute inset-0 h-full w-full ${modelBaseLoaded?"hidden":""}`} aria-hidden="true">
                <defs><linearGradient id="lt-mannequin" x1="0" x2="1"><stop offset="0" stopColor="#d5d2cb"/><stop offset=".5" stopColor="#faf9f6"/><stop offset="1" stopColor="#d5d2cb"/></linearGradient></defs>
                <ellipse cx="130" cy="596" rx="92" ry="13" fill="#c9c6bf" opacity=".5"/>
                <circle cx="130" cy="66" r="34" fill="url(#lt-mannequin)"/>
                <path d="M99 108 Q130 94 161 108 L184 247 Q180 276 159 281 L157 384 L172 565 Q174 585 154 585 L130 384 L106 585 Q86 585 88 565 L103 384 L101 281 Q80 276 76 247Z" fill="url(#lt-mannequin)" stroke="#c2bfb8" strokeWidth="1.2"/>
                <path d="M98 119 L67 151 L34 298 Q31 315 46 319 Q60 320 66 303 L111 205 M162 119 L193 151 L226 298 Q229 315 214 319 Q200 320 194 303 L149 205" fill="none" stroke="#d0cdc6" strokeWidth="23" strokeLinecap="round"/>
                <path d="M98 119 L67 151 L34 298 M162 119 L193 151 L226 298" fill="none" stroke="#c2bfb8" strokeWidth="1.2" strokeLinecap="round"/>
              </svg>
              {selected.map((product,index)=>{
                const text=(product.category_name+" "+product.name).toLowerCase();
                const slot=/shoe|sneaker|boot|sandal|heel|loafer/.test(text)?"shoes":/bag|purse|handbag|backpack/.test(text)?"bags":/trouser|pant|jean|short|skirt|legging/.test(text)?"bottoms":"tops";
                const position=slot==="tops"?{left:"30%",top:"18%",width:"40%",height:"28%"}:slot==="bottoms"?{left:"31%",top:"43%",width:"38%",height:"34%"}:slot==="shoes"?{left:"29%",top:"78%",width:"42%",height:"15%"}:{left:"61%",top:"42%",width:"24%",height:"27%"};
                const garmentShape=slot==="tops"?"polygon(18% 0,82% 0,100% 100%,72% 100%,65% 55%,35% 55%,28% 100%,0 100%)":slot==="bottoms"?"polygon(12% 0,88% 0,100% 100%,56% 100%,50% 48%,44% 100%,0 100%)":slot==="shoes"?"polygon(0 32%,76% 32%,100% 100%,12% 100%)":"polygon(50% 0,100% 12%,92% 100%,8% 100%,0 12%)";
                const variantAsset=studioVariantAsset(product,slot);
                const variantClip=studioVariantClip(slot);
                return <div key={product.id} className="garment-drop pointer-events-none absolute inset-0 z-10">
                  <div className="absolute" style={position}>
                    <div data-garment-asset-slot={slot} data-product-id={product.id} aria-label={product.name+" registered garment image slot"} className="h-full w-full overflow-hidden" style={{clipPath:garmentShape,background:"linear-gradient(145deg,rgba(255,255,255,.76),rgba(191,190,184,.58))",boxShadow:"inset 0 0 0 1px rgba(75,75,70,.18)"}}>
                      {(product.image_url||product.image) && <img src={product.image_url||product.image||""} alt="" draggable={false} loading="lazy" decoding="async" className="h-full w-full object-contain mix-blend-multiply"/>}
                    </div>
                    <button onClick={()=>toggleProduct(product)} aria-label={"Remove "+product.name} className="pointer-events-auto absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-[#292927] text-xs text-white shadow">×</button>
                  </div>
                  {variantAsset && <img src={variantAsset} alt="" draggable={false} onError={(event)=>{event.currentTarget.style.display="none";}} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{clipPath:variantClip}}/>}
                </div>;
              })}
              {draggingPiece && <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 border border-black/15 bg-white/85 px-3 py-2 text-[9px] uppercase tracking-[.12em] shadow-sm">{dropActive?"Drop to add":"Move onto the model"}</div>}
              </div>
            </div>
            <div aria-label="Current look garment rail" className="absolute right-2 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2 sm:flex lg:right-5">
              {selected.map((product)=> <button key={product.id} onClick={()=>toggleProduct(product)} aria-label={"Remove "+product.name+" from current look"} className="group relative grid h-14 w-12 place-items-center border border-black/10 bg-white/85 p-1 shadow-sm transition hover:border-black">
                <img src={product.image_url||product.image||""} alt="" className="h-full w-full object-contain"/>
                <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-[#292927] text-[9px] text-white opacity-0 group-hover:opacity-100">×</span>
              </button>)}
            </div>
          </div>

          <aside className={`order-3 flex min-h-0 flex-col bg-[#faf9f6] p-5 sm:p-6 lg:border-l lg:border-black/10 ${builderMobileTab==="Your look"?"":"hidden lg:flex"}`}>
            <div className="flex items-center justify-between"><h2 className="font-editorial text-2xl">Your look</h2><span className="text-[9px] text-stone-500">{selected.length}/4</span></div>
            <div className="mt-5 flex-1 divide-y divide-black/10 overflow-y-auto">
              {selected.map((product)=> <div key={product.id} className="flex items-center gap-3 py-3"><img src={product.image_url||product.image||""} alt="" className="h-16 w-14 bg-[#efeeea] object-contain"/><div className="min-w-0 flex-1"><p className="truncate text-[10px] uppercase tracking-[.08em]">{product.name}</p><p className="mt-1 text-xs text-stone-500">KES {Number(product.price).toLocaleString("en-KE")}</p></div><button onClick={()=>toggleProduct(product)} aria-label={"Remove "+product.name} className="grid h-9 w-9 place-items-center text-lg">×</button></div>)}
              {!selected.length && <p className="py-12 text-center text-xs text-stone-500">Drag a piece onto the model.</p>}
            </div>
            <div className="mt-4 border-t border-black/10 pt-4">
              <p className="text-[9px] uppercase tracking-[.14em] text-stone-500">Style note</p>
              <p className="mt-2 text-[11px] leading-5 text-[#5f5d57]">{selected.length ? "A considered edit across "+selected.map((item)=>item.category_name).filter(Boolean).join(", ")+ "." : "Build a balanced look from the collection."}</p>
              <div className="mt-4"><p className="text-[9px] uppercase tracking-[.14em] text-stone-500">Complete your look</p><div className="mt-2 grid grid-cols-3 gap-2">{builderProducts.filter((product)=>!selected.some((item)=>item.id===product.id)).slice(0,3).map((product)=><button key={product.id} onClick={()=>toggleProduct(product)} className="min-w-0 text-left"><img src={product.image_url||product.image||""} alt={product.name} className="aspect-[3/4] w-full bg-[#efeeea] object-contain"/><span className="mt-1 block truncate text-[8px] uppercase">{product.name}</span><span className="text-[9px] text-stone-500">+</span></button>)}</div></div>
            </div>
            <div className="border-t border-black/10 pt-4"><div className="mb-4 flex items-center justify-between text-xs"><span>Total</span><strong className="font-medium">KES {outfitTotal.toLocaleString("en-KE")}</strong></div><button onClick={saveOutfit} disabled={busy||!selected.length} className="h-12 w-full bg-[#292927] text-[9px] uppercase tracking-[.16em] text-white disabled:opacity-40">Save this outfit</button><button onClick={()=>setShopLookOpen(true)} disabled={!selected.length} className="mt-2 h-12 w-full border border-[#292927] text-[9px] uppercase tracking-[.16em] disabled:opacity-40">Shop the look</button><button onClick={downloadLook} disabled={!selected.length} className="mt-2 w-full py-2 text-[9px] uppercase tracking-[.14em] text-stone-500 disabled:opacity-30">Download PNG</button>{!loggedIn && <Link href="/login?next=%2Ffashion-studio" className="mt-3 block text-center text-[9px] uppercase tracking-[.14em] underline">Sign in to save</Link>}<button onClick={()=>{setSelected(initialOutfitRef.current);setTryOnPhotos({});}} disabled={!selected.length} className="mt-3 w-full py-2 text-[9px] uppercase tracking-[.14em] text-stone-500 disabled:opacity-30">Reset</button><button onClick={()=>{setProfileName(window.localStorage.getItem("larktribe-studio-profile-name")||"");setProfileStyle(window.localStorage.getItem("larktribe-studio-profile-style")||"Minimal");setProfileOpen(true);}} className="mt-2 w-full py-2 text-[9px] uppercase tracking-[.14em] text-stone-500">Style preferences</button></div>
          </aside>
        </section>

        <section id="fitting-room" data-outfit-dropzone onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
          e.preventDefault();
          const id = e.dataTransfer.getData("text/plain");
          const product = collectionProducts.find((item) => String(item.id) === id);
          if (product) toggleProduct(product);
        }} className="scroll-mt-8 border-y border-black/10 py-10 sm:py-14">
          <div className="mb-7 flex items-end justify-between gap-4">
            <div><p className="text-[9px] uppercase tracking-[.28em] text-stone-500">02 / Virtual fitting</p><h2 className="mt-2 font-editorial text-3xl sm:text-4xl">On you.</h2></div>
            <span className="text-[10px] text-stone-500">{selected.length}/4 selected</span>
          </div>
          <div className="grid overflow-hidden bg-[#e9e5dd] lg:grid-cols-[.72fr_1.28fr]">
            <div className="p-5 sm:p-8">
              <div className="grid grid-cols-2 gap-3">
                {selected.length ? selected.map((product) => {
                  const productId = Number(product.id);
                  const photo = tryOnPhotos[productId];
                  return (
                    <label key={productId} className="group min-w-0 cursor-pointer">
                      <div className="flex aspect-[3/4] flex-col items-center justify-center overflow-hidden border border-dashed border-stone-400/80 bg-[#f4f1eb] px-3 text-center transition group-hover:bg-white">
                        {photo ? (
                          <>
                            <span className="grid h-10 w-10 place-items-center rounded-full bg-black text-lg text-white">✓</span>
                            <span className="mt-3 text-[9px] uppercase tracking-[.16em]">Photo added</span>
                            <span className="mt-1 max-w-full truncate text-[9px] text-stone-500">{photo.name}</span>
                          </>
                        ) : (
                          <>
                            <span className="font-editorial text-4xl text-stone-400">＋</span>
                            <span className="mt-2 text-[9px] uppercase tracking-[.16em]">Add photo</span>
                          </>
                        )}
                      </div>
                      <p className="mt-2 truncate text-[9px] uppercase tracking-[.1em]">{product.name}</p>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          setTryOnPhotos((current) => {
                            const next = { ...current };
                            if (file) next[productId] = file;
                            else delete next[productId];
                            return next;
                          });
                        }}
                        className="sr-only"
                        aria-label={`Upload a full-body photo for ${product.name}`}
                      />
                    </label>
                  );
                }) : (
                  <div className="col-span-2 flex min-h-[260px] items-center justify-center border border-dashed border-stone-400/80 px-5 text-center text-[10px] uppercase tracking-[.16em] text-stone-500">
                    Select garments below to add your photos
                  </div>
                )}
              </div>
              <label className="mt-4 flex items-start gap-2 text-[10px] leading-4 text-stone-600"><input type="checkbox" checked={photoConsent} onChange={(e) => setPhotoConsent(e.target.checked)} className="mt-0.5 accent-black"/> I consent to photo processing and understand each successful preview uses one AI credit.</label>
              {!loggedIn && <Link href="/login?next=%2Ffashion-studio" className="mt-5 inline-block border-b border-black pb-1 text-[9px] uppercase tracking-[.18em]">Sign in to try on</Link>}
              <p className="mt-5 text-[9px] uppercase tracking-[.15em] text-stone-500">{busy ? "Creating your look…" : !studioConfig?.multi_garment_ai_tryon ? "Try-on unavailable" : !loggedIn ? "Sign in to create your preview" : selected.length < 2 ? "Select at least two garments" : `${selected.filter((product) => tryOnPhotos[Number(product.id)]).length}/${selected.length} photos added · Preview starts automatically`}</p>
            </div>
            <div className="min-h-[340px] p-4 sm:p-7" data-outfit-dropzone onDragOver={(e) => e.preventDefault()} onDrop={(e) => {
              e.preventDefault();
              const id = e.dataTransfer.getData("text/plain");
              const product = collectionProducts.find((item) => String(item.id) === id);
              if (product) toggleProduct(product);
            }}>
              <div className="flex items-center justify-between"><span className="text-[9px] uppercase tracking-[.25em] text-stone-500">Your fitting · drop pieces here</span>{outfitJobs[0] && <span className="text-[9px] uppercase tracking-[.16em] text-stone-500">{outfitJobs[0].status}</span>}</div>
              {outfitJobs.length ? <div className="mt-5 space-y-8">{outfitJobs.map((job) => <article key={job.id}>
                {job.results?.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{job.results.map((result) => <div key={`${job.id}-${result.product_id}`} className="min-w-0">
                  <div className="overflow-hidden bg-[#dcd7ce]">{result.result_url ? <img src={result.result_url} alt={`You wearing ${result.product_name}`} className="aspect-[3/4] w-full object-cover"/> : <div className="flex aspect-[3/4] items-center justify-center text-[10px] text-stone-600">{result.status === "failed" ? "Unavailable" : "…"}</div>}</div>
                  <p className="mt-2 line-clamp-1 text-[9px] uppercase tracking-[.12em]">{result.product_name}</p>
                </div>)}</div> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{job.product_names.map((productName) => <div key={productName} className="aspect-[3/4] animate-pulse bg-[#dcd7ce]"/>)}</div>}
                {(job.status === "pending" || job.status === "processing") && <button onClick={() => refreshOutfitJob(job.id)} className="mt-4 border-b border-black pb-1 text-[9px] uppercase tracking-[.18em]">Refresh</button>}
                {job.error && <p className="mt-3 text-xs text-red-700">{job.error}</p>}
              </article>)}</div> : <div className="flex min-h-[280px] items-center justify-center"><div className="grid w-full max-w-md grid-cols-3 gap-2">{[0,1,2].map((n) => <div key={n} className="aspect-[3/4] bg-[#dcd7ce]"/>)}</div></div>}
            </div>
          </div>
          <p className="mt-3 text-[9px] text-stone-500">AI visualisation · Fit may vary.</p>
        </section>


        {profileOpen && <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Style preferences" onMouseDown={(e)=>{if(e.target===e.currentTarget)setProfileOpen(false);}}>
          <div className="w-full max-w-md bg-[#faf9f6] p-6 sm:p-8"><div className="flex items-center justify-between"><h2 className="font-editorial text-2xl">Style preferences</h2><button onClick={()=>setProfileOpen(false)} aria-label="Close preferences" className="grid h-10 w-10 place-items-center text-2xl">×</button></div>
            <label className="mt-6 block text-[9px] uppercase tracking-[.15em] text-stone-500">Your name<input value={profileName} onChange={(e)=>setProfileName(e.target.value)} className="mt-2 h-11 w-full border-b border-black/20 bg-transparent text-sm outline-none"/></label>
            <label className="mt-5 block text-[9px] uppercase tracking-[.15em] text-stone-500">Style direction<select value={profileStyle} onChange={(e)=>setProfileStyle(e.target.value)} className="mt-2 h-11 w-full border-b border-black/20 bg-transparent text-sm outline-none"><option>Minimal</option><option>Classic</option><option>Relaxed</option><option>Bold</option></select></label>
            <p className="mt-4 text-[10px] leading-5 text-stone-500">Saved only in this browser. These preferences do not create or replace a LarkTribe account.</p>
            <button onClick={()=>{window.localStorage.setItem("larktribe-studio-profile-name",profileName);window.localStorage.setItem("larktribe-studio-profile-style",profileStyle);setProfileOpen(false);setMessage("Style preferences saved on this device.");}} className="mt-6 h-12 w-full bg-[#292927] text-[9px] uppercase tracking-[.16em] text-white">Save preferences</button>
          </div>
        </div>}
        {aboutOpen && <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="studio-about-title" onMouseDown={(e)=>{if(e.target===e.currentTarget)setAboutOpen(false);}}>
          <div className="w-full max-w-lg bg-[#faf9f6] p-6 sm:p-8"><div className="flex items-center justify-between gap-4"><h2 id="studio-about-title" className="font-editorial text-2xl">About Fashion Studio</h2><button ref={aboutCloseRef} onClick={()=>setAboutOpen(false)} aria-label="Close about Fashion Studio" className="grid h-10 w-10 place-items-center text-2xl">×</button></div>
            <p className="mt-5 text-sm leading-6 text-stone-600">The outfit builder composes registered model and garment images with product photography from the live LarkTribe catalogue. It uses pre-rendered visual assets; it is not live AI inference, body measurement, a 3D body scan or a fit guarantee.</p>
            <p className="mt-3 text-sm leading-6 text-stone-600">Product names, prices, sizes, availability and bag actions come from LarkTribe. Your saved looks and style preferences stay in this browser unless you sign in and sync them to your account.</p>
            <button onClick={()=>setAboutOpen(false)} className="mt-6 h-12 w-full bg-[#292927] text-[9px] uppercase tracking-[.16em] text-white">Continue styling</button>
          </div>
        </div>}
        {shopLookOpen && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Shop this look" onMouseDown={(e)=>{if(e.target===e.currentTarget)setShopLookOpen(false);}}>
          <div className="max-h-[90svh] w-full max-w-xl overflow-y-auto bg-[#faf9f6] p-5 sm:p-7">
            <div className="flex items-center justify-between"><h2 className="font-editorial text-2xl">Your look</h2><button onClick={()=>setShopLookOpen(false)} aria-label="Close" className="grid h-10 w-10 place-items-center text-2xl">×</button></div>
            <div className="mt-5 divide-y divide-black/10">{selected.map((product)=><div key={product.id} className="flex items-center gap-3 py-3"><img src={product.image_url||product.image||""} alt="" className="h-16 w-14 object-contain"/><span className="min-w-0 flex-1"><span className="block truncate text-[10px] uppercase tracking-[.08em]">{product.name}</span><span className="mt-1 block text-xs text-stone-500">KES {Number(product.price).toLocaleString("en-KE")}</span></span><Link href={`/product/${product.slug}`} onClick={()=>setShopLookOpen(false)} className="text-[9px] uppercase tracking-[.12em] underline">View</Link></div>)}</div>
            <div className="mt-4 flex items-center justify-between border-t border-black/10 pt-4 text-sm"><span>Total</span><strong>KES {outfitTotal.toLocaleString("en-KE")}</strong></div>
            <p className="mt-3 text-[10px] leading-5 text-stone-500">This is a styling shortlist. No payment or order is created by this dialog; product details and checkout remain on LarkTribe.</p>
            <div className="mt-5 grid grid-cols-2 gap-2"><button onClick={()=>{setShopLookOpen(false);void saveOutfit();}} disabled={busy} className="h-12 border border-[#292927] text-[9px] uppercase tracking-[.12em] disabled:opacity-40">Save this outfit</button><button onClick={()=>setShopLookOpen(false)} className="h-12 bg-[#292927] text-[9px] uppercase tracking-[.16em] text-white">Continue styling</button></div>
          </div>
        </div>}
        <section className="space-y-3 border-t border-black/10 py-8">
          <details className="group border-b border-black/10 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-editorial text-2xl">The stylist <span className="text-lg transition group-open:rotate-45">＋</span></summary>
            <div className="grid gap-6 pt-6 lg:grid-cols-[.7fr_1.3fr]">
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                <input aria-label="Occasion" value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Occasion" className="border-b border-black/20 bg-transparent px-1 py-3 text-xs"/>
                <input aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="border-b border-black/20 bg-transparent px-1 py-3 text-xs"/>
                <input aria-label="Maximum price in KES" type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Max price · KES" className="border-b border-black/20 bg-transparent px-1 py-3 text-xs"/>
                <button onClick={getStyling} disabled={busy} className="bg-black px-5 py-3 text-[9px] uppercase tracking-[.18em] text-white disabled:opacity-50">Find my edit</button>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{suggestions.map((p) => <ProductTile key={p.id} product={p} selected={selected.some((x) => x.id === p.id)} onSelect={() => toggleProduct(p)} onWardrobe={() => addWardrobe(p)} saved={localFavorites.includes(Number(p.id))}/>)}</div>
            </div>
          </details>

          <details id="saved-wardrobe" className="group border-b border-black/10 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-editorial text-2xl">Your wardrobe <span className="text-lg transition group-open:rotate-45">＋</span></summary>
            <div className="pt-6">
              {(localFavoriteProducts.length>0 || (loggedIn && wardrobe.length>0)) ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                {localFavoriteProducts.map(product=><div key={"local-"+product.id}><ProductTile product={product} selected={selected.some(p=>p.id===product.id)} onSelect={()=>toggleProduct(product)} onWardrobe={()=>addWardrobe(product)} saved/><button onClick={()=>addWardrobe(product)} className="mt-2 text-[9px] uppercase tracking-[.16em] underline">Remove</button></div>)}
                {loggedIn && wardrobe.filter(entry=>!localFavorites.includes(entry.product_id)).map(entry=><div key={"account-"+entry.id}><ProductTile product={entry.product} selected={selected.some(p=>p.id===entry.product.id)} onSelect={()=>toggleProduct(entry.product)} onWardrobe={()=>addWardrobe(entry.product)} saved/><button onClick={()=>deleteWardrobe(entry.id)} className="mt-2 text-[9px] uppercase tracking-[.16em] underline">Remove</button></div>)}
              </div> : <p className="text-xs text-stone-500">No saved pieces yet.</p>}
            </div>
          </details>

          <details id="saved-outfits" className="group border-b border-black/10 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-editorial text-2xl">Saved looks <span className="text-lg transition group-open:rotate-45">＋</span></summary>
            <div className="pt-6">
              {!loggedIn && !localOutfitCards.length && <Link href="/login?next=%2Ffashion-studio" className="text-xs underline">Sign in to sync looks across devices</Link>}
              {(localOutfitCards.length>0 || (loggedIn && outfits.length>0)) ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {loggedIn && outfits.map((o) => <article key={"account-"+o.id} className="bg-white p-3"><h3 className="font-editorial text-xl">{o.name}</h3><button onClick={()=>{setSelected(o.products);setBuilderMobileTab("Style preview");document.getElementById("outfit-builder")?.scrollIntoView({behavior:"smooth"});}} className="mt-2 text-[9px] uppercase tracking-[.15em] underline">Wear look</button><div className="mt-3 grid grid-cols-3 gap-2">{o.products.slice(0,3).map((p) => <div key={p.id}>{p.image_url && <img src={p.image_url} alt={p.name} className="aspect-[3/4] w-full object-cover"/>}</div>)}</div>{o.share_token && <button onClick={() => navigator.clipboard.writeText(`${window.location.origin}/fashion-studio/outfits/shared/${o.share_token}`)} className="mt-3 text-[9px] uppercase tracking-[.15em] underline">Copy link</button>}<button onClick={() => deleteOutfit(o.id)} className="ml-4 mt-3 text-[9px] uppercase tracking-[.15em] underline">Remove</button></article>)}
                {localOutfitCards.map((o)=><article key={o.key} className="bg-white p-3"><h3 className="font-editorial text-xl">{o.name}</h3><p className="mt-1 text-[9px] text-stone-500">{new Date(o.saved_at).toLocaleDateString()}</p><button onClick={()=>{setSelected(o.products);setBuilderMobileTab("Style preview");document.getElementById("outfit-builder")?.scrollIntoView({behavior:"smooth"});}} className="mt-2 text-[9px] uppercase tracking-[.15em] underline">Wear look</button><div className="mt-3 grid grid-cols-3 gap-2">{o.products.slice(0,3).map((p)=><div key={p.id}>{p.image_url&&<img src={p.image_url} alt={p.name} className="aspect-[3/4] w-full object-cover"/>}</div>)}</div><button onClick={()=>{const remaining=localOutfits.filter(item=>item.saved_at!==o.saved_at);setLocalOutfits(remaining);window.localStorage.setItem("larktribe-studio-outfits",JSON.stringify(remaining));}} className="mt-3 text-[9px] uppercase tracking-[.15em] underline">Remove</button></article>)}
              </div> : <p className="text-xs text-stone-500">No saved looks yet.</p>}
            </div>
          </details>

          <details className="group border-b border-black/10 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between font-editorial text-2xl">Scan & discover <span className="text-lg transition group-open:rotate-45">＋</span></summary>
            <div className="grid gap-6 pt-6 lg:grid-cols-2">
              <div>
                <button onClick={scanning ? () => { setScanning(false); stopScanner(); } : startScanner} className="border border-black/30 px-5 py-3 text-[9px] uppercase tracking-[.16em]">{scanning ? "Close scanner" : "Open camera"}</button>
                <video ref={videoRef} muted playsInline className={`mt-4 max-h-64 w-full bg-black ${scanning ? "" : "hidden"}`}/>
                <form onSubmit={resolveQr} className="mt-4 flex gap-2"><input value={qrCode} onChange={(e) => setQrCode(e.target.value)} placeholder="QR code or product link" className="min-w-0 flex-1 border-b border-black/25 bg-transparent px-2 py-3 text-xs"/><button disabled={busy} className="bg-black px-5 text-[9px] uppercase tracking-[.16em] text-white">Find</button></form>
                {qrScene && <article className="mt-5 bg-white p-3"><h3 className="font-editorial text-xl">{qrScene.title}</h3>{qrScene.model_url && <ModelViewer glbUrl={qrScene.model_url} usdzUrl={qrScene.model_usdz_url || null} poster={qrScene.poster_url || null} alt={qrScene.title} autoplay className="mt-3 h-72 w-full bg-stone-50"/>}{qrScene.video_url && <video src={qrScene.video_url} poster={qrScene.poster_url || undefined} controls playsInline className="mt-3 max-h-80 w-full bg-black"/>}</article>}
                {qrProduct && <div className="mt-4 flex items-center gap-4 bg-white p-3">{qrProduct.image_url && <img src={qrProduct.image_url} alt={qrProduct.name} className="h-24 w-20 object-cover"/>}<div><p className="text-sm">{qrProduct.name}</p><Link href={`/product/${qrProduct.slug}`} className="mt-2 inline-block text-xs underline">View 3D / AR</Link></div></div>}
              </div>
              <div className="space-y-5">{scenes.map((scene) => <article key={scene.id} className="bg-white p-3"><h3 className="font-editorial text-xl">{scene.title}</h3>{scene.model_url && <ModelViewer glbUrl={scene.model_url} usdzUrl={scene.model_usdz_url || null} poster={scene.poster_url || null} alt={scene.title} className="mt-3 h-72 w-full bg-stone-50"/>}{scene.video_url && <video src={scene.video_url} poster={scene.poster_url || undefined} controls playsInline className="mt-3 max-h-80 w-full bg-black"/>}{scene.marker_code && <div className="mt-3 flex gap-4"><a href={features.arSceneQrUrl(scene.slug)} download={`${scene.slug}-qr.svg`} className="text-[9px] uppercase tracking-[.15em] underline">QR</a><button onClick={() => navigator.clipboard.writeText(`LARKTRIBE-AR:${scene.marker_code}`)} className="text-[9px] uppercase tracking-[.15em] underline">Copy code</button></div>}{scene.product_slug && <Link href={`/product/${scene.product_slug}`} className="mt-3 inline-block text-[9px] uppercase tracking-[.15em] underline">{scene.cta_label}</Link>}</article>)}</div>
            </div>
          </details>
        </section>
<style jsx>{`@keyframes garment-drop { 0% { opacity:0; transform:translateY(-72px) rotate(-5deg) scale(1.12); filter:blur(5px); } 45% { opacity:0; transform:translateY(-16px) rotate(-2deg) scale(1.04); filter:blur(3px); } 72% { opacity:.8; transform:translateY(4px) rotate(1deg) scale(1.02); filter:blur(0); } 100% { opacity:1; transform:translateY(0) rotate(0) scale(1); filter:blur(0); } } .garment-drop { animation:garment-drop 480ms cubic-bezier(.16,1,.3,1) both; } @media(prefers-reduced-motion:reduce){.garment-drop{animation:none;}}`}</style>
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 py-6 text-[9px] uppercase tracking-[.15em] text-stone-500"><span>LarkTribe Studio</span><button onClick={()=>setAboutOpen(true)} className="text-black underline">About this studio</button><span>Visual preview · Not a fit guarantee</span><Link href="/shop" className="text-black underline">Shop</Link></footer>
      </div>
    </main>
  );
}

function ProductTile({ product, selected, onSelect, onWardrobe, onDragState, onDrop, saved = false }: { product: ProductListItem; selected: boolean; onSelect: () => void; onWardrobe: () => void; onDragState?: (active: boolean, point?: { x: number; y: number }) => void; onDrop?: (product: ProductListItem) => void; saved?: boolean }) {
  const pointer = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [dragPoint, setDragPoint] = useState({ x: 0, y: 0 });
  const onPointerDown = (event: React.PointerEvent<HTMLImageElement>) => {
    if (event.button !== 0) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLImageElement>) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    if (start.dragging) { setDragPoint({ x: event.clientX, y: event.clientY }); onDragState?.(true,{x:event.clientX,y:event.clientY}); }
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8 && !start.dragging) {
      start.dragging = true;
      setDragging(true);
      setDragPoint({ x: event.clientX, y: event.clientY });
      onDragState?.(true,{x:event.clientX,y:event.clientY});
    }
  };
  const onPointerUp = (event: React.PointerEvent<HTMLImageElement>) => {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    if (start.dragging) {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (target?.closest("[data-outfit-dropzone]") && !selected) { if (onDrop) onDrop(product); else onSelect(); }
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 0);
    }
    pointer.current = null;
    setDragging(false);
    onDragState?.(false);
  };
  return <article className={`group min-w-0 transition-opacity ${dragging ? "cursor-grabbing opacity-45" : "cursor-grab"}`}>
    <div className="relative overflow-hidden bg-[#e8e3da]">
      <Link href={`/product/${product.slug}`} className="block">
        {product.image_url ? <img
          src={product.image_url}
          alt={product.name}
          loading="lazy"
          draggable={false}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { pointer.current = null; setDragging(false); onDragState?.(false); }}
          onClick={(event) => {
            if (suppressClick.current) {
              event.preventDefault();
              event.stopPropagation();
              suppressClick.current = false;
            }
          }}
          style={{ touchAction: "none" }}
          className="aspect-[3/4] w-full select-none object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
        /> : <div className="aspect-[3/4]" />}
      </Link>
      <button onClick={onSelect} aria-label={selected ? "Remove from look" : "Add to look"} className={`absolute bottom-3 right-3 grid h-10 w-10 place-items-center rounded-full text-xl shadow-sm transition ${selected ? "bg-black text-white" : "bg-[#f5f2ec] text-black hover:bg-black hover:text-white"}`}>{selected ? "✓" : "+"}</button>
      <button onClick={onWardrobe} aria-label={saved?"Remove from saved pieces":"Save to wardrobe"} aria-pressed={saved} className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[#f5f2ec]/90 text-base backdrop-blur-sm transition hover:bg-white ${saved?"text-rose-600":"text-[#292927]"}`}>{saved?"♥":"♡"}</button>
    </div>
    <div className="flex items-start justify-between gap-2 pt-2"><p className="line-clamp-1 text-[9px] uppercase tracking-[.1em]">{product.name}</p><p className="shrink-0 text-[10px] text-stone-600">KES {product.price}</p></div>
    {dragging && <img src={product.image_url || ""} alt="" aria-hidden="true" className="pointer-events-none fixed z-[9999] h-28 w-20 -translate-x-1/2 -translate-y-1/2 rotate-3 object-contain drop-shadow-2xl" style={{ left: dragPoint.x, top: dragPoint.y }} />}
  </article>;
}

