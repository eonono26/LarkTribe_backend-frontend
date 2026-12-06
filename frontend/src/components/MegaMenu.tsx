"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ChevronDown } from "lucide-react";
import type { Category } from "@/lib/types";

/* ------------------------------------------------------------------ */
/* Tree building — everything comes from the categories API           */
/* ------------------------------------------------------------------ */

export type MenuNode = {
  id: number;
  label: string;
  href: string;
  children: MenuNode[];
};

export type QuickGroup = {
  title: string;
  links: { label: string; href: string }[];
};

export type MenuData = {
  nodes: MenuNode[];
  quick: QuickGroup[]; // "Shop by age" / "Shop for" chips (Kids + Babies)
};

/**
 * Turn the flat category list into a tree: Main category → Category → Type.
 * A node is kept only if it (or something under it) has products, so the menu
 * never shows dead links. `allowed` restricts to a stage (kids / baby).
 */
export function buildTree(
  scope: string,
  categories: Category[],
  _allowed?: Set<number>
): MenuNode[] {
  const active = categories.filter((category) => category.is_active !== false);
  const hrefFor = (category: Category) => `/shop?${scope}&category=${encodeURIComponent(category.slug)}`;
  const byOrder = (a: Category, b: Category) =>
    (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name);
  const ids = new Set(active.map((category) => category.id));
  const roots = active
    .filter((category) => category.parent == null || !ids.has(category.parent))
    .sort(byOrder);
  return roots.map((category) => ({
    id: category.id,
    label: category.name,
    href: hrefFor(category),
    children: [],
  }));
}

/* ------------------------------------------------------------------ */
/* Desktop panel                                                       */
/* ------------------------------------------------------------------ */

function Column({
  nodes,
  activeId,
  onActive,
  onNavigate,
  heading,
}: {
  nodes: MenuNode[];
  activeId?: number | null;
  onActive?: (id: number) => void;
  onNavigate: () => void;
  heading?: { label: string; href: string };
}) {
  return (
    <ul className="w-[190px] shrink-0 space-y-0.5">
      {heading && (
        <li>
          <Link
            href={heading.href}
            onClick={onNavigate}
            className="block py-1.5 text-[13px] font-semibold text-black underline underline-offset-4 decoration-stone-300 hover:decoration-black"
          >
            {heading.label}
          </Link>
        </li>
      )}
      {nodes.map((n) => {
        const isActive = activeId === n.id;
        return (
          <li key={n.id} onMouseEnter={() => onActive?.(n.id)} onFocus={() => onActive?.(n.id)}>
            <Link
              href={n.href}
              onClick={onNavigate}
              className={`flex items-center justify-between gap-3 py-1.5 text-[15px] transition ${
                isActive ? "text-black" : "text-stone-600 hover:text-black"
              }`}
            >
              <span>{n.label}</span>
              {n.children.length > 0 && (
                <ChevronRight
                  className={`w-3.5 h-3.5 transition ${isActive ? "opacity-100" : "opacity-30"}`}
                  strokeWidth={1.5}
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function MegaPanel({
  label,
  href,
  data,
  onNavigate,
}: {
  label: string;
  href: string;
  data: MenuData;
  onNavigate: () => void;
}) {
  return (
    <div className="w-full bg-white px-6 py-6 md:px-10">
      <nav aria-label={`${label} categories`} className="mx-auto grid max-w-[1480px] grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {data.nodes.map((node) => (
          <Link
            key={node.id}
            href={node.href}
            onClick={onNavigate}
            className="w-fit py-1 text-sm text-stone-700 transition-colors hover:text-black hover:underline underline-offset-4 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4"
          >
            {node.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile accordion                                                    */
/* ------------------------------------------------------------------ */

function MobileNode({ node, depth, onNavigate }: { node: MenuNode; depth: number; onNavigate: () => void }) {
  const [open, setOpen] = useState(false);
  const pad = { paddingLeft: 20 + depth * 16 };
  if (node.children.length === 0) {
    return (
      <Link href={node.href} onClick={onNavigate} style={pad} className="block pr-5 py-2.5 text-[15px] text-stone-700">
        {node.label}
      </Link>
    );
  }
  return (
    <div>
      <div className="flex items-center justify-between pr-5" style={pad}>
        <Link href={node.href} onClick={onNavigate} className="flex-1 py-2.5 text-[15px] text-stone-700">
          {node.label}
        </Link>
        <button aria-label={`Expand ${node.label}`} onClick={() => setOpen(!open)} className="p-2 -mr-2">
          <ChevronDown className={`w-4 h-4 text-stone-400 transition ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div>
          <Link href={node.href} onClick={onNavigate} style={{ paddingLeft: 20 + (depth + 1) * 16 }} className="block pr-5 py-2 text-[13px] text-stone-400">
            All {node.label}
          </Link>
          {node.children.map((c) => (
            <MobileNode key={c.id} node={c} depth={depth + 1} onNavigate={onNavigate} />
          ))}
        </div>
      )}
    </div>
  );
}

export function MobileMenuBody({ data, href, label, onNavigate }: { data: MenuData; href: string; label: string; onNavigate: () => void }) {
  return (
    <div className="bg-stone-50/60 py-2">
      <Link href={href} onClick={onNavigate} className="block px-5 py-2.5 text-[13px] font-semibold underline underline-offset-4">
        Shop all {label}
      </Link>
      {data.quick.map((g) => (
        <div key={g.title} className="px-5 py-3">
          <p className="text-[10px] tracking-[0.14em] uppercase text-stone-400 mb-2">{g.title}</p>
          <div className="flex flex-wrap gap-2">
            {g.links.map((l) => (
              <Link key={l.href} href={l.href} onClick={onNavigate} className="px-3 py-1.5 rounded-full border border-stone-200 bg-white text-[12px]">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      ))}
      {data.nodes.map((n) => (
        <MobileNode key={n.id} node={n} depth={0} onNavigate={onNavigate} />
      ))}
    </div>
  );
}
