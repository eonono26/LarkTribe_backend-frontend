import Link from "next/link";
import { loadStore } from "@/components/showroom/data";
import ShowroomExperience from "@/components/showroom/ShowroomExperience";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Interactive fashion showroom — LarkTribe",
  description: "Walk through the LarkTribe collection, browse the clothing rails and inspect pieces in 3D.",
};

export default async function ShowroomPage() {
  const wings = await loadStore().catch(() => []);

  return (
    <main className="spatial-atelier w-full bg-white text-black">
      <header className="container-shell flex items-center justify-between gap-4 py-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-stone-500">LarkTribe · Interactive showroom</p>
          <h1 className="font-editorial text-xl sm:text-2xl tracking-tight">Explore the collection</h1>
        </div>
        <Link href="/shop" className="shrink-0 border border-black px-4 py-2.5 text-[10px] uppercase tracking-widest hover:bg-black hover:text-white transition">
          Grid view
        </Link>
      </header>
      <ShowroomExperience wings={wings} />
      <p className="container-shell py-3 text-center text-[10px] uppercase tracking-widest text-stone-500">
        Babies · Kids · Women · Men
      </p>
    </main>
  );
}
