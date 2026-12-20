"use client";

import { useEffect, useState } from "react";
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
    { id: "rack", label: "Take one off", hint: "Browse the rail", content: <RackStage products={pictured} /> },
    { id: "runway", label: kids.length >= 2 ? "Kids' edit" : "Spin the edit", hint: "Explore the edit", content: <RingRunway products={spinProducts} /> },
    ...(pictured.length >= 3 ? [{ id: "wall", label: "Store wall", hint: "See the collection", content: <StoreWall products={pictured} /> }] : []),
    { id: "flip", label: "Flip rack", hint: "Turn the pieces", content: <FlipRack products={pictured} /> },
  ];
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (window.location.hash.startsWith("#home-")) {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
      window.scrollTo(0, 0);
    }
  }, []);

  return (
    <section className="lt-home-interactive" aria-labelledby="home-interactions-title">
      <div className="lt-home-interactive-heading">
        <div>
          <p className="lt-eyebrow">A more hands-on way to discover</p>
          <h2 id="home-interactions-title">Shop it your way</h2>
        </div>
        <span className="lt-home-interactive-count">{String(active + 1).padStart(2, "0")} / {String(experiences.length).padStart(2, "0")}</span>
      </div>
      <div className="lt-home-interactive-tabs" role="tablist" aria-label="Interactive shopping experiences">
        {experiences.map((experience, index) => (
          <button
            key={experience.id}
            type="button"
            role="tab"
            id={`home-experience-tab-${experience.id}`}
            aria-selected={active === index}
            aria-controls={`home-experience-panel-${experience.id}`}
            onClick={() => setActive(index)}
            className={active === index ? "is-active" : ""}
          >
            <span>{experience.label}</span>
            <span aria-hidden="true">{active === index ? "✓" : "＋"}</span>
          </button>
        ))}
      </div>
      <div
        id={`home-experience-panel-${experiences[active].id}`}
        role="tabpanel"
        aria-labelledby={`home-experience-tab-${experiences[active].id}`}
        className="lt-home-interactive-panel"
      >
        {experiences[active].content}
      </div>
    </section>
  );
}
