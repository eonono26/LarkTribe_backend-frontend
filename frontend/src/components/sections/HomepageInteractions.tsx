"use client";

import type { ProductListItem } from "@/lib/types";
import FlipRack from "./FlipRack";
import RackStage from "./RackStage";
import RingRunway from "./RingRunway";
import StoreWall from "./StoreWall";
import { leadImage } from "@/components/rail/media";

export default function HomepageInteractions({ products }: { products: ProductListItem[] }) {
  const pictured = products.filter((product) => Boolean(leadImage(product)));
  if (pictured.length < 2) return null;

  const kids = pictured.filter((product) =>
    (product.age_groups?.length ?? 0) > 0 || product.gender === "girls" || product.gender === "boys"
  );
  const spinProducts = kids.length >= 2 ? kids : pictured;
  const experiences = [
    { id: "home-rack-stage", label: "Take one off" },
    { id: "home-ring-runway", label: kids.length >= 2 ? "Kids' edit" : "Spin the edit" },
    ...(pictured.length >= 3 ? [{ id: "home-store-wall", label: "Store wall" }] : []),
    { id: "home-flip-rack", label: "Flip rack" },
  ];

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
        className="mb-5 flex snap-x gap-4 overflow-x-auto pb-2 text-[10px] font-medium uppercase tracking-[.14em] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mb-6 sm:gap-6"
        aria-label="Interactive shopping experiences"
      >
        {experiences.map((experience) => (
          <a
            key={experience.id}
            href={`#${experience.id}`}
            className="shrink-0 snap-start border-b border-[#d7d2ca] pb-2 text-[#4c4943] transition-colors hover:border-[#201e1a] hover:text-[#201e1a]"
          >
            {experience.label}
            <span className="ml-1" aria-hidden="true">↓</span>
          </a>
        ))}
      </div>

      <div className="space-y-7 sm:space-y-9">
        <section id="home-rack-stage" aria-labelledby="home-rack-stage-title" className="scroll-mt-24">
          <h3 id="home-rack-stage-title" className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">Take one off</h3>
          <RackStage products={pictured} />
        </section>

        <section id="home-ring-runway" aria-labelledby="home-ring-runway-title" className="scroll-mt-24">
          <h3 id="home-ring-runway-title" className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">
            {kids.length >= 2 ? "Kids' edit" : "Spin the edit"}
          </h3>
          <RingRunway products={spinProducts} />
        </section>

        {pictured.length >= 3 && (
          <section id="home-store-wall" aria-labelledby="home-store-wall-title" className="scroll-mt-24">
            <h3 id="home-store-wall-title" className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">Store wall</h3>
            <StoreWall products={pictured} />
          </section>
        )}

        <section id="home-flip-rack" aria-labelledby="home-flip-rack-title" className="scroll-mt-24">
          <h3 id="home-flip-rack-title" className="mb-3 font-serif text-2xl text-[#201e1a] sm:text-3xl">Flip rack</h3>
          <FlipRack products={pictured} />
        </section>
      </div>
    </section>
  );
}
