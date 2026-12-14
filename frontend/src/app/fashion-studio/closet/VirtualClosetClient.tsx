"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { ProductListItem } from "@/lib/types";

type Shelf = "Tops" | "Bottoms" | "Shoes" | "Accessories";
type OwnItem = { id: string; name: string; shelf: Shelf; dataUrl: string };
type Piece = { id: string; name: string; shelf: Shelf; image: string; own?: boolean; productId?: number };

const shelves: Shelf[] = ["Tops", "Bottoms", "Shoes", "Accessories"];
const DB_NAME = "larktribe-virtual-closet";
const STORE = "own-clothes";

function openClosetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function readOwnItems(): Promise<OwnItem[]> {
  const db = await openClosetDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    request.onsuccess = () => { db.close(); resolve(request.result as OwnItem[]); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function writeOwnItem(item: OwnItem) {
  const db = await openClosetDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
async function deleteOwnItem(id: string) {
  const db = await openClosetDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
const imageOf = (p: ProductListItem) => p.image_url || p.image || p.images?.[0]?.image || "";
function shelfFor(p: ProductListItem): Shelf {
  const value = [p.category_name, p.name].join(" ").toLowerCase();
  if (/shoe|sneaker|sandal|boot|heel|loafer|footwear/.test(value)) return "Shoes";
  if (/bag|belt|hat|cap|scarf|jewel|watch|accessor|sunglass/.test(value)) return "Accessories";
  if (/trouser|pant|jean|short|skirt|legging|bottom/.test(value)) return "Bottoms";
  return "Tops";
}

export default function VirtualClosetClient() {
  const [mode, setMode] = useState<"sample" | "own" | "mix" | null>(null);
  const [products, setProducts] = useState<ProductListItem[]>([]);
  const [ownItems, setOwnItems] = useState<OwnItem[]>([]);
  const [selected, setSelected] = useState<Piece[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [names, setNames] = useState<Record<Shelf, string>>({ Tops: "", Bottoms: "", Shoes: "", Accessories: "" });
  const [activeShelf, setActiveShelf] = useState<Shelf>("Tops");
  const [savedLooks, setSavedLooks] = useState<{id:string;name:string;pieces:Piece[]}[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadShelf, setUploadShelf] = useState<Shelf>("Tops");

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.products({ page_size: "100", ordering: "-created_at" }),
      readOwnItems().catch(() => [] as OwnItem[]),
    ]).then(([page, own]) => {
      if (!alive) return;
      setProducts(page.results || []);
      setOwnItems(own);
      setBusy(false);
    }).catch(() => { if (alive) { setMessage("The sample wardrobe could not load. You can still add your own clothes."); setBusy(false); } });
    return () => { alive = false; };
  }, []);

  const sampleByShelf = useMemo(() => {
    const map: Record<Shelf, ProductListItem[]> = { Tops: [], Bottoms: [], Shoes: [], Accessories: [] };
    products.forEach((p) => { if (imageOf(p)) map[shelfFor(p)].push(p); });
    return map;
  }, [products]);

  const addProduct = (p: ProductListItem) => {
    const item: Piece = { id: "product-" + p.id, name: p.name, shelf: shelfFor(p), image: imageOf(p), productId: Number(p.id) };
    setSelected((old) => old.some((x) => x.id === item.id) ? old : [...old, item]);
  };
  const addOwn = (item: OwnItem) => {
    const piece: Piece = { id: "own-" + item.id, name: item.name, shelf: item.shelf, image: item.dataUrl, own: true };
    setSelected((old) => old.some((x) => x.id === piece.id) ? old : [...old, piece]);
  };
  const upload = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("Choose an image file."); return; }
    if (file.size > 8 * 1024 * 1024) { setMessage("Please choose an image under 8 MB."); return; }
    const reader = new FileReader();
    reader.onload = async () => {
      const item: OwnItem = { id: crypto.randomUUID(), name: names[uploadShelf].trim() || file.name.replace(/\.[^.]+$/, ""), shelf: uploadShelf, dataUrl: String(reader.result) };
      try {
        await writeOwnItem(item);
        setOwnItems((old) => [item, ...old]);
        setNames((old) => ({ ...old, [uploadShelf]: "" }));
        setMessage("Added to your personal wardrobe on this device.");
      } catch { setMessage("Could not save this photo. Try a smaller image."); }
    };
    reader.readAsDataURL(file);
  };
  const removeOwn = async (id: string) => {
    await deleteOwnItem(id);
    setOwnItems((old) => old.filter((x) => x.id !== id));
    setSelected((old) => old.filter((x) => x.id !== "own-" + id));
  };
  const saveLook = () => {
    if (!selected.length) { setMessage("Choose a few pieces first."); return; }
    const name = window.prompt("Name this outfit", "My outfit");
    if (!name) return;
    setSavedLooks((old) => [{ id: crypto.randomUUID(), name, pieces: selected }, ...old]);
    setMessage("Outfit saved in this browser.");
  };

  const showSample = mode === "sample" || mode === "mix";
  const showOwn = mode === "own" || mode === "mix";
  const ownByShelf = (shelf: Shelf) => ownItems.filter((x) => x.shelf === shelf);
  const selectedCount = selected.length;

  return <main className="min-h-screen bg-[#faf9f6] text-[#201d19]">
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-5 md:px-10">
        <Link href="/fashion-studio" className="text-[10px] tracking-[.22em] text-stone-500">← FASHION STUDIO</Link>
        <p className="text-[10px] tracking-[.22em]">LARKTRIBE / YOUR CLOSET</p>
      </div>
      <div className="mx-auto max-w-[1500px] px-5 pb-10 pt-5 md:px-10 md:pb-14">
        <p className="text-[9px] tracking-[.3em] text-[#9a5946]">A LITTLE SPACE FOR YOUR STYLE</p>
        <h1 className="mt-3 max-w-3xl font-serif text-5xl leading-[.98] tracking-[-.04em] md:text-7xl">Your wardrobe,<br/><i>your combinations.</i></h1>
        <p className="mt-5 max-w-xl text-sm leading-6 text-stone-500">A personal virtual closet, not a shop. Browse the sample pieces, add clothes from your own camera roll, and build looks from everything on your shelves.</p>
      </div>
    </header>

    {mode === null && <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4">
      <div className="w-full max-w-2xl bg-white p-7 shadow-2xl md:p-10">
        <p className="text-[9px] tracking-[.25em] text-[#9a5946]">WELCOME TO YOUR CLOSET</p>
        <h2 className="mt-4 font-serif text-4xl md:text-5xl">How would you like to begin?</h2>
        <p className="mt-3 text-sm text-stone-500">Would you like the sample wardrobe, your own photos and clothes, or a mix?</p>
        <div className="mt-7 grid gap-3 md:grid-cols-3">
          {([{id:"sample",title:"Sample wardrobe",desc:"Start with pieces from LarkTribe."},{id:"own",title:"My own clothes",desc:"Build shelves from your photos."},{id:"mix",title:"A mix of both",desc:"Combine sample and personal pieces."}] as const).map((option) =>
            <button key={option.id} onClick={() => setMode(option.id)} className="border border-stone-200 p-5 text-left transition hover:border-black hover:bg-[#f7f4ef]">
              <span className="block font-serif text-2xl">{option.title}</span><span className="mt-3 block text-xs leading-5 text-stone-500">{option.desc}</span><span className="mt-6 block text-[9px] tracking-[.18em]">CHOOSE ↗</span>
            </button>
          )}
        </div>
      </div>
    </div>}

    <div className="mx-auto grid max-w-[1500px] gap-8 px-5 py-8 md:px-10 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-[9px] tracking-[.24em] text-[#9a5946]">FOUR INDEPENDENT SHELVES</p><h2 className="mt-2 font-serif text-3xl md:text-4xl">The wardrobe</h2></div>
          <button onClick={() => setMode(null)} className="border border-stone-300 px-4 py-2 text-[9px] tracking-[.16em] hover:border-black">CHANGE WARDROBE</button>
        </div>
        <div className="space-y-7">
          {shelves.map((shelf, index) => {
            const items = showSample ? sampleByShelf[shelf] : [];
            const personal = showOwn ? ownByShelf(shelf) : [];
            return <section key={shelf} className="overflow-hidden border border-stone-200 bg-white">
              <div className="flex items-center justify-between border-b border-stone-100 px-4 py-4 md:px-5">
                <div><span className="mr-3 text-[9px] text-stone-300">0{index+1}</span><h3 className="inline font-serif text-2xl">{shelf}</h3><span className="ml-3 text-[9px] text-stone-400">{items.length + personal.length} PIECES</span></div>
                <button onClick={() => { setUploadShelf(shelf); setActiveShelf(shelf); fileInput.current?.click(); }} className="text-[9px] tracking-[.15em] underline underline-offset-4">+ ADD YOURS</button>
              </div>
              <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 py-4 [scrollbar-width:thin] md:px-5">
                {personal.map((item) => <article key={item.id} className="w-[132px] shrink-0 snap-start md:w-[158px]">
                  <button onClick={() => addOwn(item)} className="group relative block aspect-[3/4] w-full overflow-hidden bg-[#f3f0eb]"><img src={item.dataUrl} alt={item.name} className="h-full w-full object-contain p-2 transition group-hover:scale-[1.04]"/><span className="absolute bottom-2 left-2 bg-white/90 px-2 py-1 text-[8px]">YOUR PHOTO</span></button>
                  <div className="flex items-start justify-between gap-1 pt-2"><p className="line-clamp-2 text-[11px]">{item.name}</p><button onClick={() => void removeOwn(item.id)} aria-label={"Remove "+item.name} className="text-stone-400 hover:text-red-700">×</button></div>
                  <button onClick={() => addOwn(item)} className="mt-2 w-full border border-stone-300 py-2 text-[8px] tracking-widest hover:bg-black hover:text-white">ADD TO LOOK</button>
                </article>)}
                {items.map((p) => <article key={p.id} className="w-[132px] shrink-0 snap-start md:w-[158px]">
                  <button onClick={() => addProduct(p)} className="group block aspect-[3/4] w-full overflow-hidden bg-[#f3f0eb]"><img src={imageOf(p)} alt={p.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-[1.04]"/></button>
                  <p className="mt-2 line-clamp-2 min-h-8 text-[11px]">{p.name}</p>
                  <button onClick={() => addProduct(p)} className="mt-2 w-full border border-stone-300 py-2 text-[8px] tracking-widest hover:bg-black hover:text-white">ADD TO LOOK</button>
                </article>)}
                {!busy && items.length + personal.length === 0 && <div className="grid min-h-[180px] min-w-[220px] place-items-center bg-[#f7f5f1] px-5 text-center"><div><p className="font-serif text-xl">An empty shelf</p><p className="mt-2 text-xs text-stone-500">Add a photo of your {shelf.toLowerCase()} to begin.</p><button onClick={() => { setUploadShelf(shelf); fileInput.current?.click(); }} className="mt-3 text-[9px] tracking-widest underline">ADD A PHOTO</button></div></div>}
                {busy && <p className="py-16 text-xs text-stone-400">Loading sample pieces…</p>}
              </div>
            </section>;
          })}
        </div>
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files?.[0])}/>
        <div className="mt-8 flex flex-wrap gap-3">
          <button onClick={() => setMode("sample")} className={"border px-4 py-2 text-[9px] tracking-widest "+(mode==="sample"?"border-black bg-black text-white":"border-stone-300")}>SAMPLE</button>
          <button onClick={() => setMode("own")} className={"border px-4 py-2 text-[9px] tracking-widest "+(mode==="own"?"border-black bg-black text-white":"border-stone-300")}>MY CLOTHES</button>
          <button onClick={() => setMode("mix")} className={"border px-4 py-2 text-[9px] tracking-widest "+(mode==="mix"?"border-black bg-black text-white":"border-stone-300")}>MIX BOTH</button>
        </div>
      </section>

      <aside className="h-fit border border-stone-200 bg-white lg:sticky lg:top-6">
        <div className="border-b border-stone-100 p-5"><p className="text-[9px] tracking-[.22em] text-[#9a5946]">YOUR OUTFIT</p><h2 className="mt-2 font-serif text-3xl">The look board</h2><p className="mt-2 text-xs text-stone-500">{selectedCount} pieces selected</p></div>
        <div className="grid grid-cols-2 gap-2 p-4">
          {selected.map((piece) => <div key={piece.id} className="relative aspect-[3/4] bg-[#f3f0eb]"><img src={piece.image} alt={piece.name} className="h-full w-full object-contain p-2"/><button onClick={() => setSelected((old) => old.filter((x) => x.id !== piece.id))} aria-label={"Remove "+piece.name} className="absolute right-1 top-1 grid h-7 w-7 place-items-center bg-white">×</button><span className="absolute bottom-1 left-1 bg-white/90 px-2 py-1 text-[8px]">{piece.shelf.toUpperCase()}</span></div>)}
          {selected.length===0 && <div className="col-span-2 grid min-h-[230px] place-items-center border border-dashed border-stone-300 p-5 text-center"><div><span className="font-serif text-5xl text-stone-300">+</span><p className="mt-3 text-xs text-stone-500">Choose pieces from any shelf to create a combination.</p></div></div>}
        </div>
        <div className="grid grid-cols-2 gap-2 px-4 pb-4"><button onClick={() => setSelected([])} className="border border-stone-300 py-3 text-[9px] tracking-widest">CLEAR LOOK</button><button onClick={saveLook} disabled={!selected.length} className="bg-black py-3 text-[9px] tracking-widest text-white disabled:opacity-40">SAVE OUTFIT</button></div>
        {savedLooks.length>0 && <div className="border-t border-stone-100 p-4"><p className="mb-3 text-[9px] tracking-widest">SAVED IN THIS BROWSER</p>{savedLooks.map((look) => <button key={look.id} onClick={() => setSelected(look.pieces)} className="flex w-full justify-between border-t border-stone-100 py-3 text-left text-xs"><span>{look.name}</span><span className="text-stone-400">{look.pieces.length} pieces ↗</span></button>)}</div>}
        {message && <p role="status" className="border-t border-stone-100 bg-[#f7f4ef] px-4 py-3 text-xs text-stone-600">{message}</p>}
      </aside>
    </div>
    <footer className="border-t border-stone-200 bg-white px-5 py-6 text-center text-[9px] tracking-[.18em] text-stone-400">YOUR CLOSET · YOUR STYLE · LARKTRIBE</footer>
  </main>;
}
