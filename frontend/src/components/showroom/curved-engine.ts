import * as THREE from "three";

export interface ShowItem { id: number; slug: string; name: string; priceLabel: string; modelUrl: string }
export interface ShowBay { title: string; items: ShowItem[] }
export interface ShowWing { title: string; subtitle: string; accent: number; bays: ShowBay[] }
export interface EngineCallbacks {
  onSelect: (id: number) => void;
  onLocation: (wing: number, bay: number) => void;
  onHover: (id: number | null, x: number, y: number) => void;
  onProgress: (loaded: number, total: number) => void;
}
export type InspectView = "front" | "right" | "back" | "left" | "top";

const OUTER = 18, INNER = 12.2, WALL_H = 6.2, WALK = 15.6;
const FRAME_W = 1.36, FRAME_H = 1.813, FRAME_Y = 2.02;
const TAU = Math.PI * 2;
const asset = (url: string) => `/api/showroom-asset?u=${encodeURIComponent(url)}`;

function labelTexture(title: string, subtitle: string) {
  const c = document.createElement("canvas"); c.width = 640; c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f5efe6"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#49303d"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "500 35px Georgia"; g.fillText(title.slice(0, 32), 320, 55);
  g.fillStyle = "#8b746f"; g.font = "22px Arial"; g.fillText(subtitle.slice(0, 48), 320, 112);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function makeFrame(scene: THREE.Scene, angle: number, radius: number, inward: boolean, item: ShowItem, wing: number, bay: number) {
  const group = new THREE.Group();
  const x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
  group.position.set(x, 0, z);
  group.rotation.y = angle + (inward ? Math.PI : 0);
  const wood = new THREE.MeshStandardMaterial({ color: 0x9b704b, roughness: .58 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf6f0e7, roughness: .94 });
  const backing = new THREE.Mesh(new THREE.BoxGeometry(FRAME_W + .18, FRAME_H + .38, .12), wood);
  backing.position.y = FRAME_Y; group.add(backing);
  const inset = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W, FRAME_H), cream);
  inset.position.set(0, FRAME_Y, .071); group.add(inset);
  const caption = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W, .28), new THREE.MeshBasicMaterial({ map: labelTexture(item.name, "LARKTRIBE · SELECTED PIECE") }));
  caption.position.set(0, FRAME_Y - FRAME_H / 2 - .22, .08); group.add(caption);
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(FRAME_W, FRAME_H), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  hit.position.set(0, FRAME_Y, .1); hit.userData = { item: item.id, wing, bay, angle, radius, inward }; group.add(hit);
  scene.add(group);
  return { group, hit, item, wing, bay, angle, radius, inward, state: "idle" as "idle" | "loading" | "ready" | "failed", model: null as THREE.Object3D | null, baseScale: 1 };
}
export function createShowroom(container: HTMLElement, wings: ShowWing[], cb: EngineCallbacks) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12; container.appendChild(renderer.domElement);
  const dom = renderer.domElement; dom.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#e9dfd2"); scene.fog = new THREE.Fog("#e9dfd2", 10, 46);
  const camera = new THREE.PerspectiveCamera(container.clientWidth < 600 ? 70 : 56, 1, .05, 90);
  camera.rotation.order = "YXZ";
  scene.add(new THREE.HemisphereLight(0xfff7ec, 0x806b5c, 2.0));
  const ambient = new THREE.AmbientLight(0xffead4, .65); scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffe5c6, 2.0); key.position.set(-7, 10, 8); scene.add(key);
  const fill = new THREE.PointLight(0xffd8ae, 18, 22); fill.position.set(0, 5.6, 0); scene.add(fill);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(OUTER, 128), new THREE.MeshStandardMaterial({ color: 0xe8dfd4, roughness: .92 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.04; scene.add(floor);
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(OUTER, 128), new THREE.MeshStandardMaterial({ color: 0xf4eee6, side: THREE.BackSide, roughness: 1 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.y = WALL_H; scene.add(ceiling);
  const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(OUTER, OUTER, WALL_H, 128, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8ded2, side: THREE.BackSide, roughness: .95 }));
  outerWall.position.y = WALL_H / 2; scene.add(outerWall);
  const innerWall = new THREE.Mesh(new THREE.CylinderGeometry(INNER, INNER, WALL_H, 128, 1, true), new THREE.MeshStandardMaterial({ color: 0xf1e9df, side: THREE.FrontSide, roughness: .95 }));
  innerWall.position.y = WALL_H / 2; scene.add(innerWall);
  const ring = new THREE.Mesh(new THREE.RingGeometry(INNER, OUTER, 128), new THREE.MeshStandardMaterial({ color: 0xd8c9b8, roughness: .88 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .005; scene.add(ring);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, glow = new THREE.PointLight(0xffdfbd, 7, 8);
    glow.position.set(Math.sin(a) * 15, 5.5, Math.cos(a) * 15); scene.add(glow);
  }

  // Real catalogue products are placed around both curved gallery walls. No generated stand-ins.
  const candidates = wings.flatMap((w, wi) => w.bays.flatMap((b, bi) => b.items.map(item => ({ item, wi, bi }))));
  const unique = [...new Map(candidates.map(x => [x.item.id, x])).values()].slice(0, 60);
  const frames: ReturnType<typeof makeFrame>[] = [];
  const outerCount = Math.min(36, unique.length), innerCount = Math.min(24, Math.max(0, unique.length - outerCount));
  unique.forEach((entry, index) => {
    const isOuter = index < outerCount;
    const count = isOuter ? outerCount : innerCount;
    const slot = isOuter ? index : index - outerCount;
    const offset = isOuter ? 0 : Math.PI / Math.max(outerCount, 1);
    const angle = (slot / Math.max(count, 1)) * TAU + offset;
    frames.push(makeFrame(scene, angle, isOuter ? OUTER - .08 : INNER + .08, isOuter, entry.item, entry.wi, entry.bi));
  });
  const total = frames.length; const initialLoadTotal = Math.min(12, total); let done = 0; cb.onProgress(0, Math.max(1, initialLoadTotal));

  let angle = -.30, targetAngle = angle, yaw = Math.PI / 2 - .30, targetYaw = yaw;
  let pitch = -.12, radius = WALK, targetRadius = WALK, cameraY = 1.92, targetY = cameraY;
  const positionCamera = () => {
    camera.position.set(Math.sin(angle) * radius, cameraY, Math.cos(angle) * radius);
    camera.rotation.set(pitch, yaw, 0);
  };
  positionCamera();
  let focused = false;
  const loadFrame = async (rec: typeof frames[number]) => {
    if (rec.state !== "idle") return;
    rec.state = "loading";
    try {
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const gltf = await new GLTFLoader().loadAsync(asset(rec.item.modelUrl));
      const object = gltf.scene; const box = new THREE.Box3().setFromObject(object);
      const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
      const scale = Math.min(1.55 / (size.y || 1), 1.08 / (Math.max(size.x, size.z) || 1));
      object.scale.setScalar(scale); rec.baseScale = scale;
      object.position.set(-center.x * scale, FRAME_Y - center.y * scale, -center.z * scale + .13);
      object.traverse(n => { const m = n as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      rec.group.add(object); rec.model = object; rec.state = "ready";
    } catch { rec.state = "failed"; rec.group.visible = false; }
    finally { done++; cb.onProgress(Math.min(done, initialLoadTotal), Math.max(1, initialLoadTotal)); }
  };
  let loading = 0;
  const pump = () => {
    const p = camera.position;
    const nearest = frames.filter(f => f.state === "idle").sort((a,b) => {
      const da = Math.abs(Math.atan2(Math.sin(a.angle - angle), Math.cos(a.angle - angle)));
      const db = Math.abs(Math.atan2(Math.sin(b.angle - angle), Math.cos(b.angle - angle)));
      return da - db;
    });
    while (loading < 2 && nearest.length) {
      const f = nearest.shift()!;
      const delta = Math.abs(Math.atan2(Math.sin(f.angle - angle), Math.cos(f.angle - angle)));
      const initialPhase = done + loading < initialLoadTotal;
      if (!initialPhase && delta > 1.05) break;
      loading++;
      void loadFrame(f).finally(() => loading--);
    }
    void p;
  };
  const pumpId = window.setInterval(pump, 120);

  let activeFrame: typeof frames[number] | null = null;
  let inspectScale = 1;
  const focus = (rec: typeof frames[number]) => {
    activeFrame = rec; inspectScale = 1;
    if (rec.model) { rec.model.rotation.set(0,0,0); rec.model.scale.setScalar(rec.baseScale); }
    focused = true;
    const dest = rec.angle;
    const delta = Math.atan2(Math.sin(dest - angle), Math.cos(dest - angle));
    targetAngle = angle + delta;
    targetYaw = rec.angle + (rec.inward ? Math.PI : 0);
    targetRadius = rec.inward ? 16.46 : 13.74;
    targetY = 1.43; pitch = 0;
    cb.onSelect(rec.item.id);
  };
  const keys = new Set<string>();
  const keydown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && focused) { focused = false; targetRadius = WALK; targetY = 1.92; targetYaw = angle + Math.PI / 2; return; }
    if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) { e.preventDefault(); if (e.key === "ArrowLeft") targetAngle -= TAU / 36; if (e.key === "ArrowRight") targetAngle += TAU / 36; if (e.key === "ArrowUp") targetRadius = WALK; if (e.key === "ArrowDown") targetRadius = WALK; targetYaw = targetAngle + Math.PI / 2; }
    keys.add(e.key.toLowerCase());
  };
  const keyup = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
  window.addEventListener("keydown", keydown); window.addEventListener("keyup", keyup);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down: {x:number;y:number; moved:boolean; type:string} | null = null;
  const pointerDown = (e: PointerEvent) => { down = {x:e.clientX,y:e.clientY,moved:false,type:e.pointerType}; dom.setPointerCapture(e.pointerId); dom.style.cursor = "grabbing"; };
  const pointerMove = (e: PointerEvent) => {
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) down.moved = true;
      if (focused && activeFrame?.model) {
        activeFrame.model.rotation.y += dx * .011;
        activeFrame.model.rotation.x = Math.max(-1.45, Math.min(1.45, activeFrame.model.rotation.x + dy * .008));
      } else {
        const speed = down.type === "touch" ? .0042 : .0022;
        targetAngle -= (Math.abs(dx) >= Math.abs(dy) ? dx : -dy) * speed;
        targetYaw = targetAngle + Math.PI / 2;
      }
      down.x = e.clientX; down.y = e.clientY;
      cb.onHover(null,0,0);
    } else {
      const r = dom.getBoundingClientRect(); ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
      ray.setFromCamera(ndc,camera);
      const hit = ray.intersectObjects(frames.map(f=>f.hit),false)[0];
      dom.style.cursor = hit ? "pointer" : "grab";
      const id = hit?.object.userData.item as number | undefined;
      cb.onHover(id ?? null,e.clientX,e.clientY);
    }
  };
  const pointerUp = (e: PointerEvent) => {
    const tap = down && !down.moved; down = null; dom.style.cursor = "grab";
    if (!tap) return;
    const r = dom.getBoundingClientRect(); ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
    ray.setFromCamera(ndc,camera);
    const hit = ray.intersectObjects(frames.map(f=>f.hit),false)[0];
    if (hit) { const id = hit.object.userData.item as number; const rec = frames.find(f=>f.item.id===id); if (rec) focus(rec); }
  };
  const wheel = (e: WheelEvent) => { e.preventDefault(); if (focused) { inspectScale = Math.max(.5, Math.min(2.4, inspectScale - e.deltaY * .0012)); if (activeFrame?.model) activeFrame.model.scale.setScalar(activeFrame.baseScale * inspectScale); } else { targetAngle -= e.deltaY * .0016; targetYaw = targetAngle + Math.PI / 2; } };
  dom.addEventListener("pointerdown",pointerDown); dom.addEventListener("pointermove",pointerMove); dom.addEventListener("pointerup",pointerUp);
  dom.addEventListener("wheel",wheel,{passive:false});

  const resize = () => { const w=container.clientWidth||1,h=container.clientHeight||1; renderer.setSize(w,h,false); camera.aspect=w/h; camera.fov=w/h<.8?70:56; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  let raf=0,last=performance.now(),lastWing=-1,lastBay=-1;
  const loop = () => {
    raf=requestAnimationFrame(loop); const now=performance.now(),dt=Math.min((now-last)/1000,.05); last=now;
    const ease = reduced ? 1 : 1 - Math.exp(-dt/.36);
    angle += (targetAngle-angle)*ease; yaw += (targetYaw-yaw)*(reduced?1:1-Math.exp(-dt/.24));
    radius += (targetRadius-radius)*(reduced?1:1-Math.exp(-dt/.34));
    cameraY += (targetY-cameraY)*(reduced?1:1-Math.exp(-dt/.34));
    camera.position.set(Math.sin(angle)*radius,cameraY,Math.cos(angle)*radius);
    camera.rotation.set(pitch,yaw,0);
    if (frames.length) {
      const closest = frames.slice().sort((a,b) => Math.abs(Math.atan2(Math.sin(a.angle-angle),Math.cos(a.angle-angle))) - Math.abs(Math.atan2(Math.sin(b.angle-angle),Math.cos(b.angle-angle))))[0];
      const wi = closest?.wing ?? 0;
      const bi = closest?.bay ?? 0;
      if (wi !== lastWing || bi !== lastBay) { lastWing = wi; lastBay = bi; cb.onLocation(wi,bi); }
    }
    renderer.render(scene,camera);
  };
  loop();
  return {
    goToWing:(i:number)=>{ const f=frames.find(x=>x.wing===i); const a=f?.angle ?? (Math.max(0,i)+.5)/Math.max(1,wings.length)*TAU; targetAngle=a; targetYaw=a+Math.PI/2; focused=false; targetRadius=WALK; targetY=1.92; },
    goToBay:(wi:number,bi:number)=>{ const list=frames.filter(f=>f.wing===wi&&f.bay===bi); if(list[0]) { const d=Math.atan2(Math.sin(list[0].angle-angle),Math.cos(list[0].angle-angle)); targetAngle=angle+d; targetYaw=targetAngle+Math.PI/2; targetRadius=WALK; targetY=1.92; focused=false; } },
    move:(d:"forward"|"back"|"left"|"right")=>{ const step=TAU/36; if(d==="left")targetAngle-=step;if(d==="right")targetAngle+=step;if(d==="forward")targetRadius=Math.max(14.2,radius-.7);if(d==="back")targetRadius=Math.min(16.6,radius+.7);targetYaw=targetAngle+Math.PI/2; },
    inspect:(id:number,_glbUrl?:string|null,_spinFrameUrls:string[]=[] )=>{const f=frames.find(x=>x.item.id===id);if(f)focus(f);},
    closeInspect:()=>{if(activeFrame?.model){activeFrame.model.rotation.set(0,0,0);activeFrame.model.scale.setScalar(activeFrame.baseScale);}focused=false;activeFrame=null;inspectScale=1;targetRadius=WALK;targetY=1.92;targetYaw=angle+Math.PI/2;},
    setInspectView:(v:InspectView)=>{if(!activeFrame?.model)return;const rotations:Record<InspectView,[number,number]>={front:[0,0],right:[Math.PI/2,0],back:[Math.PI,0],left:[-Math.PI/2,0],top:[0,Math.PI/2-.05]};const [y,x]=rotations[v];activeFrame.model.rotation.set(x,y,0);},
    zoomInspect:(d:number)=>{inspectScale=Math.max(.5,Math.min(2.4,inspectScale+d));if(activeFrame?.model)activeFrame.model.scale.setScalar(activeFrame.baseScale*inspectScale);},
    dispose:()=>{cancelAnimationFrame(raf);clearInterval(pumpId);ro.disconnect();window.removeEventListener("keydown",keydown);window.removeEventListener("keyup",keyup);dom.removeEventListener("pointerdown",pointerDown);dom.removeEventListener("pointermove",pointerMove);dom.removeEventListener("pointerup",pointerUp);dom.removeEventListener("wheel",wheel);scene.traverse(o=>{const m=o as THREE.Mesh;if(m.geometry)m.geometry.dispose();const mats=Array.isArray(m.material)?m.material:m.material?[m.material]:[];mats.forEach(x=>{(x as THREE.MeshBasicMaterial).map?.dispose();x.dispose();});});renderer.dispose();if(dom.parentNode===container)container.removeChild(dom);}
  };
}
