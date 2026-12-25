"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MenuData, MenuNode } from "@/components/MegaMenu";

type Department = { key: string; label: string; href: string };

const ITEM = "flex min-h-12 w-fit items-center text-[13px] font-semibold uppercase tracking-[.01em] underline-offset-4 hover:underline";
const tone = (label: string) => (/sale|promo|offer|deal/i.test(label) ? "text-[#c80f0f]" : "text-[#171717]");

/** Desktop side menu: department tabs on top, admin categories below. */
export default function SideMenu({
  departments,
  data,
  active,
  focusOnOpen,
  onSelect,
  onClose,
}: {
  departments: Department[];
  data: Record<string, MenuData>;
  active: string;
  focusOnOpen: boolean;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);
  const current = departments.find((d) => d.key === active);
  const nodes = data[active]?.nodes ?? [];

  const stay = () => window.clearTimeout(timer.current);
  const leave = () => {
    stay();
    timer.current = window.setTimeout(onClose, 600);
  };

  useEffect(() => {
    if (focusOnOpen) closeRef.current?.focus();
    return () => window.clearTimeout(timer.current);
  }, [focusOnOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const renderNode = (node: MenuNode) =>
    node.children.length ? (
      <li key={node.id} onMouseEnter={() => setOpenId(node.id)}>
        <button type="button" aria-expanded={openId === node.id} onClick={() => setOpenId(node.id)} className={`${ITEM} ${tone(node.label)}`}>
          {node.label}
        </button>
        {openId === node.id && (
          <ul className="pb-3 pl-4">
            {node.children.map((child) => (
              <li key={child.id}>
                <Link href={child.href} onClick={onClose} className="block w-fit py-1.5 text-[13px] text-[#171717] underline-offset-4 hover:underline">
                  {child.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </li>
    ) : (
      <li key={node.id} onMouseEnter={() => setOpenId(null)}>
        <Link href={node.href} onClick={onClose} className={`${ITEM} ${tone(node.label)}`}>
          {node.label}
        </Link>
      </li>
    );

  if (!current) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] hidden lg:block">
      <style>{`@keyframes lt-side-in{from{transform:translateX(-100%)}to{transform:none}}@media (prefers-reduced-motion:no-preference){.lt-side-in{animation:lt-side-in .28s ease-out}}`}</style>
      <div className="absolute inset-0 bg-black/20" aria-hidden="true" onMouseEnter={leave} onClick={onClose} />
      <aside
        className="lt-side-in absolute inset-y-0 left-0 flex w-[416px] flex-col bg-white"
        aria-label={`${current.label} menu`}
        onMouseEnter={stay}
        onMouseLeave={leave}
      >
        <div className="flex items-start justify-between gap-4 px-8 pt-4">
          <div className="flex flex-wrap gap-x-5">
            {departments.map((d) => (
              <Link
                key={d.key}
                href={d.href}
                onClick={onClose}
                onMouseEnter={() => { setOpenId(null); onSelect(d.key); }}
                onFocus={() => { setOpenId(null); onSelect(d.key); }}
                className={`border-b py-2 text-[13px] uppercase text-[#171717] ${d.key === active ? "border-[#171717] font-semibold" : "border-transparent"}`}
              >
                {d.label}
              </Link>
            ))}
          </div>
          <button ref={closeRef} type="button" aria-label="Close menu" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center text-[#171717]">
            <span className="material-symbols-outlined text-[24px]">close</span>
          </button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-8 pb-10 pt-10">
          {nodes.map(renderNode)}
          <li onMouseEnter={() => setOpenId(null)}>
            <Link href={current.href} onClick={onClose} className={`${ITEM} text-[#171717]`}>
              View all
            </Link>
          </li>
        </ul>
      </aside>
    </div>,
    document.body,
  );
}
