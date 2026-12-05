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
    <main className="spatial-atelier w-full bg-[#e9dfd2] text-[#49303d]">
      <header className="container-shell flex min-h-[68px] items-center justify-between gap-4 border-b border-[#d9cbbc] bg-[#f3ece3] py-3 text-[#49303d]">
        <div>
          <p className="text-[9px] uppercase tracking-[0.25em] text-[#8b746f]">LarkTribe · The showroom</p>
          <h1 className="font-editorial text-xl tracking-tight sm:text-2xl">The collection, in frame.</h1>
        </div>
        <Link href="/shop" className="shrink-0 border border-[#49303d]/35 px-4 py-2.5 text-[10px] uppercase tracking-widest transition hover:bg-[#49303d] hover:text-[#f3ece3]">
          Shop all
        </Link>
      </header>
      <ShowroomExperience wings={wings} />
      <p className="container-shell bg-[#e9dfd2] py-3 text-center text-[10px] uppercase tracking-widest text-[#8b746f]">
        Babies · Kids · Women · Men
      </p>
    </main>
  );
}
