"use client";

import { useRef } from "react";

interface Props {
  children: React.ReactNode;
  className?: string;
}

/** Horizontal product strip with native touch scrolling and mouse drag-to-scroll. */
export default function DraggableProductRow({ children, className = "" }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { x: event.clientX, left: row.current?.scrollLeft || 0, moved: false };
    row.current?.classList.add("is-dragging");
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !row.current) return;
    const dx = event.clientX - drag.current.x;
    if (Math.abs(dx) > 5) drag.current.moved = true;
    if (drag.current.moved) {
      row.current.scrollLeft = drag.current.left - dx;
      event.preventDefault();
    }
  };
  const finish = () => {
    row.current?.classList.remove("is-dragging");
    if (drag.current?.moved) {
      row.current?.setAttribute("data-dragged", "true");
      window.setTimeout(() => row.current?.removeAttribute("data-dragged"), 0);
    }
    drag.current = null;
  };

  return (
    <div
      ref={row}
      className={`lt-draggable-product-row ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onPointerLeave={finish}
      onClickCapture={(event) => {
        if (row.current?.getAttribute("data-dragged") === "true") {
          event.preventDefault();
          event.stopPropagation();
          row.current.removeAttribute("data-dragged");
        }
      }}
    >
      {children}
    </div>
  );
}
