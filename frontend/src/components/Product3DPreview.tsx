"use client";

import { useState } from "react";
import { Box, Image as ImageIcon } from "lucide-react";
import ModelViewer from "@/components/ModelViewer";

interface Props {
  glbUrl?: string | null;
  usdzUrl?: string | null;
  poster?: string | null;
  alt: string;
  /** Compact cards and rails use a small, unobtrusive switch. */
  label?: string;
}

/**
 * A tap-to-load 3D layer for product tiles, quick views and editorial rails.
 * The GLB is not downloaded until the shopper asks to inspect it.
 */
export default function Product3DPreview({ glbUrl, usdzUrl, poster, alt, label = "3D" }: Props) {
  const [active, setActive] = useState(false);
  if (!glbUrl) return null;

  return (
    <>
      {active && (
        <div className="absolute inset-0 z-20 bg-[var(--color-gallery)]">
          <ModelViewer
            glbUrl={glbUrl}
            usdzUrl={usdzUrl}
            poster={poster}
            alt={alt}
            className="absolute inset-0"
            showHint={false}
            autoRotate
            arLabel="View in your space"
          />
        </div>
      )}
      <button
        type="button"
        aria-label={active ? "Show product photos" : "Open interactive 3D product view"}
        aria-pressed={active}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setActive((value) => !value);
        }}
        className={`absolute right-2 top-2 z-30 inline-flex h-8 items-center gap-1.5 border border-black/10 px-2.5 text-[9px] font-semibold uppercase tracking-[0.14em] shadow-sm backdrop-blur-sm transition-colors ${active ? "bg-espresso text-white" : "bg-white/95 text-espresso hover:bg-white"}`}
      >
        {active ? <ImageIcon size={13} strokeWidth={1.7} /> : <Box size={13} strokeWidth={1.7} />}
        {active ? "Photos" : label}
      </button>
    </>
  );
}
