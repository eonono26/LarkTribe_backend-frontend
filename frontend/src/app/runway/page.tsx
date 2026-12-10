"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { api, mediaUrl } from "@/lib/api";
import { useCart } from "@/lib/cart-context";
import type { ProductDetail, ProductListItem } from "@/lib/types";
import type { RunwayCollection } from "@/lib/api";


const DEPTH_X = [1.2,.744,.496,.346,.235,.15,.085];
const DEPTH_FEET = [1.14,.89,.777,.704,.651,.616,.59];
const DEPTH_HEIGHT = [1.18,.832,.574,.436,.334,.258,.19];
const DEPTH_BLUR = [0,0,1.5,4,8,12,17];
const DEPTH_OPACITY = [1,1,1,1,.86,.5,0];
const wrap = (value:number, length:number) => ((value % length) + length) % length;
const sampleDepth = (values:number[], depth:number) => { const point=Math.max(0,Math.min(6,depth+1)); const lo=Math.floor(point); const hi=Math.min(6,lo+1); return values[lo]+(values[hi]-values[lo])*(point-lo); };
const LOOK_NAMES=["Look 01","Look 02","Look 03","Look 04","Look 05","Look 06"];
const LOOK_PINS=[
  [{left:"47%",top:"27%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}],
  [{left:"50%",top:"28%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}],
  [{left:"50%",top:"28%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}],
  [{left:"50%",top:"28%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}],
  [{left:"50%",top:"28%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}],
  [{left:"50%",top:"28%"},{left:"48%",top:"58%"},{left:"45%",top:"88%"}]
];

const money = (value: string | number) => new Intl.NumberFormat("en-KE",{style:"currency",currency:"KES",maximumFractionDigits:0}).format(Number(value)||0);
const photo = (p: ProductListItem) => { const value = p.image_url || p.image || p.images?.[0]?.image || ""; return value && !/^https?:/.test(value) ? mediaUrl(value) : value; };
const productSlot = (product:ProductListItem) => {
  const value=(product.category_name+" "+product.name).toLowerCase();
  if(/shoe|sneaker|boot|sandal|heel|loafer/.test(value))return "shoes";
  if(/bag|purse|handbag|backpack/.test(value))return "bags";
  if(/trouser|pant|jean|short|skirt|legging/.test(value))return "bottoms";
  return "tops";
};

type Tab = "lookbook" | "try" | "outerwear";

const LOOKBOOK_MODEL_ASSETS = Array.from({length:6},(_,index)=>`/images/runway/lookbook/look-${String(index+1).padStart(2,"0")}.webp`);
const TRY_LOOK_MODEL_ASSETS = Array.from({length:6},(_,index)=>`/images/runway/try-the-look/look-${String(index+1).padStart(2,"0")}.webp`);
const OUTERWEAR_MODEL_ASSETS = Array.from({length:4},(_,index)=>`/images/runway/outerwear/coat-${String(index+1).padStart(2,"0")}.webp`);
const outerwearModelPhoto = (index:number) => OUTERWEAR_MODEL_ASSETS[wrap(index,OUTERWEAR_MODEL_ASSETS.length)];

function ModelAssetSlot({label,src,showLabel=true}:{label:string;src?:string;showLabel?:boolean}) {
  const [failed,setFailed]=useState(false);
  return <span className="pointer-events-none absolute inset-0 grid place-items-end bg-[linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.48))]">
    {src && !failed ? <img src={src} alt={label} loading="lazy" decoding="async" onError={()=>setFailed(true)} className="absolute inset-0 h-full w-full object-contain"/> : <span className="relative mb-[3%] block h-[78%] w-[48%]">
      <span className="absolute left-1/2 top-0 h-[13%] w-[17%] -translate-x-1/2 rounded-full bg-[#c9cdd0]"/>
      <span className="absolute left-1/2 top-[12%] h-[43%] w-[44%] -translate-x-1/2 rounded-[42%_42%_18%_18%] bg-[#c9cdd0]"/>
      <span className="absolute left-[12%] top-[15%] h-[39%] w-[15%] rotate-[9deg] rounded-full bg-[#c9cdd0]"/>
      <span className="absolute right-[12%] top-[15%] h-[39%] w-[15%] -rotate-[9deg] rounded-full bg-[#c9cdd0]"/>
      <span className="absolute left-[30%] top-[52%] h-[44%] w-[17%] rounded-b-full bg-[#c9cdd0]"/>
      <span className="absolute right-[30%] top-[52%] h-[44%] w-[17%] rounded-b-full bg-[#c9cdd0]"/>
    </span>}
    {showLabel && <span className="absolute bottom-2 left-0 right-0 text-center text-[7px] uppercase tracking-[.16em] text-[#777e84]">{label}</span>}
  </span>;
}

export default function RunwayPage({ heroOnly = false }: { heroOnly?: boolean }) {
  const [products,setProducts] = useState<ProductListItem[]>([]);
  const [lookAspect,setLookAspect] = useState<number[]>([]);
  const [runwayReady,setRunwayReady] = useState(false);
  const [stageSize,setStageSize] = useState({width:0,height:0,mobile:false});
  const [railHeight,setRailHeight] = useState(0);
  const [runwayCollections,setRunwayCollections] = useState<RunwayCollection[]>([]);
  const [runwayCategory,setRunwayCategory] = useState<"baby_boy"|"baby_girl"|"kids_boys"|"kids_girls"|"women"|"men">("women");
  const [selectedCollectionId,setSelectedCollectionId] = useState<number|null>(null);
  const [loading,setLoading] = useState(true);
  const [active,setActive] = useState(0);
  const [position,setPosition] = useState(0);
  const positionRef = useRef(0);
  const targetRef = useRef(0);
  const animationRef = useRef<number|null>(null);
  const kickAnimationRef = useRef<()=>void>(()=>{});
  const [tab,setTab] = useState<Tab>("lookbook");
  const [playing,setPlaying] = useState(true);
  const [runwayHover,setRunwayHover] = useState(false);
  const [detail,setDetail] = useState<ProductDetail|null>(null);
  const [size,setSize] = useState("M");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [bundleQueue,setBundleQueue] = useState<ProductListItem[]>([]);
  const [savedRail,setSavedRail] = useState<string[]>([]);
  const [hotPiece,setHotPiece] = useState<number | null>(null);
  const [lookPopup,setLookPopup] = useState(false);
  const [collectionsOpen,setCollectionsOpen] = useState(false);
  const [aboutOpen,setAboutOpen] = useState(false);
  const [outerIndex,setOuterIndex] = useState(0);
  const outerIndexRef = useRef(0);
  const outerQueuedIndexRef = useRef<number|null>(null);
  const [outerHover,setOuterHover] = useState(false);
  const [outerPreviousIndex,setOuterPreviousIndex] = useState<number|null>(null);
  const outerTransitionTimerRef = useRef<number|null>(null);
  const outerHoldUntilRef = useRef(0);
  const outerDragRef = useRef<{x:number;y:number}|null>(null);
  const tryDragRef = useRef<{x:number;y:number;pointer:number}|null>(null);
  const tryCursorRef = useRef<HTMLDivElement>(null);
  const tryWheelLockRef = useRef(0);
  const outerWheelRef = useRef({accumulator:0,direction:0,lastAt:0,lastStep:0});
  const stageRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef({x:0,y:0,cx:0,cy:0,visible:false,dragging:false,unit:1});
  const cursorStartRef = useRef<()=>void>(()=>{});
  const outerStageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{x:number;start:number;pointer:number}|null>(null);
  const wheelTargetRef = useRef(0);
  const wheelTimerRef = useRef<number | null>(null);
  const {addItem,openDrawer,itemCount} = useCart();

  useEffect(()=>{
    let live=true;
    api.runwayCollections().then((items)=>{if(live){const available=items||[];setRunwayCollections(available);const params=new URLSearchParams(window.location.search);const requestedCategory=params.get("category");const validCategory=requestedCategory==="baby_boy"||requestedCategory==="baby_girl"||requestedCategory==="kids_boys"||requestedCategory==="kids_girls"||requestedCategory==="women"||requestedCategory==="men";const requestedCollection=params.get("collection");const matchedCollection=available.find((item)=>item.slug===requestedCollection);const hasRunwayContent=(item:RunwayCollection)=>Boolean(item.looks?.some((look)=>Boolean(look.image_url))||item.products?.length);const firstWithLooks=available.find(hasRunwayContent)||available[0];const initialCollection=matchedCollection||(validCategory?available.find((item)=>item.category===requestedCategory&&hasRunwayContent(item)):null)||firstWithLooks;if(initialCollection){setRunwayCategory(initialCollection.category);setSelectedCollectionId(initialCollection.id);}else if(validCategory){setRunwayCategory(requestedCategory);}}}).catch(()=>{});
    api.products({page_size:"48",ordering:"-created_at"}).then((productData)=>{
      if(live) setProducts((productData.results||[]).filter(p=>photo(p)));
    }).catch(()=>{if(live)setNotice("The collection could not load. Please try again.");})
      .finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[]);

  useEffect(()=>{
    let raf=0;
    const tick=()=>{
      const cursor=cursorRef.current;
      if(!cursor.visible){if(ringRef.current)ringRef.current.style.opacity="0";raf=0;return;}
      cursor.unit=Math.min((stageRef.current?.clientWidth||1600)/1600,(stageRef.current?.clientHeight||900)/900)||1;
      cursor.cx+=(cursor.x-cursor.cx)*.32;cursor.cy+=(cursor.y-cursor.cy)*.32;
      const ring=ringRef.current;
      if(ring){ring.style.opacity="1";ring.style.width=cursor.dragging?(84*cursor.unit)+"px":(46*cursor.unit)+"px";ring.style.height=cursor.dragging?(34*cursor.unit)+"px":(46*cursor.unit)+"px";ring.style.margin=cursor.dragging?(-17*cursor.unit)+"px 0 0 "+(-42*cursor.unit)+"px":(-23*cursor.unit)+"px 0 0 "+(-23*cursor.unit)+"px";ring.style.transform="translate3d("+cursor.cx.toFixed(1)+"px,"+cursor.cy.toFixed(1)+"px,0)";}
      raf=window.requestAnimationFrame(tick);
    };
    cursorStartRef.current=()=>{if(!raf)raf=window.requestAnimationFrame(tick);};
    return ()=>{window.cancelAnimationFrame(raf);cursorStartRef.current=()=>{};};
  },[]);

  useEffect(()=>{
    const stage=stageRef.current;
    const rail=railRef.current;
    if(!stage || !rail)return;
    const measure=()=>setStageSize({width:stage.clientWidth,height:stage.clientHeight,mobile:window.innerWidth<=820});
    const measureRail=()=>setRailHeight(rail.clientHeight);
    const observer=new ResizeObserver(()=>{measure();measureRail();});
    observer.observe(stage);observer.observe(rail);measure();measureRail();
    return ()=>observer.disconnect();
  },[]);

  useEffect(()=>{
    const syncTabFromHash=()=>{
      if(window.location.hash==="#outerwear") setTab("outerwear");
      else if(window.location.hash==="#try-the-look") setTab("try");
    };
    syncTabFromHash();
    window.addEventListener("hashchange",syncTabFromHash);
    return ()=>window.removeEventListener("hashchange",syncTabFromHash);
  },[]);

  useEffect(()=>{
    const id=window.location.hash.slice(1);
    if((id==="outerwear"&&tab==="outerwear")||(id==="try-the-look"&&tab==="try")){
      const frame=window.requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView({block:"start",behavior:"instant"}));
      return ()=>window.cancelAnimationFrame(frame);
    }
  },[tab,loading,runwayCollections.length]);

  const availableRunwayCategories = [
    { value:"baby_boy", label:"Baby Boy" }, { value:"baby_girl", label:"Baby Girl" },
    { value:"kids_boys", label:"Kids Boys" }, { value:"kids_girls", label:"Kids Girls" },
    { value:"women", label:"Women" }, { value:"men", label:"Men" },
  ].filter((category)=>runwayCollections.some((collection)=>collection.category===category.value));
  const categoryCollections = runwayCollections.filter((item)=>item.category===runwayCategory);
  const activeCollection = categoryCollections.find((item)=>item.id===selectedCollectionId) || categoryCollections[0] || runwayCollections[0] || null;
  const manualManagedLooks = activeCollection?.looks || [];
  const linkedProductIds = new Set(manualManagedLooks.flatMap((look) => look.products.map((product) => product.id)));
  const productManagedLooks = (activeCollection?.products || [])
    .filter((product) => !linkedProductIds.has(product.id) && Boolean(photo(product)))
    .map((product, index) => ({
      id: -product.id,
      title: product.name,
      image_url: photo(product),
      alt_text: product.name,
      sort_order: 100000 + index,
      products: [product],
      pin_positions: [],
    }));
  const managedLooks = [...manualManagedLooks, ...productManagedLooks];
  const useManagedRunway = runwayCollections.length > 0;
  const looks = useMemo(()=>{
    if(useManagedRunway) return managedLooks.map((look)=>look.products||[]);
    const tops=products.filter(p=>productSlot(p)==="tops");
    const bottoms=products.filter(p=>productSlot(p)==="bottoms");
    const shoes=products.filter(p=>productSlot(p)==="shoes");
    const bags=products.filter(p=>productSlot(p)==="bags");
    return Array.from({length:6},(_,i)=>{
      const styled=[tops[i%Math.max(tops.length,1)],bottoms[i%Math.max(bottoms.length,1)],(shoes.length?shoes:bags)[i%Math.max((shoes.length?shoes:bags).length,1)]].filter((p):p is ProductListItem=>Boolean(p));
      if(styled.length===3)return styled;
      return products.slice(i*3,i*3+3);
    });
  },[managedLooks,products,useManagedRunway]);
  const runwayCount = Math.max(looks.length,1);
  const activeLook = looks[wrap(active,runwayCount)] || [];
  const depthRailProducts = (useManagedRunway ? looks.flat() : products).filter((product,index,array)=>array.findIndex(item=>item.id===product.id)===index).slice(0,2);
  const runwayImage = (value:string | null | undefined) => value ? mediaUrl(value) : "";
  const positionIndex = Math.floor(position);
  const frontSlot = wrap(positionIndex, 6);
  const lookPhotos = Array.from({length:6},(_,i)=>{
    if (!useManagedRunway || !managedLooks.length) return LOOKBOOK_MODEL_ASSETS[i];
    const distance = wrap(i - frontSlot, 6);
    const item = managedLooks[wrap(positionIndex + distance, managedLooks.length)];
    return runwayImage(item?.image_url) || LOOKBOOK_MODEL_ASSETS[i];
  });
  const tryLookPhotos = useManagedRunway && managedLooks.length
    ? managedLooks.map((look) => runwayImage(look.image_url) || "")
    : TRY_LOOK_MODEL_ASSETS;
  const lookNames = useManagedRunway ? managedLooks.map((look,i)=>look.title||("Look "+String(i+1).padStart(2,"0"))) : LOOK_NAMES;
  const activeLookImage = tryLookPhotos[wrap(active,Math.max(tryLookPhotos.length,1))] || "";
  const activeLookTitle = lookNames[wrap(active,Math.max(lookNames.length,1))] || "Runway look";
  const runwayAssetKey=lookPhotos.join("|")+"::"+tryLookPhotos.slice(active,active+6).join("|")+"::"+depthRailProducts.map(product=>photo(product)).join("|");

  useEffect(()=>{
    let live=true;
    setRunwayReady(false);
    const urls=runwayAssetKey.split("::").flatMap(part=>part.split("|")).filter(Boolean);
    Promise.all(urls.map(url=>new Promise<void>(resolve=>{const image=new Image();image.onload=()=>resolve();image.onerror=()=>resolve();image.src=url;}))).then(()=>document.fonts?.ready).then(()=>{if(live)setRunwayReady(true);});
    return ()=>{live=false;};
  },[runwayAssetKey]);

  const pinStyle = (productId: number, index: number) => {
    const saved = managedLooks[wrap(active,Math.max(managedLooks.length,1))]?.pin_positions?.find((pin)=>pin.product_id===productId);
    if(saved)return {left:String(saved.x)+"%",top:String(saved.y)+"%"};
    const defaults = LOOK_PINS[wrap(active,6)] || LOOK_PINS[0];
    return defaults[index] || defaults[0];
  };
  const outerwear = useMemo(()=>products.filter(p=>/coat|jacket|blazer|cardigan|outerwear|trench|hoodie/i.test(p.category_name+" "+p.name)).slice(0,4),[products]);
  const outerProduct = outerwear[outerIndex] || null;
  const outerPreviousProduct = outerPreviousIndex===null ? null : outerwear[outerPreviousIndex] || null;
  const changeOuter = useCallback((index:number,userInput=true)=>{
    const next=wrap(index,Math.max(outerwear.length,1));
    if(userInput)outerHoldUntilRef.current=Date.now()+6000;
    if(outerTransitionTimerRef.current!==null){outerQueuedIndexRef.current=next;return;}
    const current=outerIndexRef.current;
    if(next===current)return;
    outerIndexRef.current=next;
    setOuterPreviousIndex(current);
    setOuterIndex(next);
    const finish=()=>{
      outerTransitionTimerRef.current=null;
      setOuterPreviousIndex(null);
      const queued=outerQueuedIndexRef.current;
      outerQueuedIndexRef.current=null;
      if(queued!==null && queued!==outerIndexRef.current){
        const previous=outerIndexRef.current;
        outerIndexRef.current=queued;
        setOuterPreviousIndex(previous);
        setOuterIndex(queued);
        outerTransitionTimerRef.current=window.setTimeout(finish,1200);
      }
    };
    outerTransitionTimerRef.current=window.setTimeout(finish,1200);
  },[outerwear.length]);

  useEffect(()=>()=>{if(outerTransitionTimerRef.current!==null)window.clearTimeout(outerTransitionTimerRef.current);},[]);

  const move = useCallback((direction:number)=>{
    const next=Math.round(targetRef.current)+direction;
    targetRef.current=next;
    setActive(wrap(next,runwayCount));
    kickAnimationRef.current();
  },[runwayCount]);

  useEffect(()=>{
    let last=0;
    const frame=(now:number)=>{
      const dt=Math.min(50,last?now-last:16);last=now;
      const current=positionRef.current;
      const target=targetRef.current;
      const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const next=reduced||Math.abs(target-current)<.0004?target:current+(target-current)*(1-Math.exp(-dt*.0072));
      positionRef.current=next;
      setPosition(next);
      if(next!==target) animationRef.current=window.requestAnimationFrame(frame);
      else animationRef.current=null;
    };
    kickAnimationRef.current=()=>{
      if(animationRef.current===null) animationRef.current=window.requestAnimationFrame(frame);
    };
    return ()=>{if(animationRef.current!==null)window.cancelAnimationFrame(animationRef.current);animationRef.current=null;};
  },[]);

  useEffect(()=>{
    if(!playing || outerHover || tab!=="outerwear" || outerwear.length<2 || detail || collectionsOpen || aboutOpen || window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const timer=window.setInterval(()=>{if(!document.hidden && Date.now()>=outerHoldUntilRef.current)changeOuter(outerIndex+1,false);},3200);
    return ()=>window.clearInterval(timer);
  },[playing,outerHover,tab,outerwear.length,changeOuter,outerIndex,detail,collectionsOpen,aboutOpen]);

  useEffect(()=>{
    if(!playing || tab!=="lookbook" || runwayCount<2 || detail || collectionsOpen || aboutOpen || !runwayReady || window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const timer=window.setInterval(()=>{if(!document.hidden)move(1);},4600);
    return ()=>window.clearInterval(timer);
  },[playing,tab,runwayCount,move,detail,collectionsOpen,aboutOpen,runwayReady]);

  useEffect(()=>{
    if(!playing || runwayHover || tab!=="try" || runwayCount<2 || lookPopup || detail || collectionsOpen || aboutOpen || window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const timer=window.setInterval(()=>{if(!document.hidden)move(1);},5000);
    return ()=>window.clearInterval(timer);
  },[playing,runwayHover,tab,runwayCount,move,active,lookPopup,detail,collectionsOpen,aboutOpen]);

  useEffect(()=>{
    if(!lookPopup)return;
    const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setLookPopup(false);};
    window.addEventListener("keydown",onKeyDown);
    return ()=>window.removeEventListener("keydown",onKeyDown);
  },[lookPopup]);

  const openProduct = async (product:ProductListItem)=>{
    setBusy(true);setNotice("");
    try {
      const full=await api.product(product.slug);
      setDetail(full);
      setSize(full.available_sizes?.includes("M")?"M":full.available_sizes?.[0]||"");
    } catch { setNotice("Product details are temporarily unavailable."); }
    finally {setBusy(false);}
  };

  const addProduct = async ()=>{
    if(!detail)return;
    const variant=detail.variants?.find(v=>v.size===size && v.stock>0);
    if(detail.available_sizes?.length && !variant){setNotice("Choose an available size first.");return;}
    setBusy(true);
    try {
      await addItem(detail.id,1,variant?.id,{silent:true});
      const next = bundleQueue[0];
      if (next) {
        setBundleQueue(queue => queue.slice(1));
        setDetail(null);
        await openProduct(next);
        setNotice("Piece added. Choose a size for the next item.");
      } else {
        setBundleQueue([]);
        setDetail(null);
        setNotice("Added to your LarkTribe bag.");
        openDrawer();
      }
    } catch {setNotice("We couldn't add this item. Please try again.");}
    finally {setBusy(false);}
  };

  const startBundle = async () => {
    if (!activeLook.length) return;
    setBundleQueue(activeLook.slice(1));
    await openProduct(activeLook[0]);
  };

  useEffect(()=>{
    const stage=stageRef.current;
    if(!stage)return;
    const handleWheel=(event:WheelEvent)=>{
      if(Math.abs(event.deltaX)<=Math.abs(event.deltaY))return;
      const delta=Math.max(-120,Math.min(120,event.deltaX))/420;
      wheelTargetRef.current=(wheelTimerRef.current===null?targetRef.current:wheelTargetRef.current)+delta;
      targetRef.current=wheelTargetRef.current;
      setActive(wrap(Math.round(wheelTargetRef.current),runwayCount));
      kickAnimationRef.current();
      if(wheelTimerRef.current!==null)window.clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current=window.setTimeout(()=>{
        targetRef.current=Math.round(wheelTargetRef.current);
        setActive(wrap(targetRef.current,runwayCount));
        kickAnimationRef.current();
        wheelTimerRef.current=null;
      },150);
    };
    stage.addEventListener("wheel",handleWheel,{passive:false});
    return ()=>stage.removeEventListener("wheel",handleWheel);
  },[runwayCount]);

  useEffect(()=>{
    const stage=outerStageRef.current;
    if(!stage)return;
    const handleWheel=(event:WheelEvent)=>{
      const now=Date.now();
      const px=event.deltaMode===1?event.deltaY*16:event.deltaMode===2?event.deltaY*window.innerHeight:event.deltaY;
      const direction=Math.sign(px);
      const wheel=outerWheelRef.current;
      if(direction!==wheel.direction||now-wheel.lastAt>250)wheel.accumulator=0;
      wheel.direction=direction;
      wheel.lastAt=now;
      wheel.accumulator+=Math.abs(px);
      if(wheel.accumulator>=50&&now-wheel.lastStep>=140){
        wheel.accumulator-=50;
        wheel.lastStep=now;
        changeOuter(outerIndex+direction);
      }
    };
    stage.addEventListener("wheel",handleWheel,{passive:true});
    return ()=>stage.removeEventListener("wheel",handleWheel);
  },[changeOuter,outerIndex]);

  const onPointerDown=(e:React.PointerEvent<HTMLDivElement>)=>{
    if(e.pointerType==="mouse" && e.button!==0)return;
    dragRef.current={x:e.clientX,start:targetRef.current,pointer:e.pointerId};
    if(e.pointerType==="mouse")cursorRef.current.dragging=true;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove=(e:React.PointerEvent<HTMLDivElement>)=>{
    if(e.pointerType==="mouse"){const bounds=stageRef.current?.getBoundingClientRect();if(bounds){cursorRef.current.x=e.clientX-bounds.left;cursorRef.current.y=e.clientY-bounds.top;}}
    const d=dragRef.current;if(!d || d.pointer!==e.pointerId)return;
    const unit=Math.max(150,(stageRef.current?.clientWidth||750)*.2);
    targetRef.current=d.start+(e.clientX-d.x)/unit;
    setActive(wrap(Math.round(targetRef.current),runwayCount));
    kickAnimationRef.current();
  };
  const onPointerUp=(e:React.PointerEvent<HTMLDivElement>)=>{
    const d=dragRef.current;if(!d || d.pointer!==e.pointerId)return;
    cursorRef.current.dragging=false;
    const unit=Math.max(150,(stageRef.current?.clientWidth||750)*.2);
    const delta=e.clientX-d.x;
    if(Math.abs(delta)>6)targetRef.current=d.start+delta/unit;
    targetRef.current=Math.round(targetRef.current);
    setActive(wrap(targetRef.current,runwayCount));
    kickAnimationRef.current();
    dragRef.current=null;
  };
  const runwayUnit=stageSize.mobile?1:(Math.min(stageSize.width/1600,stageSize.height/900)||1);
  const lookLine=stageSize.mobile?30:38*runwayUnit;
  const PageRoot = heroOnly ? "section" : "main";
  return <PageRoot className={`isolate ${heroOnly ? "min-h-0 bg-white" : "min-h-screen bg-[var(--site-page-background)]"} text-[#171715]`}>
    <div className="w-full">
      {!heroOnly && runwayCollections.length>0 && <section aria-label="Runway collections" className="mx-auto w-full max-w-[1600px] px-4 pb-5 pt-5 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-[9px] uppercase tracking-[.22em] text-stone-500">LarkTribe / Runway</p><h1 className="mt-1 font-serif text-2xl sm:text-3xl">Explore the collections</h1></div>
          <span className="text-[9px] uppercase tracking-[.16em] text-stone-500">{runwayCollections.length} published {runwayCollections.length===1?"collection":"collections"}</span>
        </div>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Runway categories">
          {availableRunwayCategories.map((category)=>{
            const selected=category.value===runwayCategory;
            const count=runwayCollections.filter((collection)=>collection.category===category.value).length;
            return <button key={category.value} type="button" role="tab" aria-selected={selected} onClick={()=>{const first=runwayCollections.find((collection)=>collection.category===category.value);setRunwayCategory(category.value as typeof runwayCategory);setSelectedCollectionId(first?.id??null);setActive(0);setPosition(0);positionRef.current=0;targetRef.current=0;setLookPopup(false);}} className={`shrink-0 border px-4 py-2.5 text-[9px] uppercase tracking-[.14em] transition-colors ${selected?"border-[#171715] bg-[#171715] text-white":"border-[#e7e4de] bg-white text-[#55524c] hover:border-[#171715]"}`}>{category.label}<span className="ml-2 opacity-60">{count}</span></button>;
          })}
        </div>
        {categoryCollections.length>1 && <div className="mt-2 flex gap-2 overflow-x-auto pb-2" aria-label="Collections in this category">
          {categoryCollections.map((collection)=><button key={collection.id} type="button" onClick={()=>{setSelectedCollectionId(collection.id);setActive(0);setPosition(0);positionRef.current=0;targetRef.current=0;setLookPopup(false);}} aria-pressed={activeCollection?.id===collection.id} className={`shrink-0 px-3 py-2 text-[10px] transition-colors ${activeCollection?.id===collection.id?"bg-[#eeeae3] text-[#171715]":"text-stone-500 hover:text-[#171715]"}`}>{collection.title}</button>)}
        </div>}
        {activeCollection?.cover_image_url && <div className="mt-2 flex items-center gap-3 text-[10px] uppercase tracking-[.12em] text-stone-500"><img src={runwayImage(activeCollection.cover_image_url)} alt="" className="h-12 w-10 object-cover"/><span>{activeCollection.title}</span></div>}
      </section>}
      {tab==="lookbook" && <section id={heroOnly ? "home-runway" : "lookbook"} className="page-x mx-auto grid min-h-0 w-full max-w-[1480px] overflow-hidden bg-white" style={{height:heroOnly?"clamp(500px, calc(100svh - 150px), 680px)":"calc(100svh - 150px)",minHeight:500,gridTemplateColumns:stageSize.mobile?"minmax(0,1fr)":"minmax(0,1fr) min(23.25vw,41.333vh,372px)",gridTemplateRows:stageSize.mobile?"minmax(0,1fr) 240px":"minmax(0,1fr)"}}>
        <div className="stage relative min-h-0 min-w-0 overflow-hidden outline-none" style={{background:"#ffffff",touchAction:"pan-y",userSelect:"none",cursor:"auto"}} onMouseEnter={()=>setRunwayHover(true)} onMouseLeave={()=>{setRunwayHover(false);cursorRef.current.visible=false;cursorRef.current.dragging=false;}} onPointerEnter={e=>{if(e.pointerType==="mouse"){cursorRef.current.visible=true;cursorStartRef.current();}}} onPointerLeave={()=>{cursorRef.current.visible=false;cursorRef.current.dragging=false;}} ref={stageRef} tabIndex={0} role="region" aria-label="Runway. Drag, scroll or use arrow keys to change looks." onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={()=>{dragRef.current=null;cursorRef.current.dragging=false;}} onKeyDown={(e)=>{if(e.key==="ArrowRight"||e.key==="ArrowDown"){e.preventDefault();move(1);}else if(e.key==="ArrowLeft"||e.key==="ArrowUp"){e.preventDefault();move(-1);}}}>
          <div className="absolute inset-0">
            {lookPhotos.slice(0,6).map((src,i)=>{
              if(!src)return null;
              const slotFront = wrap(Math.floor(position), 6);
              const distance = wrap(i - slotFront, 6);
              const lookIndex = useManagedRunway && managedLooks.length ? wrap(Math.floor(position) + distance, managedLooks.length) : i;
              const depthRaw=wrap(i-position,6);
              const depth=depthRaw>5?depthRaw-6:depthRaw;
              const scale=sampleDepth(DEPTH_HEIGHT,depth);
              const height=scale*stageSize.height;
              const base=stageSize.height*1.2;
              const ratio=lookAspect[i]||.75;
              const width=base*ratio;
              const x=sampleDepth(DEPTH_X,depth)*stageSize.width-width/2;
              const y=sampleDepth(DEPTH_FEET,depth)*stageSize.height-height;
              const blur=sampleDepth(DEPTH_BLUR,depth)/Math.max(scale,.0001);
              const opacity=sampleDepth(DEPTH_OPACITY,depth);
              return <button key={managedLooks[lookIndex]?.id||lookIndex} type="button" onClick={()=>{const nextPosition=Math.round(position)+distance;targetRef.current=nextPosition;wheelTargetRef.current=nextPosition;setActive(wrap(nextPosition,runwayCount));kickAnimationRef.current();}} aria-label={"View "+(lookNames[lookIndex]||"look")} data-runway-model={lookIndex} className="absolute left-0 top-0 block overflow-visible bg-transparent p-0" style={{width:width+"px",height:base+"px",transformOrigin:"top left",transform:"translate3d("+x.toFixed(2)+"px,"+y.toFixed(2)+"px,0) scale("+scale.toFixed(5)+")",filter:blur>.2?"blur("+blur.toFixed(2)+"px)":"none",opacity,zIndex:100-Math.round(depth*10),cursor:"pointer",willChange:"transform,filter,opacity"}}>
                <span aria-hidden="true" className="absolute bottom-[-1.6%] left-[8%] right-[8%] h-[3.6%] rounded-full" style={{background:"radial-gradient(closest-side,rgba(70,85,105,.24),transparent)"}}/>
                <ModelAssetSlot label={lookNames[lookIndex]||"Runway look"} src={src} showLabel={false}/>
              </button>;
            })}
          </div>
          {activeCollection?.title && <h2 className="absolute z-10 max-w-[55%] truncate font-normal tracking-[.08em] text-[#16191f]" style={{left:stageSize.mobile?16:46*runwayUnit,top:stageSize.mobile?18:36*runwayUnit,fontSize:stageSize.mobile?17:22*runwayUnit,fontFamily:"var(--font-display), Georgia, serif"}}>{activeCollection.title}</h2>}
          <div className="absolute z-20" style={{left:stageSize.mobile?16:46*runwayUnit,bottom:stageSize.mobile?18:44*runwayUnit}}>
            <div aria-live="polite" className="flex items-center gap-[.5em] tracking-[.04em]" style={{fontFamily:"var(--font-display), Georgia, serif",fontSize:stageSize.mobile?22:29*runwayUnit,lineHeight:lookLine+"px"}}><span>Look</span><span className="overflow-hidden" style={{height:lookLine}}><span className="block transition-none" style={{transform:"translate3d(0,"+(-wrap(position,6)*lookLine)+"px,0)"}}>{Array.from({length:7},(_,i)=><span key={i} className="block font-normal" style={{height:lookLine}}>{String((i%6)+1).padStart(2,"0")}</span>)}</span></span></div>
            {heroOnly ? <div className="mt-3 flex flex-wrap items-center gap-5" style={{fontSize:9.5*runwayUnit}}><Link href="/shop?department=women" className="border-b border-[#16191f] pb-1 uppercase tracking-[.14em]">Shop Women</Link><Link href="/shop?department=men" className="border-b border-[#16191f] pb-1 uppercase tracking-[.14em]">Shop Men</Link></div> : <button type="button" onClick={()=>setTab("try")} className="border-b border-[#16191f] pb-1 uppercase tracking-[.14em]" style={{marginTop:13*runwayUnit,fontSize:9.5*runwayUnit}}>Shop the look</button>}
          </div>
          {!stageSize.mobile && <div ref={ringRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-40 rounded-full border-[2.5px] border-[#16191f] opacity-0" style={{width:46*runwayUnit,height:46*runwayUnit,borderWidth:2.5*runwayUnit,transition:"width .22s cubic-bezier(.2,.8,.2,1),height .22s cubic-bezier(.2,.8,.2,1),margin .22s cubic-bezier(.2,.8,.2,1),opacity .2s"}}/>}
          {!lookPhotos.some(Boolean) && <div className="absolute inset-0 grid place-items-center text-[10px] uppercase tracking-[.16em] text-[#737b86]">Upload runway look photography in Admin</div>}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50 bg-white transition-opacity duration-500" style={{opacity:runwayReady?0:1}}/>
        </div>
        <aside ref={railRef} onMouseEnter={()=>setRunwayHover(true)} onMouseLeave={()=>setRunwayHover(false)} className="relative min-h-0 overflow-hidden border-l border-[#eeeae5] bg-white" style={{gridColumn:stageSize.mobile?"1":"2",gridRow:stageSize.mobile?"2":"1"}}>
          <div className="absolute inset-0 overflow-hidden">
            {depthRailProducts.map((product,i)=>{
              const cardSize=stageSize.mobile?Math.min(236,Math.max(188,stageSize.width*.56)):railHeight/2;
              const track=cardSize*Math.max(depthRailProducts.length,1);
              let offset=track?wrap(i*cardSize-position*2*cardSize,track):0;
              if(offset>track-cardSize)offset-=track;
              const saved=savedRail.includes(String(product.id));
              return <article key={product.id} className="absolute left-0 top-0 flex flex-col overflow-hidden border-b border-[#eeeae5] bg-white" style={{width:stageSize.mobile?cardSize+"px":"100%",height:stageSize.mobile?"240px":cardSize+"px",padding:stageSize.mobile?"12px":"12px",transform:stageSize.mobile?"translate3d("+offset.toFixed(2)+"px,0,0)":"translate3d(0,"+offset.toFixed(2)+"px,0)",willChange:"transform"}}>
                <div className="relative min-h-0 flex-1">
                  <button type="button" onClick={()=>setSavedRail(items=>items.includes(String(product.id))?items.filter(id=>id!==String(product.id)):[...items,String(product.id)])} aria-label={saved?"Unsave "+product.name:"Save "+product.name} aria-pressed={saved} className="absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-white/90 p-2 shadow-sm" style={{color:saved?"#b98179":"#16191f"}}><svg viewBox="0 0 24 24" className="h-full w-full" aria-hidden="true"><path d="M12 20S3.5 15 3.5 9A4.6 4.6 0 0 1 12 6.6 4.6 4.6 0 0 1 20.5 9C20.5 15 12 20 12 20Z" fill={saved?"#d8a7a0":"none"} stroke="currentColor" strokeWidth="1.4"/></svg></button>
                  <button type="button" onClick={()=>openProduct(product)} aria-label={"View "+product.name} className="lt-runway-product-image h-full w-full min-h-0 bg-white px-2 py-1">
                    <img src={photo(product)} alt={product.name} draggable={false} loading="lazy" className="h-full w-full object-contain p-1 transition-transform duration-500 hover:scale-[1.035]"/>
                  </button>
                </div>
                <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-medium tracking-[.04em] text-[#202c35]">{product.name}</p>
                    <p className="mt-1 text-xs tracking-[.02em] text-[#576975]">{money(product.price)}</p>
                  </div>
                </div>
                <button type="button" onClick={()=>openProduct(product)} aria-label={"Add "+product.name+" to cart"} className="mt-2 min-h-9 w-full shrink-0 bg-[#171715] px-3 py-2 text-[9px] uppercase tracking-[.14em] text-white transition-colors hover:bg-[#343430]">Add to cart</button>
              </article>;
            })}
            {!depthRailProducts.length && <div className="grid h-full place-items-center text-[9px] uppercase tracking-[.16em] text-[#737b86]">{loading?"":"No linked products"}</div>}
          </div>
        </aside>
      </section>}
      {!heroOnly && tab==="try" && <section id="try-the-look" className="scroll-mt-20 py-8 sm:py-12">
        
                <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-[9px] uppercase tracking-[.22em] text-stone-500">Runway / 02</p><h2 className="mt-2 font-serif text-4xl sm:text-5xl">Try the Look.</h2><p className="mt-2 text-xs text-stone-500">{looks.length} curated looks. Tap a numbered piece to explore it.</p></div><div className="flex items-center gap-2"><button onClick={()=>move(-1)} className="h-10 w-10 border border-black/20">←</button><span className="px-2 text-xs tabular-nums">{String(active+1).padStart(2,"0")} / {String(looks.length||6).padStart(2,"0")}</span><button onClick={()=>move(1)} className="h-10 w-10 border border-black/20">→</button></div></div>
        <div className="grid min-h-[590px] border border-[#e8e5df] lg:grid-cols-[minmax(0,1fr)_390px]">
          <div className="try-look-stage relative min-h-[480px] overflow-hidden bg-[#f0f2f2] sm:min-h-[590px]" onMouseEnter={()=>setRunwayHover(true)} onMouseLeave={()=>setRunwayHover(false)} role="region" aria-roledescription="carousel" aria-label="Shoppable runway. Swipe, drag, scroll or use arrow keys to change looks." tabIndex={0} style={{touchAction:"pan-y"}} onPointerEnter={(e)=>{if(e.pointerType==="mouse"&&tryCursorRef.current)tryCursorRef.current.style.opacity="1";}} onPointerLeave={()=>{if(tryCursorRef.current)tryCursorRef.current.style.opacity="0";}} onPointerMove={(e)=>{if(e.pointerType==="mouse"&&tryCursorRef.current){const bounds=e.currentTarget.getBoundingClientRect();tryCursorRef.current.style.transform=`translate3d(${(e.clientX-bounds.left).toFixed(1)}px,${(e.clientY-bounds.top).toFixed(1)}px,0)`;}}} onPointerDown={(e)=>{if(e.pointerType==="mouse"&&e.button!==0)return;tryDragRef.current={x:e.clientX,y:e.clientY,pointer:e.pointerId};if(e.pointerType==="mouse")tryCursorRef.current?.classList.add("is-dragging");e.currentTarget.setPointerCapture(e.pointerId);}} onPointerUp={(e)=>{const start=tryDragRef.current;if(!start||start.pointer!==e.pointerId)return;const dx=e.clientX-start.x,dy=e.clientY-start.y;tryDragRef.current=null;tryCursorRef.current?.classList.remove("is-dragging");if(Math.max(Math.abs(dx),Math.abs(dy))>40)move(Math.abs(dx)>Math.abs(dy)?(dx<0?1:-1):(dy<0?1:-1));}} onPointerCancel={()=>{tryDragRef.current=null;tryCursorRef.current?.classList.remove("is-dragging");}} onWheel={(e)=>{const delta=e.deltaY+e.deltaX;if(Math.abs(delta)<8)return;e.preventDefault();const now=Date.now();if(now>=tryWheelLockRef.current){move(delta>0?1:-1);tryWheelLockRef.current=now+520;}}} onKeyDown={(e)=>{if(["ArrowRight","ArrowDown","PageDown"].includes(e.key)){e.preventDefault();move(1);}else if(["ArrowLeft","ArrowUp","PageUp"].includes(e.key)){e.preventDefault();move(-1);}}}>
            <div className="absolute inset-0 hidden md:block">
              {Array.from({length:12},(_,a)=>{
                const step=Math.PI/6;
                let phi=((a-position)*step)%(Math.PI*2);
                if(phi<=-Math.PI)phi+=Math.PI*2;
                if(phi>Math.PI)phi-=Math.PI*2;
                const depth=62*(1-Math.cos(phi));
                const perspective=165/(165+depth);
                const slots=Math.abs(phi)/step;
                const scale=perspective*(1+.08*Math.max(0,Math.min(1,1-slots)));
                const x=50+62*Math.sin(phi)*perspective;
                const feet=36+(94-36)*perspective;
                const blur=slots<=1?1.8*slots:Math.min(1.8+(slots-1)*2,6.5);
                const opacity=Math.max(0,Math.min(1,(Math.cos(phi)+.55)/.3));
                const style:React.CSSProperties={left:x+"%",bottom:(100-feet)+"%",height:(88*scale)+"%",width:"auto",aspectRatio:"9/16",maxWidth:"34%",transform:"translateX(-50%)",opacity,filter:blur>.05?"blur("+blur+"px)":"none",zIndex:Math.round(scale*1000),transition:"left .8s cubic-bezier(.16,1,.3,1),bottom .8s cubic-bezier(.16,1,.3,1),height .8s cubic-bezier(.16,1,.3,1),opacity .6s,filter .6s"};
                const lookIndex=a%runwayCount;
                return <button key={a} onClick={()=>{if(lookIndex===active)setLookPopup(true);else{targetRef.current=lookIndex;setActive(lookIndex);kickAnimationRef.current();}}} aria-label={"View "+lookNames[lookIndex]} className="absolute bottom-0 overflow-hidden bg-white shadow-[0_18px_45px_rgba(28,33,38,.14)]" style={style} data-model-asset-slot={"try-look-"+String(lookIndex+1).padStart(2,"0")}>
                  <ModelAssetSlot label={lookNames[lookIndex] || "Runway look"} src={tryLookPhotos[lookIndex]}/>
                </button>;
              })}
            </div>
            <div className="absolute inset-0 md:hidden">
              {[-1,0,1].map((offset)=>{
                const index=wrap(active+offset,runwayCount);
                const x=offset===-1?5:offset===0?30:72;
                const scale=offset===0?1:.76;
                return <button key={offset} onClick={()=>{if(index===active)setLookPopup(true);else{targetRef.current=index;setActive(index);kickAnimationRef.current();}}} aria-label={"View "+lookNames[index]} className="absolute bottom-10 overflow-hidden bg-white shadow-lg" style={{left:x+"%",height:(76*scale)+"%",width:"auto",aspectRatio:"9/16",transform:"translateX(-50%)",zIndex:offset===0?3:1,opacity:offset===0?1:.78}} data-model-asset-slot={"try-look-"+String(index+1).padStart(2,"0")}>
                  <ModelAssetSlot label={lookNames[index] || "Runway look"} src={tryLookPhotos[index]}/>
                </button>;
              })}
            </div>
            <div className="absolute left-5 top-5 z-30 text-[9px] uppercase tracking-[.2em] text-stone-500">Look {String(active+1).padStart(2,"0")}</div>
            <div className="absolute bottom-5 left-5 right-5 z-30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button onClick={()=>move(-1)} aria-label="Previous look" className="grid h-10 w-10 place-items-center border border-black/20 bg-white/90">←</button>
                <button onClick={()=>setPlaying(v=>!v)} aria-label={playing?"Pause runway":"Play runway"} aria-pressed={playing} className="grid h-10 w-10 place-items-center border border-black/20 bg-white/90 text-xs">{playing?"Ⅱ":"▶"}</button>
                <button onClick={()=>move(1)} aria-label="Next look" className="grid h-10 w-10 place-items-center border border-black/20 bg-white/90">→</button>
              </div>
              <div className="flex items-center gap-3"><button onClick={()=>setLookPopup(true)} aria-label="Open full look" className="grid h-10 w-10 place-items-center border border-black/20 bg-white/90 text-sm">↗</button><span className="text-[9px] uppercase tracking-[.16em] text-stone-500">{String(active+1).padStart(2,"0")} / {String(runwayCount).padStart(2,"0")}</span></div>
            </div>
            <div ref={tryCursorRef} aria-hidden="true" className="try-look-cursor">DRAG / VIEW</div>
          </div>
          <aside onMouseEnter={()=>setRunwayHover(true)} onMouseLeave={()=>setRunwayHover(false)} className="flex flex-col bg-white">
            <div className="flex items-center justify-between border-b border-[#e8e5df] px-6 py-5"><h3 className="font-serif text-xl">In this look</h3><span className="text-[9px] uppercase tracking-[.15em] text-stone-500">{activeLook.length} pieces</span></div>
            <div className="flex-1 divide-y divide-[#eeeae4]">
              {activeLook.map((p,i)=><div id={"look-row-"+i} key={p.id} onMouseEnter={()=>setHotPiece(i)} className={`grid grid-cols-[82px_1fr_34px] items-center gap-3 px-5 py-4 transition-colors ${hotPiece===i?"bg-[#f5f5f3]":""}`}>
                <button onClick={()=>openProduct(p)} className="grid h-[96px] place-items-center bg-[#f6f5f2] p-2"><img src={photo(p)} alt={p.name} className="max-h-full object-contain"/></button>
                <div><p className="text-[8px] uppercase tracking-[.15em] text-stone-500">Piece 0{i+1}</p><p className="mt-1 text-[10px] uppercase tracking-[.08em]">{p.name}</p><p className="mt-2 text-xs">{money(p.price)}</p></div>
                <button onClick={()=>openProduct(p)} aria-label={`Choose size and add ${p.name} to bag`} className="grid h-8 w-8 place-items-center border border-black/20 text-lg"><Plus size={16} strokeWidth={1.6}/></button>
              </div>)}
            </div>
            <div className="border-t border-[#e8e5df] p-5"><div className="mb-4 flex items-center justify-between text-xs"><span>Complete the look</span><span>{money(activeLook.reduce((sum,p)=>sum+Number(p.price||0),0))}</span></div><button onClick={startBundle} className="w-full bg-[#171715] px-5 py-4 text-[9px] uppercase tracking-[.18em] text-white">Add full look to bag</button></div>
          </aside>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2" aria-label="Runway progress">{looks.map((_,i)=><button key={i} onClick={()=>{targetRef.current=i;wheelTargetRef.current=i;setActive(i);kickAnimationRef.current();}} aria-current={i===active?"true":undefined} aria-label={`Go to look ${i+1}`} className={`relative h-[3px] overflow-hidden transition-all ${i===active?"w-12 bg-stone-200":"w-5 bg-stone-300"}`}><span key={i===active?"active-"+active:"idle-"+i} className="absolute inset-y-0 left-0 origin-left bg-black" style={{width:"100%",transform:i===active&&!playing?"scaleX(1)":undefined,animation:i===active&&playing?"try-progress 5s linear forwards":"none",animationPlayState:runwayHover?"paused":"running"}}/></button>)}</div>
      </section>}

      {!heroOnly && tab==="outerwear" && <section id="outerwear" className="scroll-mt-20 relative grid min-h-[calc(100svh-160px)] overflow-hidden bg-[#DEE4E8] text-[#18222D] lg:grid-cols-[minmax(260px,.85fr)_minmax(420px,1.2fr)_minmax(210px,.65fr)]">
        <div className="relative z-10 flex flex-col justify-center px-6 py-12 sm:px-10 lg:py-0">
          <div className="flex items-center justify-between gap-3"><p className="text-[9px] uppercase tracking-[.24em] text-[#56616A]">LarkTribe · Outerwear</p><div className="flex items-center gap-2"><button onClick={()=>setCollectionsOpen(true)} className="min-h-10 border-b border-[#18222D]/35 px-1 text-[9px] uppercase tracking-[.14em]">Collections</button><button onClick={()=>setAboutOpen(true)} aria-label="About the outerwear studio" className="grid h-9 w-9 place-items-center rounded-full border border-[#18222D]/20 text-xs">i</button></div></div>
          <div className="relative mt-5 min-h-[132px] overflow-hidden">
            {outerPreviousProduct && <div aria-hidden="true" className="outerwear-title-out absolute inset-x-0 top-0"><h2 className="font-sans text-4xl font-normal leading-[1.04] tracking-[-.04em] sm:text-5xl">{outerPreviousProduct.name}</h2><p className="mt-3 text-lg tracking-tight">{money(outerPreviousProduct.price)}</p></div>}
            <div key={outerProduct?.id||"outerwear"} className="outerwear-title-in"><h2 className="font-sans text-4xl font-normal leading-[1.04] tracking-[-.04em] sm:text-5xl">{outerProduct?.name||"The outerwear edit"}</h2>
            {outerProduct && <p className="mt-3 text-lg tracking-tight">{money(outerProduct.price)}</p>}</div>
          </div>
          <button disabled={!outerProduct} onClick={()=>outerProduct&&openProduct(outerProduct)} onMouseEnter={()=>setOuterHover(true)} onMouseLeave={()=>setOuterHover(false)} className="mt-7 inline-flex h-11 w-fit items-center gap-4 border border-[#18222D] px-5 text-[10px] uppercase tracking-[.12em] transition hover:bg-[#18222D] hover:text-white disabled:opacity-40">Shop now <span aria-hidden>→</span></button>
        </div>

        <div className="relative flex min-h-[480px] items-center justify-center overflow-hidden px-4 py-8 sm:min-h-[620px] lg:min-h-[calc(100svh-160px)]" role="region" aria-label="Outerwear studio. Use arrow keys, swipe or scroll to change the jacket." tabIndex={0} onKeyDown={(e)=>{if(e.key==="ArrowRight"||e.key==="ArrowDown"||e.key==="PageDown"){e.preventDefault();changeOuter(outerIndex+1);}else if(e.key==="ArrowLeft"||e.key==="ArrowUp"||e.key==="PageUp"){e.preventDefault();changeOuter(outerIndex-1);}}} ref={outerStageRef} style={{touchAction:"pan-y"}} onPointerDown={(e)=>{outerDragRef.current={x:e.clientX,y:e.clientY};setOuterHover(true);}} onPointerUp={(e)=>{const d=outerDragRef.current;if(!d)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.max(Math.abs(dx),Math.abs(dy))>40)changeOuter(outerIndex+((Math.abs(dx)>Math.abs(dy)?dx<0:dy<0)?1:-1));outerDragRef.current=null;setOuterHover(false);}} onPointerCancel={()=>{outerDragRef.current=null;setOuterHover(false);}}>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_82%,rgba(255,255,255,.72),transparent_54%)]"/>
          <div className="relative z-20 h-[68vh] max-h-[700px] w-full max-w-[680px]" data-model-asset-slot="outerwear-model">
            {outerPreviousProduct && <div aria-hidden="true" className="absolute inset-0 z-20 outerwear-model-out"><ModelAssetSlot label={outerPreviousProduct.name} src={outerwearModelPhoto(outerPreviousIndex ?? 0)}/></div>}
            <div className="absolute inset-0 z-10 outerwear-model-in"><ModelAssetSlot label={outerProduct?.name||"Outerwear model"} src={outerwearModelPhoto(outerIndex)}/></div>
            <div data-base-plate-slot="outerwear-model-base" aria-hidden="true" className="absolute inset-0"/>
            {outerProduct && <img key={"flight-"+outerProduct.id} src={photo(outerProduct)} alt="" aria-hidden="true" draggable={false} className="outerwear-flight pointer-events-none absolute right-[2%] top-[16%] z-30 h-[42%] w-[42%] select-none object-contain"/>}
          </div>
          <div className="absolute bottom-8 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
            {outerwear.map((p,i)=><button key={p.id} onClick={()=>changeOuter(i)} aria-label={"Show "+p.name} aria-current={i===outerIndex?"true":undefined} className={`h-[3px] rounded-full transition-all duration-300 ${i===outerIndex?"w-8 bg-[#18222D]":"w-3 bg-[#18222D]/25"}`}/>)}
          </div>
        </div>

        <div onMouseEnter={()=>setOuterHover(true)} onMouseLeave={()=>setOuterHover(false)} onFocusCapture={()=>setOuterHover(true)} onBlurCapture={()=>setOuterHover(false)} className="relative z-10 flex flex-row items-center justify-center gap-4 overflow-x-auto border-t border-[#18222D]/10 bg-[#F5F7F8]/70 p-4 lg:flex-col lg:justify-center lg:gap-8 lg:overflow-visible lg:border-l lg:border-t-0 lg:p-5">
          {[1,2].map((offset)=>{
            const index=wrap(outerIndex+offset,outerwear.length);
            const product=outerwear[index];
            if(!product || outerwear.length<2)return null;
            return <button key={product.id} onClick={()=>changeOuter(index)} aria-label={"Change to "+product.name} className="group relative flex h-32 min-w-[116px] flex-1 items-center justify-center lg:h-[min(30vh,250px)] lg:min-w-0">
              <img src={photo(product)} alt={product.name} loading="lazy" className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"/>
              <span className="sr-only">{product.name} · {money(product.price)}</span>
            </button>;
          })}
        </div>

        <div onMouseEnter={()=>setOuterHover(true)} onMouseLeave={()=>setOuterHover(false)} onFocusCapture={()=>setOuterHover(true)} onBlurCapture={()=>setOuterHover(false)} className="z-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#18222D]/10 bg-[#F5F7F8] px-4 py-3 sm:px-6 lg:col-span-3 lg:px-8">
          {outerProduct ? <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
            <img src={photo(outerProduct)} alt="" className="h-12 w-12 shrink-0 object-contain"/>
            <div className="min-w-0"><p className="truncate text-[10px] font-medium uppercase tracking-[.1em]">{outerProduct.name}</p><p className="mt-1 text-[10px] text-[#56616A]">{outerProduct.category_name} · {money(outerProduct.price)}</p></div>
          </div> : <span className="text-xs text-[#56616A]">{loading?"Loading collection…":"No outerwear pieces available."}</span>}
          <div className="flex items-center gap-1 sm:gap-2">
            <button onClick={()=>changeOuter(outerIndex-1)} aria-label="Previous outerwear" className="grid h-10 w-10 place-items-center text-lg hover:bg-[#18222D]/5">←</button>
            <button onClick={()=>setPlaying(v=>!v)} aria-label={playing?"Pause outerwear autoplay":"Play outerwear autoplay"} aria-pressed={!playing} className="grid h-10 w-10 place-items-center text-xs hover:bg-[#18222D]/5">{playing?"Ⅱ":"▶"}</button>
            <button onClick={()=>changeOuter(outerIndex+1)} aria-label="Next outerwear" className="grid h-10 w-10 place-items-center text-lg hover:bg-[#18222D]/5">→</button>
            <button type="button" disabled={!outerProduct} onClick={()=>outerProduct&&openProduct(outerProduct)} aria-label={outerProduct ? "Choose options and add "+outerProduct.name+" to bag" : "No outerwear available"} title="Add to bag" className="ml-1 grid h-10 w-10 place-items-center bg-[#18222D] text-white transition hover:bg-[#344250] disabled:opacity-40"><Plus size={18} strokeWidth={1.7}/></button>
          </div>
        </div>
      </section>}
      {!heroOnly && <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e9e6df] py-6 text-[9px] uppercase tracking-[.15em] text-stone-500"><span>Designed to discover · LarkTribe</span><Link href="/fashion-studio" className="text-black underline">Open the outfit builder</Link><Link href="/shop" className="text-black underline">Shop all</Link></div>}
      {notice && <p role="status" className="pb-4 text-center text-xs text-stone-600">{notice}</p>}
    </div>

    {collectionsOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Outerwear collection" onMouseDown={(e)=>{if(e.target===e.currentTarget)setCollectionsOpen(false);}}>
      <div className="w-full max-w-3xl bg-white p-5 sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 className="font-serif text-2xl">Outerwear collection</h2><button onClick={()=>setCollectionsOpen(false)} aria-label="Close collections" className="grid h-10 w-10 place-items-center text-2xl">×</button></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{outerwear.map((product,index)=><button key={product.id} onClick={()=>{changeOuter(index);setCollectionsOpen(false);}} className="group text-left"><div className="aspect-[3/4] overflow-hidden bg-[#DEE4E8]"><img src={photo(product)} alt={product.name} className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"/></div><p className="mt-2 text-[10px] uppercase tracking-[.1em]">{product.name}</p><p className="mt-1 text-xs text-stone-500">{money(product.price)}</p></button>)}</div>
      </div>
    </div>}
    {aboutOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="About this studio" onMouseDown={(e)=>{if(e.target===e.currentTarget)setAboutOpen(false);}}>
      <div className="w-full max-w-md bg-white p-6 sm:p-8"><div className="flex items-center justify-between"><h2 className="font-serif text-2xl">About this studio</h2><button onClick={()=>setAboutOpen(false)} aria-label="Close about" className="grid h-10 w-10 place-items-center text-2xl">×</button></div><p className="mt-5 text-sm leading-6 text-stone-600">Explore real LarkTribe catalogue photography. The animated presentation is a visual product preview; it does not claim to simulate fit or fabric physics. Product details, sizes, stock and bag actions are confirmed through the live store.</p><button onClick={()=>setAboutOpen(false)} className="mt-6 h-11 w-full bg-[#18222D] text-[9px] uppercase tracking-[.16em] text-white">Continue</button></div>
    </div>}
    {lookPopup && <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={"Look "+String(active+1)+" details"} onMouseDown={(e)=>{if(e.target===e.currentTarget)setLookPopup(false);}}>
      <div className="grid max-h-[92svh] w-full max-w-6xl overflow-hidden bg-white lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="relative flex min-h-[420px] items-center justify-center overflow-hidden bg-[#f0f2f2] p-5 sm:min-h-[620px]">
          <div className="relative h-[76vh] max-h-[620px] w-full max-w-[420px]" data-model-asset-slot={"try-look-"+String(active+1).padStart(2,"0")}>
            <ModelAssetSlot label={lookNames[active] || activeLookTitle} src={activeLookImage}/>
          </div>
          {activeLook.map((p,i)=>{
            return <button key={p.id} onClick={()=>{setHotPiece(i);setLookPopup(false);openProduct(p);}} aria-label={"View "+p.name} className="absolute grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white bg-white/90 text-xs shadow-lg" style={pinStyle(Number(p.id),i)}>{i+1}</button>;
          })}
        </div>
        <aside className="flex min-h-0 flex-col overflow-y-auto">
          <div className="flex items-center justify-between border-b border-black/10 px-5 py-4"><div><p className="text-[9px] uppercase tracking-[.16em] text-stone-500">LarkTribe · {String(active+1).padStart(2,"0")}</p><h3 className="mt-1 font-serif text-2xl">{lookNames[active]}</h3></div><button onClick={()=>setLookPopup(false)} aria-label="Close look" className="grid h-10 w-10 place-items-center text-2xl">×</button></div>
          <div className="divide-y divide-black/10 px-5">{activeLook.map((p,i)=><button key={p.id} onClick={()=>{setLookPopup(false);openProduct(p);}} className="flex w-full items-center gap-3 py-4 text-left"><img src={photo(p)} alt="" className="h-20 w-16 bg-[#f4f3ef] object-contain"/><span className="min-w-0 flex-1"><span className="block truncate text-[10px] uppercase tracking-[.08em]">{p.name}</span><span className="mt-2 block text-xs text-stone-500">{money(p.price)}</span></span><span className="text-xl">+</span></button>)}</div>
          <div className="mt-auto border-t border-black/10 p-5"><div className="mb-3 flex justify-between text-xs"><span>Complete look</span><span>{money(activeLook.reduce((sum,p)=>sum+Number(p.price||0),0))}</span></div><button onClick={()=>{setLookPopup(false);startBundle();}} className="h-12 w-full bg-[#171715] text-[9px] uppercase tracking-[.16em] text-white">Add full look</button></div>
        </aside>
      </div>
    </div>}
    {detail && <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label={detail.name} onMouseDown={e=>{if(e.target===e.currentTarget)setDetail(null);}}>
      <div className="grid max-h-[92svh] w-full max-w-3xl grid-cols-1 overflow-y-auto bg-white sm:grid-cols-2">
        <div className="flex min-h-[300px] items-center justify-center bg-[#f4f3ef] p-6"><img src={detail.image_url||detail.images?.[0]?.image||""} alt={detail.name} className="max-h-[440px] w-full object-contain"/></div>
        <div className="flex flex-col p-6 sm:p-8"><div className="flex justify-end"><button onClick={()=>{setDetail(null);setBundleQueue([]);}} aria-label="Close product details" className="text-2xl">×</button></div><p className="mt-4 text-[9px] uppercase tracking-[.2em] text-stone-500">{detail.category?.name||"LarkTribe"}</p><h3 className="mt-2 font-serif text-3xl">{detail.name}</h3><p className="mt-3 text-sm">{money(detail.price)}</p><p className="mt-5 text-xs leading-6 text-stone-600">{detail.description}</p>
          {detail.available_sizes?.length>0 && <div className="mt-7"><p className="mb-3 text-[9px] uppercase tracking-[.16em]">Choose size</p><div className="flex flex-wrap gap-2">{detail.available_sizes.map(s=><button key={s} onClick={()=>setSize(s)} className={`min-w-11 border px-3 py-2 text-xs ${size===s?"border-black bg-black text-white":"border-stone-300"}`}>{s}</button>)}</div></div>}
          <div className="mt-auto pt-8"><button disabled={busy||detail.stock<=0} onClick={addProduct} className="w-full bg-[#171715] px-5 py-4 text-[9px] uppercase tracking-[.18em] text-white disabled:opacity-40">{busy?"Please wait…":detail.stock<=0?"Sold out":"Add to bag"}</button><Link href={`/product/${detail.slug}`} className="mt-4 block text-center text-[9px] uppercase tracking-[.16em] underline">View full product</Link></div>
        </div>
      </div>
    </div>}
    <style jsx>{`
      .try-look-cursor { position:absolute; left:0; top:0; z-index:60; display:flex; width:84px; height:34px; margin:-17px 0 0 -42px; align-items:center; justify-content:center; border:2px solid #151413; border-radius:999px; color:#151413; font:7px var(--font-body),sans-serif; letter-spacing:.12em; pointer-events:none; opacity:0; transition:width .22s cubic-bezier(.2,.8,.2,1),height .22s cubic-bezier(.2,.8,.2,1),margin .22s cubic-bezier(.2,.8,.2,1),opacity .2s; }
      .try-look-cursor.is-dragging { width:46px; height:46px; margin:-23px 0 0 -23px; }
      @media (hover:hover) and (pointer:fine) { .try-look-stage,.try-look-stage button { cursor:auto; } }
      .outerwear-flight { animation: outerwear-flight 1.2s cubic-bezier(.22,.9,.3,1) both; }
      @keyframes outerwear-flight {
        0% { opacity:0; transform:translate(28vw,-8vh) scale(.32); }
        12% { opacity:1; }
        78% { opacity:1; transform:translate(-18vw,12vh) scale(.9); }
        100% { opacity:0; transform:translate(-18vw,12vh) scale(1); }
      }
      .outerwear-title-out { animation: outerwear-title-out .25s cubic-bezier(.55,0,.8,.3) .1s both; }
      .outerwear-model-out { animation: outerwear-model-fade-out .76s cubic-bezier(.45,0,.25,1) .42s both; }
      .outerwear-model-in { animation: outerwear-model-fade-in .76s cubic-bezier(.45,0,.25,1) .42s both; }
      @keyframes outerwear-model-fade-out { from { opacity:1; } to { opacity:0; } }
      @keyframes outerwear-model-fade-in { from { opacity:0; } to { opacity:1; } }
      @keyframes try-progress { from { transform:scaleX(0); } to { transform:scaleX(1); } }
      .outerwear-title-in { animation: outerwear-title-in .45s cubic-bezier(.22,.61,.36,1) .35s both; }
      @keyframes outerwear-title-out { from { opacity:1; transform:translateY(0); } to { opacity:0; transform:translateY(-105%); } }
      @keyframes outerwear-title-in { from { opacity:0; transform:translateY(105%); } to { opacity:1; transform:translateY(0); } }
      @media (prefers-reduced-motion: reduce) { .outerwear-flight,.outerwear-title-out,.outerwear-title-in,.outerwear-model-out,.outerwear-model-in { animation:none; } }
    `}</style>
  </PageRoot>;
}