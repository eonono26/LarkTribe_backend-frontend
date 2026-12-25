"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { MenuData, MenuNode } from "@/components/MegaMenu";

type Department = { key: string; label: string; href: string };

const ITEM = "flex min-h-12 w-fit items-center text-[13px] font-semibold uppercase tracking-[.01em] underline-offset-4 hover:underline";
const tone = (label: string) => (/sale|promo|offer|deal/i.test(label) ? "text-[#c80f0f]" : "text-[#171717]");

/** Desktop side menu under the header: the hovered department's categories only. */
export default function SideMenu({
  departments,
  data,
  active,
  headerRef,
  focusOnOpen,
  onClose,
}: {
  departments: Department[];
  data: Record<string, MenuData>;
  active: string;
  headerRef: RefObject<HTMLElement | null>;
  focusOnOpen: boolean;
  onClose: () => void;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const [preview, setPreview] = useState<MenuNode | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [top, setTop] = useState(0);
  const current = departments.find((d) => d.key === active);
  const nodes = data[active]?.nodes ?? [];
  const firstImageNode = (node: MenuNode): MenuNode | null => node.imageUrl ? node : node.children.map(firstImageNode).find(Boolean) ?? null;
  const previewNode = preview ?? nodes.map(firstImageNode).find(Boolean) ?? nodes[0] ?? null;
  const showPreviewFor = (node: MenuNode) => setPreview(firstImageNode(node) ?? node);

  const stay = () => window.clearTimeout(timer.current);
  const leave = () => {
    stay();
    timer.current = window.setTimeout(onClose, 600);
  };

  // Sit directly below the header, so its department links stay hoverable.
  useLayoutEffect(() => {
    const measure = () => setTop(headerRef.current?.getBoundingClientRect().bottom ?? 0);
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [headerRef]);

  // Moving to another department cancels a pending close.
  useEffect(() => {
    window.clearTimeout(timer.current);
    setPreview(null);
    setOpenId(null);
  }, [active]);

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
      <li key={node.id} onMouseEnter={() => { setOpenId(node.id); showPreviewFor(node); }}>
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
      <li key={node.id} onMouseEnter={() => { setOpenId(null); showPreviewFor(node); }}>
        <Link href={node.href} onFocus={() => setPreview(node)} onClick={onClose} className={`${ITEM} ${tone(node.label)}`}>
          {node.label}
        </Link>
      </li>
    );

  if (!current) return null;

  return createPortal(
    <div className="fixed inset-x-0 bottom-0 z-[60] hidden lg:block" style={{ top }}>
      <style>{`@keyframes lt-side-in{from{transform:translateX(-100%)}to{transform:none}}@media (prefers-reduced-motion:no-preference){.lt-side-in{animation:lt-side-in .28s ease-out}}`}</style>
      <div className="absolute inset-0 bg-black/20" aria-hidden="true" onMouseEnter={leave} onMouseLeave={stay} onClick={onClose} />
      <aside
        className="lt-side-in absolute inset-y-0 left-0 flex w-[min(860px,92vw)] flex-row bg-white shadow-2xl"
        aria-label={`${current.label} menu`}
        onMouseEnter={stay}
        onMouseLeave={leave}
      >
        <section className="flex w-[42%] min-w-[260px] max-w-[360px] flex-col bg-white">
          <div className="flex justify-end px-6 pt-3">
            <button ref={closeRef} type="button" aria-label="Close menu" onClick={onClose} className="flex h-9 w-9 items-center justify-center text-[#171717]">
              <span className="material-symbols-outlined text-[24px]">close</span>
            </button>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-[var(--margin-x)] pb-10 pt-2">
            {nodes.map(renderNode)}
            <li onMouseEnter={() => { setOpenId(null); setPreview(null); }}>
              <Link href={current.href} onClick={onClose} className={`${ITEM} text-[#171717]`}>
                View all
              </Link>
            </li>
          </ul>
        </section>
        <div className="relative hidden min-w-0 flex-1 bg-[#f5f3ef] md:block" aria-live="polite">
          {previewNode?.imageUrl ? (
            <>
              <img
                key={previewNode.id}
                src={previewNode.imageUrl}
                alt={previewNode.imageAlt || previewNode.label}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-8 pb-8 pt-20">
                <p className="text-[11px] font-medium uppercase tracking-[.18em] text-white/80">{current.label}</p>
                <p className="mt-1 font-serif text-3xl text-white">{previewNode.label}</p>
              </div>
            </>
          ) : (
            <div className="flex h-full items-end p-8">
              <p className="font-serif text-3xl text-[#777]">{current.label}</p>
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
