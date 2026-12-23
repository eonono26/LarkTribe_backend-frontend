"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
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

/** Build the complete department hierarchy, including every child category. */
export function buildTree(
  scope: string,
  categories: Category[],
  _allowed?: Set<number>
): MenuNode[] {
  const active = categories.filter((category) => category.is_active !== false);
  const hrefFor = (category: Category) => `/shop?${scope}&category=${encodeURIComponent(category.slug)}`;
  const byOrder = (a: Category, b: Category) =>
    (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name);
  const byId = new Map(active.map((category) => [category.id, category]));
  const childMap = new Map<number, Category[]>();

  for (const category of active) {
    if (category.parent != null && byId.has(category.parent)) {
      const siblings = childMap.get(category.parent) ?? [];
      siblings.push(category);
      childMap.set(category.parent, siblings);
    }
  }

  const makeNode = (category: Category): MenuNode => ({
    id: category.id,
    label: category.name,
    href: hrefFor(category),
    children: (childMap.get(category.id) ?? []).sort(byOrder).map(makeNode),
  });

  return active
    .filter((category) => category.parent == null || !byId.has(category.parent))
    .sort(byOrder)
    .map(makeNode);
}

/* ------------------------------------------------------------------ */
/* Desktop panel                                                       */
/* ------------------------------------------------------------------ */

const LINK = "block py-[5px] text-base leading-6 text-black underline-offset-4 hover:underline";

export function MegaPanel({
  label,
  data,
  onNavigate,
}: {
  label: string;
  href: string;
  data: MenuData;
  onNavigate: () => void;
}) {
  return (
    <nav aria-label={`${label} categories`} className="flex max-h-[75vh] w-full flex-wrap items-start gap-x-16 gap-y-8 overflow-y-auto bg-white px-10 pb-8 pt-2">
      {data.nodes.map((group) => (
        <div key={group.id} className="min-w-[11rem]">
          <Link href={group.href} onClick={onNavigate} className={`${LINK} font-semibold`}>
            {group.label}
          </Link>
          <ul className={group.children.length > 11 ? "columns-2 gap-x-10" : ""}>
            {group.children.map((item) => (
              <li key={item.href} className="break-inside-avoid">
                <Link href={item.href} onClick={onNavigate} className={LINK}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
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
