"use client";

import { useState } from "react";
import type { ProductListItem } from "@/lib/types";
import FlipRack from "./FlipRack";
import RackStage from "./RackStage";
import RingRunway from "./RingRunway";
import StoreWall from "./StoreWall";
import { leadImage } from "@/components/rail/media";

type Experience = "rail" | "spin" | "store" | "flip";

export default function HomepageInteractions({ products }: { products: ProductListItem[] }) {
  const [active, setActive] = useState<Experience>("rail");
  const pictured = products.filter((product) => Boolean(leadImage(product)));
  if (pictured.length < 2) return null;

  const kids = pictured.filter((product) =>
    (product.age_groups?.length ?? 0) > 0 || product.gender === "girls" || product.gender === "boys"
  );
  const spinProducts = kids.length >= 2 ? kids : pictured;
  const options: { id: Experience; label: string }[] = [
    { id: "rail", label: "Take one off" },
    { id: "spin", label: kids.length >= 2 ? "Kids' edit" : "Spin the edit" },
    ...(pictured.length >= 3 ? [{ id: "store" as const, label: "Store wall" }] : []),
    { id: "flip", label: "Flip rack" },
  ];
  const selected = options.some((option) => option.id === active) ? active : options[0].id;

  return (
    <section
      className="mx-auto w-full max-w-[1800px] px-[var(--lt-gutter)] py-[clamp(1.75rem,3vw,2.5rem)]"
      aria-labelledby="home-interactions-title"
    >
      <div className="lt-home-section-heading !mb-4">
        <div>
          <p className="lt-eyebrow">Interactive shopping</p>
          <h2 id="home-interactions-title">Shop it your way</h2>
        </div>
      </div>

      <div
        className="-mx-1 mb-4 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Choose a shopping experience"
      >
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected === option.id}
            onClick={() => setActive(option.id)}
            className={`min-h-10 shrink-0 snap-start border px-4 text-[10px] font-medium uppercase tracking-[.15em] transition-colors ${
              selected === option.id
                ? "border-[#201e1a] bg-[#201e1a] text-white"
                : "border-[#d7d2ca] bg-white text-[#4c4943] hover:border-[#201e1a] hover:text-[#201e1a]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {selected === "rail" && <RackStage products={pictured} />}
      {selected === "spin" && <RingRunway products={spinProducts} />}
      {selected === "store" && pictured.length >= 3 && <StoreWall products={pictured} />}
      {selected === "flip" && <FlipRack products={pictured} />}
    </section>
  );
}
