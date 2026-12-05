"use client";

import Link from "next/link";
import type { ShowcaseVideoItem } from "@/lib/types";

export default function StoryCircles({ videos }: { videos: ShowcaseVideoItem[] }) {
  const stories = videos
    .filter((item) => item.active && (item.thumbnail_url || item.thumbnail))
    .filter((item) => item.resolved_link || item.link_url || item.product_slug || item.department_slug)
    .slice(0, 8);

  if (!stories.length) return null;

  return (
    <section className="lt-home-stories w-full bg-white" aria-label="Explore fashion stories">
      <div className="page-x mx-auto max-w-[1480px]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-stone-600">Stories</h2>
        </div>
        <div className="stories flex items-start overflow-x-auto no-scrollbar" role="list">
          {stories.map((item) => {
            const href = item.resolved_link || item.link_url || (item.product_slug ? `/product/${item.product_slug}` : item.department_slug ? `/shop?department=${item.department_slug}` : "/shop");
            const image = item.thumbnail_url || item.thumbnail || "";
            const external = /^https?:\/\//i.test(href);
            const content = (
              <>
                <span className="story-ring block shrink-0 overflow-hidden rounded-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt="" loading="lazy" decoding="async" className="h-full w-full rounded-full object-cover" />
                </span>
                <span className="story-label block max-w-full truncate text-center uppercase">{item.title}</span>
              </>
            );

            return (
              <div className="story flex shrink-0 flex-col items-center" role="listitem" key={item.id}>
                {external ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Explore ${item.title}`} className="flex w-full flex-col items-center gap-2">{content}</a>
                ) : (
                  <Link href={href} aria-label={`Explore ${item.title}`} className="flex w-full flex-col items-center gap-2">{content}</Link>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
