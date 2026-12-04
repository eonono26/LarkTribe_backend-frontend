"use client";

import { useRef } from "react";
import ProductTile from "@/components/ProductTile";
import type { ProductListItem } from "@/lib/types";

interface Props {
  products: ProductListItem[];
  label: string;
  priorityCount?: number;
}

/** Horizontally scrollable product shelf with mouse click-and-drag support. */
export default function DraggableProductRow({ products, label, priorityCount = 0 }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef({ active: false, startX: 0, startScroll: 0, moved: false });
  const suppressClick = useRef(false);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    // Product links and controls must receive their normal click events.
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea, [role='button']")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { active: true, startX: event.clientX, startScroll: row.current?.scrollLeft ?? 0, moved: false };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state.active || !row.current) return;
    const dx = event.clientX - state.startX;
    if (Math.abs(dx) > 5) {
      state.moved = true;
      suppressClick.current = true;
      row.current.scrollLeft = state.startScroll - dx;
      event.preventDefault();
    }
  };

  const finishDrag = () => {
    if (!drag.current.active) return;
    drag.current.active = false;
    if (drag.current.moved) window.setTimeout(() => { suppressClick.current = false; }, 220);
  };

  return (
    <div
      ref={row}
      className="lt-draggable-product-row"
      role="region"
      aria-label={label}
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      {products.map((product, index) => (
        <div className="lt-draggable-product-item" key={product.id}>
          <ProductTile product={product} priority={index < priorityCount} />
        </div>
      ))}
    </div>
  );
}
